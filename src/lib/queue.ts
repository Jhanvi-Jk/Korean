import type { Level } from "../types";
import type { Persisted } from "./persist";
import { isDue, type CardState } from "./srs";

interface QueueItem {
  id: string;
  level: Level;
  topic?: string;
}

export function sessionIds(options: {
  items: QueueItem[];
  state: Persisted;
  levels: Level[];
  newLimit: number;
  now?: Date;
  preferIds?: string[];
  topics?: string[];
}): string[] {
  const now = options.now ?? new Date();
  const due = options.items
    .filter((item) => {
      const card = options.state.cards[item.id];
      return card ? isDue(card, now) : false;
    })
    .map((item) => item.id);
  const prefer = new Set(options.preferIds ?? []);
  const dueQueue = [...due.filter((id) => prefer.has(id)), ...due.filter((id) => !prefer.has(id))].slice(0, 15);
  const fresh = options.items.filter((item) => !options.state.cards[item.id]);
  const topicSet = new Set(options.topics ?? []);
  const preferredFresh = fresh.filter(
    (item) => prefer.has(item.id) || (topicSet.has(item.topic ?? "") && options.levels.includes(item.level)),
  );
  const levelFresh = fresh.filter((item) => options.levels.includes(item.level));
  const pool = preferredFresh.length ? preferredFresh : levelFresh.length ? levelFresh : fresh;
  const room = Math.max(0, 20 - dueQueue.length);
  const news = pool.slice(0, Math.min(options.newLimit, room)).map((item) => item.id);
  return [...new Set([...dueQueue, ...news])];
}

export function dueCount(state: Persisted, now = new Date()): number {
  return Object.values(state.cards).filter((card: CardState) => isDue(card, now)).length;
}
