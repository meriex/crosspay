import { NextRequest, NextResponse } from "next/server";
import { MAX_USD, MIN_USD } from "../../../lib/config";

const SOL_MINT = "So11111111111111111111111111111111111111112";

export async function GET(req: NextRequest) {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Missing API key" }, { status: 500 });
  }

  const usd = Number(new URL(req.url).searchParams.get("usd"));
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
  return NextResponse.json({
    solPriceUsd: price,
    solAmount,
    lamports: Math.ceil(solAmount * 1e9),
  });
}