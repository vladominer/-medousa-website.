export function EqualHousingIcon({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Equal Housing Opportunity">
      <path d="M32 6 4 28h7v28h42V28h7L32 6Z" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
      <rect x="20" y="32" width="24" height="5" fill="currentColor" />
      <rect x="20" y="42" width="24" height="5" fill="currentColor" />
    </svg>
  );
}
