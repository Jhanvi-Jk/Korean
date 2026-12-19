import hangulJson from "./hangul.json" with { type: "json" };
import drillsJson from "./drills.json" with { type: "json" };
import grammarJson from "./grammar.json" with { type: "json" };
import lessonsJson from "./lessons.json" with { type: "json" };
import listeningsJson from "./listenings.json" with { type: "json" };
import mocksJson from "./mocks.json" with { type: "json" };
import planJson from "./plan.json" with { type: "json" };
import promptsJson from "./prompts.json" with { type: "json" };
import readingEnJson from "./reading-en.json" with { type: "json" };
import readingsJson from "./readings.json" with { type: "json" };
import sampleExamsJson from "./sample-exams.json" with { type: "json" };
import toolkitJson from "./toolkit.json" with { type: "json" };
import vocabJson from "./vocab.json" with { type: "json" };
import type { ExamPaper } from "../lib/exam";
import type {
  AudioLesson,
  Drill,
  GrammarItem,
  ListeningSet,
  MockSection,
  PlanFile,
  ReadingPassage,
  VocabItem,
  WritingPrompt,
} from "../types";

export const vocab = vocabJson as VocabItem[];
export const grammar = grammarJson as GrammarItem[];
export const lessons = [...(hangulJson as AudioLesson[]), ...(lessonsJson as AudioLesson[])];
const readingEn = readingEnJson as Record<string, string[]>;
export const readings = (readingsJson as ReadingPassage[]).map((passage) => ({
  ...passage,
  paragraphs: passage.paragraphs.map((paragraph, index) => ({
    ...paragraph,
    en: readingEn[passage.id]?.[index] ?? paragraph.en,
  })),
}));
export const listenings = listeningsJson as ListeningSet[];
export const drills = drillsJson as Drill[];
export const prompts = promptsJson as WritingPrompt[];
export const toolkit = toolkitJson as { sentence: string[]; essay: string[]; graph: string[] };
export const sampleExams = sampleExamsJson as ExamPaper[];
export const mocks = mocksJson as MockSection[];
export const planFile = planJson as PlanFile;

export const vocabById = new Map(vocab.map((item) => [item.id, item]));
export const grammarById = new Map(grammar.map((item) => [item.id, item]));
export const lessonById = new Map(lessons.map((item) => [item.id, item]));
export const readingById = new Map(readings.map((item) => [item.id, item]));
export const listeningById = new Map(listenings.map((item) => [item.id, item]));
export const drillById = new Map(drills.map((item) => [item.id, item]));
export const promptById = new Map(prompts.map((item) => [item.id, item]));
export const mockById = new Map(mocks.map((item) => [item.id, item]));
