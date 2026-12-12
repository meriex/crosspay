"use client";
import { useState } from "react";
import Header from "./components/header";
import Segment from "./components/segment";
import ReceiveCard from "./components/RecieveCard";
import PayLink from "./components/paylink";

const problems = [
  [
    "No bridges, no swaps",
    "Create one payment link and let the payer choose where they pay from.",
  ],
  [
    "The exact amount arrives",
    "Ask for $50 and the receiver gets the requested value in SOL.",
  ],
  [
    "A fair-price check",
    "Quotes use live CoinGecko market prices, so the amount and cost stay clear.",
  ],
];

const steps = [
  ["1", "Create a request", "Add a Solana address and the USD value to receive."],
  ["2", "Choose how to pay", "The payer selects Solana, Base or Arbitrum and pays with SOL or USDC."],
  ["3", "Delivered in SOL", "CrossPay routes the payment to the receiver's Solana wallet."],
];

export default function Home() {
  const [tab, setTab] = useState("send");

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:pt-14">
        <section className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16 lg:py-10">
          <div className="text-center lg:text-left">
            <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
              Send and receive payments on Solana.
              <br />
              <span className="mt-4 inline-block rounded-2xl bg-accent px-4 py-1 text-accent-fg">
                Instantly.
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-base text-muted sm:text-lg lg:mx-0">
              Create a payment link or pay from Solana, Base or Arbitrum.
              The receiver gets SOL, with no bridge setup required.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <a
                href="#app"
                className="rounded-xl bg-accent px-6 py-3 font-semibold text-accent-fg transition hover:opacity-90"
              >
                Start paying
              </a>
              <a
                href="#how"
                className="rounded-xl border border-line bg-surface px-6 py-3 font-semibold transition hover:bg-surface2"
              >
                How it works
              </a>
            </div>
          </div>

          <div id="app" className="mx-auto w-full max-w-md scroll-mt-24 lg:ml-auto lg:mr-0">
            <div className="mb-4">
              <Segment
                value={tab}
                onChange={setTab}
                options={[
                  { value: "send", label: "Pay" },
                  { value: "receive", label: "Get paid" },
                ]}
              />
            </div>
            {tab === "send" ? <PayLink /> : <ReceiveCard />}
          </div>
        </section>

        <section id="why" className="mt-20 scroll-mt-24">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Why CrossPay
          </h2>
          <p className="mt-3 max-w-2xl text-muted">
            Paying someone on another blockchain usually means finding a bridge,
            swapping tokens, buying gas on the other side, and hoping nothing
            goes wrong. CrossPay turns all of that into one payment.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {problems.map(([title, text]) => (
              <div key={title} className="rounded-2xl border border-line bg-surface p-5">
                <p className="font-semibold">{title}</p>
                <p className="mt-2 text-sm text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="mt-16 scroll-mt-24">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            How it works
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {steps.map(([n, title, text]) => (
              <div
                key={n}
                className="flex gap-3 rounded-2xl border border-line bg-surface p-4"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-fg">
                  {n}
                </div>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-muted">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <footer className="mt-16 flex flex-col items-center justify-between gap-2 border-t border-line pt-6 text-xs text-muted sm:flex-row">
          <p>© 2026 CrossPay. Payments are final once sent.</p>
          <p>Data by CoinGecko API · Built on Solana</p>
        </footer>
      </main>
    </div>
  );
}