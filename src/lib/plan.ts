import {
  drills,
  grammarById,
  lessons,
  listenings,
  mocks,
  planFile,
  prompts,
  readings,
} from "../content";
import type { DayPlan, DayTask, Level, PhasePlan, PhaseTheme } from "../types";
import { daysBetween, localISO, parseISODate } from "./dates";
import type { Persisted } from "./persist";
import { queueTasks } from "./curriculum";

function pick<T>(items: T[], index: number): T {
  const item = items[index % items.length];
  if (!item) throw new Error("empty pool");
  return item;
}

export function phaseFor(date: Date): PhasePlan | null {
  const key = localISO(date);
  return planFile.phases.find((phase) => key >= phase.start && key <= phase.end) ?? null;
}

export function levelsFor(date: Date, phase: PhasePlan): Level[] {
  const month = date.getMonth();
  const year = date.getFullYear();
  if (phase.id === "foundations") {
    if (year === 2026 && month === 11) return [1];
    if (year === 2027 && month === 0) return [1, 2];
    return [2];
  }
  if (phase.id === "intermediate") {
    if (month <= 3) return [2, 3];
    return [3, 4];
  }
  return [3, 4];
}

function themeFor(phase: PhasePlan, dayIndex: number): PhaseTheme {
  const weekIndex = Math.max(0, Math.floor(dayIndex / 7));
  return phase.themes[Math.min(weekIndex, phase.themes.length - 1)] ?? phase.themes[0]!;
}

function pool<T extends { level: Level }>(items: T[], levels: Level[]): T[] {
  const matched = items.filter((item) => levels.includes(item.level));
  return matched.length ? matched : items;
}

function makeTask(
  token: string,
  date: Date,
  phase: PhasePlan,
  theme: PhaseTheme,
  levels: Level[],
  dayIndex: number,
): DayTask {
  const key = localISO(date);
  const id = `${key}:${token}:${dayIndex}`;
  if (token === "vocab") {
    return {
      id,
      token,
      title: "Words",
      detail: `${phase.vocabQuota} cards · ${theme.topics.join(", ")}`,
      minutes: 10,
      href: `#/study/vocab?day=${key}`,
      quota: phase.vocabQuota,
      auto: "vocab",
    };
  }
  if (token === "grammar") {
    const names = theme.grammarIds
      .map((gid) => grammarById.get(gid)?.pattern)
      .filter((name): name is string => Boolean(name));
    return {
      id,
      token,
      title: "Grammar",
      detail: names.join(" · ") || theme.theme,
      minutes: 8,
      href: `#/study/grammar?day=${key}`,
      quota: phase.grammarQuota,
      auto: "grammar",
    };
  }
  if (token === "reading") {
    const item = pick(pool(readings, levels), dayIndex);
    return {
      id,
      token,
      title: "Reading",
      detail: item.title,
      minutes: item.minutes,
      href: `#/read/${item.id}`,
      quota: 1,
      auto: "reading",
      ref: item.id,
    };
  }
  if (token === "listening") {
    const item = pick(pool(listenings, levels), dayIndex);
    return {
      id,
      token,
      title: "Listening",
      detail: item.title,
      minutes: item.minutes,
      href: `#/listen/${item.id}`,
      quota: 1,
      auto: "listening",
      ref: item.id,
    };
  }
  if (token === "audio") {
    const item = pick(pool(lessons, levels), dayIndex + theme.week);
    return {
      id,
      token,
      title: "Audio lesson",
      detail: item.title,
      minutes: item.minutes,
      href: `#/audio/${item.id}`,
      quota: 1,
      auto: "audio",
      ref: item.id,
    };
  }
  if (token === "writing") {
    const item = pick(pool(drills, levels), dayIndex);
    return {
      id,
      token,
      title: "Sentence",
      detail: item.en,
      minutes: 8,
      href: `#/write/${item.id}`,
      quota: 1,
      auto: "writing",
      ref: item.id,
    };
  }
  if (token === "writing53" || token === "writing54") {
    const task = token === "writing53" ? "53" : "54";
    const item = pick(
      prompts.filter((prompt) => prompt.task === task),
      dayIndex,
    );
    return {
      id,
      token,
      title: task === "53" ? "Graph, 200–300" : "Opinion, 600–700",
      detail: item.title,
      minutes: task === "53" ? 20 : 35,
      href: `#/write/${item.id}`,
      quota: 1,
      auto: "writing",
      ref: item.id,
    };
  }
  if (token === "mock") {
    const matched = mocks.filter((mock) => {
      if (phase.id === "foundations") return mock.paper === "I";
      if (phase.id === "intermediate") return mock.skill !== "writing";
      return true;
    });
    const item = pick(matched.length ? matched : mocks, dayIndex);
    return {
      id,
      token,
      title: "Mini mock",
      detail: "A short timed check from lessons you have finished",
      minutes: item.minutes,
      href: `#/mock/${item.id}`,
      quota: 1,
      auto: "mock",
      ref: item.id,
    };
  }
  if (token === "mistakes") {
    return {
      id,
      token,
      title: "Mistake log",
      detail: "Missed questions, until they stick",
      minutes: 8,
      href: "#/mistakes",
      quota: 3,
      auto: "mistakes",
    };
  }
  return {
    id,
    token,
    title: "Review",
    detail: "Due cards, SM-2",
    minutes: 10,
    href: `#/study/mix?day=${key}`,
    quota: 8,
    auto: "review",
  };
}

function logisticsTasks(dateKey: string): DayTask[] {
  return planFile.logistics
    .filter((item) => item.date === dateKey)
    .map((item) => ({
      id: `${dateKey}:pack`,
      token: "logistics",
      title: item.title,
      detail: item.detail,
      minutes: 10,
      href: "#/structure",
      quota: 1,
      auto: "manual" as const,
    }));
}

export function buildDay(date: Date, state?: Persisted): DayPlan {
  const plan = buildCalendarDay(date);
  if (!state || plan.examDay) return plan;
  return {
    ...plan,
    theme: "Catch up, then the next unfinished lesson",
    detail: "Missed days stay in the queue. Nothing already assigned is skipped.",
    note: "Hangul is already known. The queue starts with the first unfinished sentence lesson, reading, or listening.",
    tasks: queueTasks(state, plan.date),
  };
}

function buildCalendarDay(date: Date): DayPlan {
  const key = localISO(date);
  if (key === planFile.examDate) {
    return {
      date: key,
      phaseId: "sprint",
      phaseName: "Test day",
      goal: "Sit the paper TOPIK.",
      theme: "No new grammar",
      detail: "Listening plays once. Write inside the boxes. The aim is level 4. A steady level 3 paper is still a real result.",
      levels: [3, 4],
      weekIndex: 0,
      tasks: logisticsTasks(key),
      examDay: true,
    };
  }
  const phase = phaseFor(date);
  if (!phase) {
    const before = key < planFile.planStart;
    return {
      date: key,
      phaseId: before ? "foundations" : "sprint",
      phaseName: before ? "Before the plan" : "After the test",
      goal: before ? "The plan starts 4 Dec 2026." : "Keep a short review so the language stays.",
      theme: before ? "You can still study" : "Maintenance",
      detail: before
        ? "Cards you do today still count. The dated plan begins on the 4th."
        : "Ten due cards and the mistake log are enough.",
      levels: before ? [1] : [3, 4],
      weekIndex: 0,
      tasks: [
        makeTask("review", date, planFile.phases[0]!, planFile.phases[0]!.themes[0]!, before ? [1] : [3, 4], 0),
        makeTask("mistakes", date, planFile.phases[2]!, planFile.phases[2]!.themes[0]!, [3, 4], 0),
      ],
      examDay: false,
    };
  }
  const dayIndex = Math.max(0, daysBetween(parseISODate(phase.start), date));
  const theme = themeFor(phase, dayIndex);
  const levels = levelsFor(date, phase);
  const starter = planFile.starterDays.find((day) => day.date === key);
  const tokens = starter?.tasks ?? phase.templates[date.getDay()] ?? ["review"];
  const tasks = [
    ...tokens.map((token) => makeTask(token, date, phase, theme, levels, dayIndex)),
    ...logisticsTasks(key),
  ];
  return {
    date: key,
    phaseId: phase.id,
    phaseName: phase.name,
    goal: phase.goal,
    theme: theme.theme,
    detail: theme.detail,
    levels,
    weekIndex: theme.week,
    tasks,
    note: starter?.note,
    examDay: false,
  };
}

export function dayContext(date: Date): { phase: PhasePlan | null; theme: PhaseTheme | null; levels: Level[] } {
  const phase = phaseFor(date);
  if (!phase) return { phase: null, theme: null, levels: [1, 2, 3, 4] };
  const dayIndex = Math.max(0, daysBetween(parseISODate(phase.start), date));
  return { phase, theme: themeFor(phase, dayIndex), levels: levelsFor(date, phase) };
}
