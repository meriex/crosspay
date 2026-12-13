import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const key = process.env.RELAY_API_KEY;
  const address = new URL(req.url).searchParams.get("address") ?? "";
  if (!key || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const res = await fetch(
    `https://api.relay.link/requests/v3?depositAddress=${address}&sortBy=updatedAt&sortDirection=desc&limit=5`,
    { headers: { "x-api-key": key }, cache: "no-store" }
  );
  const data = await res.json();
  if (!res.ok) {
    return NextResponse.json({ error: "Status lookup failed" }, { status: 502 });
  }

  const request = data?.requests?.[0];
  if (!request) return NextResponse.json({ status: "waiting" });

  return NextResponse.json({
    status: request.status,
    failReason: request?.data?.failReason ?? null,
    outTxHash: request?.data?.outTxs?.[0]?.txHash ?? null,
  });
}
