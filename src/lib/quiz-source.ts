import { grammarById, lessonById, listeningById, readingById, vocab, vocabById } from "../content";
import { dayContext } from "./plan";
import { sessionIds } from "./queue";
import type { QuizSeed } from "./quiz";
import type { Persisted } from "./persist";
import { parseISODate } from "./dates";
import { buildDay } from "./plan";

export function seedsFor(source: string, ref: string, state: Persisted, storedIds: string[] = []): QuizSeed[] {
  if (source === "audio") return audioSeeds(ref);
  if (source === "read") return readingSeeds(ref);
  if (source === "listen") return listeningSeeds(ref);
  if (source === "study") return studySeeds(ref, storedIds, state);
  if (source === "plan") return planSeeds(ref, state);
  return [];
}

export function quizTitle(source: string, ref: string): string {
  if (source === "audio") return lessonById.get(ref)?.title ?? "Audio lesson";
  if (source === "read") return readingById.get(ref)?.title ?? "Reading";
  if (source === "listen") return listeningById.get(ref)?.title ?? "Listening";
  if (source === "study") return ref === "grammar" ? "Grammar session" : ref === "mix" ? "Mixed session" : "Word session";
  if (source === "plan") return `Plan day ${ref}`;
  return "Quiz";
}

function audioSeeds(id: string): QuizSeed[] {
  const lesson = lessonById.get(id);
  if (!lesson) return [];
  return lesson.items.map((item) => ({ ko: item.ko, en: item.en, skill: "listening" as const }));
}

function readingSeeds(id: string): QuizSeed[] {
  const passage = readingById.get(id);
  if (!passage) return [];
  const seeds: QuizSeed[] = [];
  for (const paragraph of passage.paragraphs) {
    if (paragraph.ko.includes(" ")) seeds.push({ ko: paragraph.ko, en: passage.title, skill: "reading" });
    for (const [word, gloss] of Object.entries(paragraph.glosses)) {
      seeds.push({ ko: word, en: gloss, skill: "vocab" });
    }
  }
  return seeds;
}

function listeningSeeds(id: string): QuizSeed[] {
  const set = listeningById.get(id);
  if (!set) return [];
  const seeds: QuizSeed[] = [];
  for (const clip of set.clips) {
    for (const line of clip.lines) seeds.push({ ko: line.ko, en: line.en, skill: "listening" });
  }
  return seeds;
}

function studySeeds(mode: string, ids: string[], state: Persisted): QuizSeed[] {
  const day = dayContext(new Date());
  const queue =
    ids.length > 0
      ? ids
      : mode === "grammar"
        ? sessionIds({ items: [...grammarById.values()], state, levels: day.levels, newLimit: 6, preferIds: day.theme?.grammarIds })
        : sessionIds({ items: vocab, state, levels: day.levels, newLimit: 8, topics: day.theme?.topics });
  const seeds: QuizSeed[] = [];
  for (const id of queue) {
    const word = vocabById.get(id);
    if (word) seeds.push({ ko: word.ko, en: word.en, skill: "vocab", vocabId: word.id });
    const pattern = grammarById.get(id);
    if (pattern) {
      seeds.push({ ko: pattern.pattern, en: pattern.meaning, skill: "grammar", grammarId: pattern.id });
      const example = pattern.examples[0];
      if (example) seeds.push({ ko: example.ko, en: example.en, skill: "grammar", grammarId: pattern.id });
    }
  }
  return seeds;
}

function planSeeds(date: string, state: Persisted): QuizSeed[] {
  const when = parseISODate(date);
  const plan = buildDay(when);
  const context = dayContext(when);
  const seeds: QuizSeed[] = [];
  for (const task of plan.tasks) {
    if (task.auto === "audio" && task.ref) seeds.push(...audioSeeds(task.ref));
    if (task.auto === "reading" && task.ref) seeds.push(...readingSeeds(task.ref));
    if (task.auto === "listening" && task.ref) seeds.push(...listeningSeeds(task.ref));
    if (task.auto === "vocab" || task.auto === "review") {
      const ids = sessionIds({ items: vocab, state, levels: context.levels, newLimit: 6, topics: context.theme?.topics });
      for (const id of ids) {
        const word = vocabById.get(id);
        if (word) seeds.push({ ko: word.ko, en: word.en, skill: "vocab", vocabId: word.id });
      }
    }
    if (task.auto === "grammar") {
      for (const id of context.theme?.grammarIds ?? []) {
        const pattern = grammarById.get(id);
        if (!pattern) continue;
        seeds.push({ ko: pattern.pattern, en: pattern.meaning, skill: "grammar", grammarId: pattern.id });
        const example = pattern.examples[0];
        if (example) seeds.push({ ko: example.ko, en: example.en, skill: "grammar", grammarId: pattern.id });
      }
    }
  }
  return seeds;
}
