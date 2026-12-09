import { grammar, planFile, vocab } from "../content";
import type { DayTask, Skill } from "../types";
import { addDays, localISO, parseISODate } from "./dates";
import { personalDay } from "./today";
import type { Mistake, Persisted } from "./persist";
import { dueCount } from "./queue";
import { taughtSet } from "./taught";

export function taskComplete(task: DayTask, state: Persisted, day: string): boolean {
  if (state.checks[task.id]) return true;
  const acts = state.activities.filter((activity) => activity.day === day);
  if (task.auto === "manual") return false;
  if (task.auto === "vocab") return acts.filter((activity) => activity.kind === "vocab").length >= task.quota;
  if (task.auto === "grammar") return acts.filter((activity) => activity.kind === "grammar").length >= task.quota;
  if (task.auto === "reading") return acts.some((activity) => activity.kind === "reading" && activity.ref === task.ref);
  if (task.auto === "listening") return acts.some((activity) => activity.kind === "listening" && activity.ref === task.ref);
  if (task.auto === "audio") return acts.some((activity) => activity.kind === "audio" && activity.ref === task.ref);
  if (task.auto === "writing") return acts.some((activity) => activity.kind === "writing" && activity.ref === task.ref && activity.correct !== false);
  if (task.auto === "practice") return acts.some((activity) => activity.kind === "quiz" && activity.detail === "practice");
  if (task.auto === "unit-test") return state.quizzes.some((quiz) => quiz.source === "unit" && quiz.ref === task.ref && quiz.at.slice(0, 10) <= day);
  if (task.auto === "mock") return acts.some((activity) => activity.kind === "mock" && activity.ref === task.ref);
  if (task.auto === "review") {
    return acts.filter((activity) => activity.kind === "vocab" || activity.kind === "grammar").length >= task.quota;
  }
  const open = state.mistakes.filter((mistake) => !mistake.resolved).length;
  return open === 0 || acts.filter((activity) => activity.kind === "mistake").length >= task.quota;
}

export function dayDone(state: Persisted, day: string): boolean {
  const plan = personalDay(day, state);
  return plan.tasks.length > 0 && plan.tasks.every((task) => taskComplete(task, state, day));
}

export function streakCount(state: Persisted, today = localISO()): number {
  let cursor = parseISODate(today);
  if (!dayDone(state, today)) cursor = addDays(cursor, -1);
  let count = 0;
  while (count < 400) {
    const key = localISO(cursor);
    if (key < planFile.planStart) break;
    if (!dayDone(state, key)) break;
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export interface SkillBar {
  id: Skill;
  label: string;
  value: number;
  detail: string;
}

function average(scores: number[]): number {
  if (!scores.length) return 0;
  return Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100);
}

export function skillBars(state: Persisted): SkillBar[] {
  const vocabIntro = vocab.filter((item) => state.cards[item.id]).length;
  const vocabMature = vocab.filter((item) => (state.cards[item.id]?.interval ?? 0) >= 7).length;
  const grammarIntro = grammar.filter((item) => state.cards[item.id]).length;
  const grammarMature = grammar.filter((item) => (state.cards[item.id]?.interval ?? 0) >= 7).length;
  const listenScores = state.activities.filter((activity) => activity.kind === "listening" && activity.score != null).slice(-8);
  const readScores = state.activities.filter((activity) => activity.kind === "reading" && activity.score != null).slice(-8);
  const essays = Object.values(state.writings).filter((draft) => draft.promptId.startsWith("w54") && draft.submitted);
  const essayScore = essays.length
    ? Math.round(
        (essays.reduce((sum, draft) => {
          const ticks = draft.ticks.filter(Boolean).length;
          const total = Math.max(draft.ticks.length, 1);
          return sum + ticks / total;
        }, 0) /
          essays.length) *
          100,
      )
    : 0;
  return [
    {
      id: "vocab",
      label: "Vocabulary",
      value: Math.round((100 * vocabIntro) / vocab.length),
      detail: `${vocabIntro} introduced · ${vocabMature} remembered a week or more`,
    },
    {
      id: "grammar",
      label: "Grammar",
      value: Math.round((100 * grammarIntro) / grammar.length),
      detail: `${grammarIntro} of ${grammar.length} patterns seen · ${grammarMature} stable`,
    },
    {
      id: "listening",
      label: "Listening",
      value: average(listenScores.map((activity) => activity.score ?? 0)),
      detail: listenScores.length ? `Last ${listenScores.length} sets` : "No sets yet",
    },
    {
      id: "reading",
      label: "Reading",
      value: average(readScores.map((activity) => activity.score ?? 0)),
      detail: readScores.length ? `Last ${readScores.length} passages` : "No passages yet",
    },
    {
      id: "writing",
      label: "Writing",
      value: essayScore,
      detail: essays.length ? `${essays.length} opinion drafts checked` : "No opinion draft yet",
    },
  ];
}

export function openMistakes(state: Persisted): Mistake[] {
  return state.mistakes.filter((mistake) => !mistake.resolved);
}

export function reviewSnapshot(state: Persisted): { due: number; mistakes: number } {
  const taught = taughtSet(state);
  const allow = new Set([...taught.vocabIds, ...taught.grammarIds]);
  return { due: dueCount(state, new Date(), allow), mistakes: openMistakes(state).length };
}
