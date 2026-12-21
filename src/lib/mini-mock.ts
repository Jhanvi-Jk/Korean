import { vocabById } from "../content";
import type { ExamPaper } from "./exam";
import type { Persisted } from "./persist";
import { koreanTokens, taughtSet, textAllowed, type TaughtView } from "./taught";
import type { ListenClip, MockSection, Question } from "../types";

/** A full TOPIK I mock stays locked until practice already covers a level-1 paper. */
export const TOPIK_I_WORDS = 40;
export const TOPIK_I_PATTERNS = 8;
export const TOPIK_I_SENTENCES = 24;
export const TOPIK_II_WORDS = 120;
export const TOPIK_II_PATTERNS = 24;
export const TOPIK_II_SENTENCES = 48;

export interface Coverage {
  hangul: boolean;
  words: number;
  patterns: number;
  sentences: number;
  stage: "none" | "hangul" | "words" | "sentences" | "topik-i" | "topik-ii";
  /** 0–100, share of the way to a full TOPIK I mock. */
  toward: number;
}

export function coverageOf(view: TaughtView): Coverage {
  const hangul = view.phrases.some((phrase) => phrase.source === "hangul");
  const sentences = view.phrases.filter((phrase) => phrase.source !== "hangul" && koreanTokens(phrase.ko).length >= 2).length;
  const words = view.vocabIds.length;
  const patterns = view.grammarIds.length;
  const toward = Math.round(
    ((hangul ? 1 : 0) +
      Math.min(1, words / TOPIK_I_WORDS) +
      Math.min(1, patterns / TOPIK_I_PATTERNS) +
      Math.min(1, sentences / TOPIK_I_SENTENCES)) *
      25,
  );
  let stage: Coverage["stage"] = "none";
  if (hangul && words >= TOPIK_II_WORDS && patterns >= TOPIK_II_PATTERNS && sentences >= TOPIK_II_SENTENCES) stage = "topik-ii";
  else if (hangul && words >= TOPIK_I_WORDS && patterns >= TOPIK_I_PATTERNS && sentences >= TOPIK_I_SENTENCES) stage = "topik-i";
  else if (sentences >= 4 && patterns >= 1) stage = "sentences";
  else if (words >= 4) stage = "words";
  else if (hangul && hangulTokens(view).length >= 4) stage = "hangul";
  return { hangul, words, patterns, sentences, stage, toward };
}

function hangulTokens(view: TaughtView): string[] {
  return [...new Set(view.phrases.filter((phrase) => phrase.source === "hangul").flatMap((phrase) => koreanTokens(phrase.ko)))];
}

function isLetter(token: string): boolean {
  const code = token.codePointAt(0) ?? 0;
  return token.length === 1 && code < 0xac00;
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
  const answer = wrongs.length === 0 ? 0 : salt % (wrongs.length + 1);
  const choices: string[] = [];
  let cursor = 0;
  for (let index = 0; index < wrongs.length + 1; index += 1) {
    choices.push(index === answer ? correct : wrongs[cursor++]!);
  }
  return { choices, answer };
}

function makeQuestion(partial: {
  id: string;
  format: string;
  stem: string;
  stemKo?: string;
  choices: string[];
  answer: number;
  why: string;
}): Question {
  return {
    id: partial.id,
    type: "detail",
    format: partial.format,
    stem: partial.stem,
    stemKo: partial.stemKo,
    choices: partial.choices,
    answer: partial.answer,
    why: partial.why,
  };
}

function clip(item: Question, audio: string): ListenClip {
  return {
    id: item.id,
    lines: [{ speaker: "", pitch: "high", ko: audio, en: item.why }],
    questions: [item],
  };
}

function hangulQuestions(view: TaughtView): Question[] {
  const tokens = hangulTokens(view);
  const letters = tokens.filter(isLetter);
  const syllables = tokens.filter((token) => !isLetter(token));
  const items: Question[] = [];
  letters.slice(0, 4).forEach((letter, index) => {
    const picked = pickChoices(letter, letters, index + 1);
    items.push(
      makeQuestion({
        id: `hangul-letter-${index}`,
        format: "Hangul · which letter",
        stem: "Which letter is this?",
        stemKo: letter,
        choices: picked.choices,
        answer: picked.answer,
        why: letter,
      }),
    );
  });
  syllables.slice(0, 4).forEach((syllable, index) => {
    const picked = pickChoices(syllable, syllables, index + 3);
    items.push(
      makeQuestion({
        id: `hangul-syllable-${index}`,
        format: "Hangul · which syllable",
        stem: "Listen, then choose the syllable.",
        choices: picked.choices,
        answer: picked.answer,
        why: syllable,
      }),
    );
  });
  return items;
}

const WORD_SCENE: Record<string, string> = {
  학교: "class",
  도서관: "library",
  카페: "cafe",
  공원: "park",
  책: "books",
  버스: "bus",
  자전거: "bike",
  우산: "umbrella",
  밥: "bowl",
};

function pictureQuestion(view: TaughtView): Question | null {
  const rows = view.vocabIds
    .map((id) => vocabById.get(id))
    .filter((word): word is NonNullable<typeof word> => Boolean(word && WORD_SCENE[word.ko]));
  if (rows.length < 4) return null;
  const shown = rows.slice(0, 4);
  return {
    id: "word-picture",
    type: "picture",
    format: "Word · picture",
    stem: "Choose the picture for the word.",
    stemKo: shown[0]!.ko,
    scenes: shown.map((word) => WORD_SCENE[word.ko]!),
    choices: shown.map((word) => word.en),
    answer: 0,
    why: shown[0]!.en,
  };
}

function wordQuestions(view: TaughtView): Question[] {
  const picture = pictureQuestion(view);
  const rows = view.vocabIds
    .map((id) => vocabById.get(id))
    .filter((word): word is NonNullable<typeof word> => Boolean(word))
    .filter((word) => textAllowed(word.ko, view));
  const items = rows.slice(0, 8).map((word, index) => {
    const picked = pickChoices(
      word.en,
      rows.map((item) => item.en),
      index + 1,
    );
    return makeQuestion({
      id: `word-${word.id}`,
      format: "Word · meaning",
      stem: "What does this word mean?",
      stemKo: word.ko,
      choices: picked.choices,
      answer: picked.answer,
      why: word.en,
    });
  });
  return picture ? [picture, ...items] : items;
}

function sentencePhrases(view: TaughtView) {
  return view.phrases.filter((phrase) => phrase.source !== "hangul" && koreanTokens(phrase.ko).length >= 2 && textAllowed(phrase.ko, view));
}

function sentenceQuestions(view: TaughtView, limit: number): Question[] {
  const phrases = sentencePhrases(view);
  const items: Question[] = [];
  phrases.slice(0, limit).forEach((phrase, index) => {
    const listening = index % 2 === 0;
    const picked = pickChoices(
      phrase.en,
      phrases.map((item) => item.en),
      index + 1,
    );
    items.push(
      makeQuestion({
        id: `line-${index}`,
        format: listening ? "TOPIK I · listening" : "TOPIK I · reading",
        stem: listening ? "Listen, then choose the meaning." : "What does this sentence mean?",
        stemKo: listening ? undefined : phrase.ko,
        choices: picked.choices,
        answer: picked.answer,
        why: phrase.en,
      }),
    );
  });
  const blanks = phrases.slice(0, Math.min(4, limit));
  blanks.forEach((phrase, index) => {
    const words = koreanTokens(phrase.ko);
    if (words.length < 2) return;
    const word = [...words].sort((a, b) => b.length - a.length)[0]!;
    const pool = phrases.flatMap((item) => koreanTokens(item.ko));
    const picked = pickChoices(word, pool, index + 5);
    if (!textAllowed(picked.choices.join(" "), view)) return;
    items.push(
      makeQuestion({
        id: `blank-${index}`,
        format: "TOPIK I · fill the blank",
        stem: "Fill the blank with a word you have studied.",
        stemKo: phrase.ko.replace(word, "____"),
        choices: picked.choices,
        answer: picked.answer,
        why: phrase.ko,
      }),
    );
  });
  const picture = pictureQuestion(view);
  if (picture) items.unshift(picture);
  return items.slice(0, limit);
}

function audioFor(item: Question, view: TaughtView): string {
  if (item.format.includes("syllable")) return item.why;
  if (item.format.includes("listening")) return sentencePhrases(view).find((line) => line.en === item.why)?.ko ?? "";
  if (item.stemKo?.includes("____")) return item.why;
  if (item.stemKo) return item.stemKo;
  return "";
}

export function buildMiniSection(state: Persisted, id = "mini"): MockSection | null {
  const view = taughtSet(state);
  const coverage = coverageOf(view);
  if (coverage.stage === "none") return null;
  const built =
    coverage.stage === "hangul"
      ? hangulQuestions(view)
      : coverage.stage === "words"
        ? wordQuestions(view)
        : sentenceQuestions(view, coverage.stage === "topik-ii" ? 24 : coverage.stage === "topik-i" ? 16 : 8);
  const keep = (items: Question[]) =>
    items.filter((item) => textAllowed([item.stemKo, item.why, ...item.choices].filter(Boolean).join("\n"), view));
  const safe = keep(built).length >= 4 ? keep(built) : keep(wordQuestions(view)).length >= 4 ? keep(wordQuestions(view)) : keep(hangulQuestions(view));
  if (safe.length < 4) return null;
  const minutes = coverage.stage === "hangul" ? 4 : coverage.stage === "words" ? 5 : coverage.stage === "sentences" ? 8 : coverage.stage === "topik-ii" ? 30 : 20;
  const title =
    coverage.stage === "hangul"
      ? "Hangul check"
      : coverage.stage === "words"
        ? "Word check"
        : coverage.stage === "sentences"
          ? "Mini mock"
          : coverage.stage === "topik-ii"
            ? "Full TOPIK II mock"
            : "Full TOPIK I mock";
  return {
    id,
    paper: coverage.stage === "topik-ii" ? "II" : "I",
    skill: coverage.stage === "words" ? "reading" : "listening",
    title,
    minutes,
    blurb:
      coverage.stage === "topik-ii"
        ? "You have 120 words, 24 patterns, and 48 sentences, so this is a TOPIK II shape. Every line is still one you have studied."
        : coverage.stage === "topik-i"
        ? "You have 40 words, 8 patterns, and 24 sentences, so this is a full TOPIK I shape. Every line is still one you have studied."
        : "A short timed check made only from Hangul, words, and sentences you have already finished.",
    clips: safe.map((item) => clip(item, audioFor(item, view))),
  };
}

export function buildTaughtExam(state: Persisted): ExamPaper | null {
  const view = taughtSet(state);
  const stage = coverageOf(view).stage;
  if (stage !== "topik-i" && stage !== "topik-ii") return null;
  const section = buildMiniSection(state, stage === "topik-ii" ? "taught-topik-ii" : "taught-topik-i");
  if (!section) return null;
  const items = (section.clips ?? []).flatMap((clip, index) =>
    clip.questions.map((question) => ({
      id: question.id,
      number: index + 1,
      type: question.type,
      stem: question.stem,
      stemKo: question.stemKo,
      choices: question.choices,
      answer: question.answer,
      why: question.why,
      points: 1,
      audio: { lines: clip.lines.map((line) => ({ speaker: line.speaker, ko: line.ko, en: line.en, pitch: line.pitch })) },
    })),
  );
  const listening = items.filter((_, index) => index % 2 === 0);
  const reading = items.filter((_, index) => index % 2 === 1);
  return {
    id: stage === "topik-ii" ? "taught-topik-ii" : "taught-topik-i",
    title: stage === "topik-ii" ? "Full TOPIK II mock" : "Full TOPIK I mock",
    paper: stage === "topik-ii" ? "II" : "I",
    note: "Built only from words, patterns, and sentences you have already studied.",
    sections: [
      { skill: "listening", minutes: stage === "topik-ii" ? 30 : 20, title: "Listening", items: listening },
      { skill: "reading", minutes: stage === "topik-ii" ? 30 : 20, title: "Reading", items: reading.length ? reading : listening },
      ...(stage === "topik-ii"
        ? [{
            skill: "writing" as const,
            minutes: 20,
            title: "Writing",
            items: [{
              id: "taught-write",
              number: 1,
              type: "writing",
              stem: "Write 4–6 sentences using only patterns you have studied.",
              choices: [],
              answer: -1,
              points: 10,
              task: "54" as const,
              targetMin: 80,
              targetMax: 200,
            }],
          }]
        : []),
    ],
  };
}

export function examIsTaught(exam: ExamPaper, view: TaughtView): boolean {
  const chunks: string[] = [];
  for (const section of exam.sections) {
    for (const item of section.items) {
      chunks.push(item.stem, item.stemKo ?? "", item.why ?? "", ...(item.passage ?? []), ...(item.choices ?? []));
      for (const line of item.audio?.lines ?? []) chunks.push(line.ko, line.en ?? "");
    }
  }
  return textAllowed(chunks.join("\n"), view);
}
