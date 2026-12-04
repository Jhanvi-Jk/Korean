export const EXAM_DATE = "2027-07-11";
export const PLAN_START = "2026-12-04";
export const PLAN_END = "2027-07-10";

export function localISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}

export function daysBetween(a: Date, b: Date): number {
  const ua = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const ub = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  return Math.round((ub - ua) / 86400000);
}

export function formatPretty(d: Date): string {
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatMonth(d: Date): string {
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

export function sameDay(a: Date, b: Date): boolean {
  return localISO(a) === localISO(b);
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
