/**
 * 한걸음 mark: the jamo ㅎ drawn as one step up, with a small coral "next step" dot.
 * Same geometry as public/favicon.svg and the app icons.
 */
import { useId } from "react";

export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  // Each mark needs its own gradient id: a hidden copy (the desktop sidebar on a phone) would hide a shared one.
  const gradient = `hg-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4762F0" />
          <stop offset="1" stopColor="#2638B8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradient})`} />
      <path d="M27 15h10" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M18 24h28" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <circle cx="32" cy="40" r="10" fill="none" stroke="#fff" strokeWidth="5" />
      <circle cx="49" cy="51" r="4.5" fill="#FF7A59" />
    </svg>
  );
}

export function Logo({ subtitle = true }: { subtitle?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-none">
        <span className="ko block text-xl font-bold tracking-tight">한걸음</span>
        {subtitle ? <span className="mt-0.5 block text-xs text-muted">TOPIK, one step a day</span> : null}
      </span>
    </span>
  );
}
