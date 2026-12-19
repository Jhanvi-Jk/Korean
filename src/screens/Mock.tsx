import { useEffect, useState } from "react";
import { promptById } from "../content";
import { EXAM_PRACTICE_NOTE } from "../lib/exam";
import { buildMiniSection, coverageOf, TOPIK_I_PATTERNS, TOPIK_I_SENTENCES, TOPIK_I_WORDS } from "../lib/mini-mock";
import { taughtSet } from "../lib/taught";
import type { MockSection, Question } from "../types";
import { localISO, uid } from "../lib/dates";
import { loadVoices, pickVoices, speakText, waitMs } from "../lib/speech";
import { useStore } from "../lib/store";
import { catchUpSlots } from "../components/MockAgenda";
import { countCells } from "../lib/text";
import { ChartFigure, QuestionBlock, StickyBar } from "../components/Bits";
import { MockAgenda } from "../components/MockAgenda";
import { BackButton, Bar, Button, EmptyState, PageIntro } from "../components/ui";

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function MockList() {
  const { state } = useStore();
  const coverage = coverageOf(taughtSet(state));
  const mini = buildMiniSection(state, "mini");
  const best = state.activities.filter((activity) => activity.kind === "mock" && activity.score != null);
  const top = best.reduce((max, activity) => Math.max(max, activity.score ?? 0), 0);
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <PageIntro kicker="모의" title="Timed sections" body={EXAM_PRACTICE_NOTE} />
      <div className="mb-4 rounded-3xl border border-line bg-paper-2 p-4">
        <p className="text-sm font-bold">Toward a full TOPIK I mock</p>
        <p className="mt-1 text-sm text-muted">
          {coverage.words} / {TOPIK_I_WORDS} words · {coverage.patterns} / {TOPIK_I_PATTERNS} patterns · {coverage.sentences} / {TOPIK_I_SENTENCES} sentences
          {coverage.hangul ? " · Hangul done" : " · Hangul still open"}
        </p>
        <div className="mt-3">
          <Bar value={coverage.toward} />
        </div>
      </div>
      {mini ? (
        <a href="#/mock/mini" className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
          <span className="text-xs font-bold text-persimmon-deep">TOPIK I · {mini.skill}</span>
          <span className="mt-1 block font-bold">{mini.title}</span>
          <span className="mt-1 block text-sm text-muted">
            {mini.minutes} min{best.length ? ` · best ${Math.round(top * 100)}%` : ""}
          </span>
        </a>
      ) : (
        <EmptyState
          title="Finish a Hangul lesson first"
          body="A mock needs letters and syllables you have actually practiced. The first check is those sounds, not a full test."
          action={
            <a className="font-bold text-pine" href="#/audio/h-ja">
              Hangul check
            </a>
          }
        />
      )}
      <div className="mt-4">
        <MockAgenda />
      </div>
    </div>
  );
}

export function MockRun({ id }: { id: string }) {
  const { state } = useStore();
  const mock = buildMiniSection(state, id);
  if (!mock) {
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <EmptyState
          title="Finish a Hangul lesson first"
          body="There is not enough studied material for even a mini mock. Start with the consonant sounds, then come back."
          action={
            <a className="font-bold text-pine" href="#/audio/h-ja">
              Hangul check
            </a>
          }
        />
      </div>
    );
  }
  if (mock.skill === "writing") return <WritingMock mock={mock} />;
  return <ChoiceMock mock={mock} />;
}

function ChoiceMock({ mock }: { mock: MockSection }) {
  const { state, update } = useStore();
  const [started, setStarted] = useState(false);
  const [strict, setStrict] = useState(true);
  const [left, setLeft] = useState(mock.minutes * 60);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [done, setDone] = useState(false);
  const [cursor, setCursor] = useState(0);
  const questions: Question[] = [
    ...(mock.clips ?? []).flatMap((clip) => clip.questions),
    ...(mock.passages ?? []).flatMap((passage) => passage.questions),
  ];
  const clips = mock.clips ?? [];
  const question = questions[cursor];

  useEffect(() => {
    if (!started || done) return;
    const timer = window.setInterval(() => {
      setLeft((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [started, done]);

  useEffect(() => {
    if (started && left === 0 && !done) finish();
    // finish is recreated; the zero case is enough
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, started, done]);

  function finish() {
    const score = questions.filter((item) => chosen[item.id] === item.answer).length / Math.max(questions.length, 1);
    update((prev) => {
      const mistakes = prev.mistakes.map((mistake) => ({ ...mistake }));
      for (const item of questions) {
        const choice = chosen[item.id];
        if (choice == null || choice === item.answer) continue;
        const mistakeId = `${mock.id}:${item.id}`;
        const existing = mistakes.find((mistake) => mistake.id === mistakeId);
        if (existing) {
          existing.lapses += 1;
          existing.chosen = choice;
          existing.resolved = false;
          existing.at = new Date().toISOString();
        } else {
          mistakes.push({
            id: mistakeId,
            at: new Date().toISOString(),
            source: mock.id,
            skill: mock.skill === "listening" ? "listening" : "reading",
            level: mock.paper === "I" ? 2 : 4,
            prompt: item.stem,
            stemKo: item.stemKo,
            choices: item.choices,
            scenes: item.scenes,
            answer: item.answer,
            chosen: choice,
            why: item.why,
            lapses: 1,
            hits: 0,
            resolved: false,
          });
        }
      }
      return {
        ...prev,
        mistakes,
        activities: [
          ...prev.activities,
          {
            id: uid(),
            at: new Date().toISOString(),
            day: localISO(),
            kind: "mock",
            ref: catchUpSlots(prev, localISO())[0]?.id ?? mock.id,
            score,
            detail: mock.skill,
            correct: score >= 0.6,
          },
        ],
      };
    });
    setDone(true);
  }

  if (!started) {
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <h1 className="text-2xl font-bold">{mock.title}</h1>
        <p className="mt-2 text-sm leading-relaxed">{mock.blurb}</p>
        <p className="mt-3 rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">{EXAM_PRACTICE_NOTE}</p>
        <label className="mt-4 flex items-center gap-3 text-sm">
          <input type="checkbox" checked={strict} onChange={(event) => setStrict(event.target.checked)} />
          Exam rules: listening plays once, English hints hidden
        </label>
        <Button className="mt-4 w-full" onClick={() => setStarted(true)}>
          Start {mock.minutes} min
        </Button>
      </div>
    );
  }

  const clip = clips.find((item) => item.questions.some((q) => q.id === question?.id));
  const passage = mock.passages?.find((item) => item.questions.some((q) => q.id === question?.id));

  return (
    <div className="pb-28">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">
          {cursor + 1} / {questions.length}
        </p>
        <p className={`tabular text-lg font-bold ${left < 60 ? "text-danger" : ""}`}>{formatClock(left)}</p>
      </div>
      {passage ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-bold">{passage.title}</p>
          {passage.paragraphs.map((paragraph, index) => (
            <p key={index} className="ko text-base leading-relaxed">{paragraph.ko}</p>
          ))}
        </div>
      ) : null}
      {clip ? (
        <div className="mt-3">
          <Button
            variant="quiet"
            onClick={() => {
              void (async () => {
                const voices = pickVoices(await loadVoices());
                for (const line of clip.lines) {
                  if (voices.korean) {
                    await speakText(line.ko, {
                      lang: "ko-KR",
                      rate: state.settings.speechRate,
                      pitch: line.pitch === "high" ? 1.15 : 0.9,
                      voice: voices.korean,
                    });
                  }
                  await waitMs(300, () => false);
                }
              })();
            }}
          >
            Play clip
          </Button>
          {!strict
            ? clip.lines.map((line) => (
                <p key={line.ko} className="ko mt-2 text-sm">
                  {line.ko}
                </p>
              ))
            : null}
        </div>
      ) : null}
      {question && !done ? (
        <div className="mt-4">
          <QuestionBlock
            question={question}
            selected={chosen[question.id] ?? null}
            revealed={false}
            examMode={strict}
            onSelect={(index) => setChosen((prev) => ({ ...prev, [question.id]: index }))}
          />
        </div>
      ) : null}
      {done ? (
        <div className="mt-4 space-y-4">
          <p className="font-bold">
            {questions.filter((item) => chosen[item.id] === item.answer).length} / {questions.length}. This is not an official level.
          </p>
          {questions.map((item) => (
            <QuestionBlock key={item.id} question={item} selected={chosen[item.id] ?? null} revealed examMode={false} onSelect={() => undefined} />
          ))}
        </div>
      ) : null}
      {!done ? (
        <StickyBar>
          <Button
            className="w-full"
            onClick={() => {
              if (cursor + 1 >= questions.length) finish();
              else setCursor((value) => value + 1);
            }}
          >
            {cursor + 1 >= questions.length ? "Submit" : "Next"}
          </Button>
        </StickyBar>
      ) : null}
    </div>
  );
}

function WritingMock({ mock }: { mock: MockSection }) {
  const { update } = useStore();
  const [started, setStarted] = useState(false);
  const [left, setLeft] = useState(mock.minutes * 60);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const ids = mock.writingIds ?? [];

  useEffect(() => {
    if (!started || done) return;
    const timer = window.setInterval(() => setLeft((value) => (value > 0 ? value - 1 : 0)), 1000);
    return () => window.clearInterval(timer);
  }, [started, done]);

  useEffect(() => {
    if (started && left === 0 && !done) setDone(true);
  }, [left, started, done]);

  if (!started) {
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <h1 className="text-2xl font-bold">{mock.title}</h1>
        <p className="mt-2 text-sm leading-relaxed">{mock.blurb}</p>
        <p className="mt-3 rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">{EXAM_PRACTICE_NOTE}</p>
        <Button className="mt-4 w-full" onClick={() => setStarted(true)}>
          Start 50 min
        </Button>
      </div>
    );
  }

  return (
    <div className="pb-28">
      <p className={`tabular text-lg font-bold ${left < 60 ? "text-danger" : ""}`}>{formatClock(left)}</p>
      <div className="mt-3 space-y-6">
        {ids.map((promptId) => {
          const prompt = promptById.get(promptId);
          if (!prompt) return null;
          const count = countCells(texts[promptId] ?? "");
          return (
            <section key={promptId}>
              <h2 className="font-bold">Q{prompt.task} · {prompt.title}</h2>
              <p className="mt-1 text-sm">{prompt.situation}</p>
              {prompt.chart ? <div className="mt-2"><ChartFigure chart={prompt.chart} /></div> : null}
              {prompt.stem ? <pre className="ko mt-2 whitespace-pre-wrap text-sm">{prompt.stem}</pre> : null}
              <textarea
                value={texts[promptId] ?? ""}
                onChange={(event) => setTexts((prev) => ({ ...prev, [promptId]: event.target.value }))}
                className="ko mt-2 min-h-32 w-full rounded-2xl border border-line bg-paper-2 p-3"
                disabled={done}
              />
              <p className="text-xs text-muted">
                {count} / {prompt.targetMin}–{prompt.targetMax}
              </p>
              {done ? <p className="ko mt-2 whitespace-pre-wrap text-sm leading-relaxed">{prompt.model}</p> : null}
            </section>
          );
        })}
      </div>
      {!done ? (
        <StickyBar>
          <Button
            className="w-full"
            onClick={() => {
              update((prev) => {
                const writings = { ...prev.writings };
                for (const promptId of ids) {
                  writings[promptId] = {
                    id: promptId,
                    promptId,
                    text: texts[promptId] ?? "",
                    updated: new Date().toISOString(),
                    ticks: [],
                    submitted: true,
                  };
                }
                return {
                  ...prev,
                  writings,
                  activities: [
                    ...prev.activities,
                    { id: uid(), at: new Date().toISOString(), day: localISO(), kind: "mock", ref: mock.id, detail: "writing", correct: true },
                  ],
                };
              });
              setDone(true);
            }}
          >
            Submit and show models
          </Button>
        </StickyBar>
      ) : (
        <p className="mt-4 text-sm text-pine">Models are one way, not the only way. Check your own rubric on the writing page.</p>
      )}
    </div>
  );
}
