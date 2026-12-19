import { useEffect, useMemo, useState } from "react";
import { lessonLines, nextQueueItems } from "../lib/curriculum";
import { dueCount } from "../lib/queue";
import { taughtSet } from "../lib/taught";
import { loadVoices, pickVoices, speakText } from "../lib/speech";
import { useStore } from "../lib/store";
import { BackButton, Button, EmptyState } from "../components/ui";

type Step = { id: string; title: string; body: string; href?: string };

export function SessionScreen() {
  const { state } = useStore();
  const taught = taughtSet(state);
  const due = dueCount(state, undefined, new Set([...taught.vocabIds, ...taught.grammarIds]));
  const next = nextQueueItems(state, 1)[0];
  const lines = next ? lessonLines(next.id.split(":")[1] ?? "") : [];
  const steps = useMemo<Step[]>(() => {
    const list: Step[] = [];
    if (due > 0 || state.mistakes.some((mistake) => !mistake.resolved)) {
      list.push({
        id: "review",
        title: "Reviews",
        body: due > 0 ? `${due} cards are due. Clear those, and any open mistakes, before the new lesson.` : "Open mistakes are waiting. Answer them before the new lesson.",
        href: due > 0 ? "#/study/mix" : "#/mistakes",
      });
    }
    if (next) {
      list.push({ id: "lesson", title: next.title, body: next.detail, href: next.href });
      if (lines.length > 0) {
        list.push({ id: "listen", title: "Blind listening", body: "Listen once before you look at the Korean." });
        list.push({ id: "speak", title: "Say it", body: "Say the same lines out loud.", href: `#/speak?lesson=${next.id.split(":")[1]}` });
        list.push({ id: "quiz", title: "Pop quiz", body: "A short quiz on what this step just taught.", href: quizHref(next.kind, next.id.split(":")[1] ?? "") });
      }
    }
    return list;
  }, [due, lines.length, next, state.mistakes]);
  const [index, setIndex] = useState(0);
  const [heard, setHeard] = useState(false);
  const step = steps[index];

  useEffect(() => {
    if (!step || !next) return;
    const ref = next.id.split(":")[1];
    const finished = state.activities.some((activity) => activity.kind === next.kind && activity.ref === ref);
    if (step.id === "lesson" && finished) setIndex((value) => value + 1);
  }, [next, step]);

  if (!step) {
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <EmptyState title="Session done" body="Today's queue is clear, or this session's steps are finished. Anything still unfinished stays at the front tomorrow." action={<a className="font-bold text-pine" href="#/">Back to today</a>} />
      </div>
    );
  }

  return (
    <div className="pb-28">
      <BackButton onClick={() => history.back()} />
      <p className="text-xs font-bold text-muted">Today's session · {index + 1} / {steps.length}</p>
      <h1 className="mt-2 text-2xl font-bold">{step.title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
      {step.id === "listen" ? (
        <div className="mt-4 rounded-3xl border border-line bg-paper-2 p-4">
          <Button
            className="w-full"
            onClick={() => {
              void (async () => {
                const voices = pickVoices(await loadVoices());
                for (const line of lines) {
                  if (voices.korean) await speakText(line.ko, { lang: "ko-KR", rate: state.settings.speechRate, voice: voices.korean });
                }
                setHeard(true);
              })();
            }}
          >
            Play without the script
          </Button>
          {heard ? <p className="mt-3 text-sm text-muted">You heard {lines.length} lines. The script stays hidden until you ask.</p> : null}
        </div>
      ) : null}
      <div className="mt-4 flex flex-col gap-2">
        {step.href ? (
          <a href={step.href} className="block rounded-2xl bg-brand py-3 text-center font-bold text-on-brand">
            Open this step
          </a>
        ) : null}
        <Button variant="quiet" onClick={() => setIndex((value) => value + 1)}>
          Next step
        </Button>
      </div>
    </div>
  );
}

function quizHref(kind: string, ref: string): string {
  if (kind === "audio") return `#/quiz/audio/${ref}`;
  if (kind === "reading") return `#/quiz/read/${ref}`;
  if (kind === "listening") return `#/quiz/listen/${ref}`;
  return "#/quiz/plan/today";
}
