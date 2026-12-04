export function Scene({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 80 64" className="h-16 w-full" aria-hidden>
      <rect width="80" height="64" rx="10" fill="#fffdf8" />
      {shapes(id)}
    </svg>
  );
}

function shapes(id: string) {
  const ink = "#1c1916";
  const accent = "#e15b2a";
  const pine = "#1f6b56";
  if (id === "umbrella") {
    return (
      <>
        <path d="M16 30c8-14 40-14 48 0" fill="none" stroke={accent} strokeWidth="3" />
        <path d="M16 30h48" stroke={accent} strokeWidth="3" />
        <path d="M40 30v16" stroke={ink} strokeWidth="2" />
        <path d="M40 46h8" stroke={ink} strokeWidth="2" />
        <path d="M22 18v6M40 12v6M58 18v6" stroke={pine} strokeWidth="2" />
      </>
    );
  }
  if (id === "soccer") {
    return (
      <>
        <circle cx="40" cy="34" r="16" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M40 22l6 6h-12zM28 36l6 8M52 36l-6 8" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M18 54h44" stroke={pine} strokeWidth="2" />
      </>
    );
  }
  if (id === "bowl") {
    return (
      <>
        <path d="M18 36h44c-2 12-42 12-44 0z" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M30 24c0 6 4 6 4 0M40 20c0 8 4 8 4 0M50 24c0 6 4 6 4 0" fill="none" stroke={accent} strokeWidth="2" />
      </>
    );
  }
  if (id === "bed") {
    return (
      <>
        <path d="M16 40h48v8H16z" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M16 40V28h14v12" fill="none" stroke={pine} strokeWidth="2" />
        <path d="M18 52v-4M62 52v-4" stroke={ink} strokeWidth="2" />
      </>
    );
  }
  if (id === "books") {
    return (
      <>
        <path d="M22 18h10v30H22zM34 22h10v26H34zM46 16h10v32H46z" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M46 16h10v8H46z" fill={accent} />
      </>
    );
  }
  if (id === "bus") {
    return (
      <>
        <rect x="16" y="18" width="48" height="28" rx="4" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M24 26h10v8H24zM40 26h10v8H40z" stroke={pine} strokeWidth="2" />
        <circle cx="28" cy="50" r="3" fill={ink} />
        <circle cx="54" cy="50" r="3" fill={ink} />
      </>
    );
  }
  if (id === "bike") {
    return (
      <>
        <circle cx="26" cy="42" r="10" fill="none" stroke={ink} strokeWidth="2" />
        <circle cx="56" cy="42" r="10" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M26 42l12-14h12l6 14" fill="none" stroke={pine} strokeWidth="2" />
      </>
    );
  }
  if (id === "library") {
    return (
      <>
        <path d="M18 16h44v32H18z" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M18 28h44M18 38h44M30 16v32M44 16v32" stroke={pine} strokeWidth="2" />
      </>
    );
  }
  if (id === "pharmacy") {
    return (
      <>
        <rect x="28" y="14" width="24" height="36" rx="3" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M40 22v16M32 30h16" stroke={accent} strokeWidth="3" />
      </>
    );
  }
  if (id === "park") {
    return (
      <>
        <circle cx="32" cy="28" r="12" fill={pine} />
        <path d="M32 40v12" stroke={ink} strokeWidth="2" />
        <path d="M16 52h48" stroke={ink} strokeWidth="2" />
      </>
    );
  }
  if (id === "cafe") {
    return (
      <>
        <path d="M24 26h28v16H24z" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M52 30h6v8h-6" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M30 18c2 4 8 4 10 0" fill="none" stroke={accent} strokeWidth="2" />
      </>
    );
  }
  if (id === "market") {
    return (
      <>
        <path d="M14 28h52l-6-10H20z" fill={accent} />
        <path d="M22 28v18h36V28" fill="none" stroke={ink} strokeWidth="2" />
      </>
    );
  }
  if (id === "train") {
    return (
      <>
        <rect x="12" y="24" width="56" height="20" rx="4" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M20 30h8v8h-8zM36 30h8v8h-8zM52 30h8v8h-8z" stroke={pine} strokeWidth="2" />
      </>
    );
  }
  if (id === "phone") {
    return (
      <>
        <rect x="30" y="12" width="20" height="40" rx="4" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M36 44h8" stroke={accent} strokeWidth="2" />
      </>
    );
  }
  if (id === "snow") {
    return (
      <>
        <path d="M40 14v32M26 22l28 20M26 42l28-20" stroke={pine} strokeWidth="2" />
        <circle cx="18" cy="18" r="2" fill={ink} />
        <circle cx="62" cy="20" r="2" fill={ink} />
      </>
    );
  }
  if (id === "class") {
    return (
      <>
        <rect x="16" y="12" width="48" height="22" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M24 44h32v8H24z" fill="none" stroke={pine} strokeWidth="2" />
      </>
    );
  }
  if (id === "music") {
    return <path d="M34 46V18l20-4v28" fill="none" stroke={ink} strokeWidth="2" />;
  }
  if (id === "grocery") {
    return (
      <>
        <path d="M24 24h32l-4 24H28z" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M32 24c0-6 16-6 16 0" fill="none" stroke={accent} strokeWidth="2" />
      </>
    );
  }
  return <circle cx="40" cy="32" r="12" fill="none" stroke={ink} strokeWidth="2" />;
}
