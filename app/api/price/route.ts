import { NextRequest, NextResponse } from "next/server";

const SOL = "So11111111111111111111111111111111111111112";

export async function GET(req: NextRequest) {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Missing API key" }, { status: 500 });
  }

  const currency = new URL(req.url).searchParams.get("currency");
  if (currency) {
    const allowed = ["usd", "eur", "gbp", "ngn"];
    if (!allowed.includes(currency)) {
      return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
    }
    const res = await fetch(
      `https://pro-api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd,${currency}`,
      { headers: { "x-cg-pro-api-key": key }, cache: "no-store" }
    );
    const data = await res.json();
    const usdPrice = Number(data?.solana?.usd) || null;
    const currencyPrice = Number(data?.solana?.[currency]) || null;
    const usdToCurrency =
      usdPrice && currencyPrice ? currencyPrice / usdPrice : null;
    return NextResponse.json(
      { currency, price: usdToCurrency },
      { status: res.status }
    );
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