import { useState } from "react";
import { listeningById, listenings, readingById, readings } from "../content";
import type { ListenClip, Question } from "../types";
import { localISO, uid } from "../lib/dates";
import { loadVoices, pickVoices, speakText, stopSpeech, waitMs } from "../lib/speech";
import { useStore } from "../lib/store";
import { presentQuestion, taughtSet } from "../lib/taught";
import { GlossText, QuestionBlock, StickyBar, ChartFigure } from "../components/Bits";
import { BackButton, Button, Chip, PageIntro, levelTone } from "../components/ui";

function recordResult(
  update: ReturnType<typeof useStore>["update"],
  options: {
    kind: "reading" | "listening";
    ref: string;
    score: number;
    questions: Question[];
    chosen: Record<string, number>;
    level: number;
    source: string;
  },
) {
  update((prev) => {
    const mistakes = prev.mistakes.map((mistake) => ({ ...mistake }));
    for (const question of options.questions) {
      const choice = options.chosen[question.id];
      if (choice == null || choice === question.answer) continue;
      const id = `${options.source}:${question.id}`;
      const existing = mistakes.find((mistake) => mistake.id === id);
      if (existing) {
        existing.lapses += 1;
        existing.chosen = choice;
        existing.resolved = false;
        existing.at = new Date().toISOString();
      } else {
        mistakes.push({
          id,
          at: new Date().toISOString(),
          source: options.source,
          skill: options.kind,
          level: options.level,
          prompt: question.stem,
          stemKo: question.stemKo,
          choices: question.choices,
          scenes: question.scenes,
          answer: question.answer,
          chosen: choice,
          why: question.why,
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
          kind: options.kind,
          ref: options.ref,
          score: options.score,
          correct: options.score >= 0.6,
        },
      ],
    };
  });
}

export function ReadingList() {
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <PageIntro title="Reading" body="Tap a dotted word for a gloss. Answer after you have read, not before." />
      <div className="space-y-2">
        {readings.map((item) => (
          <a key={item.id} href={`#/read/${item.id}`} className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
            <span className="flex items-center justify-between">
              <span className="font-bold">{item.title}</span>
              <Chip className={levelTone(item.level)}>L{item.level}</Chip>
            </span>
            <span className="ko mt-1 block text-sm text-muted">{item.titleKo}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

export function ReadingView({ id }: { id: string }) {
  const passage = readingById.get(id);
  const { state, update } = useStore();
  const [gloss, setGloss] = useState<{ word: string; en: string } | null>(null);
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [done, setDone] = useState(false);
  if (!passage) return <p>That text is not in the app.</p>;
  const taught = taughtSet(state);
  const passageText = passage.paragraphs.map((paragraph) => paragraph.ko).join("\n");
  const questions = passage.questions.flatMap((item) => {
    const next = presentQuestion(item, taught, passageText);
    return next ? [next] : [];
  });
  const question = questions[step];
  const score = questions.filter((item) => chosen[item.id] === item.answer).length / Math.max(questions.length, 1);

  return (
    <div className="pb-28">
      <BackButton onClick={() => history.back()} />
      <Chip className={levelTone(passage.level)}>Level {passage.level}</Chip>
      <h1 className="mt-2 text-2xl font-bold">{passage.title}</h1>
      <p className="ko text-sm text-muted">{passage.titleKo}</p>
      <div className="mt-4 space-y-3">
        {passage.paragraphs.map((paragraph, index) => (
          <GlossText
            key={index}
            paragraph={paragraph}
            active={gloss?.word ?? null}
            onPick={(word, en) => setGloss({ word, en })}
          />
        ))}
      </div>
      {passage.chart ? <div className="mt-4"><ChartFigure chart={passage.chart} /></div> : null}
      {gloss ? (
        <p className="mt-3 rounded-2xl bg-pine-soft px-3 py-2 text-sm text-pine">
          <span className="ko font-bold">{gloss.word}</span> — {gloss.en || "No gloss yet"}
        </p>
      ) : (
        <p className="mt-3 text-xs text-muted">Dotted words open a gloss.</p>
      )}
      {question && !done ? (
        <div className="mt-4">
          <QuestionBlock
            question={question}
            selected={chosen[question.id] ?? null}
            revealed={false}
            examMode={state.settings.examMode}
            onSelect={(index) => setChosen((prev) => ({ ...prev, [question.id]: index }))}
          />
        </div>
      ) : null}
      {done ? (
        <div className="mt-4 space-y-4">
          <p className="font-bold">{Math.round(score * 100)}% on this text. Misses go to the log.</p>
          {questions.map((item) => (
            <QuestionBlock
              key={item.id}
              question={item}
              selected={chosen[item.id] ?? null}
              revealed
              examMode={false}
              onSelect={() => undefined}
            />
          ))}
        </div>
      ) : null}
      <StickyBar>
        {!done ? (
          <Button
            className="w-full"
            disabled={!question || chosen[question.id] == null}
            onClick={() => {
              if (step + 1 >= questions.length) {
                const finalScore =
                  questions.filter((item) => chosen[item.id] === item.answer).length / Math.max(questions.length, 1);
                recordResult(update, {
                  kind: "reading",
                  ref: passage.id,
                  score: finalScore,
                  questions,
                  chosen,
                  level: passage.level,
                  source: passage.id,
                });
                setDone(true);
              } else setStep((value) => value + 1);
            }}
          >
            {questions.length === 0 ? "Read the text" : step + 1 >= questions.length ? "Score" : "Next question"}
          </Button>
        ) : (
          <a href={`#/quiz/read/${passage.id}`} className="block rounded-2xl bg-brand py-3 text-center font-bold text-on-brand">
            Pop quiz
          </a>
        )}
      </StickyBar>
    </div>
  );
}

export function ListeningList() {
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <PageIntro title="Listening" body="The phone speaks Korean if a ko-KR voice is installed. Otherwise read the script once, then answer." />
      <div className="space-y-2">
        {listenings.map((item) => (
          <a key={item.id} href={`#/listen/${item.id}`} className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
            <span className="flex items-center justify-between">
              <span className="font-bold">{item.title}</span>
              <Chip className={levelTone(item.level)}>L{item.level}</Chip>
            </span>
            <span className="ko mt-1 block text-sm text-muted">{item.titleKo}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

async function playClip(clip: ListenClip, rate: number, examMode: boolean) {
  const voices = pickVoices(await loadVoices());
  for (const line of clip.lines) {
    if (!examMode) {
      /* script stays visible in practice */
    }
    if (voices.korean) {
      await speakText(line.ko, {
        lang: "ko-KR",
        rate,
        pitch: line.pitch === "high" ? 1.15 : 0.9,
        voice: voices.korean,
      });
    }
    await waitMs(400, () => false);
  }
  return Boolean(voices.korean);
}

export function ListeningView({ id }: { id: string }) {
  const set = listeningById.get(id);
  const { state, update } = useStore();
  const [clipIndex, setClipIndex] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [played, setPlayed] = useState(false);
  const [heard, setHeard] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);
  const [showScript, setShowScript] = useState(false);
  if (!set) return <p>That listening set is missing.</p>;
  const taught = taughtSet(state);
  const clip = set.clips[clipIndex];
  const clipText = clip?.lines.map((line) => line.ko).join("\n") ?? "";
  const clipQuestions = (clip?.questions ?? []).flatMap((item) => {
    const next = presentQuestion(item, taught, clipText);
    return next ? [next] : [];
  });
  const question = clipQuestions[qIndex];
  const allQuestions = set.clips.flatMap((item) => {
    const text = item.lines.map((line) => line.ko).join("\n");
    return item.questions.flatMap((entry) => {
      const next = presentQuestion(entry, taught, text);
      return next ? [next] : [];
    });
  });

  return (
    <div className="pb-28">
      <BackButton onClick={() => { stopSpeech(); history.back(); }} />
      <Chip className={levelTone(set.level)}>Level {set.level}</Chip>
      <h1 className="mt-2 text-2xl font-bold">{set.title}</h1>
      <p className="mt-2 text-sm text-muted">{set.intro}</p>
      {heard === false ? (
        <p className="mt-3 rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">
          This device has no Korean voice. The lines are on screen so you can still practice the question shape.
        </p>
      ) : null}
      {clip && !done ? (
        <article className="mt-4 rounded-3xl border border-line bg-paper-2 p-4">
          <p className="text-xs font-bold text-muted">
            Clip {clipIndex + 1} / {set.clips.length}
          </p>
          <Button
            className="mt-3 w-full"
            disabled={played && state.settings.examMode}
            onClick={() => {
              void playClip(clip, state.settings.speechRate, state.settings.examMode).then((ok) => {
                setHeard(ok);
                setPlayed(true);
              });
            }}
          >
            {played && state.settings.examMode ? "Played once" : "Play"}
          </Button>
          {showScript || (question != null && chosen[question.id] != null)
            ? clip.lines.map((line, index) => (
                <p key={index} className="mt-3">
                  <span className="text-xs font-bold text-muted">{line.speaker}</span>
                  <span className="ko mt-1 block text-lg">{line.ko}</span>
                  <span className="text-sm text-muted">{line.en}</span>
                </p>
              ))
            : null}
          <button type="button" className="mt-3 text-sm font-bold text-pine" onClick={() => setShowScript((value) => !value)}>
            {showScript ? "Hide script" : "Show script"}
          </button>
          {question ? (
            <div className="mt-4">
              <QuestionBlock
                question={question}
                selected={chosen[question.id] ?? null}
                revealed={false}
                examMode={state.settings.examMode}
                onSelect={(index) => setChosen((prev) => ({ ...prev, [question.id]: index }))}
              />
            </div>
          ) : null}
        </article>
      ) : null}
      {done ? (
        <div className="mt-4 space-y-4">
          {allQuestions.map((item) => (
            <QuestionBlock key={item.id} question={item} selected={chosen[item.id] ?? null} revealed examMode={false} onSelect={() => undefined} />
          ))}
        </div>
      ) : null}
      <StickyBar>
        {!done ? (
          <Button
            className="w-full"
            disabled={!question || chosen[question.id] == null}
            onClick={() => {
              if (!clip || !question) return;
              const moreQ = qIndex + 1 < clipQuestions.length;
              const moreClip = clipIndex + 1 < set.clips.length;
              if (moreQ) {
                setQIndex((value) => value + 1);
                return;
              }
              if (moreClip) {
                setClipIndex((value) => value + 1);
                setQIndex(0);
                setPlayed(false);
                return;
              }
              const score = allQuestions.filter((item) => chosen[item.id] === item.answer).length / allQuestions.length;
              recordResult(update, {
                kind: "listening",
                ref: set.id,
                score,
                questions: allQuestions,
                chosen,
                level: set.level,
                source: set.id,
              });
              setDone(true);
            }}
          >
            Next
          </Button>
        ) : (
          <a href={`#/quiz/listen/${set.id}`} className="block rounded-2xl bg-brand py-3 text-center font-bold text-on-brand">
            Pop quiz
          </a>
        )}
      </StickyBar>
    </div>
  );
}
