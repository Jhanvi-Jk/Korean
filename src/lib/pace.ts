import { grammar, lessons, planFile, readings, vocab } from "../content";
import { addDays, daysBetween, localISO, parseISODate } from "./dates";
import { levelFromPoints } from "./exam";
import { buildDay } from "./plan";
import type { Persisted } from "./persist";
import { overallStatus, paceStatus, projectScore, type PaceStatus } from "./pace-math";

export { overallStatus, paceStatus, projectScore };
export type { PaceStatus };

export interface PaceSkill {
  id: string;
  label: string;
  actual: number;
  expected: number;
  unit: string;
  status: PaceStatus;
}

export interface PacePoint {
  date: string;
  label: string;
  expected: number;
  actual: number | null;
}

export interface PaceSnapshot {
  skills: PaceSkill[];
  overall: PaceStatus;
  early: boolean;
  projection: {
    points: number;
    level: number | null;
    label: string;
    note: string;
  };
  wordSeries: PacePoint[];
  mockSeries: { at: string; points: number; label: string }[];
}

function countToken(token: string, through: string): number {
  const start = parseISODate(planFile.planStart);
  const end = parseISODate(through);
  if (end < start) return 0;
  let total = 0;
  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) {
    const day = buildDay(cursor);
    total += day.tasks.filter((task) => task.token === token || task.auto === token).length;
  }
  return total;
}

function expectedWords(through: string): number {
  const start = parseISODate(planFile.planStart);
  const end = parseISODate(through);
  if (end < start) return 0;
  let total = 0;
  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) {
    const day = buildDay(cursor);
    for (const task of day.tasks) {
      if (task.auto === "vocab") total += task.quota;
    }
  }
  return Math.min(vocab.length, total);
}

function expectedGrammar(through: string): number {
  const start = parseISODate(planFile.planStart);
  const end = parseISODate(through);
  if (end < start) return 0;
  let total = 0;
  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) {
    const day = buildDay(cursor);
    for (const task of day.tasks) {
      if (task.auto === "grammar") total += task.quota;
    }
  }
  return Math.min(grammar.length, total);
}

export function buildPace(state: Persisted, today = new Date()): PaceSnapshot {
  const todayKey = localISO(today);
  const start = parseISODate(planFile.planStart);
  const through = localISO(addDays(parseISODate(todayKey), -1));
  const early = daysBetween(start, parseISODate(todayKey)) < 7;
  const learned = new Set(
    state.activities.filter((activity) => activity.kind === "vocab").map((activity) => activity.ref).filter(Boolean),
  );
  for (const card of Object.values(state.cards)) {
    if (card.kind === "vocab") learned.add(card.id);
  }
  const mastered = Object.values(state.cards).filter((card) => card.kind === "vocab" && card.interval >= 7).length;
  const grammarSeen = Object.values(state.cards).filter((card) => card.kind === "grammar").length;
  const lessonsDone = new Set(state.activities.filter((activity) => activity.kind === "audio" && activity.ref).map((activity) => activity.ref)).size;
  const readingsDone = new Set(state.activities.filter((activity) => activity.kind === "reading" && activity.ref).map((activity) => activity.ref)).size;
  const writingsDone = Object.values(state.writings).filter((draft) => draft.submitted || draft.text.trim().length > 0).length;
  const reports = state.reports ?? [];
  const mockAverage = reports.length
    ? reports.reduce((sum, report) => sum + report.totalPoints / Math.max(report.maxPoints, 1), 0) / reports.length
    : 0;

  const skills: PaceSkill[] = [
    {
      id: "vocab",
      label: "Words introduced",
      actual: learned.size,
      expected: expectedWords(through),
      unit: `of ${vocab.length} in the deck`,
      status: "on-track",
    },
    {
      id: "mastered",
      label: "Words remembered a week",
      actual: mastered,
      expected: Math.round(expectedWords(through) * 0.35),
      unit: "interval of 7 days or more",
      status: "on-track",
    },
    {
      id: "grammar",
      label: "Grammar patterns",
      actual: grammarSeen,
      expected: expectedGrammar(through),
      unit: `of ${grammar.length}`,
      status: "on-track",
    },
    {
      id: "audio",
      label: "Audio lessons",
      actual: lessonsDone,
      expected: Math.min(lessons.length, countToken("audio", through)),
      unit: "finished lessons",
      status: "on-track",
    },
    {
      id: "reading",
      label: "Readings",
      actual: readingsDone,
      expected: Math.min(readings.length, countToken("reading", through)),
      unit: "passages finished",
      status: "on-track",
    },
    {
      id: "writing",
      label: "Writing pieces",
      actual: writingsDone,
      expected: countToken("writing", through),
      unit: "drills or exam tasks with text",
      status: "on-track",
    },
    {
      id: "mocks",
      label: "Mock score",
      actual: Math.round(mockAverage * 100),
      expected: reports.length ? 60 : 0,
      unit: reports.length ? "average percent, aim 60 by now" : "no full mock yet",
      status: "on-track",
    },
  ];
  for (const skill of skills) skill.status = paceStatus(skill.actual, skill.expected);
  const counted = skills.filter((skill) => skill.expected > 0);
  const ratio = counted.length
    ? counted.reduce((sum, skill) => sum + Math.min(1.4, skill.actual / skill.expected), 0) / counted.length
    : 1;
  const latest = reports.length ? reports[reports.length - 1] : undefined;
  const points = projectScore(ratio, latest && latest.paper === "II" ? latest.totalPoints : null);
  const projected = levelFromPoints("II", points);
  const wordSeries = wordChart(state, todayKey);
  return {
    skills,
    overall: overallStatus(counted.map((skill) => skill.status)),
    early,
    projection: {
      points,
      level: projected.level,
      label: projected.label,
      note: early
        ? "The first week is too short to treat this as a forecast. The plan itself aims at level 4 if the pace holds through July."
        : latest?.paper === "II"
          ? "Blended from the latest TOPIK II mock and from how close the pace is to the plan."
          : "Mapped onto the TOPIK II scale from the plan pace. Level 4 starts at 150. A TOPIK I mock is shown in the history, not mixed into this number.",
    },
    wordSeries,
    mockSeries: reports.map((report) => ({
      at: report.at.slice(0, 10),
      points: report.totalPoints,
      label: report.levelLabel,
    })),
  };
}

function wordChart(state: Persisted, todayKey: string): PacePoint[] {
  const points: PacePoint[] = [];
  const start = parseISODate(planFile.planStart);
  const exam = parseISODate(planFile.examDate);
  for (let cursor = new Date(start); cursor <= exam; cursor = addDays(cursor, 14)) {
    const key = localISO(cursor);
    const learned = new Set<string>();
    for (const activity of state.activities) {
      if (activity.kind === "vocab" && activity.ref && activity.day <= key) learned.add(activity.ref);
    }
    for (const card of Object.values(state.cards)) {
      if (card.kind === "vocab" && card.last && card.last.slice(0, 10) <= key) learned.add(card.id);
    }
    points.push({
      date: key,
      label: cursor.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      expected: expectedWords(key),
      actual: key <= todayKey ? learned.size : null,
    });
  }
  return points;
}
