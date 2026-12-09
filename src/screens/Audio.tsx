import { useEffect, useMemo, useRef, useState } from "react";
import { LockedItem, useContentLock } from "../components/Gate";
import { lessonById, lessons } from "../content";
import { localISO, uid } from "../lib/dates";
import { buildRecallSequence, recallPauseMs, type RecallStep } from "../lib/lesson";
import { loadVoices, pickVoices, speakText, stopSpeech, waitMs, type VoiceSet } from "../lib/speech";
import { useStore } from "../lib/store";
import { BackButton, Button, Chip, PageIntro, levelTone } from "../components/ui";
import { StickyBar } from "../components/Bits";

export function AudioList() {
  const lock = useContentLock();
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <PageIntro
        kicker="오디오"
        title="Say it, then hear it"
        body="Each lesson prompts in English, waits, then gives the Korean. Hands-free plays the whole sequence. If this phone has no Korean voice, read the line out loud yourself."
      />
      <div className="space-y-2">
        {lessons.map((lesson, index) =>
          !lock.isOpen("audio", lesson.id) ? (
            <LockedItem key={lesson.id} title={lesson.title} unit={lock.unitFor("audio", lesson.id)} />
          ) : (
          <a key={lesson.id} href={`#/audio/${lesson.id}`} className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
            <span className="flex items-center justify-between">
              <span className="font-bold">
                {index + 1}. {lesson.title}
              </span>
              <Chip className={levelTone(lesson.level)}>L{lesson.level}</Chip>
            </span>
            <span className="ko mt-1 block text-sm text-muted">{lesson.titleKo}</span>
          </a>
          ),
        )}
      </div>
    </div>
  );
}

export function AudioPlayer({ id }: { id: string }) {
  const lesson = lessonById.get(id);
  const { state, update } = useStore();
  const steps = useMemo(() => (lesson ? buildRecallSequence(lesson.items.length) : []), [lesson]);
  const saved = state.lessonStep[id] ?? 0;
  const [cursor, setCursor] = useState(saved);
  const [phase, setPhase] = useState<"prompt" | "recall" | "answer">("prompt");
  const [playing, setPlaying] = useState(false);
  const [voices, setVoices] = useState<VoiceSet | null>(null);
  const cursorRef = useRef(cursor);
  const updateRef = useRef(update);
  const rateRef = useRef(state.settings.speechRate);
  const voicesRef = useRef(voices);
  cursorRef.current = cursor;
  updateRef.current = update;
  rateRef.current = state.settings.speechRate;
  voicesRef.current = voices;

  useEffect(() => {
    void loadVoices().then((list) => setVoices(pickVoices(list)));
  }, []);

  useEffect(() => {
    if (!playing || !lesson) return;
    const signal = { stop: false };
    const stopped = () => signal.stop;
    const keepAlive = window.setInterval(() => {
      if (window.speechSynthesis?.speaking) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10000);
    void (async () => {
      while (!signal.stop && cursorRef.current < steps.length) {
        const step = steps[cursorRef.current];
        if (!step) break;
        const line = lesson.items[step.itemIndex];
        if (!line) break;
        setPhase("prompt");
        const heard = voicesRef.current;
        if (heard?.english) {
          await speakText(line.en, { lang: "en-US", rate: rateRef.current, voice: heard.english });
        }
        if (signal.stop) return;
        setPhase("recall");
        await waitMs(recallPauseMs(step.pass), stopped);
        if (signal.stop) return;
        setPhase("answer");
        const korean = voicesRef.current?.korean ?? null;
        if (korean) {
          await speakText(line.ko, { lang: "ko-KR", rate: rateRef.current, voice: korean });
        } else {
          await waitMs(1200, stopped);
        }
        if (signal.stop) return;
        await waitMs(800, stopped);
        const next = cursorRef.current + 1;
        cursorRef.current = next;
        setCursor(next);
        updateRef.current((prev) => ({ ...prev, lessonStep: { ...prev.lessonStep, [id]: next } }));
      }
        if (!signal.stop) {
        setPlaying(false);
        updateRef.current((prev) => {
          const already = prev.activities.some((activity) => activity.kind === "audio" && activity.ref === id);
          return {
            ...prev,
            activities: already
              ? prev.activities
              : [
                  ...prev.activities,
                  { id: uid(), at: new Date().toISOString(), day: localISO(), kind: "audio" as const, ref: id, correct: true, score: 1 },
                ],
          };
        });
      }
    })();
    return () => {
      signal.stop = true;
      window.clearInterval(keepAlive);
      stopSpeech();
    };
  }, [playing, lesson, steps, id]);

  if (!lesson) return <p>That lesson is missing.</p>;
  const step: RecallStep | undefined = steps[Math.min(cursor, steps.length - 1)];
  const line = step ? lesson.items[step.itemIndex] : undefined;
  const finished = cursor >= steps.length;

  return (
    <div className="pb-36">
      <BackButton onClick={() => history.back()} />
      <Chip className={levelTone(lesson.level)}>Level {lesson.level}</Chip>
      <h1 className="mt-2 text-2xl font-bold">{lesson.title}</h1>
      <p className="ko text-sm text-muted">{lesson.titleKo}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">{lesson.intro}</p>
      {!voices?.korean ? (
        <p className="mt-3 rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">
          No Korean voice on this device. The timing still runs. Read the answer out loud, then continue. On iPhone, add a Korean voice under Settings, Accessibility, Spoken Content, Voices. On Android, install Korean in the text-to-speech settings.
        </p>
      ) : null}
      {finished || !line || !step ? (
        <div className="mt-6 rounded-3xl bg-pine-soft p-4">
          <p className="font-bold text-pine">Lesson complete.</p>
          <p className="mt-1 text-sm text-pine">The same lines will return in later reviews as cards, not as a second copy of this tape.</p>
          <a href={`#/quiz/audio/${id}`} className="mt-3 block rounded-2xl bg-brand py-3 text-center font-bold text-on-brand">
            Pop quiz
          </a>
          <Button className="mt-2" variant="quiet" onClick={() => { setCursor(0); cursorRef.current = 0; }}>
            Play again
          </Button>
        </div>
      ) : (
        <article className="mt-4 rounded-3xl border border-line bg-paper-2 p-5">
          <p className="text-xs font-bold text-muted">
            Step {Math.min(cursor + 1, steps.length)} / {steps.length}
            {step.pass === 0 ? " · new" : ` · recall ${step.pass}`}
          </p>
          <p className="mt-3 text-2xl font-bold leading-snug">{line.en}</p>
          {phase === "recall" ? <p className="mt-4 text-lg font-bold text-persimmon-deep">Say it in Korean…</p> : null}
          {phase === "answer" ? (
            <>
              <p className="ko mt-4 text-3xl font-bold">{line.ko}</p>
              {state.settings.showRoman ? <p className="mt-1 text-sm text-muted">{line.rom}</p> : null}
              {line.note ? <p className="mt-2 text-sm text-muted">{line.note}</p> : null}
            </>
          ) : null}
        </article>
      )}
      <StickyBar>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="quiet"
            onClick={() => {
              if (playing) {
                setPlaying(false);
                return;
              }
              if (finished) {
                setCursor(0);
                cursorRef.current = 0;
              }
              setPlaying(true);
            }}
          >
            {playing ? "Pause" : "Hands-free"}
          </Button>
          <Button
            onClick={() => {
              setPlaying(false);
              const next = Math.min(steps.length, cursor + (phase === "answer" ? 1 : 0));
              if (phase !== "answer") {
                setPhase("answer");
                return;
              }
              setCursor(next);
              cursorRef.current = next;
              setPhase("prompt");
              update((prev) => {
                const done = next >= steps.length;
                const already = prev.activities.some((activity) => activity.kind === "audio" && activity.ref === id);
                return {
                  ...prev,
                  lessonStep: { ...prev.lessonStep, [id]: next },
                  activities:
                    done && !already
                      ? [
                          ...prev.activities,
                          { id: uid(), at: new Date().toISOString(), day: localISO(), kind: "audio" as const, ref: id, correct: true, score: 1 },
                        ]
                      : prev.activities,
                };
              });
            }}
            disabled={finished}
          >
            {phase === "answer" ? "Next" : "Show Korean"}
          </Button>
        </div>
      </StickyBar>
    </div>
  );
}
