"use client";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { MAX_USD, MIN_USD } from "../../lib/config";
import { isSolAddress } from "../../lib/solana";

export default function ReceiveCard() {
  const [address, setAddress] = useState("");
  const [usd, setUsd] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  const validAddress = isSolAddress(address);
  const amount = Number(usd);
  const validAmount = amount >= MIN_USD && amount <= MAX_USD;
  const badAmount = usd !== "" && !validAmount;

  function create() {
    const params = new URLSearchParams({ to: address, amount: usd });
    setLink(`${window.location.origin}/pay?${params}`);
    setCopied(false);
  }

  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }

  return (
    <>
      <div className="space-y-5 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Your wallet address
          </label>
          <input
            className="w-full rounded-xl border border-line bg-transparent p-3 font-mono text-sm outline-none placeholder:text-muted focus:border-accent"
            placeholder="Paste your wallet address"
            value={address}
            onChange={(e) => setAddress(e.target.value.trim())}
          />
          {address && !validAddress && (
            <p className="text-xs text-red-500">That isn&apos;t a valid Solana address</p>
          )}
        </div>

        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            You request (USD)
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
              onChange={(e) => setUsd(e.target.value)}
            />
          </div>
          {badAmount && (
            <p className="text-xs text-red-500">
              Enter an amount between ${MIN_USD} and ${MAX_USD}
            </p>
          )}
          <p className="text-xs text-muted">You&apos;ll receive this value in SOL.</p>
        </div>

        <button
          onClick={create}
          disabled={!validAddress || !validAmount}
          className="w-full rounded-xl bg-accent p-4 font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-40"
        >
          Create payment link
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