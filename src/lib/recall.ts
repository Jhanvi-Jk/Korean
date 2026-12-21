import { lessonLines } from "./curriculum";
import type { Persisted } from "./persist";
import { taughtSet, textAllowed } from "./taught";
import { normalizeKo } from "./text";

export interface RecallScore {
  ok: boolean;
  expected: string;
  actual: string;
  missing: string[];
  extra: string[];
  notes: string[];
}

const PARTICLES = ["에서", "으로", "은", "는", "이", "가", "을", "를", "에", "도", "만", "와", "과", "의", "로"];
const ENDINGS = ["습니다", "ㅂ니다", "었어요", "았어요", "했어요", "아요", "어요", "해요", "세요", "는다", "ㄴ다", "다"];

export function normalizeAnswer(text: string): string {
  return normalizeKo(text).replace(/[·…]/g, "");
}

function syllables(text: string): string[] {
  return [...normalizeAnswer(text)];
}

export function scoreProduction(expected: string, actual: string): RecallScore {
  const want = normalizeAnswer(expected);
  const got = normalizeAnswer(actual);
  const missing: string[] = [];
  const extra: string[] = [];
  const notes: string[] = [];
  const wantChars = syllables(expected);
  const gotChars = syllables(actual);
  const gotSet = new Map<string, number>();
  for (const char of gotChars) gotSet.set(char, (gotSet.get(char) ?? 0) + 1);
  for (const char of wantChars) {
    const left = gotSet.get(char) ?? 0;
    if (left > 0) gotSet.set(char, left - 1);
    else missing.push(char);
  }
  for (const [char, count] of gotSet) {
    for (let index = 0; index < count; index += 1) extra.push(char);
  }
  for (const particle of PARTICLES) {
    if (want.includes(particle) && !got.includes(particle)) notes.push(`Missing particle ${particle}`);
  }
  for (const ending of ENDINGS) {
    if (want.endsWith(ending) && !got.endsWith(ending)) notes.push(`Ending should be ${ending}`);
  }
  if (want !== got && notes.length === 0 && missing.length > 0) {
    notes.push(`Missing ${missing.join(" ")}`);
  }
  if (extra.length > 0) notes.push(`Extra ${extra.join(" ")}`);
  return { ok: want.length > 0 && want === got, expected: want, actual: got, missing, extra, notes };
}

export interface ClozeItem {
  prompt: string;
  answer: string;
  full: string;
  en: string;
  kind: "particle" | "ending";
}

export function clozeFrom(sentence: string, en: string): ClozeItem | null {
  const tokens = sentence.split(/(\s+)/);
  for (const particle of PARTICLES) {
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index] ?? "";
      if (!token.endsWith(particle) || token.length <= particle.length) continue;
      const blanked = tokens.map((part, partIndex) => (partIndex === index ? `${part.slice(0, -particle.length)}___` : part)).join("");
      return { prompt: blanked, answer: particle, full: sentence, en, kind: "particle" };
    }
  }
  for (const ending of ENDINGS) {
    if (sentence.replace(/[.?!？。]/g, "").endsWith(ending)) {
      const bare = sentence.replace(/[.?!？。]/g, "");
      return {
        prompt: `${bare.slice(0, -ending.length)}___`,
        answer: ending,
        full: sentence,
        en,
        kind: "ending",
      };
    }
  }
  return null;
}

export interface RecallLine {
  ko: string;
  en: string;
}

export function recallLines(state: Persisted, ref?: string): RecallLine[] {
  const taught = taughtSet(state);
  const source = ref ? lessonLines(ref) : taught.phrases.filter((phrase) => phrase.source !== "hangul");
  return source
    .map((line) => ({ ko: line.ko.replace(/\{\{|\}\}/g, ""), en: line.en }))
    .filter((line) => line.ko && line.en && textAllowed(line.ko, taught))
    .slice(0, 8);
}

export function recallClozes(state: Persisted, ref?: string): ClozeItem[] {
  return recallLines(state, ref)
    .map((line) => clozeFrom(line.ko, line.en))
    .filter((item): item is ClozeItem => Boolean(item));
}
