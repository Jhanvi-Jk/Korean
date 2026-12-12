import type { ImportedExam, MockReport } from "./exam";
import type { MockMove } from "./mock-schedule";
import type { QuizSkill } from "./quiz";
import type { CardState } from "./srs";

export interface TaughtPhrase {
  ko: string;
  en: string;
  source: "hangul" | "audio" | "reading" | "listening";
  ref: string;
}

/** Vocab, grammar, and phrases from lessons she has finished. Synced with the account. */
export interface TaughtRecord {
  vocabIds: string[];
  grammarIds: string[];
  phrases: TaughtPhrase[];
}

export function emptyTaught(): TaughtRecord {
  return { vocabIds: [], grammarIds: [], phrases: [] };
}

export interface Activity {
  id: string;
  at: string;
  day: string;
  kind: "vocab" | "grammar" | "reading" | "listening" | "audio" | "writing" | "mock" | "mistake" | "quiz" | "speak";
  ref?: string;
  correct?: boolean;
  score?: number;
  detail?: string;
}

export interface Mistake {
  id: string;
  at: string;
  source: string;
  skill: "listening" | "reading";
  level: number;
  prompt: string;
  stemKo?: string;
  choices: string[];
  scenes?: string[];
  answer: number;
  chosen: number;
  why: string;
  lapses: number;
  hits: number;
  resolved: boolean;
}

export interface WritingDraft {
  id: string;
  promptId: string;
  text: string;
  updated: string;
  ticks: boolean[];
  submitted: boolean;
}

export interface Settings {
  name: string;
  examDate: string;
  speechRate: number;
  showRoman: boolean;
  cardDirection: "ko-en" | "en-ko";
  examMode: boolean;
  theme: "light" | "dark";
  sound: boolean;
}

export interface QuizAttempt {
  id: string;
  at: string;
  source: string;
  ref: string;
  title: string;
  correct: number;
  total: number;
  items: { skill: QuizSkill; correct: boolean; vocabId?: string; grammarId?: string }[];
}

export interface SpeakAttempt {
  id: string;
  at: string;
  itemId: string;
  ko: string;
  heard: string;
  score: number;
  auto: boolean;
  cardId?: string;
  cardKind?: "vocab" | "grammar";
}

export interface Persisted {
  version: 1;
  settings: Settings;
  /** When settings were last changed on a device. Used when merging accounts. */
  settingsAt?: string;
  cards: Record<string, CardState>;
  activities: Activity[];
  mistakes: Mistake[];
  writings: Record<string, WritingDraft>;
  checks: Record<string, boolean>;
  lessonStep: Record<string, number>;
  reports: MockReport[];
  importedExams: ImportedExam[];
  quizzes: QuizAttempt[];
  mockMoves: Record<string, MockMove>;
  speaks: SpeakAttempt[];
  taught: TaughtRecord;
}

export const defaultSettings = (): Settings => ({
  name: "",
  examDate: "2027-07-11",
  speechRate: 0.92,
  showRoman: false,
  cardDirection: "ko-en",
  examMode: false,
  theme: "light",
  sound: true,
});

export function freshState(): Persisted {
  return {
    version: 1,
    settings: defaultSettings(),
    cards: {},
    activities: [],
    mistakes: [],
    writings: {},
    checks: {},
    lessonStep: {},
    reports: [],
    importedExams: [],
    quizzes: [],
    mockMoves: {},
    speaks: [],
    taught: emptyTaught(),
  };
}

export function migrateState(raw: unknown): Persisted {
  const base = freshState();
  if (!raw || typeof raw !== "object") return base;
  const record = raw as Partial<Persisted>;
  if (record.version !== 1) return base;
  return {
    ...base,
    ...record,
    version: 1,
    settings: { ...base.settings, ...(record.settings ?? {}) },
    settingsAt: record.settingsAt,
    cards: record.cards ?? {},
    activities: Array.isArray(record.activities) ? record.activities : [],
    mistakes: Array.isArray(record.mistakes) ? record.mistakes : [],
    writings: record.writings ?? {},
    checks: record.checks ?? {},
    lessonStep: record.lessonStep ?? {},
    reports: Array.isArray(record.reports) ? record.reports : [],
    importedExams: Array.isArray(record.importedExams) ? record.importedExams : [],
    quizzes: Array.isArray(record.quizzes) ? record.quizzes : [],
    mockMoves: record.mockMoves ?? {},
    speaks: Array.isArray(record.speaks) ? record.speaks : [],
    taught: normalizeTaught(record.taught),
  };
}

function normalizeTaught(value: TaughtRecord | undefined): TaughtRecord {
  if (!value || !Array.isArray(value.vocabIds) || !Array.isArray(value.grammarIds) || !Array.isArray(value.phrases)) return emptyTaught();
  return value;
}
