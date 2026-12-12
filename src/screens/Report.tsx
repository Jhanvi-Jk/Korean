import { grammarById, vocabById } from "../content";
import type { MockReport } from "../lib/exam";
import { useStore } from "../lib/store";
import { taughtSet, textAllowed } from "../lib/taught";
import { BackButton, PageIntro } from "../components/ui";

export function ReportHistory() {
  const { state } = useStore();
  const reports = [...state.reports].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <PageIntro kicker="기록" title="Mock reports" body="Each full exam stays in this list and syncs with the account." />
      {reports.length === 0 ? (
        <p className="text-sm text-muted">No full mock yet. The sample TOPIK I and TOPIK II papers are under Full exam.</p>
      ) : (
        <div className="space-y-2">
          {reports.map((report) => (
            <a key={report.id} href={`#/report/${report.id}`} className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
              <span className="font-bold">{report.examTitle}</span>
              <span className="mt-1 block text-sm text-muted">
                {report.at.slice(0, 10)} · {report.totalPoints} / {report.maxPoints} · {report.levelLabel}
                {report.strikes.length ? ` · ${report.strikes.length} integrity strikes` : ""}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReportView({ id }: { id: string }) {
  const { state } = useStore();
  const report = state.reports.find((entry) => entry.id === id);
  if (!report) return <p>That report is not on this device.</p>;
  const taught = taughtSet(state);
  const weak = weakTags(report).filter((row) => taught.vocabIds.includes(row.id) || taught.grammarIds.includes(row.id));
  const misses = report.questions.filter(
    (question) => !question.correct && question.answer >= 0 && textAllowed(question.stem, taught),
  );
  return (
    <div className="space-y-4">
      <BackButton onClick={() => history.back()} />
      <PageIntro kicker={`TOPIK ${report.paper}`} title={report.levelLabel} body={report.writingNote} />
      <p className="text-3xl font-bold tabular">
        {report.totalPoints}
        <span className="text-lg font-normal text-muted"> / {report.maxPoints}</span>
      </p>
      <p className="text-sm text-muted">
        Cutoffs: TOPIK I level 1 is 80 and level 2 is 140, out of 200. TOPIK II level 3 is 120, level 4 is 150, level 5 is 190, level 6 is 230, out of 300.
      </p>
      {report.strikes.length > 0 ? (
        <p className="rounded-2xl bg-gold-soft p-3 text-sm text-gold">
          {report.strikes.length} integrity {report.strikes.length === 1 ? "strike" : "strikes"}:{" "}
          {report.strikes.map((strike) => strike.kind).join(", ")}. The browser cannot lock the device. iPhone Guided Access or Android screen pinning is the real lock.
        </p>
      ) : (
        <p className="rounded-2xl bg-pine-soft p-3 text-sm text-pine">No tab switches or fullscreen exits were logged.</p>
      )}
      <section className="grid gap-2 md:grid-cols-3">
        {report.sections.map((section) => (
          <article key={section.skill} className="rounded-3xl border border-line bg-paper-2 p-4">
            <h2 className="font-bold capitalize">{section.skill}</h2>
            <p className="mt-1 text-2xl font-bold tabular">
              {section.points}
              <span className="text-sm font-normal text-muted"> / {section.maxPoints}</span>
            </p>
            <p className="text-xs text-muted">
              {section.total ? `${section.correct} / ${section.total} objective` : "Constructed answers"} · {Math.round(section.seconds / 60)} min in items
            </p>
          </article>
        ))}
      </section>
      <section className="rounded-3xl border border-line bg-paper-2 p-4">
        <h2 className="font-bold">Accuracy by question type</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {report.byType.map((row) => (
            <li key={row.type} className="flex items-center justify-between gap-3">
              <span>{row.type}</span>
              <span className="tabular">
                {row.correct} / {row.total}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-3xl border border-line bg-paper-2 p-4">
        <h2 className="font-bold">Time per missed question</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {misses
            .slice(0, 12)
            .map((question) => (
              <li key={question.id}>
                Q{question.number} · {question.type} · {Math.round(question.ms / 1000)}s · {question.stem}
              </li>
            ))}
        </ul>
        {misses.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No missed items inside what you have studied.</p>
        ) : null}
      </section>
      <section className="rounded-3xl border border-line bg-paper-2 p-4">
        <h2 className="font-bold">Weakest words and patterns</h2>
        {weak.length === 0 ? <p className="mt-2 text-sm text-muted">No tagged words on the misses.</p> : null}
        <ul className="mt-2 space-y-1 text-sm">
          {weak.map((row) => (
            <li key={row.id}>
              <span className="ko font-bold">{row.label}</span> · missed on {row.count} {row.count === 1 ? "item" : "items"}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Those misses are in the mistake log, and tagged words were marked Again in the deck.</p>
      </section>
      <Compare reports={state.reports.filter((entry) => entry.examId === report.examId)} current={report.id} />
    </div>
  );
}

function Compare({ reports, current }: { reports: MockReport[]; current: string }) {
  const ordered = [...reports].sort((a, b) => a.at.localeCompare(b.at));
  if (ordered.length < 2) return null;
  return (
    <section className="rounded-3xl border border-line bg-paper-2 p-4">
      <h2 className="font-bold">Attempts on this paper</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {ordered.map((report) => (
          <li key={report.id} className={report.id === current ? "font-bold" : ""}>
            {report.at.slice(0, 16).replace("T", " ")} · {report.totalPoints} / {report.maxPoints} · {report.levelLabel}
          </li>
        ))}
      </ul>
    </section>
  );
}

function weakTags(report: MockReport): { id: string; label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const question of report.questions) {
    if (question.correct) continue;
    for (const id of [...question.vocabIds, ...question.grammarIds]) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id, count]) => ({
      id,
      count,
      label: vocabById.get(id)?.ko ?? grammarById.get(id)?.pattern ?? id,
    }));
}
