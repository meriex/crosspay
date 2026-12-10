import { NextResponse } from "next/server";

const SOL = "So11111111111111111111111111111111111111112";

export async function GET() {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Missing API key" }, { status: 500 });
  }

  const url =
    `https://pro-api.coingecko.com/api/v3/onchain/simple/networks/solana/token_price/${SOL}` +
    `?include_24hr_price_change=true`;

  const res = await fetch(url, {
    headers: { "x-cg-pro-api-key": key },
    cache: "no-store",
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}