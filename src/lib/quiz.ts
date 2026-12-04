export type QuizKind = "meaning" | "listening" | "blank" | "order";
export type QuizSkill = "vocab" | "grammar" | "listening" | "reading";

export interface QuizSeed {
  ko: string;
  en: string;
  skill: QuizSkill;
  vocabId?: string;
  grammarId?: string;
}

export interface QuizItem {
  id: string;
  kind: QuizKind;
  skill: QuizSkill;
  prompt: string;
  promptKo?: string;
  audioKo?: string;
  choices: string[];
  answer: number;
  why: string;
  vocabId?: string;
  grammarId?: string;
}

const KINDS: QuizKind[] = ["meaning", "listening", "blank", "order"];
const EXTRA_EN = ["a train station", "please wait a minute", "it is cold today", "see you tomorrow", "the classroom", "I like soup"];
const EXTRA_KO = ["역에서 기다려요", "잠시만 기다리세요", "오늘 추워요", "내일 봐요", "교실에 있어요", "국을 좋아해요"];

function tokens(ko: string): string[] {
  return ko.replace(/[?.!…]/g, "").split(/\s+/).filter((word) => word.length > 0);
}

function pickChoices(correct: string, pool: string[], salt: number): { choices: string[]; answer: number } {
  const seen = new Set([correct]);
  const wrongs: string[] = [];
  for (const item of pool) {
    if (!item || seen.has(item)) continue;
    seen.add(item);
    wrongs.push(item);
    if (wrongs.length === 3) break;
  }
  const answer = salt % (wrongs.length + 1);
  const choices: string[] = [];
  let w = 0;
  for (let i = 0; i < wrongs.length + 1; i += 1) {
    choices.push(i === answer ? correct : wrongs[w++]!);
  }
  return { choices, answer };
}

function scramble(words: string[], salt: number): string {
  const copy = [...words];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.abs(salt + i * 3) % (i + 1);
    const left = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = left;
  }
  if (copy.join(" ") === words.join(" ") && copy.length > 1) {
    const first = copy[0]!;
    copy[0] = copy[1]!;
    copy[1] = first;
  }
  return copy.join(" ");
}

function makeItem(seed: QuizSeed, kind: QuizKind, index: number, pool: QuizSeed[]): QuizItem | null {
  const id = `${kind}-${index}-${seed.ko.slice(0, 12)}`;
  if (kind === "meaning" || kind === "listening") {
    const picked = pickChoices(seed.en, [...pool.map((item) => item.en), ...EXTRA_EN], index + 1);
    return {
      id,
      kind,
      skill: seed.skill,
      prompt: kind === "listening" ? "Listen, then choose the meaning." : "What does this mean?",
      promptKo: kind === "listening" ? undefined : seed.ko,
      audioKo: kind === "listening" ? seed.ko : undefined,
      choices: picked.choices,
      answer: picked.answer,
      why: seed.en,
      vocabId: seed.vocabId,
      grammarId: seed.grammarId,
    };
  }
  const words = tokens(seed.ko);
  if (kind === "blank") {
    if (words.length < 2) return null;
    const word = [...words].sort((a, b) => b.length - a.length)[0]!;
    const picked = pickChoices(
      word,
      [...pool.flatMap((item) => tokens(item.ko)), ...EXTRA_KO.flatMap((line) => tokens(line))],
      index + 2,
    );
    return {
      id,
      kind,
      skill: seed.skill,
      prompt: "Fill the blank.",
      promptKo: seed.ko.replace(word, "____"),
      choices: picked.choices,
      answer: picked.answer,
      why: seed.ko,
      vocabId: seed.vocabId,
      grammarId: seed.grammarId,
    };
  }
  if (words.length < 2) return null;
  const correct = words.join(" ");
  const wrongs = [scramble(words, index + 3), scramble(words, index + 9), scramble(words, index + 15)];
  const picked = pickChoices(correct, [...wrongs, ...pool.map((item) => tokens(item.ko).join(" ")), ...EXTRA_KO], index + 4);
  return {
    id,
    kind: "order",
    skill: seed.skill,
    prompt: "Put the Korean in order.",
    promptKo: seed.en,
    choices: picked.choices,
    answer: picked.answer,
    why: seed.ko,
    vocabId: seed.vocabId,
    grammarId: seed.grammarId,
  };
}

export function buildQuiz(seeds: QuizSeed[], want = 8): QuizItem[] {
  const unique: QuizSeed[] = [];
  const seen = new Set<string>();
  for (const seed of seeds) {
    const key = `${seed.ko}|${seed.en}`;
    if (!seed.ko || !seed.en || seen.has(key)) continue;
    seen.add(key);
    unique.push(seed);
  }
  const target = Math.min(10, Math.max(5, want));
  const items: QuizItem[] = [];
  let pass = 0;
  while (items.length < target && pass < 4 && unique.length > 0) {
    for (let i = 0; i < unique.length && items.length < target; i += 1) {
      const seed = unique[i]!;
      const kind = KINDS[(i + pass) % KINDS.length]!;
      const made = makeItem(seed, kind, items.length, unique);
      if (made) items.push(made);
    }
    pass += 1;
  }
  return items.slice(0, 10);
}

export function quizScore(items: QuizItem[], choices: Array<number | null>): { correct: number; total: number; misses: QuizItem[] } {
  const misses = items.filter((item, index) => choices[index] !== item.answer);
  return { correct: items.length - misses.length, total: items.length, misses };
}
