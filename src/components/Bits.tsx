import type { ReactNode } from "react";
import type { ChartSpec, GlossParagraph, Question } from "../types";
import { splitGloss } from "../lib/text";
import { Scene } from "./Scene";
import { cx } from "./ui";

export function ChartFigure({ chart }: { chart: ChartSpec }) {
  const max = Math.max(...chart.groups.map((group) => group.value), 1);
  return (
    <figure className="rounded-2xl bg-[#f7f1e6] p-3">
      <figcaption className="text-sm font-bold">{chart.title}</figcaption>
      <div className="mt-3 space-y-2">
        {chart.groups.map((group) => (
          <div key={group.label} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-2 text-sm">
            <span className="truncate">{group.label}</span>
            <div className="h-3 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-persimmon" style={{ width: `${(group.value / max) * 100}%` }} />
            </div>
            <span className="tabular font-bold">
              {group.value}
              {chart.unit}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{chart.note}</p>
    </figure>
  );
}

export function GlossText({
  paragraph,
  active,
  onPick,
}: {
  paragraph: GlossParagraph;
  active: string | null;
  onPick: (word: string, en: string) => void;
}) {
  const parts = splitGloss(paragraph.ko, paragraph.glosses);
  return (
    <p className="ko text-lg leading-relaxed">
      {parts.map((part, index) =>
        part.type === "gloss" ? (
          <button
            key={`${part.text}-${index}`}
            type="button"
            className={cx(
              "mx-0.5 underline decoration-dotted underline-offset-4",
              active === part.text ? "text-persimmon-deep" : "text-pine",
            )}
            onClick={() => onPick(part.text, part.en ?? "")}
          >
            {part.text}
          </button>
        ) : (
          <span key={`${part.text}-${index}`}>{part.text}</span>
        ),
      )}
    </p>
  );
}

export function QuestionBlock({
  question,
  selected,
  onSelect,
  revealed,
  examMode,
}: {
  question: Question;
  selected: number | null;
  onSelect: (index: number) => void;
  revealed: boolean;
  examMode: boolean;
}) {
  return (
    <div>
      <p className="text-xs font-bold text-muted">{question.format}</p>
      {!examMode || !question.stemKo ? <p className="mt-2 text-base font-bold leading-snug">{question.stem}</p> : null}
      {question.stemKo ? <p className="ko mt-1 text-base leading-snug">{question.stemKo}</p> : null}
      <div className={cx("mt-3 grid gap-2", question.scenes ? "grid-cols-2" : "grid-cols-1")}>
        {question.choices.map((choice, index) => {
          const picked = selected === index;
          const correct = revealed && index === question.answer;
          const wrong = revealed && picked && index !== question.answer;
          return (
            <button
              key={choice}
              type="button"
              disabled={revealed}
              onClick={() => onSelect(index)}
              className={cx(
                "min-h-14 rounded-2xl border px-3 py-2 text-left text-sm",
                correct && "border-pine bg-pine-soft",
                wrong && "border-danger bg-[#fde8ee]",
                !correct && !wrong && picked && "border-persimmon bg-seal",
                !picked && !correct && "border-line bg-paper-2",
              )}
            >
              {question.scenes?.[index] ? <Scene id={question.scenes[index] ?? ""} /> : null}
              <span className="mt-1 block font-bold">
                {index + 1}. {choice}
              </span>
            </button>
          );
        })}
      </div>
      {revealed ? <p className="mt-3 text-sm leading-relaxed text-muted">{question.why}</p> : null}
    </div>
  );
}

export function StickyBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-paper/95 backdrop-blur md:bottom-0 md:left-60">
      <div className="mx-auto w-full max-w-3xl px-4 py-3 md:px-8">{children}</div>
    </div>
  );
}
