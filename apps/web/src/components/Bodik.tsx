// Maskot Bodík (docs/BRAND.md). Nálady: chill, hype, hmm, sleep.
export type Mood = "chill" | "hype" | "hmm" | "sleep";
export function Bodik({ mood = "chill", size = 64, className }: { mood?: Mood; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} role="img" aria-label="Bodík">
      <ellipse cx="60" cy="112" rx="34" ry="5" fill="#000" opacity=".15" />
      <path d="M60 104C24 80 10 62 10 42 10 24 24 12 40 12c9 0 16 4 20 11 4-7 11-11 20-11 16 0 30 12 30 30 0 20-14 38-50 62z" fill="#ff2e7e" stroke="#17121f" strokeWidth="5" />
      <path d="M24 38c2-10 9-16 18-16" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".7" />
      <rect x="88" y="44" width="10" height="44" rx="3" transform="rotate(28 93 66)" fill="#ffb21e" stroke="#17121f" strokeWidth="4" />
      {mood === "hype" && (<><path d="M40 46l8 4M80 46l-8 4" stroke="#17121f" strokeWidth="5" strokeLinecap="round" /><path d="M46 62q14 14 28 0z" fill="#17121f" /></>)}
      {mood === "chill" && (<><circle cx="48" cy="52" r="6" fill="#17121f" /><circle cx="74" cy="52" r="6" fill="#17121f" /><path d="M50 68q11 8 22 0" fill="none" stroke="#17121f" strokeWidth="5" strokeLinecap="round" /></>)}
      {mood === "hmm" && (<><circle cx="48" cy="52" r="6" fill="#17121f" /><circle cx="74" cy="52" r="6" fill="#17121f" /><path d="M50 70h20" stroke="#17121f" strokeWidth="5" strokeLinecap="round" /></>)}
      {mood === "sleep" && (<path d="M42 54q6 4 12 0M68 54q6 4 12 0" fill="none" stroke="#17121f" strokeWidth="5" strokeLinecap="round" />)}
    </svg>
  );
}
