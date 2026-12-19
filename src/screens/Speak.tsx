import { useEffect, useRef, useState } from "react";
import { useRoute } from "../lib/route";
import { bestPronunciation, type PronunciationScore } from "../lib/hangul";
import { lessonLines } from "../lib/curriculum";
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

function recognitionError(code: string): string {
  if (code === "not-allowed") return "The microphone is blocked. Allow it for this site, then try again.";
  if (code === "no-speech") return "No speech was heard. Move closer and say the line again.";
  if (code === "network") return "The browser's speech service didn't answer. Check the connection and try again.";
  if (code === "audio-capture") return "No microphone was found.";
  if (code === "language-not-supported") return "This browser can't listen in Korean.";
  return "The browser couldn't check that take.";
}

function recordMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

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
  const lessonId = query.get("lesson") ?? "";
  const [queue] = useState(() => speakItems(state, quizLines, lessonId ? lessonSpeakLines(lessonId) : []));
  const [index, setIndex] = useState(0);
  const [canListen] = useState(() => recognitionCtor() != null);
  const [phase, setPhase] = useState<"idle" | "meter" | "recording" | "recorded" | "checking" | "listening">("idle");
  const micSession = useRef(0);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [micError, setMicError] = useState("");
  const [score, setScore] = useState<PronunciationScore | null>(null);
  const [clipUrl, setClipUrl] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const clipBlob = useRef<Blob | null>(null);
  const stopTimer = useRef(0);
  const meterStop = useRef<(() => void) | null>(null);
  const item = queue[index];

  useEffect(() => {
    return () => {
      window.clearInterval(stopTimer.current);
      meterStop.current?.();
      stream.current?.getTracks().forEach((track) => track.stop());
      if (clipUrl) URL.revokeObjectURL(clipUrl);
    };
  }, [clipUrl]);

  if (!item) {
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <h1 className="text-2xl font-bold">Finish a lesson first</h1>
        <p className="mt-2 text-sm text-muted">Speaking practice uses lines from a lesson, reading, or listening set you have finished. Nothing is taught yet.</p>
      </div>
    );
  }

  async function playModel() {
    const voices = pickVoices(await loadVoices());
    await speakText(item.ko, { lang: "ko-KR", rate: state.settings.speechRate, voice: voices.korean });
  }

  function releaseMic() {
    window.clearInterval(stopTimer.current);
    meterStop.current?.();
    meterStop.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setLevel(0);
  }

  function watchLevel(live: MediaStream) {
    meterStop.current?.();
    const audio = new AudioContext();
    const source = audio.createMediaStreamSource(live);
    const analyser = audio.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    let frame = 0;
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const sample of data) {
        const value = (sample - 128) / 128;
        sum += value * value;
      }
      setLevel(Math.min(1, Math.sqrt(sum / data.length) * 5));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    meterStop.current = () => {
      cancelAnimationFrame(frame);
      void audio.close();
    };
  }

  function stopRecording() {
    window.clearInterval(stopTimer.current);
    try {
      if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    } catch {
      setPhase("idle");
    }
    releaseMic();
  }

  async function openMic(): Promise<MediaStream | null> {
    releaseMic();
    recognition.current?.abort();
    recognition.current = null;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("This browser cannot use the microphone.");
      return null;
    }
    try {
      const live = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = live;
      watchLevel(live);
      return live;
    } catch {
      setMicError("The microphone stayed off. Allow it for this site, then try again.");
      return null;
    }
  }

  async function micCheck() {
    setMicError("");
    const session = micSession.current + 1;
    micSession.current = session;
    const live = await openMic();
    if (!live || micSession.current !== session) return;
    setPhase("meter");
    window.setTimeout(() => {
      if (micSession.current !== session) return;
      releaseMic();
      setPhase((current) => (current === "meter" ? "idle" : current));
    }, 8000);
  }

  async function startRecording() {
    setMicError("");
    setScore(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicError("This browser cannot record audio.");
      return;
    }
    micSession.current += 1;
    const live = stream.current ?? (await openMic());
    if (!live) return;
    chunks.current = [];
    const mime = recordMime();
    const media = mime ? new MediaRecorder(live, { mimeType: mime }) : new MediaRecorder(live);
    recorder.current = media;
    media.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.current.push(event.data);
    };
    media.onstop = () => {
      const blob = new Blob(chunks.current, { type: media.mimeType || mime || "audio/webm" });
      clipBlob.current = blob;
      setClipUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return URL.createObjectURL(blob);
      });
      setPhase("recorded");
    };
    media.start();
    setPhase("recording");
    setSeconds(0);
    const started = Date.now();
    stopTimer.current = window.setInterval(() => {
      const elapsed = Math.min(10, Math.floor((Date.now() - started) / 1000));
      setSeconds(elapsed);
      if (elapsed >= 10) stopRecording();
    }, 200);
  }

  async function checkServer() {
    const blob = clipBlob.current;
    if (!blob || !item) return;
    setPhase("checking");
    setMicError("");
    try {
      const response = await fetch(`/api/transcribe?hint=${encodeURIComponent(item.ko)}`, {
        method: "POST",
        headers: { "content-type": blob.type || "application/octet-stream" },
        body: blob,
      });
      const body = (await response.json().catch(() => null)) as {
        transcript?: string;
        error?: string;
        gateway?: boolean;
        syllables?: { syllable: string; heard_as: string }[];
      } | null;
      const heard = body?.syllables?.map((row) => row.heard_as || row.syllable).join("") || body?.transcript;
      if (!response.ok || !heard) {
        setMicError(
          body?.gateway === false
            ? "The server checker isn't on for this site yet. It needs the Netlify AI gateway. Compare by ear, or listen with Chrome or Edge."
            : (body?.error ?? "The checker didn't answer. Compare by ear, or try the browser listener."),
        );
        setPhase("recorded");
        return;
      }
      const result = bestPronunciation(item.ko, [heard]);
      setScore(result);
      save(result.score, heard, true, gradeFor(result.score));
      playTone(state.settings.sound, result.score >= 70 ? "ok" : "miss");
      setPhase("recorded");
    } catch {
      setMicError("The network didn't answer. The recording is still on this device.");
      setPhase("recorded");
    }
  }

  function listenInBrowser() {
    releaseMic();
    const Ctor = recognitionCtor();
    if (!Ctor || !item) {
      setMicError("This browser can't listen automatically. Chrome, Edge, or Android Chrome can. Compare by ear, then rate the take.");
      return;
    }
    setMicError("");
    setPhase("listening");
    const engine = new Ctor();
    recognition.current = engine;
    engine.lang = "ko-KR";
    engine.continuous = false;
    engine.interimResults = false;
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
    };
    engine.onerror = (event) => {
      setMicError(recognitionError(event.error));
      setPhase("recorded");
    };
    engine.onend = () => {
      if (found.length === 0) {
        setPhase("recorded");
        return;
      }
      const result = bestPronunciation(item.ko, found);
      setScore(result);
      save(result.score, found[0] ?? "", true, gradeFor(result.score));
      playTone(state.settings.sound, result.score >= 70 ? "ok" : "miss");
      setPhase("recorded");
    };
    try {
      engine.start();
      window.setTimeout(() => {
        try {
          engine.stop();
        } catch {
          setPhase("recorded");
        }
      }, 8000);
    } catch {
      setMicError("The browser couldn't start listening.");
      setPhase("recorded");
    }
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
      <p className="mt-3 rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">
        The recording stays on this device. Checking sends it once to score the line and does not keep the audio. This automatic check is a guide, not a perfect judge. If that service is off, Chrome or Edge can listen instead.
      </p>
      {micError ? (
        <p className="mt-3 text-sm text-danger" role="alert">
          {micError}
        </p>
      ) : null}
      <div className="mt-4 h-3 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full origin-left bg-pine" style={{ transform: `scaleX(${Math.max(level, 0.04)})` }} />
      </div>
      <p className="mt-2 text-sm font-bold" aria-live="polite">
        {phase === "recording"
          ? `Recording ${seconds}s / 10s.`
          : phase === "checking"
            ? "Checking the line…"
            : phase === "meter"
            ? level > 0.08
              ? "The mic is hearing you."
              : "Mic check. Say anything and watch the bar."
            : phase === "listening"
              ? "Listening with this browser. Say the line once."
              : phase === "recorded"
                ? "Recording saved on this phone."
                : "Ready. Mic check shows the level, then record up to 10 seconds."}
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
          <Button onClick={stopRecording}>Stop</Button>
        ) : (
          <Button onClick={() => void startRecording()} disabled={phase === "checking"}>
            Record
          </Button>
        )}
        <Button variant="quiet" disabled={!clipUrl} onClick={() => void playMine()}>
          Play mine
        </Button>
        <Button variant="quiet" disabled={!clipUrl} onClick={() => void playBoth()}>
          Model, then mine
        </Button>
      </div>
      {phase !== "recording" && phase !== "checking" ? (
        <Button variant="quiet" className="mt-3 w-full" onClick={() => void micCheck()}>
          Mic check
        </Button>
      ) : null}
      {phase === "recorded" ? (
        <Button className="mt-3 w-full" onClick={() => void checkServer()}>
          Check pronunciation
        </Button>
      ) : null}
      {phase === "recorded" && canListen ? (
        <Button variant="quiet" className="mt-2 w-full" onClick={listenInBrowser}>
          Listen with this browser
        </Button>
      ) : null}
      {phase === "recorded" ? (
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
          stopRecording();
          setScore(null);
          setPhase("idle");
          setIndex((current) => (current + 1) % queue.length);
        }}
      >
        Next line
      </button>
    </div>
  );
}

function lessonSpeakLines(id: string): string[] {
  return lessonLines(id).map((line) => line.ko);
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
