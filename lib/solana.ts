import { PublicKey } from "@solana/web3.js";

export function isSolAddress(a: string) {
  if (a.length < 32 || a.length > 44) return false;
  try {
    new PublicKey(a);
    return true;
  } catch {
    return false;
  }
}

export function isEvmAddress(address: string) {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}