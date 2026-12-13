export type ChainOption = {
  value: string;
  label: string;
  short: string;
  enabled: boolean;
};

export const CHAIN_OPTIONS: ChainOption[] = [
  { value: "solana", label: "Solana", short: "S", enabled: true },
  { value: "base", label: "Base", short: "B", enabled: true },
  { value: "arbitrum", label: "Arbitrum", short: "A", enabled: true },
  { value: "ethereum", label: "Ethereum", short: "E", enabled: false },
  { value: "optimism", label: "Optimism", short: "O", enabled: false },
  { value: "polygon", label: "Polygon", short: "P", enabled: false },
  { value: "bnb", label: "BNB Chain", short: "B", enabled: false },
  { value: "avalanche", label: "Avalanche", short: "A", enabled: false },
  { value: "linea", label: "Linea", short: "L", enabled: false },
];

export const ACTIVE_CHAINS = CHAIN_OPTIONS.filter((chain) => chain.enabled).map(
  (chain) => chain.value
);

export const PAY_FROM_OPTIONS: ChainOption[] = [
  { value: "solana", label: "Solana", short: "S", enabled: true },
  ...CHAIN_OPTIONS.filter((chain) => chain.value !== "solana"),
];

export function chainLabel(value: string) {
  return PAY_FROM_OPTIONS.find((chain) => chain.value === value)?.label ?? value;
}
