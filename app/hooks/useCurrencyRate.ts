"use client";

import { useEffect, useState } from "react";

type RateState = { currency: string; rate: number | null };

export function useCurrencyRate(currency: string) {
  const [state, setState] = useState<RateState>({ currency: "usd", rate: 1 });

  useEffect(() => {
    if (currency === "usd") return;

    let cancelled = false;
    async function fetchRate() {
      try {
        const response = await fetch(`/api/price?currency=${currency}`);
        const data = await response.json();
        const rate = Number(data.price);
        if (!response.ok || !Number.isFinite(rate) || rate <= 0) {
          throw new Error("Could not load currency rate");
        }
        if (!cancelled) setState({ currency, rate });
      } catch {
        if (!cancelled) setState({ currency, rate: null });
      }
    }

    void fetchRate();
    return () => {
      cancelled = true;
    };
  }, [currency]);

  if (currency === "usd") return 1;
  return state.currency === currency ? state.rate : null;
}
