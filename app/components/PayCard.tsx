"use client";
import { useEffect, useState } from "react";
import { Buffer } from "buffer";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import {
  SystemProgram,
  Transaction,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  AddressLookupTableAccount,
} from "@solana/web3.js";
import Segment from "./segment";
import NetworkSelect from "./NetworkSelect";
import AssetSelect from "./AssetSelect";
import CoinGeckoCredit from "./CoinGeckoCredit";
import { ACTIVE_CHAINS, chainLabel } from "../../lib/chains";
import { MAX_USD, MIN_USD } from "../../lib/config";
import { isEvmAddress, isSolAddress } from "../../lib/solana";
import {
  currencySymbol,
  inputAmountFromUsd,
  usdAmountFromInput,
} from "../../lib/currency";
import { useCurrencyRate } from "../hooks/useCurrencyRate";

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
  asset: a0 = "",
  locked = false,
}: Props) {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const [recipient, setRecipient] = useState(r0);
  const [usd, setUsd] = useState(u0);
  const [chain, setChain] = useState(ACTIVE_CHAINS.includes(c0) ? c0 : "");
  const [asset, setAsset] = useState(a0 === "eth" ? "eth" : a0 === "usdc" ? "usdc" : "");
  const [payAsset, setPayAsset] = useState<"sol" | "usdc">("sol");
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
    amountToPay: number;
    payAsset: "sol" | "usdc";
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
  const [currency, setCurrency] = useState("usd");
  const [amountInputOverride, setAmountInputOverride] = useState<string | null>(null);
  const exchangeRate = useCurrencyRate(currency);
  const amountInput = amountInputOverride ?? inputAmountFromUsd(usd, exchangeRate);

  const validRecipient = isSolAddress(recipient) || isEvmAddress(recipient);
  const addressKind = isSolAddress(recipient)
    ? "solana"
    : isEvmAddress(recipient)
      ? "evm"
      : "unknown";
  const validAmount =
    exchangeRate !== null && Number(usd) >= MIN_USD && Number(usd) <= MAX_USD;
  const validAsset =
    addressKind === "solana"
      ? asset === "sol"
      : asset === "eth" || asset === "usdc";
  const overMax = exchangeRate !== null && Number(usd) > MAX_USD;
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
    if (addressKind === "solana") {
      const res = await fetch(`/api/sol-quote?usd=${usd}`);
      const data = await res.json();
      setLoading(false);
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }
      setAsset("sol");
      setChain("solana");
      setQuote({
        asset: "sol",
        receiverGets: data.solAmount,
        amountToPay: data.solAmount,
        payAsset: "sol",
        overheadPct: 0,
        timeEstimateSeconds: 1,
        requestId: "",
        steps: [],
      });
      return;
    }

    const params = new URLSearchParams({
      user: publicKey.toBase58(),
      recipient,
      usd,
      chain,
      asset,
      payAsset,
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
      if (addressKind === "solana") {
        const { blockhash, lastValidBlockHeight } =
          await connection.getLatestBlockhash();
        const transaction = new Transaction({
          feePayer: publicKey,
          blockhash,
          lastValidBlockHeight,
        }).add(
          SystemProgram.transfer({
            fromPubkey: publicKey,
            toPubkey: new PublicKey(recipient),
            lamports: Math.ceil(quote.amountToPay * 1e9),
          })
        );
        const signature = await sendTransaction(transaction, connection);
        setSig(signature);
        setStatus("Confirming on Solana…");
        const confirmation = await connection.confirmTransaction(
          { signature, blockhash, lastValidBlockHeight },
          "confirmed"
        );
        if (confirmation.value.err) {
          throw new Error("The Solana network rejected the transaction");
        }
        setDone(true);
        setStatus("Delivered");
        setPaying(false);
        return;
      }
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
              placeholder="Paste wallet address"
              value={recipient}
              onChange={(e) => {
                invalidateQuote();
                const nextRecipient = e.target.value.trim();
                setRecipient(nextRecipient);
                setAsset("");
                setChain("");
                setPayAsset(isSolAddress(nextRecipient) ? "sol" : "usdc");
              }}
            />
            {recipient && !validRecipient && (
              <p className="text-xs text-red-500">
                Enter a valid Solana or 0x wallet address
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              They receive ({currency.toUpperCase()} value)
            </label>
            <div className="flex items-center gap-2">
              <span className="text-4xl font-semibold text-muted">
                {currencySymbol(currency)}
              </span>
              <input
                className="w-full bg-transparent text-5xl font-semibold outline-none"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                placeholder="0"
                value={amountInput}
                disabled={exchangeRate === null}
                onChange={(e) => {
                  invalidateQuote();
                  const value = e.target.value;
                  setAmountInputOverride(value);
                  setUsd(usdAmountFromInput(value, exchangeRate));
                }}
                onBlur={() => setAmountInputOverride(null)}
              />
            </div>
            {overMax && (
              <p className="text-xs text-red-500">
                Maximum payment is ${MAX_USD}
              </p>
            )}
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted">
                {currency === "usd"
                  ? usd === "" ? "Enter an amount in USD" : "Quote uses USD value"
                  : usd === ""
                    ? "Enter an amount to see its USD equivalent"
                    : exchangeRate === null
                    ? "Loading exchange rate…"
                    : `Estimated USD equivalent: $${Number(usd).toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
              </p>
              <select
                value={currency}
                onChange={(event) => {
                  setAmountInputOverride(null);
                  setCurrency(event.target.value);
                }}
                className="rounded-xl border border-line bg-surface p-2 text-sm outline-none"
                aria-label="Local currency"
              >
                <option value="usd">USD</option>
                <option value="eur">EUR</option>
                <option value="gbp">GBP</option>
                <option value="ngn">NGN</option>
              </select>
            </div>
            {currency !== "usd" && Number(usd) > 0 && exchangeRate !== null && (
              <CoinGeckoCredit />
            )}
          </div>

          {addressKind !== "unknown" && (
            <div className="space-y-4">
              {addressKind === "evm" ? (
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-wide text-muted">
                    Destination network
                  </label>
                  <NetworkSelect
                    value={chain}
                    allowedValues={[
                      "base",
                      "arbitrum",
                      "ethereum",
                      "optimism",
                      "polygon",
                      "bnb",
                      "avalanche",
                      "linea",
                    ]}
                    onChange={(value) => {
                      invalidateQuote();
                      setChain(value);
                    }}
                  />
                </div>
              ) : (
                <div className="rounded-xl bg-surface2 p-3 text-sm text-muted">
                  Destination network: Solana
                </div>
              )}

              {addressKind === "evm" && (
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-wide text-muted">
                    Asset you want to send
                  </label>
                  <AssetSelect
                    value={asset}
                    onChange={(value) => {
                      invalidateQuote();
                      setAsset(value);
                    }}
                  />
                </div>
              )}

              {addressKind === "evm" ? (
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-wide text-muted">
                    Pay with
                  </label>
                  <Segment
                    value={payAsset}
                    onChange={(value) => {
                      invalidateQuote();
                      setPayAsset(value as "sol" | "usdc");
                    }}
                    options={[
                      { value: "sol", label: "SOL" },
                      { value: "usdc", label: "USDC" },
                    ]}
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-wide text-muted">
                    Pay with
                  </label>
                  <Segment
                    value="sol"
                    onChange={() => {}}
                    options={[{ value: "sol", label: "SOL" }]}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}

      {!quote && (
        <button
          onClick={getQuote}
          disabled={
            !publicKey ||
            !validRecipient ||
            !validAmount ||
            !validChain ||
            !validAsset ||
            loading
          }
          className={primaryBtn}
        >
          {!publicKey
            ? "Connect your wallet to continue"
            : !validAmount
            ? "Enter an amount"
            : !validAsset
            ? "Choose asset"
            : !validChain
            ? "Choose network"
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
              <dd>
                {quote.amountToPay.toFixed(quote.payAsset === "usdc" ? 6 : 5)}{" "}
                {quote.payAsset.toUpperCase()}
              </dd>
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

          {currency === "usd" && <CoinGeckoCredit />}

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

        </div>
      )}
    </div>
  );
}
