"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { LogoMark } from "./logo";
import ThemeToggle from "./ThemeToggle";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

function subscribeHydration() {
  return () => {};
}

function getHydratedSnapshot() {
  return true;
}

function getServerHydrationSnapshot() {
  return false;
}

export default function Header({
  showWallet = true,
  showEvmWallet = false,
}: {
  showWallet?: boolean;
  showEvmWallet?: boolean;
}) {
  const [evmAddress, setEvmAddress] = useState("");
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    getHydratedSnapshot,
    getServerHydrationSnapshot
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ethereum = (
      window as unknown as {
        ethereum?: {
          request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
          on?: (event: string, listener: (...args: unknown[]) => void) => void;
          removeListener?: (
            event: string,
            listener: (...args: unknown[]) => void
          ) => void;
        };
      }
    ).ethereum;
    if (!ethereum) return;

    ethereum
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        const values = accounts as string[];
        const account = values[0] ?? "";
        setEvmAddress(account);
        if (account) {
          localStorage.setItem("crosspayEvmAccount", account);
          window.dispatchEvent(new Event("crosspay:evm-account"));
        }
      })
      .catch(() => {});

    const handleAccountsChanged = (accounts: unknown) => {
      const values = accounts as string[];
      const account = values[0] ?? "";
      setEvmAddress(account);
      if (account) {
        localStorage.setItem("crosspayEvmAccount", account);
      } else {
        localStorage.removeItem("crosspayEvmAccount");
      }
      window.dispatchEvent(new Event("crosspay:evm-account"));
    };
    ethereum.on?.("accountsChanged", handleAccountsChanged);

    return () => {
      ethereum.removeListener?.("accountsChanged", handleAccountsChanged);
    };
  }, []);

  async function connectEvm() {
    const ethereum = (
      window as unknown as {
        ethereum?: {
          request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
        };
      }
    ).ethereum;
    if (!ethereum) {
      window.open("https://metamask.io/download/", "_blank", "noopener,noreferrer");
      return;
    }
    try {
      const accounts = (await ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];
      const account = accounts[0] ?? "";
      setEvmAddress(account);
      if (account) {
        localStorage.setItem("crosspayEvmAccount", account);
        window.dispatchEvent(new Event("crosspay:evm-account"));
      }
    } catch {}
  }

  async function disconnectEvm() {
    setEvmAddress("");
    localStorage.removeItem("crosspayEvmAccount");
    window.dispatchEvent(new Event("crosspay:evm-account"));

    const ethereum = (
      window as unknown as {
        ethereum?: {
          request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
        };
      }
    ).ethereum;
    try {
      await ethereum?.request({
        method: "wallet_revokePermissions",
        params: [{ eth_accounts: {} }],
      });
    } catch {
      // Some wallets do not support permission revocation; app connection is cleared locally.
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-header backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <LogoMark />
          <span className="text-lg font-semibold tracking-tight">
            Cross<span className="font-medium text-muted">Pay</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {showWallet && (
            <>
              <WalletMultiButton />
              {hydrated && showEvmWallet && evmAddress ? (
                <button
                  type="button"
                  onClick={disconnectEvm}
                  title="Disconnect EVM wallet"
                  className="hidden rounded-full border border-line px-3 py-2 text-xs transition hover:bg-surface2 sm:inline"
                >
                  EVM {evmAddress.slice(0, 6)}…
                </button>
              ) : hydrated && showEvmWallet ? (
                <button
                  type="button"
                  onClick={connectEvm}
                  className="rounded-full border border-line bg-surface px-3 py-2 text-sm font-semibold transition hover:bg-surface2"
                >
                  Connect EVM
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </header>
  );
}