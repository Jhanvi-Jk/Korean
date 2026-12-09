import { useMemo, useState } from "react";
import { planFile } from "../content";
import { addDays, formatMonth, formatPretty, localISO, parseISODate } from "../lib/dates";
import { personalDay } from "../lib/today";
import { syllabusStatus } from "../lib/syllabus";
import { taskComplete } from "../lib/progress";
import { useStore } from "../lib/store";
import { MockAgenda } from "../components/MockAgenda";
import { BackButton, PageIntro, cx } from "../components/ui";

export function PlanScreen() {
  const { state } = useStore();
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(localISO());
  const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const gridStart = addDays(monthStart, -monthStart.getDay());
  const cells = useMemo(() => Array.from({ length: 42 }, (_, index) => addDays(gridStart, index)), [gridStart]);
  const statuses = useMemo(() => syllabusStatus(state), [state]);
  const plan = personalDay(selected, state, statuses);

  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <PageIntro
        kicker="계획"
        title="Calendar"
        body="Each day's tasks follow your current unit, so the calendar never sends you to something you have not reached. For units and progress, open the syllabus."
      />
      <div className="mb-3 flex items-center justify-between">
        <button type="button" className="min-h-11 px-2 font-bold" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
          ←
        </button>
        <p className="font-bold">{formatMonth(cursor)}</p>
        <button type="button" className="min-h-11 px-2 font-bold" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
          →
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted">
        {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
          <span key={`${label}-${index}`}>{label}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((date) => {
          const key = localISO(date);
          const inMonth = date.getMonth() === cursor.getMonth();
          const inPlan = key >= planFile.planStart && key <= planFile.planEnd;
          const built = inPlan || key === planFile.examDate ? personalDay(date, state, statuses) : null;
          const complete = built ? built.tasks.every((task) => taskComplete(task, state, key)) && built.tasks.length > 0 : false;
          const partial = built ? built.tasks.some((task) => taskComplete(task, state, key)) : false;
          const isToday = key === localISO();
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              className={cx(
                "min-h-11 rounded-xl text-sm",
                !inMonth && "opacity-30",
                key === selected && "ring-2 ring-persimmon",
                complete && "bg-pine text-white",
                !complete && partial && "bg-gold-soft",
                !complete && !partial && inPlan && "bg-paper-2",
                key === planFile.examDate && "font-bold text-persimmon-deep",
                isToday && "underline",
              )}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
      <section className="mt-4 rounded-3xl border border-line bg-paper-2 p-4">
        <p className="text-xs font-bold text-muted">{formatPretty(parseISODate(selected))}</p>
        <h2 className="mt-1 text-lg font-bold">{plan.theme}</h2>
        <p className="mt-1 text-sm text-muted">{plan.detail}</p>
        <div className="mt-3">
          <MockAgenda focus={selected} />
        </div>
        <ul className="mt-3 space-y-2">
          {plan.tasks.map((task) => (
            <li key={task.id}>
              <a href={task.href} className="block">
                <span className="font-bold">{task.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{task.detail}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-4 space-y-2 text-sm">
        {planFile.phases.map((phase) => (
          <p key={phase.id}>
            <span className="font-bold">{phase.name}.</span> {phase.start} to {phase.end}. {phase.goal}
          </p>
        ))}
      </div>
    </div>
  );
}
