import Image from "next/image";

export default function CoinGeckoCredit({ className = "" }: { className?: string }) {
  return (
    <p className={`flex items-center gap-1 text-xs text-muted ${className}`}>
      Data provided by{" "}
      <a
        href="https://www.coingecko.com/en/api/?utm_source=crosspay&utm_medium=referral"
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center underline underline-offset-2"
        aria-label="CoinGecko API"
      >
        <Image
          src="/CGAPI-Lockup@2x.png"
          alt="CoinGecko API"
          width={2000}
          height={363}
          className="h-auto w-20 dark:hidden"
        />
        <Image
          src="/CGAPI-Lockup@2x-1.png"
          alt="CoinGecko API"
          width={2000}
          height={363}
          className="hidden h-auto w-20 dark:block"
        />
      </a>
    </p>
  );
}
