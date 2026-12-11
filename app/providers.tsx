"use client";
import { useEffect, useMemo, useState } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import type { WalletError } from "@solana/wallet-adapter-base";
import "@solana/wallet-adapter-react-ui/styles.css";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [walletError, setWalletError] = useState("");
  const endpoint =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
  const wallets = useMemo(() => [], []);

  useEffect(() => {
    if (!walletError) return;
    const timeout = window.setTimeout(() => setWalletError(""), 15000);
    return () => window.clearTimeout(timeout);
  }, [walletError]);

  function handleWalletError(error: WalletError) {
    const rawError = error.error;
    const underlying =
      rawError && typeof rawError === "object"
        ? (rawError as Error & { code?: unknown; name?: unknown })
        : null;
    const rawErrorString =
      typeof rawError === "string"
        ? rawError
        : rawError == null
          ? "No underlying value"
          : (() => {
              try {
                return JSON.stringify(rawError);
              } catch {
                return String(rawError);
              }
            })();
    const underlyingError =
      underlying?.message ??
      (typeof underlying?.code === "number"
        ? `Wallet error code ${underlying.code}`
        : rawErrorString);
    const normalized =
      `${error.message} ${underlyingError}`.toLowerCase();
    const cancelled =
      normalized.includes("reject") ||
      normalized.includes("cancel") ||
      normalized.includes("denied") ||
      normalized.includes("declined") ||
      normalized.includes("4001");
    const message = cancelled
      ? "Connection cancelled. Try again when you're ready."
      : underlyingError && underlyingError !== error.message
        ? `${error.message}: ${underlyingError}`
        : error.message || "Unexpected wallet connection error";

    console.warn("Wallet connection diagnostic:", {
      name: error.name,
      message: error.message,
      rawErrorType: typeof rawError,
      rawErrorString,
      rawErrorOwnKeys:
        rawError && typeof rawError === "object"
          ? Object.keys(rawError)
          : [],
      underlyingName: underlying?.name,
      underlyingMessage: underlying?.message,
      underlyingCode: underlying?.code,
      underlyingError:
        underlying instanceof Error ? underlying.toString() : rawErrorString,
    });
    setWalletError(message);
  }

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider
        wallets={wallets}
        autoConnect={false}
        onError={handleWalletError}
      >
        <WalletModalProvider>
          {walletError && (
            <div
              role="alert"
              className="fixed left-1/2 top-4 z-[100] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800"
            >
              <strong>Wallet connection failed:</strong> {walletError}
            </div>
          )}
          {children}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
