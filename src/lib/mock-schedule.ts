function localISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

function addDays(d: Date, n: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  next.setDate(next.getDate() + n);
  return next;
}

const START = "2026-12-04";
const END = "2027-07-10";
const EXAM = "2027-07-11";

export interface MockSlot {
  id: string;
  date: string;
  kind: "full" | "section";
  paper: "I" | "II";
  minutes: number;
  start: string;
  title: string;
  detail: string;
  href: string;
  matchRef: string;
}

export interface MockMove {
  to: string;
  at: string;
}

function fullPaper(key: string, id: string, extra: boolean): MockSlot {
  const early = key < "2027-03-01";
  const paper: "I" | "II" = early ? "I" : "II";
  return {
    id,
    date: key,
    kind: "full",
    paper,
    minutes: early ? 100 : 180,
    start: "09:00",
    title: extra ? "Extra Sunday mock" : "Sunday mock",
    detail: extra
      ? "From June, a second Sunday-style mock sits on Wednesday at 9:00. It stays a mini until a full TOPIK I is unlocked."
      : "Sunday 9:00, like the real test. Until 40 words, 8 patterns, and 24 sentences, this is a mini mock from lessons you have finished.",
    href: early ? "#/exam/sample-topik-i" : "#/exam/sample-topik-ii",
    matchRef: early ? "sample-topik-i" : "sample-topik-ii",
  };
}

function sectionPaper(key: string, index: number): MockSlot {
  const advanced = key >= "2027-03-01";
  const cycle = advanced ? (["listening", "reading", "writing"] as const) : (["listening", "reading"] as const);
  const skill = cycle[index % cycle.length]!;
  const paper: "I" | "II" = advanced ? "II" : "I";
  const matchRef =
    paper === "I"
      ? skill === "listening"
        ? "mock-i-listen"
        : "mock-i-read"
      : skill === "listening"
        ? "mock-ii-listen"
        : skill === "reading"
          ? "mock-ii-read"
          : "mock-ii-write";
  return {
    id: `section:${key}`,
    date: key,
    kind: "section",
    paper,
    minutes: skill === "writing" ? 20 : 12,
    start: "16:00",
    title: "Thursday mock",
    detail: "Thursday at 16:00. One short section from what you have studied. The skill label rotates each week.",
    href: `#/mock/${matchRef}`,
    matchRef,
  };
}

export function scheduledMocks(): MockSlot[] {
  const slots: MockSlot[] = [];
  let thursday = 0;
  for (let cursor = parseISODate(START); localISO(cursor) <= END; cursor = addDays(cursor, 1)) {
    const key = localISO(cursor);
    if (key === EXAM) continue;
    const weekday = cursor.getDay();
    if (weekday === 0) slots.push(fullPaper(key, `full:${key}`, false));
    if (key >= "2027-06-01" && weekday === 3) slots.push(fullPaper(key, `full-extra:${key}`, true));
    if (weekday === 4) {
      slots.push(sectionPaper(key, thursday));
      thursday += 1;
    }
  }
  return slots;
}

export function placedMocks(moves: Record<string, MockMove | undefined>): Array<MockSlot & { when: string }> {
  return scheduledMocks().map((slot) => ({ ...slot, when: moves[slot.id]?.to ?? slot.date }));
}

export function dayAfter(iso: string): string | null {
  const next = localISO(addDays(parseISODate(iso), 1));
  if (next >= EXAM) return null;
  return next;
}
