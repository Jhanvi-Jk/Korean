export function Mascot({ mood = "happy" }: { mood?: "happy" | "stamp" }) {
  return (
    <svg viewBox="0 0 80 80" className={`h-16 w-16 ${mood === "stamp" ? "stamp" : "mascot"}`} aria-hidden="true">
      <circle cx="40" cy="42" r="26" fill="#f4c7a1" />
      <circle cx="22" cy="28" r="10" fill="#f4c7a1" />
      <circle cx="58" cy="28" r="10" fill="#f4c7a1" />
      <circle cx="22" cy="28" r="5" fill="#fff8ee" />
      <circle cx="58" cy="28" r="5" fill="#fff8ee" />
      <path d="M28 44c4 6 20 6 24 0" fill="none" stroke="#2c2118" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="40" r="2" fill="#2c2118" />
      <circle cx="48" cy="40" r="2" fill="#2c2118" />
      <path d="M36 48c2 3 6 3 8 0" fill="none" stroke="#c23b22" strokeWidth="2" strokeLinecap="round" />
      <path d="M54 58c8 2 14 8 14 14" fill="none" stroke="#f4c7a1" strokeWidth="6" strokeLinecap="round" />
      {mood === "stamp" ? (
        <circle cx="62" cy="18" r="10" fill="none" stroke="#c23b22" strokeWidth="2" />
      ) : null}
    </svg>
  );
}

export function Seal({ label }: { label: string }) {
  return (
    <span className="stamp inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-persimmon text-[10px] font-bold text-persimmon">
      {label}
    </span>
  );
}
