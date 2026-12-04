import { grammar, lessons, vocab } from "../content";
import { hangulSyllables } from "./hangul";
import type { Persisted } from "./persist";

export interface SpeakItem {
  id: string;
  ko: string;
  rom: string;
  en: string;
  source: "vocab" | "grammar" | "audio" | "quiz";
  cardId?: string;
  cardKind?: "vocab" | "grammar";
  studied: boolean;
}

function line(ko: string): boolean {
  return hangulSyllables(ko).length > 0;
}

export function speakItems(state: Persisted, quizLines: string[] = []): SpeakItem[] {
  if (quizLines.length) {
    return quizLines.filter(line).slice(0, 3).map((ko, index) => ({
      id: `quiz-${index}-${ko}`,
      ko,
      rom: "",
      en: "From the quiz you just finished.",
      source: "quiz",
      studied: true,
    }));
  }
  const studiedVocab = new Set(Object.values(state.cards).filter((card) => card.kind === "vocab").map((card) => card.id));
  const studiedGrammar = new Set(Object.values(state.cards).filter((card) => card.kind === "grammar").map((card) => card.id));
  for (const activity of state.activities) {
    if (activity.kind === "vocab" && activity.ref) studiedVocab.add(activity.ref);
    if (activity.kind === "grammar" && activity.ref) studiedGrammar.add(activity.ref);
  }
  const heardLessons = new Set(Object.keys(state.lessonStep).filter((id) => (state.lessonStep[id] ?? 0) > 0));
  for (const activity of state.activities) {
    if (activity.kind === "audio" && activity.ref) heardLessons.add(activity.ref);
  }
  const items: SpeakItem[] = [];
  for (const word of vocab) {
    if (!line(word.ex) && !line(word.ko)) continue;
    const studied = studiedVocab.has(word.id);
    const sentence = line(word.ex);
    items.push({
      id: `v-${word.id}`,
      ko: sentence ? word.ex : word.ko,
      rom: sentence ? "" : word.rom,
      en: sentence ? word.exEn : word.en,
      source: "vocab",
      cardId: word.id,
      cardKind: "vocab",
      studied,
    });
  }
  for (const pattern of grammar) {
    const example = pattern.examples.find((item) => line(item.ko));
    if (!example) continue;
    items.push({
      id: `g-${pattern.id}`,
      ko: example.ko,
      rom: "",
      en: example.en,
      source: "grammar",
      cardId: pattern.id,
      cardKind: "grammar",
      studied: studiedGrammar.has(pattern.id),
    });
  }
  for (const lesson of lessons) {
    if (!heardLessons.has(lesson.id)) continue;
    for (const step of lesson.items) {
      if (!line(step.ko)) continue;
      items.push({
        id: `a-${lesson.id}-${step.id}`,
        ko: step.ko,
        rom: step.rom,
        en: step.en,
        source: "audio",
        studied: true,
      });
    }
  }
  const latest = new Map<string, number>();
  for (const attempt of state.speaks) latest.set(attempt.itemId, attempt.score);
  const weak = items.filter((item) => (latest.get(item.id) ?? 100) < 70 && item.studied);
  const fresh = items.filter((item) => item.studied && !latest.has(item.id));
  const starters = items.filter((item) => item.source === "vocab" && !item.studied).slice(0, 8);
  const chosen = [...weak, ...fresh];
  if (chosen.length < 6) {
    for (const starter of starters) {
      if (chosen.some((item) => item.id === starter.id)) continue;
      chosen.push(starter);
      if (chosen.length >= 8) break;
    }
  }
  return chosen.slice(0, 12);
}
