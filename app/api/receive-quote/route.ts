import { NextRequest, NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { MAX_USD, MIN_USD } from "../../../lib/config";

const SOLANA = 792703809;
const NATIVE_SOL = "11111111111111111111111111111111";
const SOL_MINT = "So11111111111111111111111111111111111111112";
const SOL_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const ZERO = "0x0000000000000000000000000000000000000000";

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
  const refundParam = sp.get("refund") ?? "wallet";
  const usd = Number(sp.get("usd"));
  const pay = sp.get("pay") === "usdc" ? "usdc" : "eth";
  const receive = sp.get("receive") === "usdc" ? "usdc" : "sol";
  const origin = ORIGINS[sp.get("from") ?? ""];

  if (!origin) {
    return NextResponse.json({ error: "Unsupported network" }, { status: 400 });
  }
  try {
    new PublicKey(to);
  } catch {
    return NextResponse.json({ error: "Invalid Solana address" }, { status: 400 });
  }

  const refundTo = refundParam === "wallet" ? ZERO : refundParam;
  if (!/^0x[a-fA-F0-9]{40}$/.test(refundTo)) {
    return NextResponse.json({ error: "Invalid refund address" }, { status: 400 });
  }
  if (!usd || usd < MIN_USD) {
    return NextResponse.json({ error: `Minimum payment is $${MIN_USD}` }, { status: 400 });
  }
  if (usd > MAX_USD) {
    return NextResponse.json({ error: `Maximum payment is $${MAX_USD} for now` }, { status: 400 });
  }

  const headers = { "x-cg-pro-api-key": cgKey };
  const solRes = await fetch(
    `https://pro-api.coingecko.com/api/v3/onchain/simple/networks/solana/token_price/${SOL_MINT}`,
    { headers, cache: "no-store" }
  );
  const solJson = await solRes.json();
  const solPrice = Number(solJson?.data?.attributes?.token_prices?.[SOL_MINT]);
  if (!solPrice) {
    return NextResponse.json({ error: "No SOL price" }, { status: 502 });
  }

  let ethPrice = 0;
  if (pay === "eth") {
    const ethRes = await fetch(
      "https://pro-api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd",
      { headers, cache: "no-store" }
    );
    const ethJson = await ethRes.json();
    ethPrice = Number(ethJson?.ethereum?.usd);
    if (!ethPrice) {
      return NextResponse.json({ error: "No ETH price" }, { status: 502 });
    }
  }

  const lamports = BigInt(Math.ceil((usd / solPrice) * 1e9)).toString();
  const destinationCurrency = receive === "usdc" ? SOL_USDC : NATIVE_SOL;
  const amount = receive === "usdc"
    ? Math.round(usd * 1_000_000).toString()
    : lamports;
  const relayRes = await fetch("https://api.relay.link/quote/v3", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": relayKey },
    body: JSON.stringify({
      user: ZERO,
      refundTo,
      recoveryAddress: refundTo,
      originChainId: origin.id,
      destinationChainId: SOLANA,
      originCurrency: pay === "eth" ? ZERO : origin.usdc,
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
    const message =
      relay?.errorCode === "AMOUNT_TOO_LOW"
        ? "That amount is too low for this route. Try a larger payment."
        : typeof relay?.message === "string"
          ? relay.message
          : "Relay couldn't create a quote";
    return NextResponse.json({ error: message, detail: relay }, { status: 502 });
  }

  const step = relay?.steps?.[0];
  const depositAddress: string | undefined = step?.depositAddress?.address;
  const d = relay?.details;
  if (!step || !depositAddress || !d) {
    return NextResponse.json({ error: "Unexpected Relay response", detail: relay }, { status: 502 });
  }

  const decimals: number = d.currencyIn.currency.decimals;
  const payRaw = BigInt(d.currencyIn.amount);
  const unit = decimals > 6 ? BigInt(10) ** BigInt(decimals - 6) : BigInt(1);
  const manualRaw = ((payRaw + unit - BigInt(1)) / unit) * unit;
  const manualAmount = (Number(manualRaw) / 10 ** decimals).toFixed(6);
  const payAmount = Number(d.currencyIn.amountFormatted);
  const paidUsd = pay === "eth" ? payAmount * ethPrice : payAmount;
  const overheadPct = usd > 0 ? ((paidUsd - usd) / usd) * 100 : null;

  return NextResponse.json({
    symbol: d.currencyIn.currency.symbol,
    payAmount,
    manualAmount,
    receive,
    receiverAmount: Number(d.currencyOut.amountFormatted),
    receiverSol: Number(d.currencyOut.amountFormatted),
    overheadPct,
    timeEstimateSeconds: d.timeEstimate,
    depositAddress,
    tx: step.data,
  });
}
