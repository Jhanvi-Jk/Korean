import { useEffect, useRef, useState } from "react";
import { useRoute } from "../lib/route";
import { bestPronunciation, type PronunciationScore } from "../lib/hangul";
import { speakItems } from "../lib/speak-queue";
import { uid, localISO } from "../lib/dates";
import { newCard, reviewCard, type Grade } from "../lib/srs";
import { loadVoices, pickVoices, speakText } from "../lib/speech";
import { playTone } from "../lib/sound";
import { useStore } from "../lib/store";
import { BackButton, Button } from "../components/ui";

interface RecognitionAlternative {
  transcript: string;
}

interface RecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: RecognitionAlternative;
}

interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

function gradeFor(score: number): Grade {
  if (score >= 90) return "easy";
  if (score >= 70) return "good";
  if (score >= 50) return "hard";
  return "again";
}

export function SpeakPractice() {
  const { state, update } = useStore();
  const { query } = useRoute();
  const quizLines = query.get("quiz") === "1" ? readQuizLines() : [];
  const [queue] = useState(() => speakItems(state, quizLines));
  const [index, setIndex] = useState(0);
  const [canCheck] = useState(() => recognitionCtor() != null);
  const [phase, setPhase] = useState<"idle" | "recording" | "recorded">("idle");
  const [seconds, setSeconds] = useState(0);
  const [micError, setMicError] = useState("");
  const [heard, setHeard] = useState<string[]>([]);
  const [score, setScore] = useState<PronunciationScore | null>(null);
  const [clipUrl, setClipUrl] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stopTimer = useRef(0);
  const item = queue[index];
  const starters = queue.length > 0 && queue.every((entry) => !entry.studied);

  useEffect(() => {
    return () => {
      window.clearInterval(stopTimer.current);
      stream.current?.getTracks().forEach((track) => track.stop());
      if (clipUrl) URL.revokeObjectURL(clipUrl);
    };
  }, [clipUrl]);

  if (!item) {
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <h1 className="text-2xl font-bold">Nothing to say yet</h1>
        <p className="mt-2 text-sm text-muted">Study a word or a lesson, then come back.</p>
      </div>
    );
  }

  async function playModel() {
    const voices = pickVoices(await loadVoices());
    await speakText(item.ko, { lang: "ko-KR", rate: state.settings.speechRate, voice: voices.korean });
  }

  function stopAll() {
    window.clearInterval(stopTimer.current);
    try {
      if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    } catch {
      /* already stopped */
    }
    try {
      recognition.current?.stop();
    } catch {
      /* already stopped */
    }
    stream.current?.getTracks().forEach((track) => track.stop());
  }

  async function startRecording() {
    setMicError("");
    setScore(null);
    setHeard([]);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicError("This browser cannot record audio.");
      return;
    }
    try {
      const live = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = live;
      chunks.current = [];
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const media = mime ? new MediaRecorder(live, { mimeType: mime }) : new MediaRecorder(live);
      recorder.current = media;
      media.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.current.push(event.data);
      };
      media.onstop = () => {
        const blob = new Blob(chunks.current, { type: media.mimeType || "audio/webm" });
        setClipUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return URL.createObjectURL(blob);
        });
        setPhase("recorded");
      };
      const Ctor = recognitionCtor();
      if (Ctor) {
        const engine = new Ctor();
        recognition.current = engine;
        engine.lang = "ko-KR";
        engine.continuous = true;
        engine.interimResults = true;
        engine.maxAlternatives = 5;
        const found: string[] = [];
        engine.onresult = (event) => {
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            if (!result) continue;
            for (let alt = 0; alt < result.length; alt += 1) {
              const text = result[alt]?.transcript ?? "";
              if (text) found.push(text);
            }
          }
          setHeard([...found]);
        };
        engine.onerror = () => {
          /* The recording still exists. She can rate it by ear. */
        };
        try {
          engine.start();
        } catch {
          recognition.current = null;
        }
      }
      media.start();
      setPhase("recording");
      setSeconds(0);
      const started = Date.now();
      stopTimer.current = window.setInterval(() => {
        const elapsed = Math.min(10, Math.floor((Date.now() - started) / 1000));
        setSeconds(elapsed);
        if (elapsed >= 10) stopAll();
      }, 200);
    } catch {
      setMicError("The microphone stayed off. Allow the mic for this site, then try again.");
      setPhase("idle");
    }
  }

  function finishAuto() {
    if (!item) return;
    const result = bestPronunciation(item.ko, heard);
    setScore(result);
    save(result.score, result.heardSyllables.join(""), true, gradeFor(result.score));
    playTone(state.settings.sound, result.score >= 70 ? "ok" : "miss");
  }

  function save(value: number, transcript: string, auto: boolean, grade: Grade) {
    if (!item) return;
    const at = new Date().toISOString();
    update((prev) => {
      const cards = { ...prev.cards };
      if (item.cardId && item.cardKind) {
        cards[item.cardId] = reviewCard(cards[item.cardId] ?? newCard(item.cardId, item.cardKind), grade);
      }
      return {
        ...prev,
        cards,
        speaks: [
          ...prev.speaks,
          {
            id: uid(),
            at,
            itemId: item.id,
            ko: item.ko,
            heard: transcript,
            score: value,
            auto,
            cardId: item.cardId,
            cardKind: item.cardKind,
          },
        ],
        activities: [
          ...prev.activities,
          { id: uid(), at, day: localISO(), kind: "speak" as const, ref: item.id, score: value / 100, correct: value >= 70 },
        ],
      };
    });
  }

  function rate(grade: Grade) {
    const value = grade === "easy" ? 100 : grade === "good" ? 80 : 40;
    setScore(null);
    save(value, "", false, grade);
    playTone(state.settings.sound, grade === "again" ? "miss" : "ok");
    setIndex((current) => Math.min(queue.length - 1, current + 1));
    setPhase("idle");
    setHeard([]);
  }

  async function playMine() {
    if (!clipUrl) return;
    const audio = new Audio(clipUrl);
    await audio.play();
  }

  async function playBoth() {
    await playModel();
    await playMine();
  }

  return (
    <div className="pb-28">
      <BackButton onClick={() => history.back()} />
      <p className="text-xs font-bold text-muted">
        말하기 · {index + 1} / {queue.length} · {item.source}
        {starters ? " · starter lines" : ""}
      </p>
      <h1 className="ko mt-3 text-4xl font-bold leading-snug">{item.ko}</h1>
      {state.settings.showRoman && item.rom ? <p className="mt-1 text-sm text-muted">{item.rom}</p> : null}
      <p className="mt-2 text-sm text-muted">{item.en}</p>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={state.settings.showRoman}
          onChange={(event) =>
            update((prev) => ({ ...prev, settings: { ...prev.settings, showRoman: event.target.checked } }))
          }
        />
        Romanization
      </label>
      {!canCheck ? (
        <p className="mt-3 rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">
          Automatic checking needs Chrome, Edge, or Android Chrome. You can still record and compare by ear.
        </p>
      ) : null}
      {micError ? <p className="mt-3 text-sm text-danger">{micError}</p> : null}
      <p className="mt-4 text-sm font-bold" aria-live="polite">
        {phase === "recording" ? `Recording ${seconds}s / 10s. The clip stays on this device.` : phase === "recorded" ? "Recording saved on this phone." : "Ready to record, up to 10 seconds."}
      </p>
      {score ? (
        <section className="mt-4 rounded-3xl border border-line bg-paper-2 p-4">
          <p className="text-3xl font-bold tabular">{score.score}</p>
          <p className="text-xs font-bold text-muted">out of 100</p>
          <p className="ko mt-3 flex flex-wrap gap-1 text-2xl">
            {score.syllables.map((syllable, syllableIndex) => (
              <span
                key={`${syllable.text}-${syllableIndex}`}
                className={
                  syllable.mark === "correct"
                    ? "rounded-lg bg-pine-soft px-1 text-pine"
                    : syllable.mark === "close"
                      ? "rounded-lg bg-gold-soft px-1 text-gold"
                      : "rounded-lg bg-seal px-1 text-persimmon-deep"
                }
              >
                {syllable.text}
              </span>
            ))}
          </p>
          <p className="mt-2 text-xs text-muted">Green is exact, gold is one jamo off, red was missed.</p>
          {score.heardSyllables.length > 0 ? <p className="ko mt-2 text-sm">Heard: {score.heardSyllables.join("")}</p> : <p className="mt-2 text-sm text-muted">No Hangul came back from the checker.</p>}
          {score.tips.map((tip) => (
            <p key={tip} className="mt-2 text-sm">
              {tip}
            </p>
          ))}
        </section>
      ) : null}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="quiet" onClick={() => void playModel()}>
          Hear model
        </Button>
        {phase === "recording" ? (
          <Button onClick={stopAll}>Stop</Button>
        ) : (
          <Button onClick={() => void startRecording()}>Record</Button>
        )}
        <Button variant="quiet" disabled={!clipUrl} onClick={() => void playMine()}>
          Play mine
        </Button>
        <Button variant="quiet" disabled={!clipUrl} onClick={() => void playBoth()}>
          Model, then mine
        </Button>
      </div>
      {phase === "recorded" && canCheck ? (
        <Button className="mt-3 w-full" onClick={finishAuto}>
          Check pronunciation
        </Button>
      ) : null}
      {phase === "recorded" && !canCheck ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Button variant="quiet" onClick={() => rate("again")}>
            Again
          </Button>
          <Button onClick={() => rate("good")}>
            Good
          </Button>
          <Button variant="quiet" onClick={() => rate("easy")}>
            Easy
          </Button>
        </div>
      ) : null}
      <button
        type="button"
        className="mt-4 text-sm font-bold text-pine"
        onClick={() => {
          stopAll();
          setScore(null);
          setPhase("idle");
          setHeard([]);
          setIndex((current) => (current + 1) % queue.length);
        }}
      >
        Next line
      </button>
    </div>
  );
}

function readQuizLines(): string[] {
  try {
    const raw = sessionStorage.getItem("speak-quiz");
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}
