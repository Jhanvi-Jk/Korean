import { useRef, useState } from "react";
import { useRoute } from "../lib/route";
import { practicePassageItems, quizTitle, seedsFor, unitPassageItems } from "../lib/quiz-source";
import { PASS_MARK, syllabusStatus } from "../lib/syllabus";
import { hangulSyllables } from "../lib/hangul";
import { buildQuiz, quizScore } from "../lib/quiz";
import { taughtSet } from "../lib/taught";
import { uid, localISO } from "../lib/dates";
import { newCard, reviewCard } from "../lib/srs";
import { loadVoices, pickVoices, speakText } from "../lib/speech";
import { playTone } from "../lib/sound";
import { useStore } from "../lib/store";
import { BackButton, Button, EmptyState } from "../components/ui";

export function QuizScreen({ source, refId }: { source: string; refId: string }) {
  const { state, update } = useStore();
  const { query } = useRoute();
  const stored = readQueue(source, refId, query.get("day") || localISO());
  const unitTest = source === "unit";
  const [items] = useState(() =>
    unitTest
      ? [...buildQuiz(seedsFor(source, refId, state), 16, 16), ...unitPassageItems(refId)]
      : source === "practice"
        ? [...buildQuiz(seedsFor(source, refId, state), 16, 16), ...practicePassageItems(state)]
        : buildQuiz(seedsFor(source, refId, state, stored)),
  );
  const [unitWasDone] = useState(() => syllabusStatus(state).find((status) => status.unit.id === refId)?.complete ?? false);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [choices, setChoices] = useState<Array<number | null>>([]);
  const [checked, setChecked] = useState(false);
  const [finished, setFinished] = useState(false);
  const saved = useRef(false);
  const title = quizTitle(source, refId);
  const item = items[index];

  function finish(nextChoices: Array<number | null>) {
    if (saved.current) return;
    saved.current = true;
    const score = quizScore(items, nextChoices);
    const at = new Date().toISOString();
    const attemptId = `${source}-${refId}-${at.replace(/[^0-9]/g, "")}`;
    update((prev) => {
      const cards = { ...prev.cards };
      const mistakes = prev.mistakes.map((mistake) => ({ ...mistake }));
      const passed = score.total > 0 && score.correct / score.total >= PASS_MARK;
      // A failed test-out must not teach: no new cards and no mistake-log items from a unit she has not learned.
      const keepMisses = !unitTest || passed || unitWasDone;
      for (const miss of score.misses) {
        if (miss.vocabId && (cards[miss.vocabId] || keepMisses)) cards[miss.vocabId] = reviewCard(cards[miss.vocabId] ?? newCard(miss.vocabId, "vocab"), "again");
        if (miss.grammarId && (cards[miss.grammarId] || keepMisses)) cards[miss.grammarId] = reviewCard(cards[miss.grammarId] ?? newCard(miss.grammarId, "grammar"), "again");
        if (!keepMisses) continue;
        mistakes.push({
          id: `quiz:${attemptId}:${miss.id}`,
          at,
          source: `${source}:${refId}`,
          skill: miss.kind === "listening" ? "listening" : "reading",
          level: 2,
          prompt: miss.prompt,
          stemKo: miss.promptKo ?? miss.audioKo,
          choices: miss.choices,
          answer: miss.answer,
          chosen: nextChoices[items.indexOf(miss)] ?? 0,
          why: miss.why,
          lapses: 1,
          hits: 0,
          resolved: false,
        });
      }
      return {
        ...prev,
        cards,
        mistakes,
        quizzes: [
          ...prev.quizzes,
          {
            id: attemptId,
            at,
            source,
            ref: refId,
            title,
            correct: score.correct,
            total: score.total,
            items: items.map((question, questionIndex) => ({
              skill: question.skill,
              correct: nextChoices[questionIndex] === question.answer,
              vocabId: question.vocabId,
              grammarId: question.grammarId,
            })),
          },
        ],
        activities: [
          ...prev.activities,
          {
            id: uid(),
            at,
            day: localISO(),
            kind: "quiz" as const,
            ref: attemptId,
            score: score.total ? score.correct / score.total : 0,
            correct: score.correct === score.total,
            detail: source,
          },
        ],
      };
    });
    setFinished(true);
  }

  if (items.length < 5) {
    const noneTaught = taughtSet(state).phrases.length === 0;
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <EmptyState
          title={noneTaught ? "Finish a lesson first" : "Not enough to quiz"}
          body={
            noneTaught
              ? "Pop quizzes use only words and lines from lessons, readings, and listenings you have finished."
              : "This piece is too short for five questions. Finish a longer lesson and the quiz will be here."
          }
        />
      </div>
    );
  }

  if (finished) {
    const score = quizScore(items, choices);
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <p className="text-xs font-bold text-muted">쪽지 시험 · {title}</p>
        <h1 className="mt-2 text-3xl font-bold tabular">
          {score.correct} / {score.total}
        </h1>
        {unitTest ? (
          <p className={`mt-2 rounded-2xl px-3 py-2 text-sm font-bold ${score.correct / score.total >= PASS_MARK ? "bg-pine-soft text-pine" : "bg-seal text-persimmon-deep"}`}>
            {Math.round((100 * score.correct) / score.total)}%.{" "}
            {score.correct / score.total >= PASS_MARK
              ? "Passed. This unit now counts as done, and its words and grammar can appear in reviews and practice."
              : `The pass mark is ${Math.round(PASS_MARK * 100)}%. Work through the unit's steps, or try the test again later.`}
          </p>
        ) : null}
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {unitTest && !(score.correct / score.total >= PASS_MARK) && !unitWasDone
            ? "Nothing from this test went into your reviews, because you have not learned this unit yet."
            : "Misses went into the mistake log. Tagged words and grammar were marked Again, so they come back in about ten minutes."}
        </p>
        <a
          href="#/speak?quiz=1"
          className="mt-4 block font-bold text-pine"
          onClick={() => {
            const lines = items
              .map((entry) => entry.audioKo || entry.promptKo || "")
              .filter((line) => hangulSyllables(line).length >= 2)
              .slice(0, 3);
            if (lines.length) sessionStorage.setItem("speak-quiz", JSON.stringify(lines));
          }}
        >
          Say 2 or 3 of these
        </a>
        <a href={unitTest ? `#/unit/${refId}` : "#/"} className="mt-3 inline-block font-bold text-brand">
          {unitTest ? "Back to the unit" : "Back to today"}
        </a>
      </div>
    );
  }

  if (!item) return null;
  return (
    <div className="pb-28">
      <BackButton onClick={() => history.back()} />
      <p className="text-xs font-bold text-muted">
        {unitTest ? "Unit test" : source === "practice" ? "Mini mock" : "Pop quiz"} · {title} · {index + 1} / {items.length} · {item.kind}
      </p>
      <h1 className="mt-3 text-2xl font-bold">{item.prompt}</h1>
      {item.promptKo ? <p className="ko mt-2 text-xl">{item.promptKo}</p> : null}
      {item.audioKo ? (
        <Button
          className="mt-3"
          variant="quiet"
          onClick={() => {
            const line = item.audioKo ?? "";
            void (async () => {
              const voices = pickVoices(await loadVoices());
              if (voices.korean) await speakText(line, { lang: "ko-KR", rate: state.settings.speechRate, voice: voices.korean });
            })();
          }}
        >
          Play
        </Button>
      ) : null}
      <div className="mt-4 space-y-2">
        {item.choices.map((choice, choiceIndex) => {
          const selected = picked === choiceIndex;
          const show = checked && (choiceIndex === item.answer || selected);
          const tone = !checked
            ? selected
              ? "border-brand bg-sky-soft"
              : "border-line bg-paper-2"
            : choiceIndex === item.answer
              ? "border-pine bg-pine-soft"
              : selected
                ? "border-danger bg-seal"
                : "border-line bg-paper-2";
          return (
            <button
              key={`${item.id}-${choiceIndex}`}
              type="button"
              disabled={checked}
              onClick={() => setPicked(choiceIndex)}
              className={`block w-full rounded-2xl border px-3 py-3 text-left text-sm ${tone} ${show ? "" : ""}`}
            >
              {choiceIndex + 1}. {choice}
            </button>
          );
        })}
      </div>
      {checked ? <p className="mt-3 text-sm text-muted">{item.why}</p> : null}
      <Button
        className="mt-4 w-full"
        disabled={picked == null}
        onClick={() => {
          if (!checked) {
            playTone(state.settings.sound, picked === item.answer ? "ok" : "miss");
            setChecked(true);
            return;
          }
          const next = [...choices, picked];
          setChoices(next);
          setPicked(null);
          setChecked(false);
          if (index + 1 >= items.length) finish(next);
          else setIndex((value) => value + 1);
        }}
      >
        {!checked ? "Check" : index + 1 >= items.length ? "Score" : "Next"}
      </Button>
    </div>
  );
}

function readQueue(source: string, refId: string, day: string): string[] {
  if (source !== "study") return [];
  try {
    const raw = sessionStorage.getItem(`quiz:${refId}:${day}`);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function rememberQueue(mode: string, day: string, ids: string[]) {
  sessionStorage.setItem(`quiz:${mode}:${day}`, JSON.stringify(ids));
}
