import { formatPretty, localISO, parseISODate } from "../lib/dates";
import { EXAM_PRACTICE_NOTE } from "../lib/exam";
import { dayAfter, placedMocks, type MockSlot } from "../lib/mock-schedule";
import { useStore } from "../lib/store";
import { paperUnlocked, syllabusStatus } from "../lib/syllabus";
import { Button } from "./ui";

export function mockDone(state: { activities: { kind: string; ref?: string; day: string; detail?: string }[]; reports: { examId: string; at: string }[] }, slot: MockSlot, when: string): boolean {
  if (slot.matchRef === "practice") {
    return state.activities.some((activity) => activity.kind === "quiz" && activity.detail === "practice" && activity.day === when);
  }
  if (slot.kind === "full") {
    return (
      state.reports.some((report) => report.examId === slot.matchRef && report.at.slice(0, 10) === when) ||
      state.activities.some((activity) => activity.kind === "mock" && activity.ref === slot.matchRef && activity.day === when)
    );
  }
  return state.activities.some((activity) => activity.kind === "mock" && activity.ref === slot.matchRef && activity.day === when);
}

export function MockAgenda({ focus }: { focus?: string }) {
  const { state, update } = useStore();
  const today = localISO();
  const statuses = syllabusStatus(state);
  const open = { I: paperUnlocked(statuses, "I"), II: paperUnlocked(statuses, "II") };
  // A paper she cannot sit yet becomes a mini mock on the same slot.
  const placed = placedMocks(state.mockMoves).map((slot) =>
    open[slot.paper]
      ? slot
      : {
          ...slot,
          title: slot.kind === "full" ? "Mini mock" : "Mini mock (short)",
          detail: `Full TOPIK ${slot.paper} opens when its units are done. Until then this slot tests only what you have learned.`,
          href: "#/quiz/practice/all",
          matchRef: "practice",
          minutes: slot.kind === "full" ? 20 : 10,
        },
  );
  const rows = focus ? placed.filter((slot) => slot.when === focus) : placed;
  const missed = rows.filter((slot) => slot.when < today && !mockDone(state, slot, slot.when)).slice(focus ? 0 : -6);
  const upcoming = focus ? rows.filter((slot) => slot.when >= today || mockDone(state, slot, slot.when)) : rows.filter((slot) => slot.when >= today).slice(0, 4);
  if (focus && rows.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold">{focus ? "Mocks this day" : "Mock schedule"}</h2>
      {!focus ? (
        <p className="text-sm text-muted">
          Sunday at 9:00 is a full paper, the same morning as the real test. A paper opens only when its units are done; until then the slot is a mini mock on what you have learned. Thursday at 16:00 is one section, rotating. From June, Wednesday at 9:00 adds a second full paper. March lengthens Sunday from TOPIK I to TOPIK II. {EXAM_PRACTICE_NOTE}
        </p>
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
