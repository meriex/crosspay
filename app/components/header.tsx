"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { LogoMark } from "./logo";
import ThemeToggle from "./ThemeToggle";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

export default function Header() {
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
          <WalletMultiButton />
        </div>
      </div>
    </header>
  );
}