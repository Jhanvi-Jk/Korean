import { useState } from "react";
import { localISO, uid } from "../lib/dates";
import { openMistakes } from "../lib/progress";
import { nextQueueItems, reviewReady } from "../lib/curriculum";
import { dueCount } from "../lib/queue";
import { taughtSet, textAllowed } from "../lib/taught";
import { useStore } from "../lib/store";
import { QuestionBlock, StickyBar } from "../components/Bits";
import { Button, EmptyState, PageIntro } from "../components/ui";
import type { Question } from "../types";

export function ReviewHome() {
  const { state } = useStore();
  const taught = taughtSet(state);
  const due = dueCount(state, undefined, new Set([...taught.vocabIds, ...taught.grammarIds]));
  const ready = reviewReady(state);
  const next = nextQueueItems(state, 1)[0];
  const mistakes = openMistakes(state).filter((item) => mistakeAllowed(item, taughtSet(state)));
  return (
    <div>
      <PageIntro
        kicker="복습"
        title="What is due"
        body="Cards use SM-2. A miss comes back in about ten minutes. A good recall waits a day, then about six. Missed test questions stay here until you get them right twice."
      />
      <div className="space-y-2">
        {ready ? (
          <a href="#/study/mix" className="block rounded-3xl bg-brand px-4 py-4 text-on-brand">
            <span className="block text-lg font-bold">Review due cards</span>
            <span className="text-sm text-on-brand/90">{due === 0 ? "Taught cards are ready to practice." : `${due} due now`}</span>
          </a>
        ) : (
          <div className="rounded-3xl border border-line bg-paper-2 px-4 py-4">
            <p className="text-lg font-bold">No taught cards to review yet</p>
            <p className="mt-1 text-sm text-muted">
              {taught.vocabIds.length + taught.grammarIds.length === 0
                ? "Finish the next lesson first. Reviews only use words that lesson teaches."
                : "Those cards are not due. Practice them early, or continue the lesson queue."}
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {taught.vocabIds.length + taught.grammarIds.length > 0 ? (
                <a href="#/study/mix?early=1" className="font-bold text-pine">Practice taught cards early</a>
              ) : null}
              {next ? <a href={next.href} className="font-bold text-pine">Open {next.detail}</a> : null}
            </div>
          </div>
        )}
        <a href="#/mistakes" className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
          <span className="block text-lg font-bold">Mistake log</span>
          <span className="text-sm text-muted">{mistakes.length === 0 ? "Empty. A wrong answer will land here." : `${mistakes.length} still open`}</span>
        </a>
      </div>
    </div>
  );
}

function mistakeAllowed(item: { prompt: string; stemKo?: string; why: string; choices: string[] }, taught: ReturnType<typeof taughtSet>): boolean {
  return textAllowed([item.prompt, item.stemKo ?? "", item.why, ...item.choices].join("\n"), taught);
}

export function MistakeRun() {
  const { state, update } = useStore();
  const items = openMistakes(state).filter((item) => mistakeAllowed(item, taughtSet(state)));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const mistake = items[index];
  if (!mistake) {
    return (
      <div>
        <PageIntro title="Mistake log" />
        <EmptyState title="Nothing waiting" body="Wrong reading and listening answers are stored on this phone until you answer them correctly twice." />
      </div>
    );
  }
  const question: Question = {
    id: mistake.id,
    type: "detail",
    format: mistake.source,
    stem: mistake.prompt,
    stemKo: mistake.stemKo,
    choices: mistake.choices,
    scenes: mistake.scenes,
    answer: mistake.answer,
    why: mistake.why,
  };
  return (
    <div className="pb-28">
      <p className="text-xs font-bold text-muted">
        {index + 1} / {items.length} · missed {mistake.lapses} · right in a row {mistake.hits}
      </p>
      <div className="mt-3">
        <QuestionBlock
          question={question}
          selected={picked}
          revealed={revealed}
          examMode={false}
          onSelect={(choice) => setPicked(choice)}
        />
      </div>
      <StickyBar>
        {!revealed ? (
          <Button
            className="w-full"
            disabled={picked == null}
            onClick={() => {
              const correct = picked === mistake.answer;
              update((prev) => ({
                ...prev,
                mistakes: prev.mistakes.map((item) => {
                  if (item.id !== mistake.id) return item;
                  const hits = correct ? item.hits + 1 : 0;
                  return {
                    ...item,
                    at: new Date().toISOString(),
                    hits,
                    lapses: correct ? item.lapses : item.lapses + 1,
                    resolved: hits >= 2,
                    chosen: picked ?? item.chosen,
                  };
                }),
                activities: [
                  ...prev.activities,
                  { id: uid(), at: new Date().toISOString(), day: localISO(), kind: "mistake", ref: mistake.id, correct },
                ],
              }));
              setRevealed(true);
            }}
          >
            Check
          </Button>
        ) : (
          <Button
            className="w-full"
            onClick={() => {
              setPicked(null);
              setRevealed(false);
              setIndex((value) => value + 1);
            }}
          >
            Next
          </Button>
        )}
      </StickyBar>
    </div>
  );
}
