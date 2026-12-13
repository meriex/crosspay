"use client";

import { useEffect, useRef, useState } from "react";
import { CHAIN_OPTIONS } from "../../lib/chains";
import type { ChainOption } from "../../lib/chains";

function Badge({ text }: { text: string }) {
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-fg">
      {text}
    </span>
  );
}

export default function NetworkSelect({
  value,
  onChange,
  allowedValues,
  options = CHAIN_OPTIONS,
  placeholder = "Choose a network",
}: {
  value: string;
  onChange: (value: string) => void;
  allowedValues?: string[];
  options?: ChainOption[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((chain) => chain.value === value);
  const visibleChains = allowedValues
    ? options.filter((chain) => allowedValues.includes(chain.value))
    : options;

  useEffect(() => {
    function close(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((currentOpen) => !currentOpen)}
        className="flex w-full items-center justify-between rounded-xl border border-line bg-transparent p-2.5 text-left text-sm font-medium transition hover:bg-surface2"
      >
        {current ? (
          <span className="flex items-center gap-2">
            <Badge text={current.short} />
            {current.label}
          </span>
        ) : (
          <span className="px-1 text-muted">{placeholder}</span>
        )}
        <span className="text-muted">▾</span>
      </button>

      {open && (
        <ul className="absolute z-20 mt-2 max-h-64 w-full min-w-[170px] overflow-auto rounded-2xl border border-line bg-surface p-1 shadow-lg">
          {visibleChains.map((chain) => (
            <li key={chain.value}>
              <button
                type="button"
                disabled={!chain.enabled}
                onClick={() => {
                  onChange(chain.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-sm transition ${
                  chain.enabled
                    ? "hover:bg-surface2"
                    : "cursor-not-allowed opacity-50"
                } ${chain.value === value ? "bg-surface2" : ""}`}
              >
                <span className="flex items-center gap-2">
                  <Badge text={chain.short} />
                  {chain.label}
                </span>
                {!chain.enabled && (
                  <span className="text-xs text-muted">Soon</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
