export const FIAT_CURRENCIES = ["usd", "eur", "gbp", "ngn"] as const;

export function currencySymbol(currency: string) {
  return ({ usd: "$", eur: "€", gbp: "£", ngn: "₦" } as Record<string, string>)[currency] ?? currency.toUpperCase();
}

export function inputAmountFromUsd(usd: string, rate: number | null) {
  if (usd === "" || rate === null) return "";
  const value = Number(usd) * rate;
  return Number.isFinite(value) ? String(Number(value.toFixed(2))) : "";
}

export function usdAmountFromInput(value: string, rate: number | null) {
  if (value === "") return "";
  if (rate === null) return "";
  const amount = Number(value) / rate;
  return Number.isFinite(amount) ? String(amount) : "";
}
