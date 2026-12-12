import { NextRequest, NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { MAX_USD } from "../../../lib/config";

const SOLANA = 792703809;
const NATIVE_SOL = "11111111111111111111111111111111";
const SOL_MINT = "So11111111111111111111111111111111111111112";
const ORIGINS: Record<string, { id: number; usdc: string }> = {
  base: { id: 8453, usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
  arbitrum: { id: 42161, usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831" },
};

export async function GET(req: NextRequest) {
  const cgKey = process.env.COINGECKO_API_KEY;
  const relayKey = process.env.RELAY_API_KEY;
  if (!cgKey || !relayKey) {
    return NextResponse.json({ error: "Missing API keys" }, { status: 500 });
  }

  const sp = new URL(req.url).searchParams;
  const to = sp.get("to") ?? "";
  const refund = sp.get("refund") ?? "";
  const usd = Number(sp.get("usd"));
  const receive = "sol";
  const pay = "usdc";
  const origin = ORIGINS[sp.get("from") ?? "base"];

  try {
    new PublicKey(to);
  } catch {
    return NextResponse.json({ error: "Invalid Solana address" }, { status: 400 });
  }
  if (!/^0x[a-fA-F0-9]{40}$/.test(refund)) {
    return NextResponse.json({ error: "Invalid refund address (0x…)" }, { status: 400 });
  }
  if (!usd || usd <= 0 || !origin) {
    return NextResponse.json({ error: "usd and a valid chain are required" }, { status: 400 });
  }
  if (usd > MAX_USD) {
    return NextResponse.json({ error: `Maximum payment is $${MAX_USD} for now` }, { status: 400 });
  }

  const headers = { "x-cg-pro-api-key": cgKey };

  // CoinGecko: prices used for the amounts and the fair-rate check
  let solPrice = 0;
  if (receive === "sol") {
    const r = await fetch(
      `https://pro-api.coingecko.com/api/v3/onchain/simple/networks/solana/token_price/${SOL_MINT}`,
      { headers, cache: "no-store" }
    );
    const j = await r.json();
    solPrice = Number(j?.data?.attributes?.token_prices?.[SOL_MINT]);
    if (!solPrice) return NextResponse.json({ error: "No SOL price" }, { status: 502 });
  }
  // What the receiver should get on Solana
  const destinationCurrency = NATIVE_SOL;
  const amount = BigInt(Math.round((usd / solPrice) * 1e9)).toString(); // lamports

  // Relay: a quote with a deposit address the payer can send to
  const relayRes = await fetch("https://api.relay.link/quote/v3", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": relayKey },
    body: JSON.stringify({
      user: refund,
      refundTo: refund,
      originChainId: origin.id,
      destinationChainId: SOLANA,
      originCurrency: origin.usdc,
      destinationCurrency,
      amount,
      tradeType: "EXACT_OUTPUT",
      recipient: to,
      useDepositAddress: true,
      strict: true,
    }),
    cache: "no-store",
  });
  const relay = await relayRes.json();
  if (!relayRes.ok) {
    return NextResponse.json({ error: "Relay error", detail: relay }, { status: 502 });
  }

  const d = relay.details;
  const payAmount = Number(d?.currencyIn?.amountFormatted);
  const paidUsd = payAmount;
  const overheadPct = paidUsd ? ((paidUsd - usd) / paidUsd) * 100 : null;

  return NextResponse.json({
    receive,
    pay,
    payAmount,
    receiverGets: Number(d?.currencyOut?.amountFormatted),
    overheadPct,
    timeEstimateSeconds: d?.timeEstimate,
    requestId: relay.requestId,
    steps: relay.steps,
  });
}