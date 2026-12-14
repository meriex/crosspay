"use client";
import { useState } from "react";
import Header from "./components/header";
import Segment from "./components/segment";
import ReceiveCard from "./components/RecieveCard";
import PayCard from "./components/PayCard";
import FeedbackBar from "./components/FeedbackBar";

const problems = [
  [
    "No manual bridging",
    "Create one payment link. The payer can pay from Solana or any supported network, and CrossPay handles the route.",
  ],
  [
    "Choose SOL or USDC",
    "Create a request for SOL or USDC on Solana. Fixed and sender-chosen amounts are both supported.",
  ],
  [
    "Clear pricing",
    "Live CoinGecko prices show the amount to pay, receiver value and estimated cost.",
  ],
];

const steps = [
  ["1", "Create a payment request", "Enter a Solana wallet, choose SOL or USDC, and set a fixed or open amount."],
  ["2", "Share the link", "Send the QR or payment link to the payer, with an optional description."],
  ["3", "Payer chooses the route", "They pay from Solana or a supported chain and the receiver gets the selected asset."],
];

export default function Home() {
  const [tab, setTab] = useState("send");

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:pt-14">
        <section className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16 lg:py-10">
          <div className="text-center lg:-translate-y-5 lg:text-left">
            <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-6xl">
              Send and receive payments on Solana.
              <br />
              <span className="mt-4 inline-block rounded-2xl bg-accent px-4 py-1 text-accent-fg">
                Instantly.
              </span>
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-base text-muted sm:text-lg lg:mx-0">
              Pay across supported chains from Solana, or create a payment link to receive SOL or USDC in your Solana wallet from other supported chains—all without managing a bridge yourself.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <a
                href="#app"
                className="rounded-xl bg-accent px-6 py-3 font-semibold text-accent-fg transition hover:opacity-90"
              >
                Get started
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
            {tab === "send" ? <PayCard /> : <ReceiveCard />}
          </div>
        </section>

        <section id="why" className="mt-20 scroll-mt-24">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Why CrossPay
          </h2>
          <p className="mt-3 max-w-2xl text-muted">
            CrossPay makes crypto payments feel simple. Receiver choose SOL or USDC,
            set a fixed or open amount, and share one payment link. Payers choose
            the network and route that works for them and crosspay does the rest.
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

        <FeedbackBar />

        <footer className="mt-16 flex flex-col items-center justify-between gap-2 border-t border-line pt-6 text-xs text-muted sm:flex-row">
          <p>Your home for cross-chain payments on Solana</p>
          <p>Built on Solana</p>
        </footer>
      </main>
    </div>
  );
}
