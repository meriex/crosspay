import { NextRequest, NextResponse } from "next/server";
import { MAX_USD, MIN_USD } from "../../../lib/config";

const SOLANA = 792703809;
const NATIVE_SOL = "11111111111111111111111111111111";
const SOL_MINT = "So11111111111111111111111111111111111111112";
const SOL_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const NATIVE_ETH = "0x0000000000000000000000000000000000000000";

const CHAINS: Record<string, { id: number; usdc: string }> = {
  base: { id: 8453, usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
  arbitrum: { id: 42161, usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831" },
};

export async function GET(req: NextRequest) {
  const cgKey = process.env.COINGECKO_API_KEY;
  const relayKey = process.env.RELAY_API_KEY;
  if (!cgKey || !relayKey) {
    return NextResponse.json({ error: "Missing API keys" }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const user = searchParams.get("user");
  const recipient = searchParams.get("recipient");
  const usd = Number(searchParams.get("usd"));
  const chain = CHAINS[searchParams.get("chain") ?? "base"];
  const asset = searchParams.get("asset") === "eth" ? "eth" : "usdc";
  const payAsset = searchParams.get("payAsset") === "usdc" ? "usdc" : "sol";

  if (!user || !recipient || !usd || usd <= 0 || !chain) {
    return NextResponse.json(
      { error: "user, recipient, usd and a valid chain are required" },
      { status: 400 }
    );
  }
  if (usd > MAX_USD) {
    return NextResponse.json(
      { error: `Maximum payment is $${MAX_USD} for now` },
      { status: 400 }
    );
  }
  if (usd < MIN_USD) {
    return NextResponse.json(
      { error: `Minimum payment is $${MIN_USD}` },
      { status: 400 }
    );
  }

  const headers = { "x-cg-pro-api-key": cgKey };

  // SOL price
  const solRes = await fetch(
    `https://pro-api.coingecko.com/api/v3/onchain/simple/networks/solana/token_price/${SOL_MINT}`,
    { headers, cache: "no-store" }
  );
  const sol = await solRes.json();
  const solPrice = Number(sol?.data?.attributes?.token_prices?.[SOL_MINT]);
  if (!solPrice) {
    return NextResponse.json({ error: "No SOL price" }, { status: 502 });
  }

  let destinationCurrency = chain.usdc;
  let amount = Math.round(usd * 1_000_000).toString(); // USDC has 6 decimals
  let ethPrice = 0;

  if (asset === "eth") {
    const ethRes = await fetch(
      "https://pro-api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd",
      { headers, cache: "no-store" }
    );
    const eth = await ethRes.json();
    ethPrice = Number(eth?.ethereum?.usd);
    if (!ethPrice) {
      return NextResponse.json({ error: "No ETH price" }, { status: 502 });
    }
    destinationCurrency = NATIVE_ETH;
    amount = BigInt(Math.round((usd / ethPrice) * 1e18)).toString();
  }
  const originCurrency = payAsset === "usdc" ? SOL_USDC : NATIVE_SOL;

  // the real quote
  const relayRes = await fetch("https://api.relay.link/quote/v3", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": relayKey },
    body: JSON.stringify({
      user,
      originChainId: SOLANA,
      destinationChainId: chain.id,
      originCurrency,
      destinationCurrency,
      amount,
      tradeType: "EXACT_OUTPUT",
      recipient,
    }),
    cache: "no-store",
  });
  const relay = await relayRes.json();
  if (!relayRes.ok) {
    return NextResponse.json({ error: "Relay error", detail: relay }, { status: 502 });
  }

    //Comparing Relay's real cost with CoinGecko's market prices
  const d = relay.details;
  const decimals = d.currencyOut.currency.decimals;
  const amountToPay = Number(d.currencyIn.amountFormatted);
  const receiverGets = Number(d.currencyOut.amountFormatted);
  const receiverUsd = asset === "eth" ? receiverGets * ethPrice : receiverGets;
  const payAssetPriceUsd = payAsset === "usdc" ? 1 : solPrice;
  const paidAtMarketUsd = amountToPay * payAssetPriceUsd;
  const overheadPct = receiverUsd
    ? ((paidAtMarketUsd - receiverUsd) / receiverUsd) * 100
    : 0;

  return NextResponse.json({
    asset,
    receiverGets,
    receiverUsd,
    amountToPay,
    solPriceUsd: solPrice,
    payAsset,
    overheadPct,
    minimumReceived: Number(d.currencyOut.minimumAmount) / 10 ** decimals,
    timeEstimateSeconds: d.timeEstimate,
    requestId: relay.requestId,
    steps: relay.steps,
  });
}
