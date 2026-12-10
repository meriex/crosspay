import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const key = process.env.RELAY_API_KEY;
  const requestId = new URL(req.url).searchParams.get("requestId");
  if (!key || !requestId) {
    return NextResponse.json({ error: "Missing key or requestId" }, { status: 400 });
  }
  const res = await fetch(
    `https://api.relay.link/intents/status/v3?requestId=${requestId}`,
    { headers: { "x-api-key": key }, cache: "no-store" }
  );
  return NextResponse.json(await res.json(), { status: res.status });
}