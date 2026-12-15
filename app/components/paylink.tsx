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
import { PAY_FROM_OPTIONS } from "../../lib/chains";
import { MAX_USD, MIN_USD } from "../../lib/config";
import { isEvmAddress, isSolAddress } from "../../lib/solana";
import CoinGeckoCredit from "./CoinGeckoCredit";
import {
  FIAT_CURRENCIES,
  currencySymbol,
  inputAmountFromUsd,
  usdAmountFromInput,
} from "../../lib/currency";
import { useCurrencyRate } from "../hooks/useCurrencyRate";

type Props = {
  to?: string;
  usd?: string;
  requestAmount?: string;
  requestCurrency?: string;
  locked?: boolean;
  receiveAsset?: string;
  description?: string;
};

type SolQuote = {
  solPriceUsd: number;
  solAmount: number;
  lamports: number;
  receive?: "sol" | "usdc";
  usdcAmount?: number;
  solToPay?: number;
  steps?: Array<{
    data?: {
      instructions?: Array<{
        programId: string;
        keys: Array<{
          pubkey: string;
          isSigner: boolean;
          isWritable: boolean;
        }>;
        data: string;
      }>;
      addressLookupTableAddresses?: string[];
    };
  }>;
};

type EvmQuote = {
  symbol: string;
  payAmount: number;
  manualAmount: string;
  receive?: "sol" | "usdc";
  receiverAmount?: number;
  receiverSol: number;
  overheadPct: number | null;
  timeEstimateSeconds: number;
  depositAddress: string;
  tx: { to: string; data: string; value: string; chainId: number };
};

type Eip1193 = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

const primaryBtn =
  "w-full rounded-xl bg-accent p-4 font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-40";
const smallBtn =
  "flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium transition hover:bg-surface2";

function getEthereum(): Eip1193 | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { ethereum?: Eip1193 }).ethereum;
}

function friendly(error: unknown) {
  const code = (error as { code?: number })?.code;
  const message =
    error instanceof Error
      ? error.message
      : (error as { message?: string })?.message ?? "Payment failed";
  const normalized = message.toLowerCase();

  if (
    code === 4001 ||
    normalized.includes("reject") ||
    normalized.includes("denied") ||
    normalized.includes("cancel")
  ) {
    return "You cancelled the payment. No funds were sent.";
  }
  if (normalized.includes("insufficient")) {
    return "Not enough balance for this payment and the network fee.";
  }
  return message;
}

export default function PayLink({
  to: toInitial = "",
  usd: usdInitial = "",
  requestAmount = "",
  requestCurrency = "usd",
  locked = false,
  receiveAsset: receiveAssetInitial = "sol",
  description = "",
}: Props) {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();

  const [to, setTo] = useState(toInitial);
  const [usd, setUsd] = useState(usdInitial);
  const [receiveAsset] = useState(
    receiveAssetInitial === "usdc" ? "usdc" : "sol"
  );
  const [payWith, setPayWith] = useState("");
  const [evmAsset, setEvmAsset] = useState("eth");
  const [mode, setMode] = useState("wallet");
  const [refund, setRefund] = useState("");
  const [evmAccount, setEvmAccount] = useState(() =>
    typeof window === "undefined"
      ? ""
      : localStorage.getItem("crosspayEvmAccount") ?? ""
  );

  useEffect(() => {
    function syncEvmAccount() {
      setEvmAccount(localStorage.getItem("crosspayEvmAccount") ?? "");
    }
    window.addEventListener("crosspay:evm-account", syncEvmAccount);
    window.addEventListener("storage", syncEvmAccount);
    return () => {
      window.removeEventListener("crosspay:evm-account", syncEvmAccount);
      window.removeEventListener("storage", syncEvmAccount);
    };
  }, []);

  const initialCurrency = FIAT_CURRENCIES.includes(
    requestCurrency as (typeof FIAT_CURRENCIES)[number]
  )
    ? requestCurrency
    : "usd";
  const [currency, setCurrency] = useState(initialCurrency);
  const [amountInputOverride, setAmountInputOverride] = useState<string | null>(null);
  const exchangeRate = useCurrencyRate(currency);
  const amountInput = amountInputOverride ?? inputAmountFromUsd(usd, exchangeRate);

  const [solQuote, setSolQuote] = useState<SolQuote | null>(null);
  const [evmQuote, setEvmQuote] = useState<EvmQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [watching, setWatching] = useState(false);
  const [delivery, setDelivery] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [txLink, setTxLink] = useState("");
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState("");

  const validTo = isSolAddress(to) || isEvmAddress(to);
  const validSolTo = isSolAddress(to);
  const amountLocked = locked && usdInitial !== "";
  const amountNum = Number(usd);
  const validAmount = amountNum >= MIN_USD && amountNum <= MAX_USD && (amountLocked || exchangeRate !== null);
  const badAmount = usd !== "" && !validAmount;
  const validRefund = /^0x[a-fA-F0-9]{40}$/.test(refund);
  const networkName = payWith === "base" ? "Base" : "Arbitrum";
  const isEvm = payWith === "base" || payWith === "arbitrum";

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setSolQuote(null);
    setEvmQuote(null);
    setError("");
    setStatus("");
    setDone(false);
    setWatching(false);
    setDelivery("");

    if (!payWith || !validTo || !validAmount) return;
    if (payWith === "solana" && !validSolTo) return;
    // Relay needs the payer's Solana address to build a same-chain USDC quote.
    // Wait for wallet connection instead of making a request that must fail.
    if (payWith === "solana" && receiveAsset === "usdc" && !publicKey) return;
    if (isEvm && mode === "manual" && !validRefund) return;
    if (isEvm && mode === "wallet" && !evmAccount) return;

    let cancelled = false;
    setQuoting(true);
    const timeout = setTimeout(async () => {
      try {
        const url = isEvm
          ? `/api/receive-quote?${new URLSearchParams({
              to,
              usd: String(amountNum),
              from: payWith,
              pay: evmAsset,
              receive: receiveAsset,
              refund: mode === "wallet" ? evmAccount : refund,
            })}`
          : `/api/sol-quote?${new URLSearchParams({
              usd: String(amountNum),
              receive: receiveAsset,
              user: publicKey?.toBase58() ?? "",
              recipient: to,
            })}`;
        const response = await fetch(url);
        const data = await response.json();
        if (cancelled) return;
        if (!response.ok) {
          setError(data.error ?? "Could not get a quote");
        } else if (isEvm) {
          setEvmQuote(data as EvmQuote);
          if (mode === "manual") setWatching(true);
        } else {
          setSolQuote(data as SolQuote);
        }
      } catch {
        if (!cancelled) setError("Could not reach the quote service");
      }
      if (!cancelled) setQuoting(false);
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      setQuoting(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    to,
    usd,
    payWith,
    evmAsset,
    mode,
    refund,
    evmAccount,
    receiveAsset,
    publicKey,
  ]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!watching || !evmQuote) return;
    const depositAddress = evmQuote.depositAddress;
    let stopped = false;

    async function poll() {
      try {
        const response = await fetch(
          `/api/deposit-status?address=${depositAddress}`
        );
        const body = await response.json();
        if (stopped) return;

        if (body.status === "success") {
          setDone(true);
          setStatus("");
          setWatching(false);
          if (body.outTxHash) {
            setTxLink(`https://solscan.io/tx/${body.outTxHash}`);
          }
        } else if (["failure", "refunded", "refund"].includes(body.status)) {
          setError(
            "The payment could not be completed. Funds already sent are refunded to the refund address."
          );
          setStatus("");
          setWatching(false);
        } else {
          setDelivery(body.status ?? "waiting");
        }
      } catch {
        // Keep polling.
      }
    }

    void poll();
    const interval = setInterval(() => void poll(), 4000);
    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, [watching, evmQuote]);

  async function copyText(value: string, label: string) {
    await navigator.clipboard.writeText(value);
    setCopied(label);
    setTimeout(() => setCopied(""), 1500);
  }

  async function paySolana() {
    if (!publicKey || !solQuote || paying) return;
    setPaying(true);
    try {
      setError("");
      setStatus("Approve the payment in your wallet…");
      if (solQuote.receive === "usdc") {
        const step = solQuote.steps?.[0];
        if (!step?.data?.instructions?.length) {
          throw new Error(
            "The USDC quote is missing payment instructions. Please get a new quote."
          );
        }
        const instructions = (step.data?.instructions ?? []).map(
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
            (step.data?.addressLookupTableAddresses ?? []).map(async (address) =>
              (await connection.getAddressLookupTable(new PublicKey(address))).value
            )
          )
        ).filter(Boolean) as AddressLookupTableAccount[];
        const { blockhash, lastValidBlockHeight } =
          await connection.getLatestBlockhash();
        const message = new TransactionMessage({
          payerKey: publicKey,
          recentBlockhash: blockhash,
          instructions,
        }).compileToV0Message(tables);
        const tx = new VersionedTransaction(message);
        const signature = await sendTransaction(tx, connection);
        setStatus("Confirming the USDC payment on Solana…");
        const confirmation = await connection.confirmTransaction(
          { signature, blockhash, lastValidBlockHeight },
          "confirmed"
        );
        if (confirmation.value.err) {
          throw new Error("The USDC payment failed to confirm on Solana.");
        }
        setTxLink(`https://solscan.io/tx/${signature}`);
        setDone(true);
        setStatus("");
        return;
      }
      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash();
      const transaction = new Transaction({
        feePayer: publicKey,
        blockhash,
        lastValidBlockHeight,
      }).add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: new PublicKey(to),
          lamports: solQuote.lamports,
        })
      );
      const signature = await sendTransaction(transaction, connection);
      setTxLink(`https://solscan.io/tx/${signature}`);
      setStatus("Confirming on Solana…");
      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        "confirmed"
      );
      setDone(true);
      setStatus("");
    } catch (paymentError) {
      setError(friendly(paymentError));
      setStatus("");
    } finally {
      setPaying(false);
    }
  }

  async function connectEvmWallet() {
    const ethereum = getEthereum();
    if (!ethereum) {
      setError(
        "No EVM wallet found. Install MetaMask or turn on an Ethereum wallet."
      );
      return;
    }

    try {
      const accounts = (await ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];
      if (!accounts[0] || !/^0x[a-fA-F0-9]{40}$/.test(accounts[0])) {
        setError("Could not read an EVM wallet address.");
        return;
      }
      setEvmAccount(accounts[0]);
      localStorage.setItem("crosspayEvmAccount", accounts[0]);
      window.dispatchEvent(new Event("crosspay:evm-account"));
      setError("");
    } catch (connectionError) {
      setError(friendly(connectionError));
    }
  }

  async function payEvmWallet() {
    if (!evmQuote || paying) return;
    const ethereum = getEthereum();
    if (!ethereum) {
      setError(
        "No EVM wallet found. Install MetaMask or turn on an Ethereum wallet, or choose Send manually."
      );
      return;
    }
    if (
      evmAsset === "usdc" &&
      (!evmQuote.tx.data || evmQuote.tx.data === "0x")
    ) {
      setError("This USDC quote requires Manual payment.");
      return;
    }

    setPaying(true);
    try {
      setError("");
      setStatus("Approve the payment in your wallet…");
      const accounts = (await ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];
      const chainHex = `0x${evmQuote.tx.chainId.toString(16)}`;
      try {
        await ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: chainHex }],
        });
      } catch (chainError) {
        if ((chainError as { code?: number })?.code === 4902) {
          throw new Error(`Add the ${networkName} network to your wallet.`);
        }
        throw chainError;
      }
      await ethereum.request({
        method: "eth_sendTransaction",
        params: [
          {
            from: accounts[0],
            to: evmQuote.tx.to,
            data: evmQuote.tx.data,
            value: `0x${BigInt(evmQuote.tx.value).toString(16)}`,
          },
        ],
      });
      setStatus("Sent. Delivering SOL…");
      setWatching(true);
    } catch (paymentError) {
      setError(friendly(paymentError));
      setStatus("");
    } finally {
      setPaying(false);
    }
  }

  if (locked && (!validTo || (amountLocked && !validAmount))) {
    return (
      <div className="rounded-3xl border border-line bg-surface p-6 text-center">
        <p className="font-semibold">This payment link isn&apos;t valid</p>
        <p className="mt-1 text-sm text-muted">
          Ask the receiver to send you a new one.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
      {!locked ? (
        <>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Wallet address
            </label>
            <input
              className="w-full rounded-xl border border-line bg-transparent p-3 font-mono text-sm outline-none placeholder:text-muted"
              placeholder="Paste a wallet address"
              value={to}
              onChange={(event) => setTo(event.target.value.trim())}
            />
            {to && !validTo && (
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
                onChange={(event) => {
                  const value = event.target.value;
                  setAmountInputOverride(value);
                  setUsd(usdAmountFromInput(value, exchangeRate));
                }}
                onBlur={() => setAmountInputOverride(null)}
              />
            </div>

            {badAmount && (
              <p className="text-xs text-red-500">
                Enter an amount within the allowed range
              </p>
            )}
          </div>
        </>
      ) : null}

      {locked && amountLocked && (
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wide text-muted">
            Amount to pay
          </p>
          <p className="text-5xl font-semibold tracking-tight">
            {currencySymbol(currency)}{" "}
            {currency === requestCurrency && requestAmount
              ? requestAmount
              : amountInput || (exchangeRate === null ? "Loading rate…" : usd)}
          </p>
          {requestAmount && currency !== requestCurrency && (
            <p className="text-sm text-muted">
              Receiver requested {requestCurrency.toUpperCase()} {requestAmount} (about ${usd} USD at request time)
            </p>
          )}
          {requestCurrency !== "usd" && currency === requestCurrency && (
            <p className="text-sm text-muted">About ${usd} USD at request time</p>
          )}
          <p className="text-sm text-muted">
            Receiver gets {receiveAsset.toUpperCase()}
          </p>
        </div>
      )}

      {locked && description && (
        <div className="rounded-xl bg-surface2 p-3">
          <p className="text-xs uppercase tracking-wide text-muted">For</p>
          <p className="mt-1 text-sm">{description}</p>
        </div>
      )}

      {locked && !amountLocked && (
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            You pay ({currency.toUpperCase()})
          </label>
          <div className="flex items-center gap-2">
            <span className="text-4xl font-semibold text-muted">
              {currencySymbol(currency)}
            </span>
            <input
              className="w-full bg-transparent text-5xl font-semibold outline-none"
              type="number"
              inputMode="decimal"
              min="1"
              max="100"
              step="any"
              placeholder="0"
              value={amountInput}
              disabled={exchangeRate === null}
              onChange={(event) => {
                const value = event.target.value;
                setAmountInputOverride(value);
                setUsd(usdAmountFromInput(value, exchangeRate));
              }}
              onBlur={() => setAmountInputOverride(null)}
            />
          </div>
          {badAmount && (
            <p className="text-xs text-red-500">
              Enter an amount within the allowed range
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {currency === "usd"
            ? usd === "" ? "Enter an amount in USD" : "Quote uses USD value"
            : amountNum === 0
              ? "Enter an amount to see its USD equivalent"
              : exchangeRate === null
              ? "Loading exchange rate…"
              : `Estimated USD equivalent: $${amountNum.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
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
      {!solQuote &&
        !evmQuote &&
        currency !== "usd" &&
        amountNum > 0 &&
        exchangeRate !== null && <CoinGeckoCredit />}

      <div className="space-y-2">
        <label className="text-xs uppercase tracking-wide text-muted">
          Pay from
        </label>
        <NetworkSelect
          value={payWith}
          onChange={setPayWith}
          options={PAY_FROM_OPTIONS}
          placeholder="Choose a network"
        />
      </div>

      {isEvm && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Pay with
            </label>
            <Segment
              value={evmAsset}
              onChange={setEvmAsset}
              options={[
                { value: "eth", label: "ETH" },
                { value: "usdc", label: "USDC" },
              ]}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Method
            </label>
            <Segment
              value={mode}
              onChange={setMode}
              options={[
                { value: "wallet", label: "Wallet" },
                { value: "manual", label: "Manual" },
              ]}
            />
          </div>
        </div>
      )}

      {isEvm && mode === "wallet" && !evmAccount && (
        <button onClick={connectEvmWallet} className={primaryBtn}>
          Connect EVM wallet
        </button>
      )}

      {isEvm && mode === "manual" && (
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Your refund address
          </label>
          <input
            className="w-full rounded-xl border border-line bg-transparent p-3 font-mono text-sm outline-none"
            placeholder="0x… on the same network"
            value={refund}
            onChange={(event) => setRefund(event.target.value.trim())}
          />
          {refund && !validRefund && (
            <p className="text-xs text-red-500">
              That isn&apos;t a valid 0x address
            </p>
          )}
          <p className="text-xs text-muted">
            If something goes wrong, funds are returned here minus a small network fee.
            Use a wallet you control, not an exchange deposit address.
          </p>
        </div>
      )}

      {quoting && (
        <p className="text-sm text-muted">Getting the latest quote…</p>
      )}

      {payWith === "solana" && receiveAsset === "usdc" && !publicKey && (
        <p className="text-sm text-muted">
          Connect your Solana wallet to get a USDC quote.
        </p>
      )}

      {!isEvm && solQuote && (
        <div className="space-y-4 border-t border-line pt-5">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">You pay</p>
            <p className="text-3xl font-semibold">
              {receiveAsset === "usdc"
                ? `${solQuote.solToPay?.toFixed(5) ?? solQuote.solAmount.toFixed(5)} SOL`
                : `${solQuote.solAmount.toFixed(5)} SOL`}
            </p>
            {receiveAsset === "usdc" && (
              <p className="mt-1 text-sm text-muted">
                Receiver gets {solQuote.usdcAmount?.toFixed(2) ?? "0.00"} USDC
              </p>
            )}
          </div>
          {!done && (
            <button
              onClick={paySolana}
              disabled={!publicKey || paying}
              className={primaryBtn}
            >
              {!publicKey
                ? "Connect your wallet to pay"
                : paying
                  ? "Processing…"
                  : "Pay"}
            </button>
          )}
          <CoinGeckoCredit />
        </div>
      )}

      {isEvm && evmQuote && (
        <div className="space-y-4 border-t border-line pt-5">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Receiver gets</dt>
              <dd>
                {(evmQuote.receiverAmount ?? evmQuote.receiverSol).toFixed(
                  evmQuote.receive === "usdc" ? 2 : 6
                )}{" "}
                {(evmQuote.receive ?? "sol").toUpperCase()}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">You pay</dt>
              <dd>
                {evmQuote.payAmount.toFixed(6)} {evmQuote.symbol} on {networkName}
              </dd>
            </div>
            {evmQuote.overheadPct !== null && (
              <div className="flex justify-between">
                <dt className="text-muted">Cost above market</dt>
                <dd>{evmQuote.overheadPct.toFixed(2)}%</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">Arrives in about</dt>
              <dd>{evmQuote.timeEstimateSeconds}s</dd>
            </div>
          </dl>
          <CoinGeckoCredit />

          {mode === "wallet" && !done && (
            <button
              onClick={payEvmWallet}
              disabled={paying || watching}
              className={primaryBtn}
            >
              {paying
                ? "Processing…"
                : watching
                  ? "Delivering…"
                  : "Pay with wallet"}
            </button>
          )}

          {mode === "manual" && !done && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-2xl bg-surface2 p-4">
                <p className="text-xs uppercase tracking-wide text-muted">
                  Send exactly this
                </p>
                <p className="text-2xl font-semibold">
                  {evmQuote.manualAmount} {evmQuote.symbol}
                </p>
                <p className="text-sm text-muted">
                  on {networkName}, to this address
                </p>
                <p className="break-all font-mono text-sm">
                  {evmQuote.depositAddress}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => copyText(evmQuote.depositAddress, "address")}
                    className={smallBtn}
                  >
                    {copied === "address" ? "Copied ✓" : "Copy address"}
                  </button>
                  <button
                    onClick={() => copyText(evmQuote.manualAmount, "amount")}
                    className={smallBtn}
                  >
                    {copied === "amount" ? "Copied ✓" : "Copy amount"}
                  </button>
                </div>
              </div>
              <div className="flex justify-center rounded-2xl bg-white p-4">
                <QRCodeSVG
                  value={evmQuote.depositAddress}
                  size={160}
                  bgColor="#ffffff"
                  fgColor="#000000"
                />
              </div>
              <ul className="space-y-1 text-xs text-muted">
                <li>
                  • Send only {evmQuote.symbol} on {networkName}. Other assets or
                  networks may be refunded or lost.
                </li>
                <li>• Send at least this amount.</li>
                <li>• This address is for this payment only.</li>
              </ul>
            </div>
          )}

          {watching && !done && (
            <p className="text-center text-sm text-muted">
              {mode === "manual" ? "Waiting for your deposit…" : "Delivering SOL…"}
              {delivery && delivery !== "waiting" ? ` (${delivery})` : ""}
            </p>
          )}
        </div>
      )}

      {status && !done && (
        <p className="text-center text-sm text-muted">{status}</p>
      )}

      {done && (
        <div className="space-y-2 rounded-xl bg-accent/15 p-4 text-center">
          <p className="text-lg font-semibold">Payment delivered ✓</p>
          {txLink && (
            <a
              className="text-sm text-muted underline"
              href={txLink}
              target="_blank"
              rel="noreferrer"
            >
              View on Solscan
            </a>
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
