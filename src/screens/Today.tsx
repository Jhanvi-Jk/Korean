import { daysBetween, formatPretty, localISO, parseISODate } from "../lib/dates";
import { personalDay } from "../lib/today";
import { dayDone, skillBars, taskComplete } from "../lib/progress";
import { useStore } from "../lib/store";
import { MockAgenda } from "../components/MockAgenda";
import { currentUnit, overallProgress, syllabusStatus } from "../lib/syllabus";
import { playTone } from "../lib/sound";
import { Bar, Card, cx } from "../components/ui";

export function Today() {
  const { state, update } = useStore();
  const today = localISO();
  const plan = personalDay(today, state);
  const left = daysBetween(parseISODate(today), parseISODate(state.settings.examDate));
  const bars = skillBars(state);
  const dayComplete = dayDone(state, today);
  const statuses = syllabusStatus(state);
  const now = currentUnit(statuses);
  const next = now?.steps.find((step) => !step.complete) ?? null;
  const done = statuses.filter((status) => status.complete).length;
  const overall = overallProgress(statuses);

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{formatPretty(parseISODate(today))}</p>
          <h1 className="text-2xl font-bold">{state.settings.name ? `안녕하세요, ${state.settings.name}` : "안녕하세요"}</h1>
        </div>
        <a href="#/dashboard" className="text-right">
          <span className="block text-2xl font-bold tabular">{Math.max(left, 0)}</span>
          <span className="block text-xs text-muted">days to TOPIK</span>
        </a>
      </header>
      {now ? (
        <section className="rounded-3xl bg-brand p-4 text-on-brand shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-wide uppercase opacity-80">
                Studying now · Level {now.unit.level}
              </p>
              <p className="mt-1 text-xl font-bold">
                Unit {now.unit.number}: {now.unit.title}
              </p>
              <p className="ko text-sm opacity-90">{now.unit.titleKo}</p>
            </div>
            <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-sm font-bold tabular">{Math.round(now.progress * 100)}%</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full bg-white" style={{ width: `${Math.round(now.progress * 100)}%` }} />
          </div>
          <a
            href={next?.href ?? `#/quiz/unit/${now.unit.id}`}
            className="mt-4 flex min-h-12 items-center justify-between rounded-2xl bg-white px-4 font-bold text-brand"
          >
            <span>Next: {next ? next.label : "Unit test"}</span>
            <span aria-hidden="true">→</span>
          </a>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span className="opacity-90">
              {done} of {statuses.length} units done · {Math.round(overall * 100)}% of the course
            </span>
            <a href="#/syllabus" className="font-bold underline-offset-2 hover:underline">
              Syllabus
            </a>
          </div>
        </section>
      ) : (
        <Card>
          <p className="font-bold">Every unit is done.</p>
          <p className="mt-1 text-sm text-muted">Full papers are open. Keep reviews and mocks going until the test.</p>
        </Card>
      )}
      {plan.note ? <p className="rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">{plan.note}</p> : null}
      <section>
        <div className="mb-2">
          <h2 className="text-lg font-bold">Today · {formatPretty(parseISODate(today))}</h2>
          <p className="text-xs font-bold text-muted">{dayComplete ? "Day complete" : "These follow your current unit. Check a box, or just do the work."}</p>
        </div>
        <div className="space-y-2">
          {plan.tasks.map((task) => {
            const complete = taskComplete(task, state, today);
            return (
              <div key={task.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  aria-label={complete ? "Mark not done" : "Mark done"}
                  onClick={() =>
                    update((prev) => {
                      playTone(prev.settings.sound, "stamp");
                      return {
                        ...prev,
                        checks: { ...prev.checks, [task.id]: !prev.checks[task.id] },
                      };
                    })
                  }
                  className={cx(
                    "w-12 shrink-0 rounded-2xl border text-lg font-bold",
                    complete ? "border-pine bg-pine text-white" : "border-line bg-paper-2 hover:border-brand",
                  )}
                >
                  {complete ? "✓" : ""}
                </button>
                <a href={task.href} className="flex-1 rounded-2xl border border-line bg-paper-2 px-3 py-3">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-bold">{task.title}</span>
                    <span className="text-xs text-muted">{task.minutes} min</span>
                  </span>
                  <span className="mt-1 block text-sm text-muted">{task.detail}</span>
                </a>
              </div>
            );
          })}
        </div>
      </section>
      {dayComplete ? (
        <a href={`#/quiz/plan/${today}`} className="block rounded-3xl bg-brand px-4 py-4 text-on-brand">
          <span className="block font-bold">Pop quiz for today</span>
          <span className="text-sm">5–10 questions on lines you have already studied.</span>
        </a>
      ) : null}
      <MockAgenda />
      </div>
      <section>
        <h2 className="mb-2 text-lg font-bold">Skills</h2>
        <div className="space-y-3">
          {bars.map((bar) => (
            <div key={bar.id}>
              <div className="mb-1 text-sm">
                <span className="font-bold">{bar.label}</span>
                <span className="mt-0.5 block text-muted">{bar.detail}</span>
              </div>
              <Bar value={bar.value} />
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          These bars are study signals, not an official TOPIK score. Level 3 is 120 of 300. Level 4 is 150.
        </p>
      </section>
    </div>
  );
}
