import { useEffect, useState } from "react";
import { rememberQueue } from "./Quiz";
import { grammar, grammarById, vocab, vocabById } from "../content";
import { localISO, parseISODate, uid } from "../lib/dates";
import { dayContext } from "../lib/plan";
import { sessionIds } from "../lib/queue";
import { cleanPhrase, lineForVocab, linesForGrammar, taughtSet, textAllowed } from "../lib/taught";
import { unitById } from "../lib/syllabus";
import { isDue } from "../lib/srs";
import { useRoute } from "../lib/route";
import { newCard, previewLabel, reviewCard, type Grade } from "../lib/srs";
import { useStore } from "../lib/store";
import { loadVoices, pickVoices, speakText } from "../lib/speech";
import { BackButton, Button, Chip, EmptyState, levelTone } from "../components/ui";
import { StickyBar } from "../components/Bits";

type Mode = "vocab" | "grammar" | "mix" | "unit";

export function CardSession({ mode }: { mode: Mode }) {
  const { state, update } = useStore();
  const { query } = useRoute();
  const dayKey = query.get("day") || localISO();
  const { theme, levels, phase } = dayContext(parseISODate(dayKey));
  const newLimit = mode === "grammar" ? (phase?.grammarQuota ?? 2) : (phase?.vocabQuota ?? 12);
  const unit = mode === "unit" ? (unitById.get(query.get("unit") ?? "") ?? null) : null;
  const part = query.get("part") === "grammar" ? "grammar" : "words";
  const [queue] = useState(() => {
    const taught = taughtSet(state);
    if (mode === "unit") {
      if (!unit) return [];
      // Teaching step: this unit's due cards, then its new ones. Nothing from other units.
      const ids = part === "grammar" ? unit.grammarIds : unit.vocabIds;
      const now = new Date();
      const due = ids.filter((item) => state.cards[item] && isDue(state.cards[item]!, now));
      const fresh = ids.filter((item) => !state.cards[item]).slice(0, part === "grammar" ? ids.length : 12);
      return [...fresh, ...due];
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
  });
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (mode !== "unit" && queue.length > 0 && index >= queue.length) rememberQueue(mode, dayKey, queue);
  }, [index, queue, mode, dayKey]);
  const id = queue[index];
  const direction = state.settings.cardDirection;

  if (mode === "unit" && (queue.length === 0 || index >= queue.length)) {
    const ids = unit ? (part === "grammar" ? unit.grammarIds : unit.vocabIds) : [];
    const left = ids.filter((item) => !state.cards[item]).length;
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <EmptyState
          title={left > 0 ? `${ids.length - left} of ${ids.length} learned` : part === "grammar" ? "Grammar learned" : "Words learned"}
          body={
            left > 0
              ? `${left} more to go in this unit. Take a short break or keep going.`
              : "Every item in this step now has a card. They come back for review on their own schedule."
          }
          action={
            <span className="flex flex-col gap-2">
              {left > 0 ? (
                <a className="font-bold text-brand" href={`#/study/unit?unit=${unit?.id}&part=${part}&left=${left}`}>
                  Learn the next {Math.min(left, 12)}
                </a>
              ) : null}
              <a className="font-bold text-brand" href={`#/unit/${unit?.id ?? ""}`}>
                Back to the unit
              </a>
            </span>
          }
        />
      </div>
    );
  }

  if (queue.length > 0 && index >= queue.length) {
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <EmptyState
          title="Session done"
          body="Those cards are scheduled. Again comes back in about ten minutes. Good waits until tomorrow or longer."
          action={
            <a className="font-bold text-brand" href={`#/quiz/study/${mode}?day=${dayKey}`}>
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
          title={taughtSet(state).phrases.length === 0 ? "Finish a lesson first" : "Nothing in this queue"}
          body={
            taughtSet(state).phrases.length === 0
              ? "Reviews only use words and patterns from lessons, readings, and listenings you have finished."
              : "Due cards from those lessons are clear. Finish another lesson, or come back when a card is due."
          }
          action={<a className="font-bold text-brand" href="#/learn">Back to learn</a>}
        />
      </div>
    );
  }

  const card = vocabById.get(id) ?? null;
  const pattern = grammarById.get(id) ?? null;
  const kind = card ? "vocab" : "grammar";
  const progress = state.cards[id];
  const taughtNow = taughtSet(state);
  const teaching = mode === "unit";
  const isNew = !progress;
  const spokenCard = card
    ? (lineForVocab(card.id, taughtNow) ?? (teaching ? { ko: cleanPhrase(card.ex), en: card.exEn } : null))
    : null;
  const spokenGrammar = pattern
    ? teaching
      ? pattern.examples.map((example) => ({ ko: cleanPhrase(example.ko), en: example.en }))
      : linesForGrammar(pattern.id, taughtNow)
    : [];
  const showRevealed = revealed || (teaching && isNew);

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
        {index + 1} / {queue.length} · {kind === "vocab" ? "Word" : "Grammar"}
        {teaching && unit ? ` · Unit ${unit.number}` : ""}
        {teaching && isNew ? " · New" : " · SM-2"}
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
        {showRevealed && card ? (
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
        {showRevealed && pattern ? (
          <div className="mt-4 space-y-3 border-t border-line pt-4 text-sm leading-relaxed">
            <p>{pattern.meaning}</p>
            {teaching || textAllowed(pattern.formation, taughtNow) ? <p className="ko">{pattern.formation}</p> : null}
            {spokenGrammar.map((example) => (
              <p key={example.ko}>
                <span className="ko text-base font-bold">{example.ko}</span>
                {!state.settings.examMode ? <span className="mt-1 block text-muted">{example.en}</span> : null}
              </p>
            ))}
            {teaching || textAllowed(pattern.mistake, taughtNow) ? (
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
        {!showRevealed ? (
          <Button className="flex-1" onClick={() => setRevealed(true)}>
            Show answer
          </Button>
        ) : null}
      </div>
      {showRevealed ? (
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
