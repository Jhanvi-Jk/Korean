export type Level = 1 | 2 | 3 | 4;
export type Skill = "vocab" | "grammar" | "listening" | "reading" | "writing";
export type Pos =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "pronoun"
  | "counter"
  | "phrase"
  | "number";

export interface VocabItem {
  id: string;
  ko: string;
  rom: string;
  en: string;
  pos: Pos;
  level: Level;
  topic: string;
  ex: string;
  exEn: string;
}

export interface GrammarExample {
  ko: string;
  en: string;
}

export interface GrammarItem {
  id: string;
  pattern: string;
  name: string;
  level: Level;
  meaning: string;
  formation: string;
  examples: GrammarExample[];
  mistake: string;
  tags: string[];
}

export interface GlossParagraph {
  ko: string;
  glosses: Record<string, string>;
  en?: string;
}

export type QuestionType =
  | "picture"
  | "dialogue"
  | "notice"
  | "main-idea"
  | "detail"
  | "inference"
  | "blank"
  | "order"
  | "response";

export interface Question {
  id: string;
  type: QuestionType;
  format: string;
  stem: string;
  stemKo?: string;
  scenes?: string[];
  choices: string[];
  answer: number;
  why: string;
}

export interface ReadingPassage {
  id: string;
  level: Level;
  kind: string;
  title: string;
  titleKo: string;
  minutes: number;
  paragraphs: GlossParagraph[];
  questions: Question[];
  chart?: ChartSpec;
  teaches?: TaughtMeta;
}

export interface ListenLine {
  speaker: string;
  pitch: "low" | "high";
  ko: string;
  en: string;
}

export interface ListenClip {
  id: string;
  lines: ListenLine[];
  questions: Question[];
}

export interface ListeningSet {
  id: string;
  level: Level;
  title: string;
  titleKo: string;
  minutes: number;
  intro: string;
  clips: ListenClip[];
  teaches?: TaughtMeta;
}

export interface AudioItem {
  id: string;
  en: string;
  ko: string;
  rom: string;
  note?: string;
}

export interface TaughtMeta {
  vocabIds: string[];
  grammarIds: string[];
}

export interface AudioLesson {
  id: string;
  level: Level;
  title: string;
  titleKo: string;
  minutes: number;
  intro: string;
  items: AudioItem[];
  teaches?: TaughtMeta;
}

export interface Drill {
  id: string;
  level: Level;
  grammarId: string;
  kind: "bank" | "type";
  en: string;
  hint: string;
  bank?: string[];
  answer?: string[];
  accept: string[];
}

export interface ChartSpec {
  title: string;
  unit: string;
  note: string;
  groups: { label: string; value: number }[];
}

export type WritingTask = "51" | "52" | "53" | "54";

export interface WritingPrompt {
  id: string;
  task: WritingTask;
  level: Level;
  title: string;
  situation: string;
  stem?: string;
  bullets?: string[];
  chart?: ChartSpec;
  targetMin: number;
  targetMax: number;
  patterns: string[];
  model: string;
  modelEn: string;
  rubric: string[];
}

export interface MockPassage {
  id: string;
  title: string;
  paragraphs: GlossParagraph[];
  questions: Question[];
}

export interface MockSection {
  id: string;
  paper: "I" | "II";
  skill: "listening" | "reading" | "writing";
  title: string;
  minutes: number;
  blurb: string;
  clips?: ListenClip[];
  passages?: MockPassage[];
  writingIds?: string[];
}

export interface PhaseTheme {
  week: number;
  theme: string;
  detail: string;
  topics: string[];
  grammarIds: string[];
}

export interface PhasePlan {
  id: "foundations" | "intermediate" | "sprint";
  name: string;
  start: string;
  end: string;
  goal: string;
  levels: Level[];
  vocabQuota: number;
  grammarQuota: number;
  templates: string[][];
  themes: PhaseTheme[];
}

export interface LogisticsItem {
  date: string;
  title: string;
  detail: string;
}

export interface PlanFile {
  examDate: string;
  planStart: string;
  planEnd: string;
  aimLevel: number;
  floorLevel: number;
  starterDays: { date: string; note: string; tasks: string[] }[];
  phases: PhasePlan[];
  logistics: LogisticsItem[];
}

export type TaskToken =
  | "vocab"
  | "grammar"
  | "reading"
  | "listening"
  | "audio"
  | "writing"
  | "writing53"
  | "writing54"
  | "mock"
  | "review"
  | "mistakes"
  | "logistics";

export interface DayTask {
  id: string;
  token: string;
  title: string;
  detail: string;
  minutes: number;
  href: string;
  quota: number;
  auto: "vocab" | "grammar" | "reading" | "listening" | "audio" | "writing" | "mock" | "review" | "mistakes" | "manual";
  ref?: string;
}

export interface DayPlan {
  date: string;
  phaseId: string;
  phaseName: string;
  goal: string;
  theme: string;
  detail: string;
  levels: Level[];
  weekIndex: number;
  tasks: DayTask[];
  note?: string;
  examDay: boolean;
}
