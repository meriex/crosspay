"use client";
import { useEffect, useState } from "react";
import { Buffer } from "buffer";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import {
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  AddressLookupTableAccount,
} from "@solana/web3.js";
import Segment from "./segment";
import NetworkSelect from "./NetworkSelect";
import { ACTIVE_CHAINS, chainLabel } from "../../lib/chains";
import { MAX_USD } from "../../lib/config";

function hexToBytes(hex: string) {
  return Buffer.from(hex, "hex");
}

type Props = {
  recipient?: string;
  usd?: string;
  chain?: string;
  asset?: string;
  locked?: boolean;
};

const primaryBtn =
  "w-full rounded-xl bg-accent p-4 font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-40";

export default function PayCard({
  recipient: r0 = "",
  usd: u0 = "",
  chain: c0 = "",
  asset: a0 = "usdc",
  locked = false,
}: Props) {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const [recipient, setRecipient] = useState(r0);
  const [usd, setUsd] = useState(u0);
  const [chain, setChain] = useState(ACTIVE_CHAINS.includes(c0) ? c0 : "");
  const [asset, setAsset] = useState(a0 === "eth" ? "eth" : "usdc");
  type RelayInstruction = {
    programId: string;
    keys: Array<{
      pubkey: string;
      isSigner: boolean;
      isWritable: boolean;
    }>;
    data: string;
  };

  type RelayQuote = {
    asset: string;
    receiverGets: number;
    solToPay: number;
    overheadPct: number;
    timeEstimateSeconds: number;
    requestId: string;
    steps: Array<{
      data: {
        instructions: RelayInstruction[];
        addressLookupTableAddresses: string[];
      };
    }>;
  };

  const [quote, setQuote] = useState<RelayQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [sig, setSig] = useState("");
  const [done, setDone] = useState(false);

  const validRecipient = /^0x[a-fA-F0-9]{40}$/.test(recipient);
  const validAmount = Number(usd) > 0 && Number(usd) <= MAX_USD;
  const overMax = Number(usd) > MAX_USD;
  const validChain = ACTIVE_CHAINS.includes(chain);
  const linkChainOk = ACTIVE_CHAINS.includes(c0);

  function invalidateQuote() {
    setQuote(null);
    setStatus("");
    setError("");
    setDone(false);
  }

  // On a payment link, fetch the quote as soon as the wallet connects
  useEffect(() => {
    if (locked && publicKey && validRecipient && validAmount && validChain) getQuote();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicKey]);

  async function getQuote() {
    if (!publicKey || !validRecipient || !validAmount || !validChain) return;
    setLoading(true);
    setError("");
    setQuote(null);
    setStatus("");
    setDone(false);
    const params = new URLSearchParams({
      user: publicKey.toBase58(),
      recipient,
      usd,
      chain,
      asset,
    });
    const res = await fetch(`/api/quote?${params}`);
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Something went wrong");
    else setQuote(data);
    setLoading(false);
  }

  async function pay() {
    if (!publicKey || !quote || paying) return;
    setPaying(true);
    try {
      setError("");
      setStatus("Approve the payment in your wallet…");
      const step = quote.steps[0];

      const instructions = step.data.instructions.map(
        (i: RelayInstruction) =>
          new TransactionInstruction({
            programId: new PublicKey(i.programId),
            keys: i.keys.map((k) => ({
              pubkey: new PublicKey(k.pubkey),
              isSigner: k.isSigner,
              isWritable: k.isWritable,
            })),
            data: hexToBytes(i.data),
          })
      );

      const tables = (
        await Promise.all(
          step.data.addressLookupTableAddresses.map(async (a: string) =>
            (await connection.getAddressLookupTable(new PublicKey(a))).value
          )
        )
      ).filter(Boolean) as AddressLookupTableAccount[];

      const { blockhash } = await connection.getLatestBlockhash();
      const message = new TransactionMessage({
        payerKey: publicKey,
        recentBlockhash: blockhash,
        instructions,
      }).compileToV0Message(tables);

      const tx = new VersionedTransaction(message);
      const signature = await sendTransaction(tx, connection);
      setSig(signature);
      setStatus("Sent. Delivering to the receiver…");

      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const s = await fetch(`/api/status?requestId=${quote.requestId}`);
        const body = await s.json();
        if (body.status === "success") {
          setDone(true);
          setStatus("Delivered");
          break;
        }
        if (body.status === "failure") {
          setError("The transfer failed. Check the Relay dashboard for the refund status.");
          setStatus("");
          break;
        }
        setStatus(`Status: ${body.status ?? "pending"}`);
      }
    } catch (e: unknown) {
      const rawMessage =
        e instanceof Error ? e.message : typeof e === "string" ? e : "";
      const normalized = rawMessage.toLowerCase();
      const cancelled =
        normalized.includes("reject") ||
        normalized.includes("cancel") ||
        normalized.includes("denied") ||
        normalized.includes("declined") ||
        normalized.includes("4001");

      setError(
        cancelled
          ? "Payment cancelled. No funds were sent."
          : rawMessage || "Payment failed"
      );
      setStatus("");
    }
    setPaying(false);
  }

  if (locked && (!validRecipient || !validAmount || !linkChainOk)) {
    return (
      <div className="rounded-3xl border border-line bg-surface p-6 text-center">
        <p className="font-semibold">This payment link isn&apos;t valid</p>
        <p className="mt-1 text-sm text-muted">Ask the receiver to send you a new one.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
      {locked ? (
        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">You are paying</p>
            <p className="mt-1 text-5xl font-semibold tracking-tight">${usd}</p>
            <p className="mt-1 text-sm text-muted">
              as {asset.toUpperCase()} on {chainLabel(chain)}
            </p>
          </div>
          <div className="rounded-2xl bg-surface2 p-4">
            <p className="text-xs uppercase tracking-wide text-muted">To</p>
            <p className="mt-1 break-all font-mono text-sm">{recipient}</p>
          </div>
          <p className="text-xs text-muted">
            Check that this address belongs to the person you mean to pay. Payments can&apos;t be reversed.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">Receiver address</label>
            <input
              className="w-full rounded-xl border border-line bg-transparent p-3 text-sm outline-none placeholder:text-muted focus:border-accent"
              placeholder="0x…"
              value={recipient}
              onChange={(e) => {
                invalidateQuote();
                setRecipient(e.target.value.trim());
              }}
            />
            {recipient && !validRecipient && (
              <p className="text-xs text-red-500">That isn&apos;t a valid 0x address</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              They receive (USD value)
            </label>
            <div className="flex items-center gap-2">
              <span className="text-4xl font-semibold text-muted">$</span>
              <input
                className="w-full bg-transparent text-5xl font-semibold outline-none"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                placeholder="0"
                value={usd}
                onChange={(e) => {
                  invalidateQuote();
                  setUsd(e.target.value);
                }}
              />
            </div>
            {overMax && (
              <p className="text-xs text-red-500">
                Maximum payment is ${MAX_USD} for now
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">Network</label>
              <NetworkSelect
                value={chain}
                onChange={(value) => {
                  invalidateQuote();
                  setChain(value);
                }}
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">Asset</label>
              <Segment
                value={asset}
                onChange={(value) => {
                  invalidateQuote();
                  setAsset(value);
                }}
                options={[
                  { value: "usdc", label: "USDC" },
                  { value: "eth", label: "ETH" },
                ]}
              />
            </div>
          </div>
        </>
      )}

      {!quote && (
        <button
          onClick={getQuote}
          disabled={!publicKey || !validRecipient || !validAmount || !validChain || loading}
          className={primaryBtn}
        >
          {!publicKey
            ? "Connect your wallet to continue"
            : loading
            ? "Getting quote…"
            : "Get quote"}
        </button>
      )}

      {error && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
          {error}
        </p>
      )}

      {quote && (
        <div className="space-y-4 border-t border-line pt-5">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Receiver gets</p>
            <p className="text-3xl font-semibold">
              {quote.receiverGets} {quote.asset.toUpperCase()}
            </p>
          </div>

          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">You pay</dt>
              <dd>{quote.solToPay.toFixed(5)} SOL</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Cost above market</dt>
              <dd>{quote.overheadPct.toFixed(2)}%</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Arrives in about</dt>
              <dd>{quote.timeEstimateSeconds}s</dd>
            </div>
          </dl>

          {!done && (
            <button onClick={pay} disabled={paying} className={primaryBtn}>
              {paying ? "Processing…" : "Pay"}
            </button>
          )}

          {status && !done && <p className="text-center text-sm text-muted">{status}</p>}

          {done && (
            <div className="space-y-2 rounded-xl bg-accent/15 p-4 text-center">
              <p className="text-lg font-semibold">Payment delivered ✓</p>
              {sig && (
                <a
                  className="text-sm text-muted underline"
                  href={`https://solscan.io/tx/${sig}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View on Solscan
                </a>
              )}
            </div>
          )}

          <p className="text-center text-xs text-muted">Price data by CoinGecko API</p>
        </div>
      )}
    </div>
  );
}