import { grammar, lessonById, listeningById, readingById, vocab, vocabById } from "../content";
import { dayContext } from "./plan";
import type { Persisted } from "./persist";
import type { QuizSeed, QuizSkill } from "./quiz";
import { sessionIds } from "./queue";
import { lineForVocab, linesForGrammar, taughtSet, type TaughtPhrase, type TaughtView } from "./taught";

export function seedsFor(source: string, ref: string, state: Persisted, storedIds: string[] = []): QuizSeed[] {
  const taught = taughtSet(state);
  if (source === "audio") return phraseSeeds(taught, ref, "listening");
  if (source === "read") return phraseSeeds(taught, ref, "reading");
  if (source === "listen") return phraseSeeds(taught, ref, "listening");
  if (source === "study") return studySeeds(ref, storedIds, state, taught);
  if (source === "plan") return planSeeds(ref, state, taught);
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

function phraseSeeds(taught: TaughtView, ref: string, skill: QuizSkill): QuizSeed[] {
  return uniqueSeeds(taught.phrases.filter((phrase) => phrase.ref === ref).map((phrase) => phraseSeed(phrase, skill)));
}

function phraseSeed(phrase: TaughtPhrase, skill: QuizSkill): QuizSeed {
  return { ko: phrase.ko, en: phrase.en, skill: phrase.ko.includes(" ") ? skill : "vocab" };
}

function vocabSeed(id: string, taught: TaughtView): QuizSeed | null {
  const line = lineForVocab(id, taught);
  if (!line) return null;
  return { ko: line.ko, en: line.en, skill: "vocab", vocabId: id };
}

function grammarSeedList(id: string, taught: TaughtView): QuizSeed[] {
  return linesForGrammar(id, taught).map((line) => ({
    ko: line.ko,
    en: line.en,
    skill: "grammar" as const,
    grammarId: id,
  }));
}

function studySeeds(mode: string, ids: string[], state: Persisted, taught: TaughtView): QuizSeed[] {
  const day = dayContext(new Date());
  const allowIds = new Set(mode === "grammar" ? taught.grammarIds : mode === "mix" ? [...taught.vocabIds, ...taught.grammarIds] : taught.vocabIds);
  const stored = ids.filter((id) => allowIds.has(id));
  const queue =
    stored.length > 0
      ? stored
      : mode === "grammar"
        ? sessionIds({
            items: grammar.filter((item) => allowIds.has(item.id)),
            state,
            levels: day.levels,
            newLimit: 6,
            preferIds: day.theme?.grammarIds,
            allowIds,
          })
        : mode === "mix"
          ? [
              ...sessionIds({ items: vocab.filter((item) => taught.vocabIds.includes(item.id)), state, levels: day.levels, newLimit: 8, topics: day.theme?.topics, allowIds: new Set(taught.vocabIds) }),
              ...sessionIds({
                items: grammar.filter((item) => taught.grammarIds.includes(item.id)),
                state,
                levels: day.levels,
                newLimit: 2,
                preferIds: day.theme?.grammarIds,
                allowIds: new Set(taught.grammarIds),
              }),
            ]
          : sessionIds({
              items: vocab.filter((item) => allowIds.has(item.id)),
              state,
              levels: day.levels,
              newLimit: 8,
              topics: day.theme?.topics,
              allowIds,
            });
  const seeds: QuizSeed[] = [];
  for (const id of queue) {
    if (vocabById.has(id)) {
      const seed = vocabSeed(id, taught);
      if (seed) seeds.push(seed);
    }
    if (taught.grammarIds.includes(id)) seeds.push(...grammarSeedList(id, taught));
  }
  return uniqueSeeds(seeds);
}

function planSeeds(date: string, state: Persisted, taught: TaughtView): QuizSeed[] {
  const seeds: QuizSeed[] = [];
  const today = state.activities.filter((activity) => activity.day === date);
  for (const activity of today) {
    if (!activity.ref) continue;
    if (activity.kind === "audio") seeds.push(...phraseSeeds(taught, activity.ref, "listening"));
    if (activity.kind === "reading") seeds.push(...phraseSeeds(taught, activity.ref, "reading"));
    if (activity.kind === "listening") seeds.push(...phraseSeeds(taught, activity.ref, "listening"));
    if (activity.kind === "vocab") {
      const seed = vocabSeed(activity.ref, taught);
      if (seed) seeds.push(seed);
    }
    if (activity.kind === "grammar") seeds.push(...grammarSeedList(activity.ref, taught));
  }
  if (seeds.length < 5) {
    const lines = taught.phrases.filter((phrase) => phrase.source !== "hangul");
    const spoken = lines.length > 0 ? lines : taught.phrases;
    seeds.push(...spoken.map((phrase) => phraseSeed(phrase, phrase.source === "reading" ? "reading" : phrase.source === "hangul" ? "vocab" : "listening")));
    for (const id of taught.vocabIds) {
      const seed = vocabSeed(id, taught);
      if (seed) seeds.push(seed);
    }
    for (const id of taught.grammarIds) seeds.push(...grammarSeedList(id, taught));
  }
  return uniqueSeeds(seeds);
}

function uniqueSeeds(seeds: QuizSeed[]): QuizSeed[] {
  const seen = new Set<string>();
  const unique: QuizSeed[] = [];
  for (const seed of seeds) {
    if (!seed.ko || !seed.en) continue;
    const key = `${seed.ko}|${seed.en}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(seed);
  }
  return unique;
}
