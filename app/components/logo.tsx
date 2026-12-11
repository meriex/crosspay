export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path d="M8 24 L23 9" stroke="var(--accent-fg)" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M15 8.5 H23.5 V17"
        stroke="var(--accent-fg)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M8 8.5 L12.5 13" stroke="var(--accent-fg)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}