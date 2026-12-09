import { mocks, promptById } from "../content";
import type { DayPlan, DayTask } from "../types";
import { parseISODate } from "./dates";
import { buildDay } from "./plan";
import type { Persisted } from "./persist";
import {
  currentUnit,
  paperUnlocked,
  syllabusStatus,
  unitForContent,
  type UnitStatus,
  type UnitStep,
} from "./syllabus";

type ContentKind = "audio" | "reading" | "listening" | "drill" | "writing";

function contentKind(task: DayTask): ContentKind | null {
  if (task.token === "audio") return "audio";
  if (task.token === "reading") return "reading";
  if (task.token === "listening") return "listening";
  if (task.token === "writing") return "drill";
  if (task.token === "writing53" || task.token === "writing54") return "writing";
  return null;
}

/** Turn one unit step into a plan task that auto-completes the same way. */
function stepTask(base: DayTask, status: UnitStatus, step: UnitStep): DayTask {
  const unit = status.unit;
  const title = `Unit ${unit.number} · ${step.label}`;
  const left = Math.max(1, step.total - step.done);
  if (step.kind === "words") {
    return { ...base, title, detail: `${step.done} of ${step.total} learned`, href: step.href, auto: "vocab", quota: Math.min(12, left), ref: undefined, minutes: 12 };
  }
  if (step.kind === "grammar") {
    return { ...base, title, detail: step.detail, href: step.href, auto: "grammar", quota: Math.min(2, left), ref: undefined, minutes: 10 };
  }
  if (step.kind === "drills") {
    const ref = unit.drillIds.find((id) => step.href.endsWith(`/${id}`)) ?? unit.drillIds[0];
    return { ...base, title, detail: step.detail, href: step.href, auto: "writing", quota: 1, ref, minutes: 8 };
  }
  if (step.kind === "writing") {
    const ref = unit.writingIds.find((id) => step.href.endsWith(`/${id}`)) ?? unit.writingIds[0];
    return { ...base, title, detail: step.detail, href: step.href, auto: "writing", quota: 1, ref, minutes: 30 };
  }
  const ref = step.kind === "audio" ? unit.audioId : step.kind === "reading" ? unit.readingId : unit.listeningId;
  return { ...base, title, detail: step.detail, href: step.href, auto: step.kind, quota: 1, ref: ref ?? undefined, minutes: 12 };
}

/**
 * The dated plan, fitted to where she is in the syllabus.
 * Content tasks never point past the current unit: a locked reading, lesson, or
 * drill becomes the current unit's next step, and a locked paper becomes a mini mock.
 */
export function personalDay(date: Date | string, state: Persisted, statuses: UnitStatus[] = syllabusStatus(state)): DayPlan {
  const plan = buildDay(typeof date === "string" ? parseISODate(date) : date);
  const current = currentUnit(statuses);
  const open = new Set(statuses.filter((status) => status.state !== "locked").map((status) => status.unit.id));
  const pending = current ? current.steps.filter((step) => !step.complete) : [];
  const used = new Set<string>();
  const takeStep = (prefer?: UnitStep["kind"]): UnitStep | null => {
    const step = pending.find((item) => !used.has(item.key) && (!prefer || item.kind === prefer)) ?? null;
    if (step) used.add(step.key);
    return step;
  };

  const tasks = plan.tasks.map((task): DayTask => {
    if (task.token === "vocab" || task.token === "grammar") {
      const step = current ? takeStep(task.token === "vocab" ? "words" : "grammar") : null;
      if (step && current) return stepTask(task, current, step);
      return { ...task, title: task.token === "vocab" ? "Words review" : "Grammar review", detail: "Due cards from units you have learned" };
    }
    if (task.token === "mock") {
      const mock = mocks.find((item) => item.id === task.ref);
      if (mock && !paperUnlocked(statuses, mock.paper)) {
        return { ...task, title: "Mini mock", detail: "Taught units only", href: "#/quiz/practice/all", auto: "practice", ref: undefined, minutes: 20 };
      }
      return task;
    }
    const kind = contentKind(task);
    if (!kind || !task.ref) return task;
    const unit = unitForContent(kind, task.ref);
    const isOpen = !unit || open.has(unit.id);
    if (isOpen && task.token !== "writing53" && task.token !== "writing54") return task;
    if (isOpen && promptById.has(task.ref)) return task;
    // Locked: swap for the current unit's step of the same kind, else its next step.
    if (!current) return task;
    const same = takeStep(kind === "drill" ? "drills" : kind === "writing" ? "writing" : kind);
    const step = same ?? takeStep();
    if (step) return stepTask(task, current, step);
    return { ...task, title: `Unit ${current.unit.number} test`, detail: "Pass with 80% to finish the unit", href: `#/quiz/unit/${current.unit.id}`, auto: "unit-test", ref: current.unit.id, quota: 1, minutes: 15 };
  });

  // Two tasks that landed on the same page: keep the first.
  const seen = new Set<string>();
  const unique = tasks.filter((task) => {
    if (seen.has(task.href)) return false;
    seen.add(task.href);
    return true;
  });
  return { ...plan, tasks: unique };
}
