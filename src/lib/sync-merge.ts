import type { ImportedExam, MockReport } from "./exam";
import type { CardState } from "./srs";
import type { MockMove } from "./mock-schedule";
import type { Activity, Mistake, Persisted, QuizAttempt, SpeakAttempt, TaughtPhrase, TaughtRecord, WritingDraft } from "./persist";

/**
 * Merge two copies of progress.
 * `incoming` is the copy that just arrived (the other device, or this device pushing).
 * Ties go to `incoming`.
 *
 * Cards: one record per id, newest `last` review wins.
 * Mistakes and activities: union by id, newest `at` wins when both have it.
 * Completed plan checks: union. A finished task stays finished.
 * Writings and lesson steps: newest text, furthest step.
 * Settings: newest `settingsAt` wins.
 */
export function mergeProgress(base: Persisted, incoming: Persisted): Persisted {
  return {
    version: 1,
    settings: later(base.settingsAt, incoming.settingsAt) === "incoming" ? incoming.settings : base.settings,
    settingsAt: later(base.settingsAt, incoming.settingsAt) === "incoming" ? incoming.settingsAt : base.settingsAt,
    cards: mergeCards(base.cards, incoming.cards),
    activities: mergeActivities(base.activities, incoming.activities),
    mistakes: mergeMistakes(base.mistakes, incoming.mistakes),
    writings: mergeWritings(base.writings, incoming.writings),
    checks: mergeChecks(base.checks, incoming.checks),
    lessonStep: mergeSteps(base.lessonStep, incoming.lessonStep),
    reports: mergeReports(base.reports ?? [], incoming.reports ?? []),
    importedExams: mergeImports(base.importedExams ?? [], incoming.importedExams ?? []),
    quizzes: mergeQuizzes(base.quizzes ?? [], incoming.quizzes ?? []),
    mockMoves: mergeMoves(base.mockMoves ?? {}, incoming.mockMoves ?? {}),
    speaks: mergeSpeaks(base.speaks ?? [], incoming.speaks ?? []),
    taught: mergeTaught(base.taught, incoming.taught),
  };
}

function mergeTaught(base: TaughtRecord | undefined, incoming: TaughtRecord | undefined): TaughtRecord {
  const phrases = new Map<string, TaughtPhrase>();
  for (const phrase of [...(base?.phrases ?? []), ...(incoming?.phrases ?? [])]) {
    if (phrase?.ko) phrases.set(phrase.ko, phrase);
  }
  return {
    vocabIds: [...new Set([...(base?.vocabIds ?? []), ...(incoming?.vocabIds ?? [])])],
    grammarIds: [...new Set([...(base?.grammarIds ?? []), ...(incoming?.grammarIds ?? [])])],
    phrases: [...phrases.values()],
  };
}

function later(baseAt: string | undefined, incomingAt: string | undefined): "base" | "incoming" {
  const base = baseAt ?? "";
  const next = incomingAt ?? "";
  if (next > base) return "incoming";
  if (base > next) return "base";
  return "incoming";
}

function mergeCards(
  base: Record<string, CardState>,
  incoming: Record<string, CardState>,
): Record<string, CardState> {
  const ids = new Set([...Object.keys(base), ...Object.keys(incoming)]);
  const cards: Record<string, CardState> = {};
  for (const id of ids) {
    const left = base[id];
    const right = incoming[id];
    if (left && right) cards[id] = later(left.last, right.last) === "incoming" ? right : left;
    else if (right) cards[id] = right;
    else if (left) cards[id] = left;
  }
  return cards;
}

function mergeMistakes(base: Mistake[], incoming: Mistake[]): Mistake[] {
  const byId = new Map<string, Mistake>();
  for (const mistake of base) byId.set(mistake.id, mistake);
  for (const mistake of incoming) {
    const previous = byId.get(mistake.id);
    if (!previous || later(previous.at, mistake.at) === "incoming") byId.set(mistake.id, mistake);
  }
  return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at));
}

function mergeActivities(base: Activity[], incoming: Activity[]): Activity[] {
  const byId = new Map<string, Activity>();
  for (const activity of base) byId.set(activity.id, activity);
  for (const activity of incoming) {
    const previous = byId.get(activity.id);
    if (!previous || later(previous.at, activity.at) === "incoming") byId.set(activity.id, activity);
  }
  return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at)).slice(-2000);
}

function mergeWritings(
  base: Record<string, WritingDraft>,
  incoming: Record<string, WritingDraft>,
): Record<string, WritingDraft> {
  const ids = new Set([...Object.keys(base), ...Object.keys(incoming)]);
  const writings: Record<string, WritingDraft> = {};
  for (const id of ids) {
    const left = base[id];
    const right = incoming[id];
    if (left && right) writings[id] = later(left.updated, right.updated) === "incoming" ? right : left;
    else if (right) writings[id] = right;
    else if (left) writings[id] = left;
  }
  return writings;
}

function mergeChecks(base: Record<string, boolean>, incoming: Record<string, boolean>): Record<string, boolean> {
  const checks: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(base)) checks[key] = value;
  for (const [key, value] of Object.entries(incoming)) {
    checks[key] = Boolean(checks[key] || value);
  }
  return checks;
}

function mergeReports(base: MockReport[], incoming: MockReport[]): MockReport[] {
  const byId = new Map<string, MockReport>();
  for (const report of base) byId.set(report.id, report);
  for (const report of incoming) {
    const previous = byId.get(report.id);
    if (!previous || later(previous.at, report.at) === "incoming") byId.set(report.id, report);
  }
  return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at));
}

function mergeImports(base: ImportedExam[], incoming: ImportedExam[]): ImportedExam[] {
  const byId = new Map<string, ImportedExam>();
  for (const exam of base) byId.set(exam.id, exam);
  for (const exam of incoming) {
    const previous = byId.get(exam.id);
    if (!previous || later(previous.importedAt, exam.importedAt) === "incoming") byId.set(exam.id, exam);
  }
  return [...byId.values()];
}

function mergeQuizzes(base: QuizAttempt[], incoming: QuizAttempt[]): QuizAttempt[] {
  const byId = new Map<string, QuizAttempt>();
  for (const quiz of base) byId.set(quiz.id, quiz);
  for (const quiz of incoming) {
    const previous = byId.get(quiz.id);
    if (!previous || later(previous.at, quiz.at) === "incoming") byId.set(quiz.id, quiz);
  }
  return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at));
}

function mergeSpeaks(base: SpeakAttempt[], incoming: SpeakAttempt[]): SpeakAttempt[] {
  const byId = new Map<string, SpeakAttempt>();
  for (const attempt of base) byId.set(attempt.id, attempt);
  for (const attempt of incoming) {
    const previous = byId.get(attempt.id);
    if (!previous || later(previous.at, attempt.at) === "incoming") byId.set(attempt.id, attempt);
  }
  return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at)).slice(-500);
}

function mergeMoves(base: Record<string, MockMove>, incoming: Record<string, MockMove>): Record<string, MockMove> {
  const moves: Record<string, MockMove> = { ...base };
  for (const [id, move] of Object.entries(incoming)) {
    const previous = moves[id];
    if (!previous || later(previous.at, move.at) === "incoming") moves[id] = move;
  }
  return moves;
}

function mergeSteps(base: Record<string, number>, incoming: Record<string, number>): Record<string, number> {
  const steps: Record<string, number> = { ...base };
  for (const [key, value] of Object.entries(incoming)) {
    steps[key] = Math.max(steps[key] ?? 0, value);
  }
  return steps;
}
