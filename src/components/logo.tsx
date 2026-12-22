/** Q com a perna terracota. A mesma forma está em scripts/icon.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className} fill="none">
      <circle cx="23" cy="22" r="14.5" stroke="currentColor" strokeWidth="6.5" />
      <path d="M27.5 27.5 40 41" stroke="var(--logo-tail)" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}
