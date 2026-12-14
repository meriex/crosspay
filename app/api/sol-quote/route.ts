import { NextRequest, NextResponse } from "next/server";
import { MAX_USD, MIN_USD } from "../../../lib/config";

const SOL_MINT = "So11111111111111111111111111111111111111112";
const SOL_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const SOLANA = 792703809;
const NATIVE_SOL = "11111111111111111111111111111111";

export async function GET(req: NextRequest) {
  const key = process.env.COINGECKO_API_KEY;
  const relayKey = process.env.RELAY_API_KEY;
  const receive =
    new URL(req.url).searchParams.get("receive") === "usdc"
      ? "usdc"
      : "sol";
  if (!key) {
    return NextResponse.json({ error: "Missing API key" }, { status: 500 });
  }
  if (receive === "usdc" && !relayKey) {
    return NextResponse.json({ error: "Missing Relay API key" }, { status: 500 });
  }

  const usd = Number(new URL(req.url).searchParams.get("usd"));
  const user = new URL(req.url).searchParams.get("user") ?? "";
  const recipient = new URL(req.url).searchParams.get("recipient") ?? "";
  if (!usd || usd < MIN_USD) {
    return NextResponse.json({ error: `Minimum payment is $${MIN_USD}` }, { status: 400 });
  }
  if (usd > MAX_USD) {
    return NextResponse.json({ error: `Maximum payment is $${MAX_USD} for now` }, { status: 400 });
  }

  const res = await fetch(
    `https://pro-api.coingecko.com/api/v3/onchain/simple/networks/solana/token_price/${SOL_MINT}`,
    { headers: { "x-cg-pro-api-key": key }, cache: "no-store" }
  );
  const json = await res.json();
  const price = Number(json?.data?.attributes?.token_prices?.[SOL_MINT]);
  if (!price) {
    return NextResponse.json({ error: "No SOL price" }, { status: 502 });
  }

  const solAmount = usd / price;
  if (receive === "sol") {
    return NextResponse.json({
      receive,
      solPriceUsd: price,
      solAmount,
      lamports: Math.ceil(solAmount * 1e9),
    });
  }

  if (!user) {
    return NextResponse.json({ error: "Wallet required for USDC quotes" }, { status: 400 });
  }
  if (!recipient) {
    return NextResponse.json({ error: "Recipient wallet required" }, { status: 400 });
  }

  const relayRes = await fetch("https://api.relay.link/quote/v3", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": process.env.RELAY_API_KEY ?? "" },
    body: JSON.stringify({
      user,
      originChainId: SOLANA,
      destinationChainId: SOLANA,
      originCurrency: NATIVE_SOL,
      destinationCurrency: SOL_USDC,
      amount: Math.round(usd * 1_000_000).toString(),
      tradeType: "EXACT_OUTPUT",
      recipient,
    }),
    cache: "no-store",
  });
  const relay = await relayRes.json();
  if (!relayRes.ok) {
    return NextResponse.json({ error: "Relay error", detail: relay }, { status: 502 });
  }

  const d = relay.details;
  return NextResponse.json({
    receive,
    solPriceUsd: price,
    solAmount,
    lamports: 0,
    usdcAmount: Number(d?.currencyOut?.amountFormatted),
    solToPay: Number(d?.currencyIn?.amountFormatted),
    requestId: relay.requestId,
    steps: relay.steps,
  });
}