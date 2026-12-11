"use client";
import { useState } from "react";
import Segment from "./segment";
import NetworkSelect from "./NetworkSelect";
import { MAX_USD } from "../../lib/config";
import { ACTIVE_CHAINS } from "../../lib/chains";

export default function ReceiveCard() {
  const [address, setAddress] = useState("");
  const [usd, setUsd] = useState("");
  const [chain, setChain] = useState("");
  const [asset, setAsset] = useState("usdc");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  const validAddress = /^0x[a-fA-F0-9]{40}$/.test(address);
  const validAmount = Number(usd) > 0 && Number(usd) <= MAX_USD;
  const overMax = Number(usd) > MAX_USD;
  const validChain = ACTIVE_CHAINS.includes(chain);

  function create() {
    if (!validChain) return;
    const params = new URLSearchParams({ to: address, amount: usd, chain, asset });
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
          <label className="text-xs uppercase tracking-wide text-muted">Your address</label>
          <input
            className="w-full rounded-xl border border-line bg-transparent p-3 text-sm outline-none placeholder:text-muted focus:border-accent"
            placeholder="0x…"
            value={address}
            onChange={(e) => setAddress(e.target.value.trim())}
          />
          {address && !validAddress && (
            <p className="text-xs text-red-500">That isn&apos;t a valid 0x address</p>
          )}
        </div>

        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">You request (USD)</label>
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
              onChange={setChain}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">Asset</label>
            <Segment
              value={asset}
              onChange={setAsset}
              options={[
                { value: "usdc", label: "USDC" },
                { value: "eth", label: "ETH" },
              ]}
            />
          </div>
        </div>

        <button
          onClick={create}
          disabled={!validAddress || !validAmount || !validChain}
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
            <div className="rounded-2xl bg-surface2 p-4 text-center text-sm text-muted">
              QR code coming next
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