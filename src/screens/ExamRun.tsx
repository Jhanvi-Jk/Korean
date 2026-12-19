import { useEffect, useRef, useState } from "react";
import { sampleExams } from "../content";
import type { ExamItem, ExamPaper, ExamResponse, ExamStrike } from "../lib/exam";
import { EXAM_PRACTICE_NOTE, scoreExam } from "../lib/exam";
import { buildTaughtExam, examIsTaught } from "../lib/mini-mock";
import { taughtSet } from "../lib/taught";
import { uid } from "../lib/dates";
import { newCard, reviewCard } from "../lib/srs";
import { loadVoices, pickVoices, speakText, stopSpeech } from "../lib/speech";
import { useStore } from "../lib/store";
import { Scene } from "../components/Scene";
import { Button } from "../components/ui";

function findExam(id: string, imported: { exam: ExamPaper }[]): ExamPaper | null {
  return sampleExams.find((exam) => exam.id === id) ?? imported.find((exam) => exam.exam.id === id)?.exam ?? null;
}

function clock(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export function ExamRun({ id }: { id: string }) {
  const { state, update } = useStore();
  const sample = findExam(id, state.importedExams);
  const exam = sample && !examIsTaught(sample, taughtSet(state)) ? (buildTaughtExam(state) ?? sample) : sample;
  const [started, setStarted] = useState(false);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [itemIndex, setItemIndex] = useState(0);
  const [onBreak, setOnBreak] = useState(false);
  const [left, setLeft] = useState(0);
  const [answers, setAnswers] = useState<Record<string, ExamResponse>>({});
  const [strikes, setStrikes] = useState<ExamStrike[]>([]);
  const [warning, setWarning] = useState("");
  const [fullscreenNote, setFullscreenNote] = useState("");
  const shownAt = useRef(Date.now());
  const lock = useRef(false);
  const finishing = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const section = exam?.sections[sectionIndex];
  const item = section?.items[itemIndex];

  function addStrike(kind: ExamStrike["kind"]) {
    if (!lock.current) return;
    const at = new Date().toISOString();
    setStrikes((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.kind === kind && Date.now() - new Date(last.at).getTime() < 1500) return prev;
      return [...prev, { at, kind }];
    });
    setWarning(
      kind === "fullscreen-exit"
        ? "You left fullscreen. This is logged. The browser cannot lock the device."
        : "You left this tab. This is logged. A test room would not allow it.",
    );
  }

  useEffect(() => {
    if (!started) return;
    lock.current = true;
    const hash = window.location.hash;
    const onHide = () => {
      if (document.hidden) addStrike("hidden");
    };
    const onBlur = () => addStrike("blur");
    const onFull = () => {
      if (!document.fullscreenElement) addStrike("fullscreen-exit");
    };
    const onHash = () => {
      if (window.location.hash !== hash) {
        addStrike("navigation");
        window.location.hash = hash;
      }
    };
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFull);
    window.addEventListener("hashchange", onHash);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      lock.current = false;
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFull);
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("beforeunload", onLeave);
      stopSpeech();
    };
  }, [started]);

  useEffect(() => {
    if (!started) return;
    const timer = window.setInterval(() => setLeft((value) => (value > 0 ? value - 1 : 0)), 1000);
    return () => window.clearInterval(timer);
  }, [started, sectionIndex, onBreak]);

  useEffect(() => {
    if (!started || left !== 0 || finishing.current) return;
    finishing.current = true;
    if (onBreak) {
      setOnBreak(false);
      setLeft((exam?.sections[sectionIndex]?.minutes ?? 1) * 60);
      shownAt.current = Date.now();
      window.setTimeout(() => {
        finishing.current = false;
      }, 400);
      return;
    }
    finishSection();
    // The clock hitting zero ends the section once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, started]);

  function stampCurrent() {
    if (!item) return;
    const ms = (answers[item.id]?.ms ?? 0) + (Date.now() - shownAt.current);
    setAnswers((prev) => ({ ...prev, [item.id]: { ...prev[item.id], ms } }));
    shownAt.current = Date.now();
  }

  function finishSection() {
    if (!exam || !section) return;
    if (!finishing.current) finishing.current = true;
    stampCurrent();
    const next = sectionIndex + 1;
    if (next >= exam.sections.length) {
      void finishExam();
      return;
    }
    const upcoming = exam.sections[next];
    if (exam.paper === "II" && section.skill === "writing" && upcoming?.skill === "reading") {
      setOnBreak(true);
      setSectionIndex(next);
      setItemIndex(0);
      setLeft(10 * 60);
      window.setTimeout(() => {
        finishing.current = false;
      }, 400);
      return;
    }
    setSectionIndex(next);
    setItemIndex(0);
    setLeft((upcoming?.minutes ?? 1) * 60);
    shownAt.current = Date.now();
    window.setTimeout(() => {
      finishing.current = false;
    }, 400);
  }

  function finishExam() {
    if (!exam) return;
    lock.current = false;
    const at = new Date().toISOString();
    const live = item
      ? {
          ...answersRef.current,
          [item.id]: {
            ...answersRef.current[item.id],
            ms: (answersRef.current[item.id]?.ms ?? 0) + (Date.now() - shownAt.current),
          },
        }
      : answersRef.current;
    const report = scoreExam(exam, live, strikes, at);
    update((prev) => {
      const cards = { ...prev.cards };
      const mistakes = prev.mistakes.map((mistake) => ({ ...mistake }));
      for (const question of report.questions) {
        if (question.correct || question.answer < 0) continue;
        const sourceItem = exam.sections.flatMap((part) => part.items).find((entry) => entry.id === question.id);
        const mistakeId = `${report.id}:${question.id}`;
        if (!mistakes.some((mistake) => mistake.id === mistakeId) && sourceItem) {
          mistakes.push({
            id: mistakeId,
            at,
            source: exam.id,
            skill: question.skill === "listening" ? "listening" : "reading",
            level: exam.paper === "I" ? 2 : 4,
            prompt: sourceItem.stem,
            stemKo: sourceItem.stemKo,
            choices: sourceItem.choices,
            scenes: sourceItem.images,
            answer: sourceItem.answer,
            chosen: question.chosen ?? 0,
            why: sourceItem.why ?? "",
            lapses: 1,
            hits: 0,
            resolved: false,
          });
        }
        for (const vocabId of question.vocabIds) {
          cards[vocabId] = reviewCard(cards[vocabId] ?? newCard(vocabId, "vocab"), "again");
        }
        for (const grammarId of question.grammarIds) {
          cards[grammarId] = reviewCard(cards[grammarId] ?? newCard(grammarId, "grammar"), "again");
        }
      }
      return {
        ...prev,
        cards,
        mistakes,
        reports: [...prev.reports, report],
        activities: [
          ...prev.activities,
          {
            id: uid(),
            at,
            day: at.slice(0, 10),
            kind: "mock" as const,
            ref: exam.id,
            score: report.maxPoints ? report.totalPoints / report.maxPoints : 0,
            detail: exam.paper,
            correct: (report.level ?? 0) >= (exam.paper === "I" ? 2 : 4),
          },
        ],
      };
    });
    if (document.fullscreenElement) void document.exitFullscreen();
    window.location.hash = `#/report/${report.id}`;
  }

  if (!exam) return <p>That exam is not on this device.</p>;
  const paperReady = examIsTaught(exam, taughtSet(state));

  if (!paperReady) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{exam.title}</h1>
        <p className="rounded-2xl bg-gold-soft p-3 text-sm leading-relaxed text-gold">{EXAM_PRACTICE_NOTE}</p>
        <p className="text-sm leading-relaxed">
          This sample still has lines you have not studied, so it stays closed. The Sunday and Thursday slots use a mini mock instead.
        </p>
        <a href="#/mock/mini" className="block font-bold text-pine">
          Open today’s mini mock
        </a>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{exam.title}</h1>
        <p className="text-sm leading-relaxed">{exam.note}</p>
        <p className="rounded-2xl bg-gold-soft p-3 text-sm leading-relaxed text-gold">{EXAM_PRACTICE_NOTE}</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {exam.sections.map((part) => (
            <li key={part.skill}>
              {part.title} · {part.minutes} min · {part.items.length} items
            </li>
          ))}
          {exam.paper === "II" ? <li>A 10-minute break after writing, then reading. End it early if you want.</li> : null}
        </ol>
        <p className="rounded-2xl bg-gold-soft p-3 text-sm leading-relaxed text-gold">
          The browser cannot lock the phone or the laptop. Leaving the tab, switching apps, or dropping fullscreen is logged as an integrity strike, and the test warns you. On iPhone, turn on Settings → Accessibility → Guided Access. On Android, pin the screen from the recent-apps button. Answers stay hidden until the end. Time runs out on its own.
        </p>
        {fullscreenNote ? <p className="text-sm text-muted">{fullscreenNote}</p> : null}
        <Button
          className="w-full"
          onClick={() => {
            const root = document.documentElement;
            void root.requestFullscreen?.().catch(() => {
              setFullscreenNote("This browser did not enter fullscreen. Use Guided Access or screen pinning, then continue.");
            });
            setStarted(true);
            setLeft(exam.sections[0]!.minutes * 60);
            shownAt.current = Date.now();
          }}
        >
          Start in fullscreen
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-paper px-4 py-4 md:px-8">
      <div className="mx-auto max-w-3xl pb-16">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold">
            {onBreak ? "Break" : section?.title} · {exam.paper === "I" ? "TOPIK I" : "TOPIK II"}
          </p>
          <p className={`tabular text-2xl font-bold ${left < 60 ? "text-danger" : ""}`}>{clock(left)}</p>
        </div>
        {warning ? (
          <p className="mt-3 rounded-2xl bg-seal px-3 py-2 text-sm text-persimmon-deep">
            {warning} Strikes: {strikes.length}. iPhone: Guided Access. Android: screen pinning.
          </p>
        ) : null}
        {onBreak ? (
          <div className="mt-6">
            <h1 className="text-2xl font-bold">Break before reading</h1>
            <p className="mt-2 text-sm leading-relaxed">
              TOPIK II pauses after writing. This practice break is 10 minutes. A real test center sets the hall break. Answers are still hidden.
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                setOnBreak(false);
                setLeft((section?.minutes ?? 70) * 60);
                shownAt.current = Date.now();
              }}
            >
              Start reading
            </Button>
          </div>
        ) : item && section ? (
          <QuestionView
            item={item}
            index={itemIndex}
            total={section.items.length}
            answer={answers[item.id]}
            onChoice={(choice) => setAnswers((prev) => ({ ...prev, [item.id]: { ...prev[item.id], choice, ms: prev[item.id]?.ms ?? 0 } }))}
            onText={(text) => setAnswers((prev) => ({ ...prev, [item.id]: { ...prev[item.id], text, ms: prev[item.id]?.ms ?? 0 } }))}
            onPlayed={() => undefined}
          />
        ) : null}
        {!onBreak && section ? (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              variant="quiet"
              disabled={itemIndex === 0}
              onClick={() => {
                stampCurrent();
                setItemIndex((value) => value - 1);
              }}
            >
              Previous
            </Button>
            <Button
              onClick={() => {
                stampCurrent();
                if (itemIndex + 1 >= section.items.length) finishSection();
                else setItemIndex((value) => value + 1);
              }}
            >
              {itemIndex + 1 >= section.items.length ? "Finish section" : "Next"}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function QuestionView({
  item,
  index,
  total,
  answer,
  onChoice,
  onText,
  onPlayed,
}: {
  item: ExamItem;
  index: number;
  total: number;
  answer?: ExamResponse;
  onChoice: (choice: number) => void;
  onText: (text: string) => void;
  onPlayed: () => void;
}) {
  const [heard, setHeard] = useState(false);
  return (
    <article className="mt-4">
      <p className="text-xs font-bold text-muted">
        {item.number} · {index + 1} / {total} · {item.type}
      </p>
      {item.passageTitle ? <h2 className="mt-2 font-bold">{item.passageTitle}</h2> : null}
      {item.passage?.map((paragraph) => (
        <p key={paragraph.slice(0, 24)} className="ko mt-2 leading-relaxed">
          {paragraph}
        </p>
      ))}
      {item.audio ? (
        <Button
          className="mt-3"
          variant="quiet"
          disabled={heard}
          onClick={() => {
            setHeard(true);
            onPlayed();
            const audioUrl = item.audio?.url;
            if (audioUrl) {
              const audio = new Audio(audioUrl);
              void audio.play();
              return;
            }
            void (async () => {
              const voices = pickVoices(await loadVoices());
              for (const line of item.audio?.lines ?? []) {
                if (voices.korean) {
                  await speakText(line.ko, {
                    lang: "ko-KR",
                    rate: 0.92,
                    pitch: line.pitch === "low" ? 0.9 : 1.1,
                    voice: voices.korean,
                  });
                }
              }
            })();
          }}
        >
          {heard ? "Played once" : "Play listening"}
        </Button>
      ) : null}
      <h1 className="mt-4 text-xl font-bold">{item.stemKo ?? item.stem}</h1>
      {item.images ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {item.images.map((image, imageIndex) => (
            <button
              key={image}
              type="button"
              onClick={() => onChoice(imageIndex)}
              className={`rounded-2xl border p-2 ${answer?.choice === imageIndex ? "border-persimmon bg-seal" : "border-line bg-paper-2"}`}
            >
              {image.startsWith("http") || image.startsWith("data:") ? (
                <img src={image} alt="" className="h-20 w-full object-contain" />
              ) : (
                <Scene id={image} />
              )}
            </button>
          ))}
        </div>
      ) : null}
      {!item.images && item.choices.length > 0 ? (
        <div className="mt-3 space-y-2">
          {item.choices.map((choice, choiceIndex) => (
            <button
              key={`${choice}-${choiceIndex}`}
              type="button"
              onClick={() => onChoice(choiceIndex)}
              className={`block w-full rounded-2xl border px-3 py-3 text-left text-sm ${answer?.choice === choiceIndex ? "border-persimmon bg-seal" : "border-line bg-paper-2"}`}
            >
              {choiceIndex + 1}. {choice}
            </button>
          ))}
        </div>
      ) : null}
      {!item.images && item.choices.length === 0 ? (
        <textarea
          value={answer?.text ?? ""}
          onChange={(event) => onText(event.target.value)}
          className="ko mt-3 min-h-40 w-full rounded-2xl border border-line bg-paper-2 p-3"
          placeholder="Write your answer. Scoring appears after the test."
        />
      ) : null}
    </article>
  );
}
