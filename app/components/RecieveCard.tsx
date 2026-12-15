"use client";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Segment from "./segment";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  ENABLE_EVM_RECEIVE,
  MAX_USD,
  MIN_USD,
} from "../../lib/config";
import { isSolAddress } from "../../lib/solana";
import { currencySymbol, inputAmountFromUsd, usdAmountFromInput } from "../../lib/currency";
import { useCurrencyRate } from "../hooks/useCurrencyRate";
import CoinGeckoCredit from "./CoinGeckoCredit";

const NETWORKS = [
  { value: "solana", label: "Solana" },
  { value: "base", label: "Base" },
  { value: "arbitrum", label: "Arbitrum" },
];

export default function ReceiveCard() {
  const { publicKey, connected } = useWallet();
  const [address, setAddress] = useState("");
  const [addressMode, setAddressMode] = useState("connected");
  const [net, setNet] = useState("solana");
  const [asset, setAsset] = useState("usdc");
  const [amountMode, setAmountMode] = useState("fixed");
  const [usd, setUsd] = useState("");
  const [receiveAsset, setReceiveAsset] = useState("sol");
  const [description, setDescription] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [currency, setCurrency] = useState("usd");
  const [amountInputOverride, setAmountInputOverride] = useState<string | null>(null);
  const exchangeRate = useCurrencyRate(currency);
  const amountInput = amountInputOverride ?? inputAmountFromUsd(usd, exchangeRate);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  const isEvm = ENABLE_EVM_RECEIVE && net !== "solana";
  const netLabel = NETWORKS.find((n) => n.value === net)?.label ?? net;
  const receivingAddress =
    addressMode === "connected" && connected && publicKey
      ? publicKey.toBase58()
      : address;
  const validAddress = isEvm
    ? /^0x[a-fA-F0-9]{40}$/.test(address)
    : isSolAddress(receivingAddress);
  const amount = Number(usd);
  const fixed = amountMode === "fixed";
  const validAmount =
    !fixed || (exchangeRate !== null && amount >= MIN_USD && amount <= MAX_USD);
  const badAmount =
    fixed && usd !== "" && !(amount >= MIN_USD && amount <= MAX_USD);
  const canCreate = validAddress && validAmount && (!fixed || usd !== "");
  const walletReady = validAddress;
  const createButtonText =
    !validAddress
      ? addressMode === "custom"
        ? "Enter a wallet address"
        : connected
          ? "Connect or enter a wallet"
          : "Enter a wallet address"
      : fixed && usd === ""
        ? "Enter an amount"
        : fixed && !validAmount
          ? "Enter an amount within the allowed range"
          : "Create payment link";

  function create() {
    const params = new URLSearchParams({
      to: receivingAddress,
      net: isEvm ? net : "solana",
      receive: receiveAsset,
    });
    if (description.trim()) params.set("description", description.trim());
    if (fixed) {
      params.set("amount", usd);
      params.set("requestCurrency", currency);
      params.set("requestAmount", String(Number(amountInput)));
    }
    if (isEvm) params.set("asset", asset);
    setLink(`${window.location.origin}/pay?${params}`);
    setCopied(false);
  }

  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }

  return (
    <>
      <div className="min-w-0 space-y-5 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        {ENABLE_EVM_RECEIVE ? (
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">Get paid on</label>
            <Segment value={net} onChange={setNet} options={NETWORKS} />
          </div>
        ) : null}

        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Your wallet address
          </label>

          {!isEvm && connected && publicKey ? (
            <>
              {addressMode === "connected" ? (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-surface2 p-3">
                  <p className="font-mono text-sm">
                    {publicKey.toBase58().slice(0, 4)}…
                    {publicKey.toBase58().slice(-4)}
                    {" "}✓
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddressMode("custom")}
                    className="text-xs font-semibold underline"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    className="w-full rounded-xl border border-line bg-transparent p-3 font-mono text-sm outline-none placeholder:text-muted focus:border-accent"
                    placeholder="Paste a Solana address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value.trim())}
                  />
                  <button
                    type="button"
                    onClick={() => setAddressMode("connected")}
                    className="text-xs font-semibold text-muted underline"
                  >
                    Use connected wallet
                  </button>
                </div>
              )}
            </>
          ) : (
            <input
              className="w-full rounded-xl border border-line bg-transparent p-3 font-mono text-sm outline-none placeholder:text-muted focus:border-accent"
              placeholder={isEvm ? "0x…" : "Paste a Solana address"}
              value={address}
              onChange={(e) => setAddress(e.target.value.trim())}
            />
          )}

          {addressMode === "custom" && address && !validAddress && (
            <p className="text-xs text-red-500">
              That isn&apos;t a valid {isEvm ? "0x" : "Solana"} address
            </p>
          )}
          {walletReady && (
            <p className="flex items-center gap-2 text-xs text-muted">
              <span className="h-2 w-2 rounded-full bg-accent" />
              Wallet ready
            </p>
          )}
        </div>

        {isEvm && (
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              You receive
            </label>
            <Segment
              value={asset}
              onChange={setAsset}
              options={[
                { value: "usdc", label: "USDC" },
                { value: "eth", label: "ETH" },
              ]}
            />
          </div>
        )}

        {walletReady && !isEvm && (
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              You receive
            </label>
            <Segment
              value={receiveAsset}
              onChange={setReceiveAsset}
              options={[
                { value: "sol", label: "SOL" },
                { value: "usdc", label: "USDC" },
              ]}
            />
          </div>
        )}

        {walletReady && (
          <>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">Amount</label>
              <Segment
                value={amountMode}
                onChange={setAmountMode}
                options={[
                  { value: "fixed", label: "Set amount" },
                  { value: "open", label: "Sender’s choice" },
                ]}
              />
            </div>

            <button
              type="button"
              onClick={() => setDescriptionOpen((open) => !open)}
              className="flex w-full items-center justify-between text-left"
              aria-expanded={descriptionOpen}
            >
              <span className="text-xs uppercase tracking-wide text-muted">
                Description <span className="normal-case">(optional)</span>
              </span>
              <span className="text-sm text-muted">{descriptionOpen ? "−" : "+"}</span>
            </button>

            {descriptionOpen && (
              <input
                className="w-full rounded-xl border border-line bg-transparent p-3 text-sm outline-none placeholder:text-muted"
                placeholder=""
                value={description}
                maxLength={120}
                onChange={(event) => setDescription(event.target.value)}
              />
            )}
          </>
        )}

        {fixed ? (
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              You request ({currency.toUpperCase()})
            </label>
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-4xl font-semibold text-muted">
                {currencySymbol(currency)}
              </span>
              <input
                className="min-w-0 flex-1 bg-transparent text-4xl font-semibold outline-none placeholder:text-muted/40 sm:text-5xl"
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
              <select
                value={currency}
                onChange={(event) => {
                  setAmountInputOverride(null);
                  setCurrency(event.target.value);
                }}
                className="shrink-0 rounded-xl border border-line bg-surface p-2 text-sm outline-none"
                aria-label="Local currency"
              >
                <option value="usd">USD</option>
                <option value="eur">EUR</option>
                <option value="gbp">GBP</option>
                <option value="ngn">NGN</option>
              </select>
            </div>
            {badAmount && (
              <p className="text-xs text-red-500">
                Enter an amount within the allowed range
              </p>
            )}
            <p className="text-xs text-muted">
              {isEvm
                ? `You'll receive this value as ${asset.toUpperCase()} on ${netLabel}.`
                : `You'll receive this value in ${receiveAsset.toUpperCase()}.`}
            </p>
            {currency !== "usd" && usd !== "" && (
              <>
                <p className="text-xs text-muted">
                  {exchangeRate === null
                    ? "Loading exchange rate…"
                    : `Estimated USD equivalent: $${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
                </p>
                {exchangeRate !== null && <CoinGeckoCredit />}
              </>
            )}
          </div>
        ) : (
          <p className="rounded-xl bg-surface2 p-3 text-sm text-muted">
            The sender picks how much to pay. You receive that value in {receiveAsset.toUpperCase()}.
          </p>
        )}

        <button
          onClick={create}
          disabled={!canCreate}
          className="w-full rounded-xl bg-accent p-4 font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-40"
        >
          {createButtonText}
        </button>
      </div>

      {link && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          onClick={() => setLink("")}
        >
          <div
            className="w-full max-w-sm space-y-4 rounded-3xl border border-line bg-surface p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-lg font-semibold">Your payment link</p>
              <button onClick={() => setLink("")} className="text-muted" aria-label="Close">
                ✕
              </button>
            </div>

            <div className="flex justify-center rounded-2xl bg-white p-4">
              <QRCodeSVG value={link} size={190} bgColor="#ffffff" fgColor="#000000" />
            </div>

            <p className="break-all rounded-xl bg-surface2 p-3 font-mono text-xs">{link}</p>

            <button
              onClick={copy}
              className="w-full rounded-xl bg-accent p-4 font-semibold text-accent-fg transition hover:opacity-90"
            >
              {copied ? "Copied ✓" : "Copy link"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
