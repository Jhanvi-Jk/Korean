import { buildPace, type PacePoint, type PaceStatus } from "../lib/pace";
import type { QuizAttempt } from "../lib/persist";
import type { QuizSkill } from "../lib/quiz";
import { useStore } from "../lib/store";
import { PageIntro } from "../components/ui";

const tone: Record<PaceStatus, string> = {
  "on-track": "bg-pine-soft text-pine",
  "slightly-behind": "bg-gold-soft text-gold",
  behind: "bg-seal text-persimmon-deep",
};

const words: Record<PaceStatus, string> = {
  "on-track": "On track",
  "slightly-behind": "Slightly behind",
  behind: "Behind",
};

export function Dashboard() {
  const { state } = useStore();
  const pace = buildPace(state);
  return (
    <div className="space-y-4">
      <PageIntro
        kicker="진도"
        title="Where today should be"
        body="Progress follows the lessons you have actually finished and the queue still waiting, including anything missed. This is a study signal, not an official TOPIK score."
      />
      <section className={`rounded-3xl p-4 ${tone[pace.overall]}`}>
        <p className="text-xs font-bold tracking-wide uppercase">Overall</p>
        <p className="mt-1 text-3xl font-bold">{words[pace.overall]}</p>
        <p className="mt-2 text-sm">
          July projection on the TOPIK II scale: {pace.projection.label}
          {pace.projection.level != null ? ` · about ${pace.projection.points} / 300` : ` · about ${pace.projection.points} / 300`}
        </p>
        <p className="mt-2 text-sm leading-relaxed">{pace.projection.note}</p>
      </section>
      <section className="rounded-3xl border border-line bg-paper-2 p-4">
        <h2 className="font-bold">Words, plan versus done</h2>
        <LineChart points={pace.wordSeries} />
        <p className="mt-2 text-xs text-muted">Solid line is the plan. Dots are words actually introduced. The line keeps going to July. Dots stop at today.</p>
      </section>
      {pace.mockSeries.length > 0 ? (
        <section className="rounded-3xl border border-line bg-paper-2 p-4">
          <h2 className="font-bold">Full mocks</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {pace.mockSeries.map((point) => (
              <li key={`${point.at}-${point.points}`}>
                {point.at}: {point.points} points · {point.label}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="grid gap-2 md:grid-cols-2">
        {pace.skills.map((skill) => (
          <article key={skill.id} className="rounded-3xl border border-line bg-paper-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-bold">{skill.label}</h3>
              <span className={`rounded-full px-2 py-1 text-xs font-bold ${tone[skill.status]}`}>{words[skill.status]}</span>
            </div>
            <p className="mt-2 text-2xl font-bold tabular">
              {skill.actual}
              <span className="text-base font-normal text-muted"> / {skill.expected || "—"}</span>
            </p>
            <p className="text-xs text-muted">{skill.unit}</p>
          </article>
        ))}
      </section>
      <QuizTrend quizzes={state.quizzes} />
      <SpeakingStat count={state.speaks.length} average={speakingAverage(state.speaks)} />
      <a href="#/reports" className="block text-sm font-bold text-pine">
        Mock report history
      </a>
    </div>
  );
}

const SKILLS: QuizSkill[] = ["vocab", "grammar", "listening", "reading"];
const SKILL_COLOR: Record<QuizSkill, string> = {
  vocab: "#1f6b56",
  grammar: "#e15b2a",
  listening: "#8a6a1f",
  reading: "#1d4e89",
};

function speakingAverage(speaks: { score: number }[]): number | null {
  const recent = speaks.slice(-10);
  if (recent.length === 0) return null;
  return Math.round(recent.reduce((sum, attempt) => sum + attempt.score, 0) / recent.length);
}

function SpeakingStat({ count, average }: { count: number; average: number | null }) {
  return (
    <section className="rounded-3xl border border-line bg-paper-2 p-4">
      <h2 className="font-bold">Speaking</h2>
      {average == null ? (
        <p className="mt-2 text-sm text-muted">No speaking tries yet. Record a line and the average of the last ten shows here.</p>
      ) : (
        <p className="mt-2 text-2xl font-bold tabular">
          {average}
          <span className="text-base font-normal text-muted"> average · {count} saved</span>
        </p>
      )}
      <a href="#/speak" className="mt-2 inline-block text-sm font-bold text-pine">
        Practice speaking
      </a>
    </section>
  );
}

function QuizTrend({ quizzes }: { quizzes: QuizAttempt[] }) {
  const recent = quizzes.slice(-10);
  const summary = SKILLS.map((skill) => {
    let correct = 0;
    let total = 0;
    for (const quiz of recent) {
      for (const item of quiz.items) {
        if (item.skill !== skill) continue;
        total += 1;
        if (item.correct) correct += 1;
      }
    }
    return { skill, correct, total, percent: total ? Math.round((100 * correct) / total) : null };
  });
  return (
    <section className="rounded-3xl border border-line bg-paper-2 p-4">
      <h2 className="font-bold">Quiz accuracy</h2>
      {recent.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No quiz yet. One starts at the end of a lesson, a reading, a listening set, a card session, or a finished plan day.</p>
      ) : (
        <>
          <QuizChart quizzes={recent} />
          <ul className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {summary.map((row) => (
              <li key={row.skill}>
                <span className="font-bold capitalize" style={{ color: SKILL_COLOR[row.skill] }}>
                  {row.skill}
                </span>
                <span className="text-muted"> {row.percent == null ? "—" : `${row.percent}%`}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Each point is that skill’s share of one quiz. The last ten quizzes are on the chart.</p>
        </>
      )}
    </section>
  );
}

function QuizChart({ quizzes }: { quizzes: QuizAttempt[] }) {
  const width = 640;
  const height = 180;
  const x = (index: number) => (index / Math.max(quizzes.length - 1, 1)) * (width - 28) + 14;
  const y = (percent: number) => height - 24 - (percent / 100) * (height - 40);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 w-full" role="img" aria-label="Quiz accuracy by skill">
      {SKILLS.map((skill) => {
        const points = quizzes
          .map((quiz, index) => {
            const rows = quiz.items.filter((item) => item.skill === skill);
            if (rows.length === 0) return null;
            const percent = Math.round((100 * rows.filter((item) => item.correct).length) / rows.length);
            return `${x(index)},${y(percent)}`;
          })
          .filter((point): point is string => point != null);
        if (points.length === 0) return null;
        return <polyline key={skill} fill="none" stroke={SKILL_COLOR[skill]} strokeWidth="3" points={points.join(" ")} />;
      })}
    </svg>
  );
}

function LineChart({ points }: { points: PacePoint[] }) {
  const width = 640;
  const height = 200;
  const max = Math.max(...points.map((point) => Math.max(point.expected, point.actual ?? 0)), 1);
  const x = (index: number) => (index / Math.max(points.length - 1, 1)) * (width - 28) + 14;
  const y = (value: number) => height - 24 - (value / max) * (height - 40);
  const expected = points.map((point, index) => `${x(index)},${y(point.expected)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 w-full" role="img" aria-label="Words expected and introduced over time">
      <polyline fill="none" stroke="#e15b2a" strokeWidth="3" points={expected} />
      {points.map((point, index) =>
        point.actual == null ? null : <circle key={point.date} cx={x(index)} cy={y(point.actual)} r="4" fill="#1f6b56" />,
      )}
      {points.map((point, index) => (
        <text key={`${point.date}-label`} x={x(index)} y={height - 6} textAnchor="middle" fontSize="11" fill="#6b645c">
          {point.label}
        </text>
      ))}
    </svg>
  );
}
