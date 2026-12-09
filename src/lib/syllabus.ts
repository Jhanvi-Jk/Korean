import syllabusJson from "../content/syllabus.json" with { type: "json" };
import { grammarById, lessonById, listeningById, promptById, readingById, vocabById } from "../content";
import type { Level } from "../types";
import type { Persisted } from "./persist";

export interface Unit {
  id: string;
  number: number;
  level: Level;
  paper: "I" | "II";
  title: string;
  titleKo: string;
  goals: string[];
  start: string;
  target: string;
  vocabIds: string[];
  grammarIds: string[];
  audioId: string | null;
  readingId: string | null;
  listeningId: string | null;
  drillIds: string[];
  writingIds: string[];
}

export interface LevelBand {
  level: Level;
  paper: "I" | "II";
  name: string;
  goal: string;
}

const file = syllabusJson as { levels: LevelBand[]; units: Unit[] };
export const units: Unit[] = file.units;
export const levelBands: LevelBand[] = file.levels;
export const unitById = new Map(units.map((unit) => [unit.id, unit]));

/** A unit test at or above this score marks the whole unit as taught. */
export const PASS_MARK = 0.8;

export type StepKind = "words" | "grammar" | "audio" | "reading" | "listening" | "drills" | "writing";

export interface UnitStep {
  key: string;
  kind: StepKind;
  label: string;
  detail: string;
  href: string;
  done: number;
  total: number;
  complete: boolean;
}

export type UnitState = "done" | "current" | "open" | "locked";

export interface UnitStatus {
  unit: Unit;
  steps: UnitStep[];
  /** Best unit-test score, 0..1, or null if never taken. */
  testBest: number | null;
  passedTest: boolean;
  stepsComplete: boolean;
  complete: boolean;
  /** 0..1 share of the unit's step items finished. */
  progress: number;
  state: UnitState;
}

function activityRefs(state: Persisted, kind: string): Set<string> {
  return new Set(state.activities.filter((activity) => activity.kind === kind && activity.ref).map((activity) => activity.ref!));
}

function correctWriting(state: Persisted): Set<string> {
  return new Set(
    state.activities
      .filter((activity) => activity.kind === "writing" && activity.ref && activity.correct !== false)
      .map((activity) => activity.ref!),
  );
}

export function unitTestBest(state: Persisted, unitId: string): number | null {
  const attempts = state.quizzes.filter((quiz) => quiz.source === "unit" && quiz.ref === unitId && quiz.total > 0);
  if (attempts.length === 0) return null;
  return Math.max(...attempts.map((quiz) => quiz.correct / quiz.total));
}

function step(kind: StepKind, key: string, label: string, detail: string, href: string, done: number, total: number): UnitStep {
  return { kind, key, label, detail, href, done, total, complete: total > 0 && done >= total };
}

function unitSteps(unit: Unit, state: Persisted, refs: Record<string, Set<string>>): UnitStep[] {
  const steps: UnitStep[] = [];
  const words = unit.vocabIds.filter((id) => vocabById.has(id));
  steps.push(
    step("words", `${unit.id}:words`, "Learn the words", `${words.length} words`, `#/study/unit?unit=${unit.id}&part=words`,
      words.filter((id) => state.cards[id]).length, words.length),
  );
  const patterns = unit.grammarIds.filter((id) => grammarById.has(id));
  steps.push(
    step("grammar", `${unit.id}:grammar`, "Learn the grammar",
      patterns.map((id) => grammarById.get(id)!.pattern).join(" · "), `#/study/unit?unit=${unit.id}&part=grammar`,
      patterns.filter((id) => state.cards[id]).length, patterns.length),
  );
  if (unit.audioId && lessonById.has(unit.audioId)) {
    steps.push(step("audio", `${unit.id}:audio`, "Listen and repeat", lessonById.get(unit.audioId)!.title,
      `#/audio/${unit.audioId}`, refs.audio!.has(unit.audioId) ? 1 : 0, 1));
  }
  if (unit.readingId && readingById.has(unit.readingId)) {
    steps.push(step("reading", `${unit.id}:reading`, "Read", readingById.get(unit.readingId)!.title,
      `#/read/${unit.readingId}`, refs.reading!.has(unit.readingId) ? 1 : 0, 1));
  }
  if (unit.listeningId && listeningById.has(unit.listeningId)) {
    steps.push(step("listening", `${unit.id}:listening`, "Listen", listeningById.get(unit.listeningId)!.title,
      `#/listen/${unit.listeningId}`, refs.listening!.has(unit.listeningId) ? 1 : 0, 1));
  }
  if (unit.drillIds.length) {
    const first = unit.drillIds.find((id) => !refs.writing!.has(id)) ?? unit.drillIds[0]!;
    steps.push(step("drills", `${unit.id}:drills`, "Build sentences", `${unit.drillIds.length} sentence drill${unit.drillIds.length === 1 ? "" : "s"}`,
      `#/write/${first}`, unit.drillIds.filter((id) => refs.writing!.has(id)).length, unit.drillIds.length));
  }
  const tasks = unit.writingIds.filter((id) => promptById.has(id));
  if (tasks.length) {
    const first = tasks.find((id) => !state.writings[id]?.submitted) ?? tasks[0]!;
    steps.push(step("writing", `${unit.id}:writing`, "Write", tasks.map((id) => `Q${promptById.get(id)!.task}`).join(", "),
      `#/write/${first}`, tasks.filter((id) => state.writings[id]?.submitted).length, tasks.length));
  }
  return steps;
}

export function syllabusStatus(state: Persisted): UnitStatus[] {
  const refs = {
    audio: activityRefs(state, "audio"),
    reading: activityRefs(state, "reading"),
    listening: activityRefs(state, "listening"),
    writing: correctWriting(state),
  };
  const out: UnitStatus[] = [];
  let currentFound = false;
  for (const unit of units) {
    const steps = unitSteps(unit, state, refs);
    const testBest = unitTestBest(state, unit.id);
    const passedTest = testBest != null && testBest >= PASS_MARK;
    const stepsComplete = steps.every((item) => item.complete);
    const complete = stepsComplete || passedTest;
    const total = steps.reduce((sum, item) => sum + item.total, 0);
    const done = steps.reduce((sum, item) => sum + Math.min(item.done, item.total), 0);
    const progress = complete ? 1 : total ? done / total : 0;
    let unitState: UnitState;
    if (complete) unitState = "done";
    else if (!currentFound) {
      unitState = "current";
      currentFound = true;
    } else unitState = progress > 0 ? "open" : "locked";
    out.push({ unit, steps, testBest, passedTest, stepsComplete, complete, progress, state: unitState });
  }
  return out;
}

export function currentUnit(statuses: UnitStatus[]): UnitStatus | null {
  return statuses.find((status) => status.state === "current") ?? null;
}

/** May she open this unit's lessons? Done, current, and already-started units are open. */
export function unitOpen(status: UnitStatus): boolean {
  return status.state !== "locked";
}

export function unitForContent(kind: "audio" | "reading" | "listening" | "drill" | "writing", id: string): Unit | null {
  return (
    units.find((unit) =>
      kind === "audio"
        ? unit.audioId === id
        : kind === "reading"
          ? unit.readingId === id
          : kind === "listening"
            ? unit.listeningId === id
            : kind === "drill"
              ? unit.drillIds.includes(id)
              : unit.writingIds.includes(id),
    ) ?? null
  );
}

/** Is the unit holding this lesson open? Content outside every unit stays open. */
export function contentOpen(state: Persisted, kind: "audio" | "reading" | "listening" | "drill" | "writing", id: string): boolean {
  const unit = unitForContent(kind, id);
  if (!unit) return true;
  const status = syllabusStatus(state).find((item) => item.unit.id === unit.id);
  return status ? unitOpen(status) : true;
}

export interface LevelProgress {
  band: LevelBand;
  units: UnitStatus[];
  done: number;
  progress: number;
}

export function levelProgress(statuses: UnitStatus[]): LevelProgress[] {
  return levelBands.map((band) => {
    const list = statuses.filter((status) => status.unit.level === band.level);
    const progress = list.length ? list.reduce((sum, status) => sum + status.progress, 0) / list.length : 0;
    return { band, units: list, done: list.filter((status) => status.complete).length, progress };
  });
}

export function overallProgress(statuses: UnitStatus[]): number {
  return statuses.length ? statuses.reduce((sum, status) => sum + status.progress, 0) / statuses.length : 0;
}

/** Ids taught by units she finished or tested out of. */
export function unitTaughtIds(statuses: UnitStatus[]): { vocabIds: string[]; grammarIds: string[]; audioIds: string[]; readingIds: string[]; listeningIds: string[] } {
  const done = statuses.filter((status) => status.complete).map((status) => status.unit);
  return {
    vocabIds: done.flatMap((unit) => unit.vocabIds),
    grammarIds: done.flatMap((unit) => unit.grammarIds),
    audioIds: done.flatMap((unit) => (unit.audioId ? [unit.audioId] : [])),
    readingIds: done.flatMap((unit) => (unit.readingId ? [unit.readingId] : [])),
    listeningIds: done.flatMap((unit) => (unit.listeningId ? [unit.listeningId] : [])),
  };
}

/** Full papers need every unit of that paper's levels done. */
export function paperUnlocked(statuses: UnitStatus[], paper: "I" | "II"): boolean {
  const need = statuses.filter((status) => status.unit.paper === paper);
  return need.length > 0 && need.every((status) => status.complete);
}

export function paperProgress(statuses: UnitStatus[], paper: "I" | "II"): { done: number; total: number } {
  const need = statuses.filter((status) => status.unit.paper === paper);
  return { done: need.filter((status) => status.complete).length, total: need.length };
}

/** Days ahead (+) or behind (−) the unit's target date. */
export function paceDays(status: UnitStatus, today: string): number {
  const ms = new Date(`${status.unit.target}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime();
  return Math.round(ms / 86400000);
}
