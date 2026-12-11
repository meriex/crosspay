"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Header from "../components/header";
import PayCard from "../components/PayCard";

function PayInner() {
  const sp = useSearchParams();
  return (
    <PayCard
      locked
      recipient={sp.get("to") ?? ""}
      usd={sp.get("amount") ?? ""}
      chain={sp.get("chain") ?? "base"}
      asset={sp.get("asset") ?? "usdc"}
    />
  );
}

export default function PayPage() {
  return (
    <div className="min-h-screen">
      <Header />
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