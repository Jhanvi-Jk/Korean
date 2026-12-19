import { formatPretty, localISO, parseISODate } from "../lib/dates";
import { EXAM_PRACTICE_NOTE } from "../lib/exam";
import { dayAfter, placedMocks, type MockSlot } from "../lib/mock-schedule";
import { useStore } from "../lib/store";
import { Button } from "./ui";

export function mockDone(state: { activities: { kind: string; ref?: string; day: string }[]; reports: { examId: string; at: string }[] }, slot: MockSlot, when: string): boolean {
  if (state.activities.some((activity) => activity.kind === "mock" && activity.ref === slot.id)) return true;
  if (slot.kind === "full") {
    return (
      state.reports.some((report) => report.examId === slot.matchRef && report.at.slice(0, 10) === when) ||
      state.activities.some((activity) => activity.kind === "mock" && activity.ref === slot.matchRef && activity.day === when)
    );
  }
  return state.activities.some((activity) => activity.kind === "mock" && activity.ref === slot.matchRef && activity.day === when);
}

export function catchUpSlots(state: { activities: { kind: string; ref?: string; day: string }[]; reports: { examId: string; at: string }[]; mockMoves: Record<string, { to: string; at: string }> }, today: string) {
  return placedMocks(state.mockMoves).filter((slot) => slot.when <= today && !mockDone(state, slot, slot.when));
}

export function MockAgenda({ focus }: { focus?: string }) {
  const { state, update } = useStore();
  const today = localISO();
  const placed = placedMocks(state.mockMoves);
  const rows = focus ? placed.filter((slot) => slot.when === focus) : placed;
  const missed = focus ? rows.filter((slot) => slot.when < today && !mockDone(state, slot, slot.when)) : [];
  const catchUp = focus ? [] : catchUpSlots(state, today);
  const upcoming = focus ? rows.filter((slot) => slot.when >= today || mockDone(state, slot, slot.when)) : rows.filter((slot) => slot.when >= today).slice(0, 4);
  if (focus && rows.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold">{focus ? "Mocks this day" : "Mock schedule"}</h2>
      {!focus ? (
        <p className="text-sm text-muted">
          Sunday at 9:00 is the paper slot, the same morning as the real test. Thursday at 16:00 is one section. From June, Wednesday at 9:00 adds a second slot. {EXAM_PRACTICE_NOTE}
        </p>
      ) : null}
      {catchUp.length > 0 ? (
        <a href="#/mock/mini?catchup=1" className="block rounded-3xl border border-danger bg-seal px-4 py-3">
          <p className="text-xs font-bold text-persimmon-deep">Catch-up mocks</p>
          <p className="font-bold">{catchUp.length} queued</p>
          <p className="text-sm">Finish them one at a time, oldest first. Each one is the mini mock for what you have studied now.</p>
        </a>
      ) : null}
      {missed.map((slot) => {
        const next = dayAfter(slot.when);
        return (
          <article key={slot.id} className="rounded-3xl border border-danger bg-seal px-4 py-3">
            <p className="text-xs font-bold text-persimmon-deep">Missed · {formatPretty(parseISODate(slot.when))} · {slot.start}</p>
            <p className="font-bold">{slot.title}</p>
            <p className="text-sm">{slot.detail}</p>
            {next ? (
              <Button
                className="mt-2"
                variant="quiet"
                onClick={() =>
                  update((prev) => ({
                    ...prev,
                    mockMoves: { ...prev.mockMoves, [slot.id]: { to: next, at: new Date().toISOString() } },
                  }))
                }
              >
                Move to {formatPretty(parseISODate(next))}
              </Button>
            ) : (
              <p className="mt-2 text-sm">The test date is next. This one cannot move further.</p>
            )}
          </article>
        );
      })}
      {upcoming.map((slot) => {
        const done = mockDone(state, slot, slot.when);
        return (
          <a key={slot.id} href={slot.href} className="block rounded-3xl border border-line bg-paper-2 px-4 py-3">
            <p className="text-xs font-bold text-muted">
              {slot.when === today ? "Today" : formatPretty(parseISODate(slot.when))} · {slot.start} · {slot.minutes} min
              {done ? " · done" : ""}
            </p>
            <p className="font-bold">{slot.title}</p>
            <p className="text-sm text-muted">{slot.detail}</p>
          </a>
        );
      })}
      {!focus && upcoming.length === 0 && missed.length === 0 ? <p className="text-sm text-muted">No mock left before the test.</p> : null}
    </section>
  );
}
