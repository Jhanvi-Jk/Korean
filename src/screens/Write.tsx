import { useEffect, useMemo, useRef, useState } from "react";
import { LockedItem, useContentLock } from "../components/Gate";
import { drillById, drills, grammarById, promptById, prompts, toolkit } from "../content";
import type { Drill, WritingPrompt } from "../types";
import { localISO, uid } from "../lib/dates";
import { useStore } from "../lib/store";
import { countCells, lengthTone, normalizeKo } from "../lib/text";
import { scorePronunciation, type PronunciationScore } from "../lib/hangul";
import { ChartFigure, StickyBar } from "../components/Bits";
import { BackButton, Button, Chip, PageIntro, levelTone, cx } from "../components/ui";

export function WriteHome() {
  const lock = useContentLock();
  return (
    <div>
      <PageIntro
        kicker="쓰기"
        title="Write a little"
        body="Daily chips build the sentence. Questions 51 and 52 finish a practical line. 53 describes a graph in 200–300 characters. 54 is a 600–700 character opinion. Exam tasks use 합니다체."
      />
      <section className="space-y-2">
        <h2 className="text-sm font-bold text-muted">Sentences</h2>
        {drills.map((drill) =>
          !lock.isOpen("drill", drill.id) ? (
            <LockedItem key={drill.id} title={drill.en} unit={lock.unitFor("drill", drill.id)} />
          ) : (
          <a key={drill.id} href={`#/write/${drill.id}`} className="block rounded-2xl border border-line bg-paper-2 px-3 py-3">
            <span className="flex items-center justify-between">
              <span className="font-bold">{drill.en}</span>
              <Chip className={levelTone(drill.level)}>L{drill.level}</Chip>
            </span>
          </a>
          ),
        )}
      </section>
      <section className="mt-5 space-y-2">
        <h2 className="text-sm font-bold text-muted">Exam tasks 51–54</h2>
        {prompts.map((prompt) =>
          !lock.isOpen("writing", prompt.id) ? (
            <LockedItem key={prompt.id} title={prompt.title} unit={lock.unitFor("writing", prompt.id)} />
          ) : (
          <a key={prompt.id} href={`#/write/${prompt.id}`} className="block rounded-2xl border border-line bg-paper-2 px-3 py-3">
            <span className="text-xs font-bold text-persimmon-deep">Q{prompt.task}</span>
            <span className="mt-1 block font-bold">{prompt.title}</span>
          </a>
          ),
        )}
      </section>
    </div>
  );
}

export function WriteEditor({ id }: { id: string }) {
  const drill = drillById.get(id);
  const prompt = promptById.get(id);
  if (drill) return <DrillPad drill={drill} />;
  if (prompt) return <PromptPad prompt={prompt} />;
  return <p>That writing task is not in the app.</p>;
}

function DrillPad({ drill }: { drill: Drill }) {
  const { update } = useStore();
  const [picked, setPicked] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<"idle" | "yes" | "no">("idle");
  const [closest, setClosest] = useState<PronunciationScore | null>(null);
  const [reveal, setReveal] = useState(false);
  const pattern = grammarById.get(drill.grammarId);
  const attempt = drill.kind === "bank" ? picked.join(" ") : typed;
  function check() {
    const ok = drill.accept.some((answer) => normalizeKo(answer) === normalizeKo(attempt));
    setResult(ok ? "yes" : "no");
    const near = drill.accept
      .map((answer) => scorePronunciation(answer, attempt))
      .sort((a, b) => b.score - a.score)[0];
    setClosest(ok ? null : (near ?? null));
    update((prev) => ({
      ...prev,
      activities: [
        ...prev.activities,
        {
          id: uid(),
          at: new Date().toISOString(),
          day: localISO(),
          kind: "writing",
          ref: drill.id,
          correct: ok,
          score: ok ? 1 : (near?.score ?? 0) / 100,
        },
      ],
    }));
  }
  return (
    <div className="pb-28">
      <BackButton onClick={() => history.back()} />
      <Chip className={levelTone(drill.level)}>Level {drill.level}</Chip>
      <h1 className="mt-2 text-2xl font-bold">{drill.en}</h1>
      <p className="mt-2 text-sm text-muted">Hint: {drill.hint}</p>
      {pattern ? <p className="ko mt-1 text-sm text-pine">{pattern.pattern}</p> : null}
      {drill.kind === "bank" && drill.bank ? (
        <>
          <div className="mt-4 min-h-14 rounded-2xl border border-dashed border-line bg-paper-2 p-3">
            {picked.length === 0 ? <span className="text-sm text-muted">Tap words in order.</span> : null}
            <div className="flex flex-wrap gap-2">
              {picked.map((word, index) => (
                <button
                  key={`${word}-${index}`}
                  type="button"
                  className="rounded-full bg-brand px-3 py-2 text-sm font-bold text-on-brand"
                  onClick={() => setPicked((prev) => prev.filter((_, item) => item !== index))}
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {drill.bank.map((word) => (
              <button
                key={word}
                type="button"
                className="rounded-full border border-line bg-paper-2 px-3 py-2 text-sm font-bold"
                onClick={() => setPicked((prev) => [...prev, word])}
              >
                {word}
              </button>
            ))}
          </div>
        </>
      ) : (
        <textarea
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="ko mt-4 min-h-28 w-full rounded-2xl border border-line bg-paper-2 p-3"
          placeholder="한국어로 쓰세요"
        />
      )}
      {result === "yes" ? <p className="mt-3 font-bold text-pine">That works. {drill.accept[0]}</p> : null}
      {result === "no" ? (
        <div className="mt-3 rounded-2xl border border-line bg-paper-2 p-3 text-sm" role="alert">
          <p className="text-danger">
            Not yet.
            {closest && closest.syllables.length
              ? ` ${closest.syllables.filter((syllable) => syllable.mark === "correct").length} of ${closest.syllables.length} syllables match. Check the particle and the ending.`
              : " Check the particle and the ending."}
          </p>
          {reveal && closest ? (
            <p className="ko mt-2 flex flex-wrap gap-0.5 text-lg">
              {closest.syllables.map((syllable, index) => (
                <span
                  key={`${syllable.text}-${index}`}
                  className={syllable.mark === "correct" ? "text-pine" : "rounded bg-seal px-0.5 text-persimmon-deep"}
                >
                  {syllable.text}
                </span>
              ))}
            </p>
          ) : (
            <button type="button" className="mt-2 font-bold text-brand" onClick={() => setReveal(true)}>
              Show the answer
            </button>
          )}
        </div>
      ) : null}
      <StickyBar>
        <Button className="w-full" onClick={check} disabled={!attempt.trim()}>
          Check
        </Button>
      </StickyBar>
    </div>
  );
}

function PromptPad({ prompt }: { prompt: WritingPrompt }) {
  const { state, update } = useStore();
  const saved = state.writings[prompt.id];
  const [text, setText] = useState(saved?.text ?? "");
  const [ticks, setTicks] = useState<boolean[]>(saved?.ticks ?? prompt.rubric.map(() => false));
  const [showModel, setShowModel] = useState(false);
  const count = countCells(text);
  const tone = lengthTone(count, prompt.targetMin, prompt.targetMax);
  const chips = prompt.task === "53" ? toolkit.graph : prompt.task === "54" ? toolkit.essay : toolkit.sentence;
  const updateRef = useRef(update);
  updateRef.current = update;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      updateRef.current((prev) => ({
        ...prev,
        writings: {
          ...prev.writings,
          [prompt.id]: {
            id: prompt.id,
            promptId: prompt.id,
            text,
            updated: new Date().toISOString(),
            ticks,
            submitted: prev.writings[prompt.id]?.submitted ?? false,
          },
        },
      }));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [text, ticks, prompt.id]);

  const patterns = useMemo(() => [...chips, ...prompt.patterns], [chips, prompt.patterns]);

  return (
    <div className="pb-36">
      <BackButton onClick={() => history.back()} />
      <p className="text-xs font-bold text-persimmon-deep">QUESTION {prompt.task}</p>
      <h1 className="mt-1 text-2xl font-bold">{prompt.title}</h1>
      <p className="mt-2 text-sm leading-relaxed">{prompt.situation}</p>
      {prompt.stem ? <pre className="ko mt-3 whitespace-pre-wrap rounded-2xl bg-[#f7f1e6] p-3 text-sm">{prompt.stem}</pre> : null}
      {prompt.chart ? <div className="mt-3"><ChartFigure chart={prompt.chart} /></div> : null}
      {prompt.bullets ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
          {prompt.bullets.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {patterns.map((pattern) => (
          <button
            key={pattern}
            type="button"
            className="shrink-0 rounded-full border border-line bg-paper-2 px-3 py-2 text-sm"
            onClick={() => setText((prev) => `${prev}${prev.endsWith(" ") || prev.length === 0 ? "" : " "}${pattern}`)}
          >
            {pattern}
          </button>
        ))}
      </div>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="ko mt-3 min-h-56 w-full rounded-2xl border border-line bg-paper-2 p-3 leading-relaxed"
        placeholder="여기에 쓰세요"
      />
      <p className={cx("mt-2 text-sm font-bold", tone === "ok" ? "text-pine" : "text-gold")}>
        {count} characters · target {prompt.targetMin}–{prompt.targetMax}
        {tone === "short" ? " · still short" : tone === "long" ? " · over" : " · in range"}
      </p>
      <div className="mt-4 space-y-2">
        {prompt.rubric.map((item, index) => (
          <label key={item} className="flex items-start gap-3 rounded-2xl border border-line bg-paper-2 px-3 py-3 text-sm">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5"
              checked={ticks[index] ?? false}
              onChange={() =>
                setTicks((prev) => prev.map((tick, tickIndex) => (tickIndex === index ? !tick : tick)))
              }
            />
            <span>{item}</span>
          </label>
        ))}
        <p className="text-sm">
          Length check: {tone === "ok" ? "inside the target." : "not inside the target yet."}
        </p>
      </div>
      {showModel ? (
        <div className="mt-4 rounded-2xl bg-pine-soft p-3">
          <p className="text-xs font-bold text-pine">One possible answer. Yours can differ.</p>
          <p className="ko mt-2 whitespace-pre-wrap leading-relaxed">{prompt.model}</p>
          <p className="mt-2 text-sm text-pine">{prompt.modelEn}</p>
        </div>
      ) : null}
      <StickyBar>
        <p className={cx("mb-2 text-center text-sm font-bold tabular", tone === "ok" ? "text-pine" : "text-gold")}>
          {count} / {prompt.targetMin}–{prompt.targetMax}
          {tone === "short" ? " · short" : tone === "long" ? " · over" : " · in range"}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="quiet" onClick={() => setShowModel((value) => !value)}>
            {showModel ? "Hide model" : "Compare"}
          </Button>
          <Button
            onClick={() => {
              update((prev) => ({
                ...prev,
                writings: {
                  ...prev.writings,
                  [prompt.id]: {
                    id: prompt.id,
                    promptId: prompt.id,
                    text,
                    updated: new Date().toISOString(),
                    ticks,
                    submitted: true,
                  },
                },
                activities: [
                  ...prev.activities,
                  {
                    id: uid(),
                    at: new Date().toISOString(),
                    day: localISO(),
                    kind: "writing",
                    ref: prompt.id,
                    correct: tone === "ok",
                    score: ticks.filter(Boolean).length / Math.max(ticks.length, 1),
                  },
                ],
              }));
            }}
          >
            Save
          </Button>
        </div>
      </StickyBar>
    </div>
  );
}
