"use client";

import { useEffect, useRef, useState } from "react";

const ASSETS = [
  { value: "eth", label: "ETH", short: "Ξ" },
  { value: "usdc", label: "USDC", short: "U" },
] as const;

export default function AssetSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = ASSETS.find((asset) => asset.value === value);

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
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-fg">
              {current.short}
            </span>
            {current.label}
          </span>
        ) : (
          <span className="text-muted">Choose asset</span>
        )}
        <span className="text-muted">▾</span>
      </button>

      {open && (
        <ul className="absolute z-20 mt-2 w-full overflow-auto rounded-2xl border border-line bg-surface p-1 shadow-lg">
          {ASSETS.map((asset) => (
            <li key={asset.value}>
              <button
                type="button"
                onClick={() => {
                  onChange(asset.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-sm transition hover:bg-surface2 ${
                  asset.value === value ? "bg-surface2" : ""
                }`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-fg">
                  {asset.short}
                </span>
                {asset.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
