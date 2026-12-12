"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import {
  AddressLookupTableAccount,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import { Buffer } from "buffer";
import Segment from "./segment";
import NetworkSelect from "./NetworkSelect";
import AssetSelect from "./AssetSelect";
import { MAX_USD, MIN_USD } from "../../lib/config";
import { isEvmAddress, isSolAddress } from "../../lib/solana";

type Props = { to?: string; usd?: string; locked?: boolean };

type SolQuote = {
  solPriceUsd: number;
  solAmount: number;
  lamports: number;
};

type EvmQuote = {
  payAmount: number;
  receiverGets: number;
  overheadPct: number | null;
  timeEstimateSeconds: number;
  requestId: string;
  steps: Array<{
    depositAddress?: {
      address?: string;
      type?: string;
    };
    data?: {
      chainId?: number;
      value?: string;
      to?: string;
    };
  }>;
};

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

const primaryBtn =
  "w-full rounded-xl bg-accent p-4 font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-40";

function friendly(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("rejected") || m.includes("denied") || m.includes("cancel"))
    return "You cancelled the payment.";
  if (m.includes("insufficient") || m.includes("0x1"))
    return "Not enough SOL in your wallet for this payment plus the network fee.";
  return msg;
}

export default function PayLink({ to: t0 = "", usd: u0 = "", locked = false }: Props) {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const [to, setTo] = useState(t0);
  const [usd, setUsd] = useState(u0);
  const [payWith, setPayWith] = useState("solana");
  const [destinationNetwork, setDestinationNetwork] = useState(
    ""
  );
  const [destinationAsset, setDestinationAsset] = useState(
    ""
  );
  const [directPayAsset, setDirectPayAsset] = useState<"sol" | "usdc">("sol");
  const [quote, setQuote] = useState<SolQuote | null>(null);
  const [relayQuote, setRelayQuote] = useState<RelayQuote | null>(null);
  const [evmQuote, setEvmQuote] = useState<EvmQuote | null>(null);
  const [evmAsset, setEvmAsset] = useState("usdc");
  const [refundAddress, setRefundAddress] = useState("");
  const [gettingEvmQuote, setGettingEvmQuote] = useState(false);
  const [copiedDeposit, setCopiedDeposit] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [sig, setSig] = useState("");
  const [done, setDone] = useState(false);

  const validTo = isSolAddress(to);
  const validEvmTo = isEvmAddress(to);
  const addressKind = validTo ? "solana" : validEvmTo ? "evm" : "unknown";
  const amountNum = Number(usd);
  const validAmount = amountNum >= MIN_USD && amountNum <= MAX_USD;
  const badAmount = usd !== "" && !validAmount;
  const validRefundAddress = /^0x[a-fA-F0-9]{40}$/.test(refundAddress);
  const readyForDirectQuote =
    validEvmTo &&
    validAmount &&
    !!destinationNetwork &&
    !!destinationAsset &&
    (destinationNetwork === "base" || destinationNetwork === "arbitrum");

  const quoteButtonText = !validAmount
    ? "Enter an amount"
    : !destinationNetwork
      ? "Choose network"
      : !destinationAsset
        ? "Choose asset"
        : !publicKey
          ? "Connect wallet to quote"
          : quoting
            ? "Getting quote…"
            : "Get payment quote";

  function invalidateQuote() {
    setQuote(null);
    setRelayQuote(null);
    setEvmQuote(null);
    setQuoting(false);
    setCopiedDeposit(false);
    setError("");
    setStatus("");
    setDone(false);
  }

  async function getEvmQuote() {
    if (!validTo || !validAmount || !validRefundAddress) return;
    setGettingEvmQuote(true);
    setEvmQuote(null);
    setError("");

    try {
      const params = new URLSearchParams({
        to,
        refund: refundAddress,
        usd,
        receive: "sol",
        from: payWith,
        pay: evmAsset,
      });
      const res = await fetch(`/api/receive-quote?${params}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not get a payment quote");
      } else {
        setEvmQuote(data);
      }
    } catch {
      setError("Could not reach the payment quote service");
    } finally {
      setGettingEvmQuote(false);
    }
  }

  async function copyDepositAddress(address: string) {
    await navigator.clipboard.writeText(address);
    setCopiedDeposit(true);
  }

  async function getSolQuote() {
    if (!validTo || !validAmount) return;
    setQuoting(true);
    setError("");
    setQuote(null);
    try {
      const res = await fetch(`/api/sol-quote?usd=${amountNum}`);
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Could not get a price");
      else setQuote(data);
    } catch {
      setError("Could not reach the price service");
    } finally {
      setQuoting(false);
    }
  }

  async function getDirectRelayQuote() {
    if (
      !publicKey ||
      !validEvmTo ||
      !validAmount ||
      !destinationAsset ||
      (destinationNetwork !== "base" && destinationNetwork !== "arbitrum")
    ) {
      return;
    }

    setQuoting(true);
    setError("");
    setRelayQuote(null);
    try {
      const params = new URLSearchParams({
        user: publicKey.toBase58(),
        recipient: to,
        usd,
        chain: destinationNetwork,
        payAsset: directPayAsset,
        asset: destinationAsset,
      });
      const res = await fetch(`/api/quote?${params}`);
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Could not get a payment quote");
      else setRelayQuote(data);
    } catch {
      setError("Could not reach the payment quote service");
    } finally {
      setQuoting(false);
    }
  }

  // Fetch a CoinGecko-based price whenever the details change
  useEffect(() => {
    if (
      payWith !== "solana" ||
      !validTo ||
      !validAmount ||
      destinationNetwork !== "solana" ||
      destinationAsset !== "usdc"
    ) {
      return;
    }

    let cancelled = false;
    const t = setTimeout(async () => {
      if (!cancelled) setQuoting(true);
      try {
        const res = await fetch(`/api/sol-quote?usd=${amountNum}`);
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(data.error ?? "Could not get a price");
        else setQuote(data);
      } catch {
        if (!cancelled) setError("Could not reach the price service");
      }
      if (!cancelled) setQuoting(false);
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, usd, payWith, destinationNetwork, destinationAsset]);

  async function pay() {
    if (!publicKey || paying) return;
    if (!relayQuote && (!quote || destinationNetwork !== "solana")) return;

    setPaying(true);
    try {
      setError("");
      setStatus("Approve the payment in your wallet…");

      if (relayQuote) {
        const step = relayQuote.steps[0];
        const instructions = step.data.instructions.map(
          (instruction) =>
            new TransactionInstruction({
              programId: new PublicKey(instruction.programId),
              keys: instruction.keys.map((key) => ({
                pubkey: new PublicKey(key.pubkey),
                isSigner: key.isSigner,
                isWritable: key.isWritable,
              })),
              data: Buffer.from(instruction.data, "hex"),
            })
        );

        const tables = (
          await Promise.all(
            step.data.addressLookupTableAddresses.map(async (address) =>
              (await connection.getAddressLookupTable(new PublicKey(address))).value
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
        setStatus(`Sent. Delivering ${destinationAsset.toUpperCase()}…`);

        for (let i = 0; i < 40; i++) {
          await new Promise((resolve) => setTimeout(resolve, 3000));
          const statusResponse = await fetch(
            `/api/status?requestId=${relayQuote.requestId}`
          );
          const statusBody = await statusResponse.json();
          if (statusBody.status === "success") {
            setDone(true);
            setStatus("Delivered");
            break;
          }
          if (statusBody.status === "failure") {
            setError("The transfer failed. Check the Relay dashboard for refund status.");
            setStatus("");
            break;
          }
          setStatus(`Status: ${statusBody.status ?? "pending"}`);
        }
        setPaying(false);
        return;
      }

      if (!quote) return;
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
      const tx = new Transaction({
        feePayer: publicKey,
        blockhash,
        lastValidBlockHeight,
      }).add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: new PublicKey(to),
          lamports: quote.lamports,
        })
      );
      const signature = await sendTransaction(tx, connection);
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
      setStatus("");
    } catch (e: unknown) {
      setError(
        friendly(e instanceof Error ? e.message : "Payment failed")
      );
      setStatus("");
    }
    setPaying(false);
  }

  if (locked && (!validTo || !validAmount)) {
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
            <p className="mt-1 text-sm text-muted">The receiver gets this value in SOL</p>
          </div>
          <div className="rounded-2xl bg-surface2 p-4">
            <p className="text-xs uppercase tracking-wide text-muted">To (Solana wallet)</p>
            <p className="mt-1 break-all font-mono text-sm">{to}</p>
          </div>
          <p className="text-xs text-muted">
            Check that this address belongs to the person you mean to pay. Payments can&apos;t be reversed.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Wallet address
            </label>
            <input
              className="w-full rounded-xl border border-line bg-transparent p-3 font-mono text-sm outline-none placeholder:text-muted focus:border-accent"
              placeholder="Paste a wallet address"
              value={to}
              onChange={(e) => {
                invalidateQuote();
                const nextAddress = e.target.value.trim();
                setTo(nextAddress);
                if (isSolAddress(nextAddress)) {
                  setDestinationAsset("");
                  setDestinationNetwork("");
                  setPayWith("solana");
                } else if (isEvmAddress(nextAddress)) {
                  setDestinationAsset("");
                  setDestinationNetwork("");
                  setPayWith("solana");
                } else {
                  setDestinationNetwork("");
                  setDestinationAsset("");
                }
              }}
            />
            {to && addressKind === "unknown" && (
              <p className="text-xs text-red-500">
                Enter a valid Solana or 0x wallet address
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              They receive (USD value)
            </label>
            <div className="flex items-center gap-2">
              <span className="text-4xl font-semibold text-muted">$</span>
              <input
                className="w-full bg-transparent text-5xl font-semibold outline-none placeholder:text-muted/40"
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
            {badAmount && (
              <p className="text-xs text-red-500">
                Enter an amount between ${MIN_USD} and ${MAX_USD}
              </p>
            )}
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">
                Asset you want to send
              </label>
              <AssetSelect
                value={destinationAsset}
                onChange={(value) => {
                  invalidateQuote();
                  setDestinationAsset(value);
                }}
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">Network</label>
              <NetworkSelect
                value={destinationNetwork}
                allowedValues={
                  addressKind === "solana"
                    ? ["solana", "ethereum", "optimism", "polygon", "bnb", "avalanche", "linea"]
                    : addressKind === "evm"
                      ? ["base", "arbitrum", "ethereum", "optimism", "polygon", "bnb", "avalanche", "linea"]
                      : ["solana", "base", "arbitrum", "ethereum", "optimism", "polygon", "bnb", "avalanche", "linea"]
                }
                onChange={(value) => {
                  invalidateQuote();
                  setDestinationNetwork(value);
                  if (value === "solana") {
                    setPayWith("solana");
                  } else if (value === "base" || value === "arbitrum") {
                    setPayWith(value);
                  }
                }}
              />
            </div>

            {!locked && addressKind !== "unknown" && (
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-wide text-muted">
                  Pay with
                </label>
                <Segment
                  value={directPayAsset}
                  onChange={(value) => {
                    invalidateQuote();
                    setDirectPayAsset(value as "sol" | "usdc");
                  }}
                  options={[
                    { value: "sol", label: "SOL" },
                    { value: "usdc", label: "USDC" },
                  ]}
                />

                {addressKind === "evm" &&
                  (destinationNetwork === "base" ||
                    destinationNetwork === "arbitrum") && (
                    <>
                      {!relayQuote && (
                        <button
                          type="button"
                          onClick={getDirectRelayQuote}
                          disabled={
                            !readyForDirectQuote ||
                            !publicKey ||
                            quoting
                          }
                          className={primaryBtn}
                        >
                          {quoteButtonText}
                        </button>
                      )}

                      {relayQuote && (
                        <div className="space-y-3 rounded-2xl border border-line bg-surface2 p-4">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted">Receiver gets</span>
                            <strong>
                              {relayQuote.receiverGets}{" "}
                              {(relayQuote.asset || destinationAsset).toUpperCase()}
                            </strong>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-muted">You pay</span>
                            <strong>
                              {relayQuote.solToPay.toFixed(5)}{" "}
                              {directPayAsset.toUpperCase()}
                            </strong>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-muted">Arrives in</span>
                            <strong>about {relayQuote.timeEstimateSeconds}s</strong>
                          </div>
                          <button
                            type="button"
                            onClick={pay}
                            disabled={paying}
                            className={primaryBtn}
                          >
                            {paying ? "Confirming in wallet…" : "Confirm payment"}
                          </button>
                        </div>
                      )}
                    </>
                  )}
              </div>
            )}
          </div>
        </>
      )}

      {locked && (
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">Pay with</label>
          <Segment
            value={payWith}
            onChange={(value) => {
              invalidateQuote();
              setPayWith(value);
            }}
            options={[
              { value: "solana", label: "Solana" },
              { value: "base", label: "Base" },
              { value: "arbitrum", label: "Arbitrum" },
            ]}
          />
        </div>
      )}

      {payWith !== "solana" && validTo && validAmount && (
        <div className="space-y-4 border-t border-line pt-5">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Pay with
            </label>
            <Segment
              value={evmAsset}
              onChange={(value) => {
                invalidateQuote();
                setEvmAsset(value);
              }}
              options={[
                { value: "usdc", label: "USDC" },
              ]}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Refund address
            </label>
            <input
              className="w-full rounded-xl border border-line bg-transparent p-3 font-mono text-sm outline-none placeholder:text-muted focus:border-accent"
              placeholder="0x…"
              value={refundAddress}
              onChange={(e) => {
                invalidateQuote();
                setRefundAddress(e.target.value.trim());
              }}
            />
            {refundAddress && !validRefundAddress && (
              <p className="text-xs text-red-500">Enter a valid 0x address</p>
            )}
            <p className="text-xs text-muted">
              Use an address you control on {payWith === "base" ? "Base" : "Arbitrum"}.
              If the payment cannot be completed, Relay refunds here.
            </p>
          </div>

          {!evmQuote && (
            <button
              type="button"
              onClick={getEvmQuote}
              disabled={!validRefundAddress || gettingEvmQuote}
              className={primaryBtn}
            >
              {gettingEvmQuote ? "Preparing payment…" : "Get payment details"}
            </button>
          )}

          {evmQuote && (() => {
            const depositAddress = evmQuote.steps?.[0]?.depositAddress?.address;
            const depositStep = evmQuote.steps?.[0]?.data;
            if (!depositAddress) return null;

            return (
              <div className="space-y-4">
                <div className="rounded-2xl border border-line bg-surface2 p-4 text-center">
                  <p className="text-xs uppercase tracking-wide text-muted">
                    Send exactly
                  </p>
                  <p className="mt-1 text-2xl font-semibold">
                    {evmQuote.payAmount} {evmAsset.toUpperCase()}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    on {payWith === "base" ? "Base" : "Arbitrum"}
                  </p>
                </div>

                <div className="flex justify-center rounded-2xl bg-white p-4">
                  <QRCodeSVG
                    value={depositAddress}
                    size={190}
                    bgColor="#ffffff"
                    fgColor="#000000"
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-wide text-muted">
                    Deposit address
                  </p>
                  <p className="break-all rounded-xl bg-surface2 p-3 font-mono text-xs">
                    {depositAddress}
                  </p>
                  <button
                    type="button"
                    onClick={() => copyDepositAddress(depositAddress)}
                    className="w-full rounded-xl border border-line p-3 text-sm font-semibold"
                  >
                    {copiedDeposit ? "Copied ✓" : "Copy deposit address"}
                  </button>
                </div>

                {depositStep?.chainId && (
                  <p className="text-xs text-muted">
                    Network ID: {depositStep.chainId}
                  </p>
                )}
                <p className="text-xs text-muted">
                  Send only {evmAsset.toUpperCase()} on{" "}
                  {payWith === "base" ? "Base" : "Arbitrum"} to this strict,
                  single-use address.
                </p>
              </div>
            );
          })()}
        </div>
      )}

      {payWith === "solana" && validTo && validAmount && (
        <div className="space-y-4 border-t border-line pt-5">
          {quoting && <p className="text-sm text-muted">Getting the latest SOL price…</p>}

          {!quote && !quoting && (
            <button
              type="button"
              onClick={getSolQuote}
              className={primaryBtn}
            >
              Get SOL quote
            </button>
          )}

          {quote && (
            <>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted">You pay</p>
                <p className="text-3xl font-semibold">{quote.solAmount.toFixed(5)} SOL</p>
              </div>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Price used</dt>
                  <dd>1 SOL = ${quote.solPriceUsd.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Network fee</dt>
                  <dd>about 0.000005 SOL</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Arrives in</dt>
                  <dd>a few seconds</dd>
                </div>
              </dl>

              {!done && (
                <button onClick={pay} disabled={!publicKey || paying} className={primaryBtn}>
                  {!publicKey
                    ? "Connect your wallet to pay"
                    : paying
                    ? "Processing…"
                    : "Confirm payment"}
                </button>
              )}

              {status && !done && (
                <p className="text-center text-sm text-muted">{status}</p>
              )}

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
            </>
          )}
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}