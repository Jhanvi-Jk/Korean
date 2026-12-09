export type ExamSkill = "listening" | "reading" | "writing";

export const EXAM_PRACTICE_NOTE =
  "A full paper opens only after every unit at its levels is done, so it tests what you have learned. Imported papers follow the same rule.";

export interface ExamAudioLine {
  speaker: string;
  ko: string;
  en?: string;
  pitch?: "low" | "high";
}

export interface ExamAudio {
  /** Remote or same-origin URL. Leave empty when the clip is spoken from `lines`. */
  url?: string;
  /** File name matched on the import screen. The file stays on the device that imported it. */
  file?: string;
  lines?: ExamAudioLine[];
}

export interface ExamItem {
  id: string;
  number: number;
  type: string;
  stem: string;
  stemKo?: string;
  /** Passage paragraphs shown with this item. Repeat the same text on later questions about that passage. */
  passage?: string[];
  passageTitle?: string;
  audio?: ExamAudio;
  /** Scene ids from the app, or image URLs / file names. */
  images?: string[];
  choices: string[];
  /** Index into choices. Use -1 for a constructed writing task. */
  answer: number;
  why?: string;
  /** Points for a correct objective answer, or the maximum for a writing task. */
  points?: number;
  task?: "51" | "52" | "53" | "54";
  targetMin?: number;
  targetMax?: number;
  model?: string;
  vocabIds?: string[];
  grammarIds?: string[];
}

export interface ExamSection {
  skill: ExamSkill;
  minutes: number;
  title: string;
  items: ExamItem[];
}

export interface ExamPaper {
  id: string;
  title: string;
  paper: "I" | "II";
  note?: string;
  sections: ExamSection[];
}

export interface ExamStrike {
  at: string;
  kind: "blur" | "hidden" | "fullscreen-exit" | "navigation";
}

export interface ExamQuestionResult {
  id: string;
  number: number;
  type: string;
  skill: ExamSkill;
  correct: boolean;
  chosen: number | null;
  answer: number;
  ms: number;
  points: number;
  maxPoints: number;
  vocabIds: string[];
  grammarIds: string[];
  stem: string;
}

export interface ExamSectionResult {
  skill: ExamSkill;
  correct: number;
  total: number;
  points: number;
  maxPoints: number;
  seconds: number;
}

export interface MockReport {
  id: string;
  examId: string;
  examTitle: string;
  paper: "I" | "II";
  at: string;
  sections: ExamSectionResult[];
  totalPoints: number;
  maxPoints: number;
  level: number | null;
  levelLabel: string;
  byType: { type: string; correct: number; total: number }[];
  questions: ExamQuestionResult[];
  strikes: ExamStrike[];
  writingNote: string;
}

export interface ImportedExam {
  id: string;
  title: string;
  paper: "I" | "II";
  importedAt: string;
  exam: ExamPaper;
}

export function levelFromPoints(paper: "I" | "II", points: number): { level: number | null; label: string } {
  if (paper === "I") {
    if (points >= 140) return { level: 2, label: "Level 2" };
    if (points >= 80) return { level: 1, label: "Level 1" };
    return { level: null, label: "Below level 1" };
  }
  if (points >= 230) return { level: 6, label: "Level 6" };
  if (points >= 190) return { level: 5, label: "Level 5" };
  if (points >= 150) return { level: 4, label: "Level 4" };
  if (points >= 120) return { level: 3, label: "Level 3" };
  return { level: null, label: "Below level 3" };
}

export function itemMaxPoints(paper: "I" | "II", section: ExamSection, item: ExamItem): number {
  if (item.points != null) return item.points;
  if (item.task === "51" || item.task === "52") return 10;
  if (item.task === "53") return 30;
  if (item.task === "54") return 50;
  if (paper === "II" && (section.skill === "listening" || section.skill === "reading")) return 2;
  const objective = section.items.filter((entry) => entry.answer >= 0);
  if (objective.length === 0) return 0;
  return 100 / objective.length;
}

export function writingPoints(item: ExamItem, text: string): number {
  const max = item.points ?? (item.task === "53" ? 30 : item.task === "54" ? 50 : 10);
  const count = [...text.replace(/\n/g, "")].length;
  const hangul = (text.match(/[가-힣]/g) ?? []).length;
  if (hangul < 4) return 0;
  const min = item.targetMin ?? 10;
  const maxChars = item.targetMax ?? min + 40;
  if (count >= min && count <= maxChars) return max;
  if (count < min) return Math.round(max * Math.min(0.7, count / min));
  return Math.round(max * Math.max(0.4, maxChars / count));
}

export interface ExamResponse {
  choice?: number;
  text?: string;
  ms: number;
}

export function scoreExam(
  exam: ExamPaper,
  responses: Record<string, ExamResponse>,
  strikes: ExamStrike[],
  at: string,
): MockReport {
  const questions: ExamQuestionResult[] = [];
  const sections: ExamSectionResult[] = [];
  for (const section of exam.sections) {
    let correct = 0;
    let points = 0;
    let maxPoints = 0;
    let seconds = 0;
    let total = 0;
    for (const item of section.items) {
      const response = responses[item.id] ?? { ms: 0 };
      const max = itemMaxPoints(exam.paper, section, item);
      maxPoints += max;
      seconds += response.ms / 1000;
      const isWriting = item.answer < 0 || section.skill === "writing";
      let earned = 0;
      let ok = false;
      if (isWriting) {
        earned = writingPoints(item, response.text ?? "");
        ok = earned >= max * 0.7;
      } else {
        total += 1;
        ok = response.choice === item.answer;
        if (ok) {
          correct += 1;
          earned = max;
        }
      }
      points += earned;
      questions.push({
        id: item.id,
        number: item.number,
        type: item.type,
        skill: section.skill,
        correct: ok,
        chosen: response.choice ?? null,
        answer: item.answer,
        ms: response.ms,
        points: Math.round(earned * 10) / 10,
        maxPoints: Math.round(max * 10) / 10,
        vocabIds: item.vocabIds ?? [],
        grammarIds: item.grammarIds ?? [],
        stem: item.stem,
      });
    }
    sections.push({
      skill: section.skill,
      correct,
      total,
      points: Math.round(points * 10) / 10,
      maxPoints: Math.round(maxPoints * 10) / 10,
      seconds: Math.round(seconds),
    });
  }
  const totalPoints = Math.round(sections.reduce((sum, section) => sum + section.points, 0) * 10) / 10;
  const maxPoints = Math.round(sections.reduce((sum, section) => sum + section.maxPoints, 0) * 10) / 10;
  const level = levelFromPoints(exam.paper, totalPoints);
  const byTypeMap = new Map<string, { correct: number; total: number }>();
  for (const question of questions) {
    if (question.answer < 0) continue;
    const row = byTypeMap.get(question.type) ?? { correct: 0, total: 0 };
    row.total += 1;
    if (question.correct) row.correct += 1;
    byTypeMap.set(question.type, row);
  }
  return {
    id: `${exam.id}-${at.replace(/[^0-9]/g, "")}`,
    examId: exam.id,
    examTitle: exam.title,
    paper: exam.paper,
    at,
    sections,
    totalPoints,
    maxPoints,
    level: level.level,
    levelLabel: level.label,
    byType: [...byTypeMap.entries()].map(([type, row]) => ({ type, ...row })),
    questions,
    strikes,
    writingNote:
      exam.paper === "II"
        ? "Writing points are a length-and-completion estimate. A real TOPIK writing score is given by an examiner."
        : "TOPIK I has no writing section.",
  };
}

export function parseExam(raw: unknown): { exam: ExamPaper } | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "The file is not a JSON object." };
  const record = raw as Partial<ExamPaper>;
  if (record.paper !== "I" && record.paper !== "II") return { error: "paper must be \"I\" or \"II\"." };
  if (!record.id || !record.title) return { error: "id and title are required." };
  if (!Array.isArray(record.sections) || record.sections.length === 0) return { error: "sections must be a non-empty list." };
  for (const section of record.sections) {
    if (section.skill !== "listening" && section.skill !== "reading" && section.skill !== "writing") {
      return { error: "Each section skill must be listening, reading, or writing." };
    }
    if (!Array.isArray(section.items) || section.items.length === 0) return { error: "Each section needs items." };
    for (const item of section.items) {
      if (!item.id || !item.stem) return { error: "Each item needs an id and a stem." };
      if (!Array.isArray(item.choices)) return { error: `Item ${item.id} needs a choices array.` };
      if (typeof item.answer !== "number") return { error: `Item ${item.id} needs a numeric answer.` };
      if (item.answer >= item.choices.length) return { error: `Item ${item.id} answer is outside the choices.` };
    }
  }
  return { exam: record as ExamPaper };
}
