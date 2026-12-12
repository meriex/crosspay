"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Header from "../components/header";
import PayLink from "../components/paylink";

function PayInner() {
  const sp = useSearchParams();
  return <PayLink locked to={sp.get("to") ?? ""} usd={sp.get("amount") ?? ""} />;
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