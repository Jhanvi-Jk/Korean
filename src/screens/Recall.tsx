import { useMemo, useState } from "react";
import { recallClozes, recallLines, scoreProduction } from "../lib/recall";
import { loadVoices, pickVoices, speakText } from "../lib/speech";
import { useStore } from "../lib/store";
import { BackButton, Button, EmptyState } from "../components/ui";

type Mode = "translate" | "dictation" | "cloze";

export function RecallScreen({ source, refId }: { source: string; refId: string }) {
  const { state } = useStore();
  const ref = source === "lesson" || source === "audio" || source === "read" || source === "listen" ? refId : undefined;
  const lines = useMemo(() => recallLines(state, ref), [state, ref]);
  const clozes = useMemo(() => recallClozes(state, ref), [state, ref]);
  const [mode, setMode] = useState<Mode>("translate");
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [checked, setChecked] = useState(false);
  const [heard, setHeard] = useState(false);

  const line = lines[index];
  const cloze = clozes[index % Math.max(clozes.length, 1)];
  const expected = mode === "cloze" ? cloze?.answer ?? "" : line?.ko ?? "";
  const score = checked ? scoreProduction(expected, typed) : null;

  if (lines.length === 0) {
    return (
      <div>
        <BackButton onClick={() => history.back()} />
        <EmptyState title="Nothing to produce yet" body="Typed recall only uses lines from lessons you have already finished." action={<a className="font-bold text-pine" href="#/learn">Back to learn</a>} />
      </div>
    );
  }

  function next() {
    setIndex((value) => value + 1);
    setTyped("");
    setChecked(false);
    setHeard(false);
  }

  return (
    <div className="pb-28">
      <BackButton onClick={() => history.back()} />
      <p className="text-xs font-bold text-muted">Active recall · {Math.min(index + 1, lines.length)} / {lines.length}</p>
      <div className="mt-3 flex gap-2">
        {(["translate", "dictation", "cloze"] as Mode[]).map((item) => (
          <button
            key={item}
            type="button"
            className={`rounded-full px-3 py-2 text-sm font-bold ${mode === item ? "bg-brand text-on-brand" : "bg-paper-2"}`}
            onClick={() => {
              setMode(item);
              setTyped("");
              setChecked(false);
              setHeard(false);
            }}
          >
            {item === "translate" ? "Translate" : item === "dictation" ? "Dictation" : "Cloze"}
          </button>
        ))}
      </div>
      <article className="mt-4 rounded-3xl border border-line bg-paper-2 p-4">
        {mode === "translate" && line ? (
          <>
            <p className="text-sm text-muted">Write this in Korean.</p>
            <h1 className="mt-2 text-2xl font-bold">{line.en}</h1>
          </>
        ) : null}
        {mode === "dictation" && line ? (
          <>
            <p className="text-sm text-muted">Listen, then type the Korean. The script stays hidden until you check.</p>
            <Button
              className="mt-3 w-full"
              onClick={() => {
                void (async () => {
                  const voices = pickVoices(await loadVoices());
                  await speakText(line.ko, { lang: "ko-KR", rate: state.settings.speechRate, voice: voices.korean });
                  setHeard(true);
                })();
              }}
            >
              {heard ? "Play again" : "Play"}
            </Button>
          </>
        ) : null}
        {mode === "cloze" && cloze ? (
          <>
            <p className="text-sm text-muted">{cloze.kind === "particle" ? "Type the missing particle." : "Type the missing ending."}</p>
            <h1 className="ko mt-2 text-2xl font-bold">{cloze.prompt}</h1>
            <p className="mt-2 text-sm text-muted">{cloze.en}</p>
          </>
        ) : null}
        <input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="ko mt-4 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-lg"
          placeholder="한국어로 쓰세요"
          autoCapitalize="off"
          autoCorrect="off"
        />
        {score ? (
          <div className={`mt-3 rounded-2xl px-3 py-3 text-sm ${score.ok ? "bg-pine-soft text-pine" : "bg-gold-soft text-gold"}`}>
            <p className="font-bold">{score.ok ? "맞아요." : "Not yet."}</p>
            {!score.ok ? <p className="ko mt-1">Answer: {mode === "cloze" ? cloze?.full : line?.ko}</p> : null}
            {score.notes.map((note) => (
              <p key={note} className="mt-1">{note}</p>
            ))}
          </div>
        ) : null}
      </article>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="quiet" onClick={() => setChecked(true)} disabled={!typed.trim()}>
          Check
        </Button>
        <Button onClick={next} disabled={!checked}>
          Next
        </Button>
      </div>
    </div>
  );
}
