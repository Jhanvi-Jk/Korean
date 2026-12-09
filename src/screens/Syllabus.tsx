import { grammarById, vocabById } from "../content";
import { formatPretty, localISO, parseISODate } from "../lib/dates";
import { useStore } from "../lib/store";
import {
  PASS_MARK,
  currentUnit,
  levelProgress,
  overallProgress,
  paceDays,
  syllabusStatus,
  unitById,
  type UnitStatus,
  type UnitStep,
} from "../lib/syllabus";
import { BackButton, Bar, Card, Chip, cx } from "../components/ui";

const pct = (value: number) => `${Math.round(value * 100)}%`;

function StateMark({ status }: { status: UnitStatus }) {
  if (status.state === "done") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pine text-sm font-bold text-white" aria-label="Done">
        ✓
      </span>
    );
  }
  if (status.state === "current") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-on-brand" aria-label="Studying now">
        {status.unit.number}
      </span>
    );
  }
  return (
    <span
      className={cx(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold",
        status.state === "open" ? "border-brand text-brand" : "border-line text-muted",
      )}
      aria-label={status.state === "open" ? "Started" : "Not started"}
    >
      {status.unit.number}
    </span>
  );
}

function PaceNote({ status }: { status: UnitStatus }) {
  const days = paceDays(status, localISO());
  if (status.complete) return null;
  if (days >= 0) return <span className="text-pine">Target {formatPretty(parseISODate(status.unit.target))}, {days} days left</span>;
  return <span className="text-persimmon-deep">Target was {formatPretty(parseISODate(status.unit.target))}, {-days} days behind</span>;
}

/** The whole course on one screen: what is done, what is now, what is left. */
export function SyllabusScreen() {
  const { state } = useStore();
  const statuses = syllabusStatus(state);
  const levels = levelProgress(statuses);
  const now = currentUnit(statuses);
  const done = statuses.filter((status) => status.complete).length;
  const overall = overallProgress(statuses);

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-bold tracking-wide text-brand uppercase">Syllabus · TOPIK level 4</p>
        <h1 className="mt-1 text-2xl font-bold">Your course</h1>
        <p className="mt-1 text-sm text-muted">
          20 units in TOPIK order. A unit is done when you finish its steps, or when you pass its test with {pct(PASS_MARK)}. Reviews and
          tests use only finished units.
        </p>
      </header>

      <Card>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted">Completed</p>
            <p className="text-3xl font-bold tabular">
              {done}
              <span className="text-lg text-muted"> / {statuses.length} units</span>
            </p>
          </div>
          <p className="text-right text-sm text-muted">
            <span className="block text-2xl font-bold text-ink tabular">{pct(overall)}</span>
            of the course
          </p>
        </div>
        <div className="mt-3">
          <Bar value={overall * 100} />
        </div>
        <ol className="mt-4 grid grid-cols-4 gap-2" aria-label="Milestones">
          {levels.map((level) => (
            <li key={level.band.level} className="text-center">
              <span
                className={cx(
                  "mx-auto flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold",
                  level.done === level.units.length ? "bg-pine text-white" : level.progress > 0 ? "bg-brand text-on-brand" : "bg-line text-muted",
                )}
              >
                {level.done === level.units.length ? "✓" : `L${level.band.level}`}
              </span>
              <span className="mt-1 block text-xs font-bold">Level {level.band.level}</span>
              <span className="block text-xs text-muted tabular">
                {level.done}/{level.units.length}
              </span>
            </li>
          ))}
        </ol>
      </Card>

      {now ? (
        <a href={`#/unit/${now.unit.id}`} className="block rounded-3xl bg-brand p-4 text-on-brand">
          <p className="text-xs font-bold tracking-wide uppercase opacity-80">Studying now</p>
          <p className="mt-1 text-xl font-bold">
            Unit {now.unit.number} · {now.unit.title}
          </p>
          <p className="ko text-sm opacity-90">{now.unit.titleKo}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full bg-white" style={{ width: pct(now.progress) }} />
          </div>
          <p className="mt-2 text-sm opacity-90">
            {pct(now.progress)} done · next: {now.steps.find((item) => !item.complete)?.label ?? "Unit test"} →
          </p>
        </a>
      ) : (
        <Card>
          <p className="font-bold">Every unit is done.</p>
          <p className="mt-1 text-sm text-muted">Full papers are open. Keep reviews and mocks going until the test.</p>
        </Card>
      )}

      {levels.map((level) => (
        <section key={level.band.level} aria-labelledby={`level-${level.band.level}`}>
          <div className="mb-2 flex items-end justify-between gap-3">
            <div>
              <h2 id={`level-${level.band.level}`} className="text-lg font-bold">
                {level.band.name}
              </h2>
              <p className="text-sm text-muted">{level.band.goal}</p>
            </div>
            <span className="shrink-0 text-sm font-bold tabular text-muted">{pct(level.progress)}</span>
          </div>
          <ol className="space-y-2">
            {level.units.map((status) => (
              <li key={status.unit.id}>
                <a
                  href={`#/unit/${status.unit.id}`}
                  className={cx(
                    "flex items-center gap-3 rounded-2xl border px-3 py-3",
                    status.state === "current" ? "border-brand bg-paper-2 shadow-sm" : "border-line bg-paper-2",
                    status.state === "locked" && "opacity-75",
                  )}
                >
                  <StateMark status={status} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-bold">{status.unit.title}</span>
                      <span className="shrink-0 text-xs text-muted tabular">{pct(status.progress)}</span>
                    </span>
                    <span className="ko block truncate text-sm text-muted">{status.unit.titleKo}</span>
                    {status.state !== "locked" && !status.complete ? (
                      <span className="mt-1.5 block">
                        <Bar value={status.progress * 100} />
                      </span>
                    ) : null}
                    <span className="mt-1 block text-xs">
                      {status.complete ? (
                        <span className="text-pine">{status.passedTest && !status.stepsComplete ? `Tested out · ${pct(status.testBest ?? 0)}` : "Done"}</span>
                      ) : status.state === "locked" ? (
                        <span className="text-muted">Locked · target {formatPretty(parseISODate(status.unit.target))}</span>
                      ) : (
                        <PaceNote status={status} />
                      )}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function StepRow({ step, locked }: { step: UnitStep; locked: boolean }) {
  const body = (
    <>
      <span
        className={cx(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
          step.complete ? "bg-pine text-white" : "border border-line bg-paper text-muted",
        )}
      >
        {step.complete ? "✓" : ""}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-bold">{step.label}</span>
          {step.total > 1 ? (
            <span className="shrink-0 text-xs text-muted tabular">
              {Math.min(step.done, step.total)} / {step.total}
            </span>
          ) : null}
        </span>
        <span className="ko block text-sm text-muted">{step.detail}</span>
      </span>
    </>
  );
  if (locked) return <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-3 py-3 opacity-60">{body}</div>;
  return (
    <a href={step.href} className="flex items-center gap-3 rounded-2xl border border-line bg-paper-2 px-3 py-3">
      {body}
    </a>
  );
}

export function UnitScreen({ id }: { id: string }) {
  const { state } = useStore();
  const unit = unitById.get(id);
  if (!unit) return <p>That unit is not in the course.</p>;
  const status = syllabusStatus(state).find((item) => item.unit.id === id)!;
  const locked = status.state === "locked";
  const words = unit.vocabIds.map((wordId) => vocabById.get(wordId)).filter((word) => word != null);

  return (
    <div className="space-y-4 pb-8">
      <BackButton onClick={() => (location.hash = "#/syllabus")} label="Syllabus" />
      <header>
        <div className="flex flex-wrap gap-2">
          <Chip className="bg-sky-soft text-sky">
            TOPIK {unit.paper} · Level {unit.level}
          </Chip>
          <Chip
            className={
              status.complete ? "bg-pine-soft text-pine" : status.state === "current" ? "bg-brand text-on-brand" : "bg-line text-muted"
            }
          >
            {status.complete ? "Done" : status.state === "current" ? "Studying now" : status.state === "open" ? "Started" : "Locked"}
          </Chip>
        </div>
        <h1 className="mt-2 text-2xl font-bold">
          Unit {unit.number} · {unit.title}
        </h1>
        <p className="ko text-muted">{unit.titleKo}</p>
        <div className="mt-3">
          <Bar value={status.progress * 100} />
          <p className="mt-1 text-xs text-muted tabular">{pct(status.progress)} of this unit</p>
        </div>
      </header>

      <Card>
        <h2 className="text-sm font-bold">By the end you can</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {unit.goals.map((goal) => (
            <li key={goal} className="flex gap-2">
              <span className="text-brand">•</span>
              {goal}
            </li>
          ))}
        </ul>
      </Card>

      {locked ? (
        <p className="rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">
          This unit opens after the one before it. Already know this material? Pass the unit test with {pct(PASS_MARK)} to skip it.
        </p>
      ) : null}

      <section>
        <h2 className="mb-2 text-lg font-bold">Steps</h2>
        <div className="space-y-2">
          {status.steps.map((step) => (
            <StepRow key={step.key} step={step} locked={locked} />
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-paper-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Unit test</h2>
            <p className="text-sm text-muted">
              About 20 questions on this unit. Pass with {pct(PASS_MARK)} and the unit counts as done{locked ? ", even if you skip ahead" : ""}.
            </p>
          </div>
          {status.testBest != null ? (
            <span
              className={cx(
                "shrink-0 rounded-full px-2.5 py-1 text-sm font-bold tabular",
                status.passedTest ? "bg-pine-soft text-pine" : "bg-seal text-persimmon-deep",
              )}
            >
              Best {pct(status.testBest)}
            </span>
          ) : null}
        </div>
        <a href={`#/quiz/unit/${unit.id}`} className="mt-3 inline-flex min-h-12 items-center rounded-2xl bg-brand px-4 font-bold text-on-brand">
          {status.testBest == null ? "Take the test" : status.passedTest ? "Take it again" : "Try again"}
        </a>
      </section>

      <details className="rounded-3xl border border-line bg-paper-2 p-4">
        <summary className="cursor-pointer font-bold">What this unit covers</summary>
        <h3 className="mt-3 text-sm font-bold text-muted">Grammar</h3>
        <ul className="mt-1 space-y-1 text-sm">
          {unit.grammarIds.map((gid) => {
            const pattern = grammarById.get(gid);
            return pattern ? (
              <li key={gid}>
                <span className="ko font-bold">{pattern.pattern}</span> · {pattern.name}
              </li>
            ) : null;
          })}
        </ul>
        <h3 className="mt-3 text-sm font-bold text-muted">Words ({words.length})</h3>
        <p className="ko mt-1 text-sm leading-relaxed">
          {locked ? `${words.length} words. You see them when the unit opens.` : words.map((word) => word.ko).join(" · ")}
        </p>
      </details>
    </div>
  );
}
