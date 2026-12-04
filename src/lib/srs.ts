export type CardKind = "vocab" | "grammar";
export type Grade = "again" | "hard" | "good" | "easy";

export interface CardState {
  id: string;
  kind: CardKind;
  ease: number;
  interval: number;
  reps: number;
  lapses: number;
  due: string;
  last?: string;
  learning: boolean;
}

const QUALITY: Record<Grade, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

export function newCard(id: string, kind: CardKind, now = new Date()): CardState {
  return {
    id,
    kind,
    ease: 2.5,
    interval: 0,
    reps: 0,
    lapses: 0,
    due: now.toISOString(),
    learning: true,
  };
}

/**
 * SM-2 (SuperMemo 2).
 * Quality q is 0–5. Again is 1, Hard 3, Good 4, Easy 5.
 * EF' = EF + (0.1 − (5−q) × (0.08 + (5−q) × 0.02)), minimum 1.3.
 * A miss schedules a 10-minute same-session step instead of waiting a full day.
 */
export function reviewCard(card: CardState, grade: Grade, now = new Date()): CardState {
  const q = QUALITY[grade];
  let ease = card.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (ease < 1.3) ease = 1.3;

  if (q < 3) {
    const due = new Date(now.getTime() + 10 * 60 * 1000);
    return {
      ...card,
      ease: Math.max(1.3, card.ease - 0.2),
      interval: 0,
      reps: 0,
      lapses: card.lapses + 1,
      learning: true,
      due: due.toISOString(),
      last: now.toISOString(),
    };
  }

  let interval: number;
  if (card.reps === 0) interval = grade === "easy" ? 3 : 1;
  else if (card.reps === 1) interval = grade === "hard" ? 3 : grade === "easy" ? 8 : 6;
  else {
    const bonus = grade === "easy" ? 1.3 : grade === "hard" ? 0.85 : 1;
    interval = Math.max(1, Math.round(card.interval * ease * bonus));
  }

  const due = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  due.setDate(due.getDate() + interval);
  due.setHours(4, 0, 0, 0);

  return {
    ...card,
    ease,
    interval,
    reps: card.reps + 1,
    learning: false,
    due: due.toISOString(),
    last: now.toISOString(),
  };
}

export function previewLabel(card: CardState | undefined, grade: Grade, kind: CardKind): string {
  const next = reviewCard(card ?? newCard("_", kind), grade);
  if (grade === "again") return "10 min";
  if (next.interval <= 1) return "1 day";
  return `${next.interval} days`;
}

export function isDue(card: CardState, now = new Date()): boolean {
  return new Date(card.due).getTime() <= now.getTime();
}
