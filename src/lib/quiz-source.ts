import { grammar, grammarById, lessonById, listeningById, readingById, vocab, vocabById } from "../content";
import { cleanPhrase } from "./taught";
import { unitById } from "./syllabus";
import type { QuizItem } from "./quiz";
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
  if (source === "unit") return unitSeeds(ref);
  if (source === "practice") return practiceSeeds(taught);
  return [];
}

/**
 * A unit test covers that whole unit, taught or not: it is how she tests out.
 * Distractors come from the same unit only.
 */
export function unitSeeds(unitId: string): QuizSeed[] {
  const unit = unitById.get(unitId);
  if (!unit) return [];
  const seeds: QuizSeed[] = [];
  const words = unit.vocabIds.map((id) => vocabById.get(id)).filter((word) => word != null);
  // Spread the word questions across the unit, not just its first words.
  const step = Math.max(1, Math.floor(words.length / 8));
  for (let index = 0; index < words.length; index += step) {
    const word = words[index]!;
    seeds.push({ ko: word.ko, en: word.en, skill: "vocab", vocabId: word.id });
  }
  for (const id of unit.grammarIds) {
    const pattern = grammarById.get(id);
    for (const example of pattern?.examples.slice(0, 2) ?? []) {
      seeds.push({ ko: cleanPhrase(example.ko), en: example.en, skill: "grammar", grammarId: id });
    }
  }
  const lesson = unit.audioId ? lessonById.get(unit.audioId) : null;
  for (const line of lesson?.items.filter((_, index) => index % 2 === 0) ?? []) {
    seeds.push({ ko: cleanPhrase(line.ko), en: line.en, skill: "listening" });
  }
  return interleave(seeds);
}

function interleave(seeds: QuizSeed[]): QuizSeed[] {
  const groups = ["vocab", "grammar", "listening", "reading"].map((skill) => seeds.filter((seed) => seed.skill === skill));
  const out: QuizSeed[] = [];
  while (groups.some((group) => group.length)) for (const group of groups) if (group.length) out.push(group.shift()!);
  return out;
}

/** Reading and listening questions from the unit's own passages, as quiz items. */
export function unitPassageItems(unitId: string): QuizItem[] {
  const unit = unitById.get(unitId);
  if (!unit) return [];
  const items: QuizItem[] = [];
  const reading = unit.readingId ? readingById.get(unit.readingId) : null;
  for (const question of reading?.questions.slice(0, 2) ?? []) {
    items.push({
      id: `unit-${question.id}`,
      kind: "meaning",
      skill: "reading",
      prompt: `${reading!.title}: ${question.stem}`,
      promptKo: question.stemKo ?? reading!.paragraphs.map((paragraph) => cleanPhrase(paragraph.ko)).join(" "),
      choices: question.choices,
      answer: question.answer,
      why: question.why,
    });
  }
  const listening = unit.listeningId ? listeningById.get(unit.listeningId) : null;
  for (const clip of listening?.clips.slice(0, 2) ?? []) {
    const question = clip.questions[0];
    if (!question) continue;
    items.push({
      id: `unit-${question.id}`,
      kind: "listening",
      skill: "listening",
      prompt: question.stem,
      audioKo: clip.lines.map((line) => line.ko).join(" "),
      choices: question.choices,
      answer: question.answer,
      why: question.why,
    });
  }
  return items;
}

export function quizTitle(source: string, ref: string): string {
  if (source === "audio") return lessonById.get(ref)?.title ?? "Audio lesson";
  if (source === "read") return readingById.get(ref)?.title ?? "Reading";
  if (source === "listen") return listeningById.get(ref)?.title ?? "Listening";
  if (source === "study") return ref === "grammar" ? "Grammar session" : ref === "mix" ? "Mixed session" : "Word session";
  if (source === "plan") return `Plan day ${ref}`;
  if (source === "practice") return "Mini mock · taught units only";
  if (source === "unit") {
    const unit = unitById.get(ref);
    return unit ? `Unit ${unit.number} test · ${unit.title}` : "Unit test";
  }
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
    seeds.push(...taught.phrases.map((phrase) => phraseSeed(phrase, phrase.source === "reading" ? "reading" : "listening")));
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

/** Mini mock: everything taught so far, mixed. Nothing else. */
function practiceSeeds(taught: TaughtView): QuizSeed[] {
  const seeds: QuizSeed[] = [];
  for (const id of taught.vocabIds) {
    const seed = vocabSeed(id, taught);
    if (seed) seeds.push(seed);
  }
  for (const id of taught.grammarIds) seeds.push(...grammarSeedList(id, taught));
  seeds.push(...taught.phrases.filter((phrase) => phrase.ko.includes(" ")).map((phrase) => phraseSeed(phrase, phrase.source === "reading" ? "reading" : "listening")));
  // A different mix each day, the same mix within a day.
  const salt = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ""));
  const shuffled = uniqueSeeds(seeds)
    .map((seed, index) => ({ seed, key: (index * 7919 + salt) % 10007 }))
    .sort((a, b) => a.key - b.key)
    .map((entry) => entry.seed);
  return interleave(shuffled);
}

/** Reading and listening questions from passages she finished. */
export function practicePassageItems(state: Persisted): QuizItem[] {
  const statuses = new Set(
    state.activities.filter((activity) => (activity.kind === "reading" || activity.kind === "listening") && activity.ref).map((activity) => activity.ref!),
  );
  return [...unitById.values()]
    .filter((unit) => (unit.readingId && statuses.has(unit.readingId)) || (unit.listeningId && statuses.has(unit.listeningId)))
    .flatMap((unit) => unitPassageItems(unit.id).slice(0, 1))
    .slice(0, 4);
}
