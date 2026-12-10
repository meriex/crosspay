"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import {
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  AddressLookupTableAccount,
} from "@solana/web3.js";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

function hexToBytes(hex: string) {
  return Uint8Array.from(hex.match(/.{1,2}/g)!.map((b) => parseInt(b, 16)));
}

export default function Home() {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const [recipient, setRecipient] = useState("");
  const [usd, setUsd] = useState("2");
  const [chain, setChain] = useState("base");
  const [asset, setAsset] = useState("usdc");
  const [quote, setQuote] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const validRecipient = /^0x[a-fA-F0-9]{40}$/.test(recipient);

  async function getQuote() {
    if (!publicKey || !validRecipient) return;
    setLoading(true);
    setError("");
    setQuote(null);
    setStatus("");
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
    if (!publicKey || !quote) return;
    try {
      setError("");
      setStatus("Waiting for wallet approval…");
      const step = quote.steps[0];

      const instructions = step.data.instructions.map(
        (i: any) =>
          new TransactionInstruction({
            programId: new PublicKey(i.programId),
            keys: i.keys.map((k: any) => ({
              pubkey: new PublicKey(k.pubkey),
              isSigner: k.isSigner,
              isWritable: k.isWritable,
            })),
            data: hexToBytes(i.data) as any,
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
      const sig = await sendTransaction(tx, connection);
      setStatus(`Sent. Waiting for delivery… (${sig.slice(0, 8)}…)`);

      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const s = await fetch(`/api/status?requestId=${quote.requestId}`);
        const body = await s.json();
        setStatus(`Status: ${body.status ?? JSON.stringify(body)}`);
        if (body.status === "success" || body.status === "failure") break;
      }
    } catch (e: any) {
      setError(e?.message ?? "Payment failed");
      setStatus("");
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <div className="flex justify-end">
        <WalletMultiButton />
      </div>

      <input
        className="w-full rounded border p-3"
        placeholder="Receiver address (0x…)"
        value={recipient}
        onChange={(e) => setRecipient(e.target.value.trim())}
      />
      {recipient && !validRecipient && (
        <p className="text-sm text-red-500">Not a valid 0x address</p>
      )}

      <div className="flex gap-2">
        <input
          className="w-full rounded border p-3"
          type="number"
          min="1"
          max="10"
          value={usd}
          onChange={(e) => setUsd(e.target.value)}
        />
        <select
          className="rounded border p-3"
          value={chain}
          onChange={(e) => setChain(e.target.value)}
        >
          <option value="base">Base</option>
          <option value="arbitrum">Arbitrum</option>
        </select>
        <select
          className="rounded border p-3"
          value={asset}
          onChange={(e) => setAsset(e.target.value)}
        >
          <option value="usdc">USDC</option>
          <option value="eth">ETH</option>
        </select>
      </div>

      <button
        onClick={getQuote}
        disabled={!publicKey || !validRecipient || loading}
        className="w-full rounded bg-black p-3 text-white disabled:opacity-40"
      >
        {loading ? "Getting quote…" : "Get quote"}
      </button>

      {error && <p className="text-red-500">{error}</p>}

      {quote && (
        <div className="space-y-2 rounded border p-4">
          <p>
            Receiver gets: {quote.receiverGets} {quote.asset.toUpperCase()}
          </p>
          <p>You pay: {quote.solToPay.toFixed(5)} SOL</p>
          <p>Cost above market: {quote.overheadPct.toFixed(2)}%</p>
          <p>Arrives in about {quote.timeEstimateSeconds}s</p>
          <button
            onClick={pay}
            className="w-full rounded bg-green-600 p-3 text-white"
          >
            Pay
          </button>
          {status && <p className="text-sm">{status}</p>}
          <p className="text-xs text-gray-500">Price data by CoinGecko API</p>
        </div>
      )}
    </main>
  );
}