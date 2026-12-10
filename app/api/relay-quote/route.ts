import { NextRequest, NextResponse } from "next/server";

const SOLANA = 792703809;
const BASE = 8453;
const NATIVE_SOL = "11111111111111111111111111111111";
const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

export async function GET(req: NextRequest) {
  const key = process.env.RELAY_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Missing RELAY_API_KEY" }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const user = searchParams.get("user");           // Solana address
  const recipient = searchParams.get("recipient"); // 0x address you control
  const amount = searchParams.get("amount") ?? "20000000"; // lamports (0.02 SOL)
  const amountLamports = Number(amount);

  if (!user || !recipient) {
    return NextResponse.json({ error: "user and recipient required" }, { status: 400 });
  }
  if (!Number.isSafeInteger(amountLamports) || amountLamports <= 0) {
    return NextResponse.json({ error: "amount must be a positive integer in lamports" }, { status: 400 });
  }
  if (amountLamports > 20_000_000) {
    return NextResponse.json({ error: "Max 0.02 SOL during testing" }, { status: 400 });
  }

  const res = await fetch("https://api.relay.link/quote/v3", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key },
    body: JSON.stringify({
      user,
      originChainId: SOLANA,
      destinationChainId: BASE,
      originCurrency: NATIVE_SOL,
      destinationCurrency: USDC_BASE,
      amount,
      tradeType: "EXACT_INPUT",
      recipient,
    }),
    cache: "no-store",
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}