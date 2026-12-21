import { drills, lessonById, listeningById, lessons, listenings, readingById, readings } from "../content";
import type { DayTask } from "../types";
import type { Persisted } from "./persist";
import { dueCount } from "./queue";
import { taughtSet } from "./taught";
import { drillUnlocked } from "./unlock";

export interface QueueItem {
  id: string;
  kind: "audio" | "reading" | "listening" | "writing";
  title: string;
  detail: string;
  minutes: number;
  href: string;
  done: boolean;
}

function finished(state: Persisted, kind: QueueItem["kind"], ref: string): boolean {
  return state.activities.some((activity) => activity.kind === kind && activity.ref === ref);
}

export function curriculumQueue(state: Persisted): QueueItem[] {
  const items: QueueItem[] = [];
  const sentenceLessons = lessons.filter((lesson) => !lesson.id.startsWith("h-"));
  const span = Math.max(sentenceLessons.length, readings.length, listenings.length);
  for (let index = 0; index < span; index += 1) {
    const lesson = sentenceLessons[index];
    if (lesson) {
      items.push({
        id: `audio:${lesson.id}`,
        kind: "audio",
        title: "Audio lesson",
        detail: lesson.title,
        minutes: lesson.minutes,
        href: `#/audio/${lesson.id}`,
        done: finished(state, "audio", lesson.id),
      });
    }
    const reading = readings[index];
    if (reading) {
      items.push({
        id: `reading:${reading.id}`,
        kind: "reading",
        title: "Reading",
        detail: reading.title,
        minutes: reading.minutes,
        href: `#/read/${reading.id}`,
        done: finished(state, "reading", reading.id),
      });
    }
    const listening = listenings[index];
    if (listening) {
      items.push({
        id: `listening:${listening.id}`,
        kind: "listening",
        title: "Listening",
        detail: listening.title,
        minutes: listening.minutes,
        href: `#/listen/${listening.id}`,
        done: finished(state, "listening", listening.id),
      });
    }
  }
  for (const drill of drills) {
    if (!drillUnlocked(drill, state)) continue;
    items.push({
      id: `writing:${drill.id}`,
      kind: "writing",
      title: "Sentence",
      detail: drill.en,
      minutes: 8,
      href: `#/write/${drill.id}`,
      done: finished(state, "writing", drill.id),
    });
  }
  return items;
}

export function nextQueueItems(state: Persisted, limit = 3): QueueItem[] {
  return curriculumQueue(state).filter((item) => !item.done).slice(0, limit);
}

export function reviewReady(state: Persisted): boolean {
  const taught = taughtSet(state);
  const allow = new Set([...taught.vocabIds, ...taught.grammarIds]);
  if (allow.size === 0) return false;
  if (dueCount(state, undefined, allow) > 0) return true;
  for (const id of allow) {
    if (!state.cards[id]) return true;
  }
  return false;
}

export function queueTasks(state: Persisted, day: string): DayTask[] {
  const tasks: DayTask[] = [];
  if (reviewReady(state)) {
    tasks.push({
      id: `${day}:review`,
      token: "review",
      title: "Review",
      detail: "Taught cards that are due, or ready to practice",
      minutes: 8,
      href: `#/study/mix?day=${day}`,
      quota: 1,
      auto: "review",
    });
  }
  for (const item of nextQueueItems(state, 3)) {
    tasks.push({
      id: `${day}:${item.id}`,
      token: item.kind,
      title: item.title,
      detail: item.detail,
      minutes: item.minutes,
      href: item.href,
      quota: 1,
      auto: item.kind,
      ref: item.id.split(":")[1],
    });
  }
  return tasks;
}

export function queueProgress(state: Persisted): { done: number; total: number; next: QueueItem | null } {
  const queue = curriculumQueue(state);
  const done = queue.filter((item) => item.done).length;
  return { done, total: queue.length, next: queue.find((item) => !item.done) ?? null };
}

export function lessonLines(id: string): { ko: string; en: string }[] {
  const lesson = lessonById.get(id);
  if (lesson) return lesson.items.map((item) => ({ ko: item.ko, en: item.en }));
  const reading = readingById.get(id);
  if (reading) return reading.paragraphs.map((paragraph) => ({ ko: paragraph.ko.replace(/\{\{|\}\}/g, ""), en: paragraph.en ?? reading.title }));
  const listening = listeningById.get(id);
  if (listening) return listening.clips.flatMap((clip) => clip.lines.map((line) => ({ ko: line.ko, en: line.en })));
  return [];
}
