"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Header from "../components/header";
import PayLink from "../components/paylink";
import PayCard from "../components/PayCard";
import { ENABLE_EVM_RECEIVE } from "../../lib/config";

function PayInner() {
  const sp = useSearchParams();
  const net = sp.get("net") ?? "solana";
  const to = sp.get("to") ?? "";
  const amount = sp.get("amount") ?? "";
  const requestAmount = sp.get("requestAmount") ?? "";
  const requestCurrency = sp.get("requestCurrency") ?? "usd";
  const receive = sp.get("receive") ?? "sol";
  const description = sp.get("description") ?? "";

  if (net !== "solana" && !ENABLE_EVM_RECEIVE) {
    return (
      <div className="rounded-3xl border border-line bg-surface p-6 text-center">
        <p className="font-semibold">This payment link isn&apos;t valid</p>
        <p className="mt-1 text-sm text-muted">
          Ask the receiver to send you a new one.
        </p>
      </div>
    );
  }

  if (net === "solana") {
    return (
      <PayLink
        locked
        to={to}
        usd={amount}
        requestAmount={requestAmount}
        requestCurrency={requestCurrency}
        receiveAsset={receive}
        description={description}
      />
    );
  }
  return (
    <PayCard
      locked
      recipient={to}
      usd={amount}
      chain={net}
      asset={sp.get("asset") ?? "usdc"}
    />
  );
}

export default function PayPage() {
  return (
    <div className="min-h-screen">
      <Header showWallet showEvmWallet />
      <main className="mx-auto w-full max-w-md px-4 pb-20 pt-8 sm:pt-12">
        <h1 className="mb-6 text-center text-3xl font-semibold tracking-tight">
          Complete your payment
        </h1>
        <Suspense fallback={null}>
          <PayInner />
        </Suspense>
      </main>
    </div>
  );
}
