import { planFile } from "../content";
import { daysBetween, formatPretty, localISO, parseISODate } from "../lib/dates";
import { buildDay } from "../lib/plan";
import { dayDone, skillBars, taskComplete } from "../lib/progress";
import { useStore } from "../lib/store";
import { MockAgenda } from "../components/MockAgenda";
import { Mascot } from "../components/Mascot";
import { playTone } from "../lib/sound";
import { Bar, Card, Chip, cx } from "../components/ui";

export function Today() {
  const { state, update } = useStore();
  const today = localISO();
  const plan = buildDay(parseISODate(today), state);
  const left = daysBetween(parseISODate(today), parseISODate(state.settings.examDate));
  const bars = skillBars(state);
  const done = dayDone(state, today);

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
      <section className="flex items-start gap-3 rounded-3xl bg-brand p-4 text-on-brand">
        <Mascot mood={done ? "stamp" : "happy"} />
        <div>
        <p className="text-xs font-bold tracking-wide text-seal">PAPER TOPIK · {formatPretty(parseISODate(state.settings.examDate))}</p>
        <p className="mt-2 text-4xl font-bold tabular">{Math.max(left, 0)} days</p>
        <a href="#/dashboard" className="mt-3 inline-block text-sm font-bold text-seal">
          See if you are on track
        </a>
        <p className="mt-2 text-sm leading-relaxed">
          Aim level {planFile.aimLevel}. Floor level {planFile.floorLevel}.{" "}
          {state.settings.name ? `${state.settings.name}, you` : "You"} already read Hangul. The rest is daily.
        </p>
        </div>
      </section>
      <a href="#/session" className="block rounded-3xl bg-brand px-4 py-4 text-on-brand">
        <span className="block text-lg font-bold">Start today's session</span>
        <span className="text-sm">About 20 minutes. Reviews, the next unfinished lesson, listening, speaking, then a short quiz.</span>
      </a>
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <Chip className="bg-seal text-persimmon-deep">{plan.phaseName}</Chip>
            <h1 className="mt-2 text-xl font-bold">{plan.theme}</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted">{plan.detail}</p>
          </div>
        </div>
        <p className="mt-3 text-sm">{plan.goal}</p>
        {plan.note ? <p className="mt-2 rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">{plan.note}</p> : null}
      </Card>
      <section>
        <div className="mb-2">
          <h2 className="text-lg font-bold">Today · {formatPretty(parseISODate(today))}</h2>
          <p className="text-xs font-bold text-muted">{done ? "Day complete" : "Check a box, or just do the work."}</p>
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
                    complete ? "border-pine bg-pine text-white" : "border-line bg-paper-2",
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
      {done ? (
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
