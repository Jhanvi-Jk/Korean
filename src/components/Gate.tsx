import type { ReactNode } from "react";
import { paperProgress, paperUnlocked, syllabusStatus, unitForContent } from "../lib/syllabus";
import { useStore } from "../lib/store";
import { BackButton, Card } from "./ui";

/** Full papers open only when every unit those levels test is done. */
export function PaperGate({ paper, children }: { paper: "I" | "II"; children: ReactNode }) {
  const { state } = useStore();
  const statuses = syllabusStatus(state);
  if (paperUnlocked(statuses, paper)) return <>{children}</>;
  return <PaperLocked paper={paper} done={paperProgress(statuses, paper)} />;
}

export function PaperLocked({ paper, done }: { paper: "I" | "II"; done: { done: number; total: number } }) {
  const levels = paper === "I" ? "levels 1–2" : "levels 1–4";
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <Card>
        <p className="text-xs font-bold tracking-wide text-muted uppercase">Locked</p>
        <h1 className="mt-1 text-xl font-bold">Full TOPIK {paper} opens after {levels}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          A full paper tests grammar and words from every unit at {levels}. You have finished {done.done} of {done.total} of those
          units. Until then, a mini mock tests only what you have learned.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <a href="#/quiz/practice/all" className="font-bold text-brand">
            Take a mini mock →
          </a>
          <a href="#/syllabus" className="font-bold text-brand">
            Open the syllabus →
          </a>
        </div>
      </Card>
    </div>
  );
}

export function LockedItem({ title, detail, unit }: { title: string; detail?: string; unit?: { number: number; title: string } | null }) {
  return (
    <div className="block rounded-3xl border border-dashed border-line px-4 py-4 opacity-70" aria-disabled="true">
      <span className="text-xs font-bold text-muted">🔒 {unit ? `Unit ${unit.number} · ${unit.title}` : "Locked"}</span>
      <span className="mt-1 block font-bold">{title}</span>
      <span className="mt-1 block text-sm text-muted">{detail ?? "Opens when you reach this unit in the syllabus."}</span>
    </div>
  );
}

type ContentKind = "audio" | "reading" | "listening" | "drill" | "writing";

/** Which lessons can she open now? Content of locked units stays shut. */
export function useContentLock() {
  const { state } = useStore();
  const statuses = syllabusStatus(state);
  const open = new Set(statuses.filter((status) => status.state !== "locked").map((status) => status.unit.id));
  return {
    unitFor: (kind: ContentKind, id: string) => unitForContent(kind, id),
    isOpen: (kind: ContentKind, id: string) => {
      const unit = unitForContent(kind, id);
      return !unit || open.has(unit.id);
    },
  };
}

export function ContentGate({ kind, id, children }: { kind: ContentKind; id: string; children: ReactNode }) {
  const lock = useContentLock();
  if (lock.isOpen(kind, id)) return <>{children}</>;
  const unit = lock.unitFor(kind, id);
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <Card>
        <p className="text-xs font-bold tracking-wide text-muted uppercase">Locked</p>
        <h1 className="mt-1 text-xl font-bold">This is part of Unit {unit?.number}: {unit?.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          It uses words and grammar you have not learned yet. Finish the units before it, or take that unit's test and pass with 80% to skip ahead.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <a href="#/syllabus" className="font-bold text-brand">
            Open the syllabus →
          </a>
          {unit ? (
            <a href={`#/quiz/unit/${unit.id}`} className="font-bold text-brand">
              Take the Unit {unit.number} test →
            </a>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
