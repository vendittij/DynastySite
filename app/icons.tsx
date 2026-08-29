/** Simple inline SVG icons — sized 1em so they sit inline with text, colored via currentColor. */

export function TrophyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M6 4h12v2h2v2a4 4 0 0 1-4 4h-.35A5.5 5.5 0 0 1 13 15.9V18h3v2H8v-2h3v-2.1A5.5 5.5 0 0 1 8.35 12H8a4 4 0 0 1-4-4V6h2V4zm0 4H5a2 2 0 0 0 2 2V8zm12 0v2a2 2 0 0 0 2-2h-2z" />
      <rect x="7" y="19" width="10" height="2" rx="0.5" />
    </svg>
  );
}

export function ToiletIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" className={className}>
      <rect x="6" y="3" width="9" height="5" rx="1" />
      <path d="M5 10a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2c0 4-1.5 6.5-4 7.3V19h-5v-1.7c-2.5-.8-4-3.3-4-7.3z" />
      <rect x="4" y="19" width="14" height="2" rx="0.5" />
    </svg>
  );
}
