import { useEffect, useState } from "react";
import { rememberQueue } from "./Quiz";
import { grammar, grammarById, vocab, vocabById } from "../content";
import { localISO, parseISODate, uid } from "../lib/dates";
import { dayContext } from "../lib/plan";
import { nextQueueItems } from "../lib/curriculum";
import { sessionIds } from "../lib/queue";
import { lineForVocab, linesForGrammar, taughtSet, textAllowed } from "../lib/taught";
import { useRoute } from "../lib/route";
import { newCard, previewLabel, reviewCard, type Grade } from "../lib/srs";
import { useStore } from "../lib/store";
import { loadVoices, pickVoices, speakText } from "../lib/speech";
import { BackButton, Button, Chip, EmptyState, levelTone } from "../components/ui";
import { StickyBar } from "../components/Bits";

type Mode = "vocab" | "grammar" | "mix";

export function CardSession({ mode }: { mode: Mode }) {
  const { state, update } = useStore();
  const { query } = useRoute();
  const dayKey = query.get("day") || localISO();
  const { theme, levels, phase } = dayContext(parseISODate(dayKey));
  const newLimit = mode === "grammar" ? (phase?.grammarQuota ?? 2) : (phase?.vocabQuota ?? 12);
  const buildQueue = (early: boolean) => {
    const taught = taughtSet(state);
    if (early) {
      const ids = mode === "grammar" ? taught.grammarIds : mode === "vocab" ? taught.vocabIds : [...taught.vocabIds, ...taught.grammarIds];
      return ids.slice(0, 20);
    }
    if (mode === "grammar") {
      const allowIds = new Set(taught.grammarIds);
      return sessionIds({
        items: grammar.filter((item) => allowIds.has(item.id)),
        state,
        levels,
        newLimit,
        preferIds: theme?.grammarIds,
        allowIds,
      });
    }
    if (mode === "mix") {
      const vocabAllow = new Set(taught.vocabIds);
      const grammarAllow = new Set(taught.grammarIds);
      const vocabIds = sessionIds({ items: vocab.filter((item) => vocabAllow.has(item.id)), state, levels, newLimit: 8, topics: theme?.topics, allowIds: vocabAllow });
      const grammarIds = sessionIds({
        items: grammar.filter((item) => grammarAllow.has(item.id)),
        state,
        levels,
        newLimit: 2,
        preferIds: theme?.grammarIds,
        allowIds: grammarAllow,
      });
      return [...vocabIds, ...grammarIds];
    }
    const allowIds = new Set(taught.vocabIds);
    return sessionIds({
      items: vocab.filter((item) => allowIds.has(item.id)),
      state,
      levels,
      newLimit,
      topics: theme?.topics,
      allowIds,
    });
  };
  const [queue, setQueue] = useState(() => buildQueue(query.get("early") === "1"));
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [flipMode, setFlipMode] = useState(() => localStorage.getItem("card-mode") === "flip");
  const [typed, setTyped] = useState("");
  const [recallNote, setRecallNote] = useState("");
  useEffect(() => {
    if (queue.length > 0 && index >= queue.length) rememberQueue(mode, dayKey, queue);
  }, [index, queue, mode, dayKey]);
  const id = queue[index];
  const direction = state.settings.cardDirection;

  if (queue.length > 0 && index >= queue.length) {
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <EmptyState
          title="Session done"
          body="Those cards are scheduled. Again comes back in about ten minutes. Good waits until tomorrow or longer."
          action={
            <a className="font-bold text-pine" href={`#/quiz/study/${mode}?day=${dayKey}`}>
              Pop quiz on these cards
            </a>
          }
        />
      </div>
    );
  }

  if (!id) {
    const taught = taughtSet(state);
    const taughtCount = taught.vocabIds.length + taught.grammarIds.length;
    const next = nextQueueItems(state, 1)[0];
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <EmptyState
          title={taughtCount === 0 ? "Learn the words first" : "No taught cards are due"}
          body={
            taughtCount === 0
              ? "Reviews wait until a lesson has taught the words. The next unfinished lesson is ready."
              : "Nothing taught is due right now. You can practice those cards early, or continue the next unfinished lesson."
          }
          action={
            <span className="flex flex-col gap-2">
              {taughtCount > 0 ? (
                <button type="button" className="font-bold text-pine" onClick={() => { setQueue(buildQueue(true)); setIndex(0); }}>
                  Practice taught cards early
                </button>
              ) : null}
              {next ? (
                <a className="font-bold text-pine" href={next.href}>
                  Open {next.detail}
                </a>
              ) : (
                <a className="font-bold text-pine" href="#/learn">Back to learn</a>
              )}
            </span>
          }
        />
      </div>
    );
  }

  const card = vocabById.get(id) ?? null;
  const pattern = grammarById.get(id) ?? null;
  const kind = card ? "vocab" : "grammar";
  const progress = state.cards[id];
  const taughtNow = taughtSet(state);
  const spokenCard = card ? lineForVocab(card.id, taughtNow) : null;
  const spokenGrammar = pattern ? linesForGrammar(pattern.id, taughtNow) : [];

  function grade(gradeName: Grade) {
    const current = id;
    if (!current) return;
    update((prev) => {
      const existing = prev.cards[current] ?? newCard(current, kind);
      return {
        ...prev,
        cards: { ...prev.cards, [current]: reviewCard(existing, gradeName) },
        activities: [
          ...prev.activities,
          {
            id: uid(),
            at: new Date().toISOString(),
            day: localISO(),
            kind,
            ref: current,
            correct: gradeName !== "again",
          },
        ],
      };
    });
    setRevealed(false);
    setTyped("");
    setRecallNote("");
    setIndex((value) => value + 1);
  }

  async function speak(text: string) {
    const voices = pickVoices(await loadVoices());
    await speakText(text, { lang: "ko-KR", rate: state.settings.speechRate, voice: voices.korean });
  }

  const frontKo = direction === "ko-en";
  const grades: Grade[] = ["again", "hard", "good", "easy"];

  return (
    <div className="pb-28">
      <BackButton onClick={() => history.back()} />
      <p className="text-xs font-bold text-muted">
        {index + 1} / {queue.length} · {kind === "vocab" ? "Word" : "Grammar"} · SM-2
      </p>
      <button
        type="button"
        className="mt-2 text-sm font-bold text-pine"
        onClick={() => {
          const next = !flipMode;
          setFlipMode(next);
          localStorage.setItem("card-mode", next ? "flip" : "recall");
          setRevealed(false);
          setTyped("");
          setRecallNote("");
        }}
      >
        {flipMode ? "Switch to typed recall" : "Switch to flip cards"}
      </button>
      <article className="mt-3 rounded-3xl border border-line bg-paper-2 p-5">
        {!flipMode && card ? (
          <>
            <Chip className={levelTone(card.level)}>Level {card.level}</Chip>
            <p className="mt-2 text-sm text-muted">Type the Korean before you look.</p>
            <h1 className="mt-2 text-3xl font-bold">{card.en}</h1>
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              className="ko mt-3 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-lg"
              placeholder="한국어"
            />
            {recallNote ? <p className="mt-2 text-sm text-gold">{recallNote}</p> : null}
          </>
        ) : card ? (
          frontKo ? (
            <>
              <Chip className={levelTone(card.level)}>Level {card.level}</Chip>
              <h1 className="ko mt-3 text-4xl font-bold">{card.ko}</h1>
              {state.settings.showRoman ? <p className="mt-1 text-sm text-muted">{card.rom}</p> : null}
              <p className="mt-2 text-sm text-muted">{card.pos}</p>
            </>
          ) : (
            <>
              <Chip className={levelTone(card.level)}>Level {card.level}</Chip>
              <h1 className="mt-3 text-3xl font-bold">{card.en}</h1>
              <p className="mt-2 text-sm text-muted">{card.pos}</p>
            </>
          )
        ) : pattern ? (
          <>
            <Chip className={levelTone(pattern.level)}>Level {pattern.level}</Chip>
            <h1 className="ko mt-3 text-3xl font-bold">{pattern.pattern}</h1>
            <p className="mt-2 text-sm text-muted">{pattern.name}</p>
          </>
        ) : null}
        {revealed && card ? (
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-xl font-bold">{frontKo ? card.en : card.ko}</p>
            {!frontKo && state.settings.showRoman ? <p className="text-sm text-muted">{card.rom}</p> : null}
            {spokenCard ? (
              <>
                <p className="ko mt-3 text-lg">{spokenCard.ko}</p>
                {!state.settings.examMode ? <p className="mt-1 text-sm text-muted">{spokenCard.en}</p> : null}
              </>
            ) : null}
          </div>
        ) : null}
        {revealed && pattern ? (
          <div className="mt-4 space-y-3 border-t border-line pt-4 text-sm leading-relaxed">
            <p>{pattern.meaning}</p>
            {textAllowed(pattern.formation, taughtNow) ? <p className="ko">{pattern.formation}</p> : null}
            {spokenGrammar.map((example) => (
              <p key={example.ko}>
                <span className="ko text-base font-bold">{example.ko}</span>
                {!state.settings.examMode ? <span className="mt-1 block text-muted">{example.en}</span> : null}
              </p>
            ))}
            {textAllowed(pattern.mistake, taughtNow) ? (
              <p className="rounded-2xl bg-gold-soft px-3 py-2 text-gold">{pattern.mistake}</p>
            ) : null}
          </div>
        ) : null}
      </article>
      <div className="mt-3 flex gap-2">
        <Button
          variant="quiet"
          className="flex-1"
          onClick={() => {
            const spoken = spokenCard?.ko || spokenGrammar[0]?.ko || card?.ko || pattern?.pattern || "";
            void speak(spoken);
          }}
        >
          Hear Korean
        </Button>
        {!revealed ? (
          <Button
            className="flex-1"
            onClick={() => {
              if (!flipMode && card) {
                const ok = typed.replace(/\s/g, "") === card.ko.replace(/\s/g, "");
                setRecallNote(ok ? "맞아요." : `Answer: ${card.ko}`);
              }
              setRevealed(true);
            }}
          >
            {flipMode ? "Show answer" : "Check"}
          </Button>
        ) : null}
      </div>
      {revealed ? (
        <StickyBar>
          <div className="grid grid-cols-4 gap-2">
            {grades.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => grade(name)}
                className="min-h-14 rounded-2xl bg-brand text-sm font-bold text-on-brand"
              >
                {name === "again" ? "Again" : name === "hard" ? "Hard" : name === "good" ? "Good" : "Easy"}
                <span className="mt-1 block text-[10px] font-normal text-on-brand">
                  {previewLabel(progress, name, kind)}
                </span>
              </button>
            ))}
          </div>
        </StickyBar>
      ) : null}
    </div>
  );
}
