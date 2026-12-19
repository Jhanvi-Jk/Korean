import { lessons, vocabById } from "../content";
import { hangulSyllables } from "./hangul";
import type { Persisted } from "./persist";
import { cleanPhrase, lineForVocab, linesForGrammar, taughtSet, textAllowed } from "./taught";

export interface SpeakItem {
  id: string;
  ko: string;
  rom: string;
  en: string;
  source: "vocab" | "grammar" | "hangul" | "audio" | "reading" | "listening" | "quiz";
  cardId?: string;
  cardKind?: "vocab" | "grammar";
  studied: boolean;
}

function line(ko: string): boolean {
  return hangulSyllables(ko).length > 0;
}

function romFor(ko: string): string {
  const cleaned = cleanPhrase(ko);
  for (const lesson of lessons) {
    const match = lesson.items.find((item) => cleanPhrase(item.ko) === cleaned);
    if (match?.rom) return match.rom;
  }
  return "";
}

export function speakItems(state: Persisted, quizLines: string[] = [], lessonLines: string[] = []): SpeakItem[] {
  const taught = taughtSet(state);
  if (lessonLines.length) {
    return lessonLines.filter((ko) => line(ko) && textAllowed(ko, taught)).slice(0, 6).map((ko, index) => ({
      id: `lesson-${index}-${ko}`,
      ko,
      rom: romFor(ko),
      en: "From the lesson you just finished.",
      source: "audio" as const,
      studied: true,
    }));
  }
  if (quizLines.length) {
    const fromQuiz = quizLines.filter((ko) => line(ko) && textAllowed(ko, taught)).slice(0, 3).map((ko, index) => ({
      id: `quiz-${index}-${ko}`,
      ko,
      rom: romFor(ko),
      en: "From the quiz you just finished.",
      source: "quiz" as const,
      studied: true,
    }));
    if (fromQuiz.length) return fromQuiz;
  }
  if (taught.phrases.length === 0) return [];

  const items: SpeakItem[] = [];
  const seen = new Set<string>();
  const push = (item: SpeakItem) => {
    if (!line(item.ko) || seen.has(item.ko)) return;
    seen.add(item.ko);
    items.push(item);
  };

  const spoken = taught.phrases.filter((phrase) => phrase.source !== "hangul");
  for (const phrase of spoken) {
    push({
      id: `p-${phrase.ref}-${phrase.ko}`,
      ko: phrase.ko,
      rom: romFor(phrase.ko),
      en: phrase.en,
      source: phrase.source,
      studied: true,
    });
  }
  for (const id of taught.vocabIds) {
    const spoken = lineForVocab(id, taught);
    const word = vocabById.get(id);
    if (!spoken || !word) continue;
    push({
      id: `v-${id}`,
      ko: spoken.ko,
      rom: spoken.ko === word.ko ? word.rom : romFor(spoken.ko),
      en: spoken.en,
      source: "vocab",
      cardId: id,
      cardKind: "vocab",
      studied: true,
    });
  }
  for (const id of taught.grammarIds) {
    const spoken = linesForGrammar(id, taught)[0];
    if (!spoken) continue;
    push({
      id: `g-${id}`,
      ko: spoken.ko,
      rom: romFor(spoken.ko),
      en: spoken.en,
      source: "grammar",
      cardId: id,
      cardKind: "grammar",
      studied: true,
    });
  }

  const latest = new Map<string, number>();
  for (const attempt of state.speaks) latest.set(attempt.itemId, attempt.score);
  const weak = items.filter((item) => (latest.get(item.id) ?? 100) < 70);
  const fresh = items.filter((item) => !latest.has(item.id));
  const chosen = [...weak, ...fresh];
  return chosen.slice(0, 12);
}
