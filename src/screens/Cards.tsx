import { useEffect, useState } from "react";
import { rememberQueue } from "./Quiz";
import { grammar, grammarById, vocab, vocabById } from "../content";
import { localISO, parseISODate, uid } from "../lib/dates";
import { dayContext } from "../lib/plan";
import { sessionIds } from "../lib/queue";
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
  const [queue] = useState(() => {
    if (mode === "grammar") {
      return sessionIds({
        items: grammar,
        state,
        levels,
        newLimit,
        preferIds: theme?.grammarIds,
      });
    }
    if (mode === "mix") {
      const vocabIds = sessionIds({ items: vocab, state, levels, newLimit: 8, topics: theme?.topics });
      const grammarIds = sessionIds({ items: grammar, state, levels, newLimit: 2, preferIds: theme?.grammarIds });
      return [...vocabIds, ...grammarIds];
    }
    return sessionIds({
      items: vocab,
      state,
      levels,
      newLimit,
      topics: theme?.topics,
    });
  });
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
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
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <EmptyState
          title="Nothing in this queue"
          body="Due cards are clear, and there is no new card in today's level. Open the full list and browse, or come back tomorrow."
          action={<a className="font-bold text-pine" href="#/learn">Back to learn</a>}
        />
      </div>
    );
  }

  const card = vocabById.get(id) ?? null;
  const pattern = grammarById.get(id) ?? null;
  const kind = card ? "vocab" : "grammar";
  const progress = state.cards[id];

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
      <article className="mt-3 rounded-3xl border border-line bg-paper-2 p-5">
        {card ? (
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
            <p className="ko mt-3 text-lg">{card.ex}</p>
            {!state.settings.examMode ? <p className="mt-1 text-sm text-muted">{card.exEn}</p> : null}
          </div>
        ) : null}
        {revealed && pattern ? (
          <div className="mt-4 space-y-3 border-t border-line pt-4 text-sm leading-relaxed">
            <p>{pattern.meaning}</p>
            <p className="ko">{pattern.formation}</p>
            {pattern.examples.map((example) => (
              <p key={example.ko}>
                <span className="ko text-base font-bold">{example.ko}</span>
                {!state.settings.examMode ? <span className="mt-1 block text-muted">{example.en}</span> : null}
              </p>
            ))}
            <p className="rounded-2xl bg-gold-soft px-3 py-2 text-gold">{pattern.mistake}</p>
          </div>
        ) : null}
      </article>
      <div className="mt-3 flex gap-2">
        <Button variant="quiet" className="flex-1" onClick={() => void speak(card?.ko ?? pattern?.examples[0]?.ko ?? pattern?.pattern ?? "")}>
          Hear Korean
        </Button>
        {!revealed ? (
          <Button className="flex-1" onClick={() => setRevealed(true)}>
            Show answer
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
