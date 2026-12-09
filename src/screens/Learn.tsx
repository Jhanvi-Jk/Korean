import { useMemo, useState } from "react";
import { grammar, grammarById, lessons, listenings, readings, vocab } from "../content";
import { dueCount } from "../lib/queue";
import { taughtSet } from "../lib/taught";
import { useStore } from "../lib/store";
import { loadVoices, pickVoices, speakText } from "../lib/speech";
import { BackButton, Card, Chip, PageIntro, levelTone } from "../components/ui";

export function LearnHome() {
  const { state } = useStore();
  const taught = taughtSet(state);
  const due = dueCount(state, undefined, new Set([...taught.vocabIds, ...taught.grammarIds]));
  const items = [
    { href: "#/vocab", title: "Words", detail: `${vocab.length} in the deck`, meta: `${due} due` },
    { href: "#/grammar", title: "Grammar", detail: `${grammar.length} patterns`, meta: "Level 1 to 4" },
    { href: "#/audio", title: "Audio lessons", detail: "English, pause, Korean", meta: `${lessons.length} lessons` },
    { href: "#/read", title: "Reading", detail: "Notices, blanks, order, essays", meta: `${readings.length} texts` },
    { href: "#/listen", title: "Listening", detail: "Pictures, places, talks", meta: `${listenings.length} sets` },
    { href: "#/speak", title: "Speak", detail: "Say a line and get it checked", meta: "Chrome listens" },
    { href: "#/write", title: "Write", detail: "Sentence drills and Q51–Q54", meta: "Per unit" },
  ];
  return (
    <div>
      <PageIntro kicker="학습" title="Learn" body="Every shelf here follows the syllabus. Items from units you have not reached are locked." />
      <a href="#/syllabus" className="mb-3 block rounded-2xl border border-brand bg-sky-soft px-4 py-3 text-sm font-bold text-brand">
        Not sure where to start? Open your course →
      </a>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <a key={item.href} href={item.href} className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
            <span className="flex items-center justify-between">
              <span className="text-lg font-bold">{item.title}</span>
              <span className="text-xs font-bold text-pine">{item.meta}</span>
            </span>
            <span className="mt-1 block text-sm text-muted">{item.detail}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

export function VocabList() {
  const [q, setQ] = useState("");
  const [level, setLevel] = useState<number | 0>(0);
  const [open, setOpen] = useState<string | null>(null);
  const { state } = useStore();
  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return vocab.filter((item) => {
      if (level && item.level !== level) return false;
      if (!query) return true;
      return item.ko.includes(q.trim()) || item.en.toLowerCase().includes(query) || item.rom.includes(query);
    });
  }, [q, level]);
  const current = open ? vocab.find((item) => item.id === open) : null;
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <PageIntro title="Words" body="Search Hangul, romanization, or English. Today's session still follows the plan." />
      <a href="#/study/vocab" className="mb-3 block rounded-2xl bg-brand px-4 py-3 text-center font-bold text-on-brand">
        Study today's queue
      </a>
      <input
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder="학교, school, hakgyo"
        className="mb-2 w-full rounded-2xl border border-line bg-paper-2 px-3 py-3"
      />
      <div className="mb-3 flex gap-2">
        {[0, 1, 2, 3, 4].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setLevel(item)}
            className={`min-h-10 rounded-full px-3 text-sm font-bold ${level === item ? "bg-brand text-on-brand" : "bg-paper-2"}`}
          >
            {item === 0 ? "All" : `L${item}`}
          </button>
        ))}
      </div>
      <p className="mb-2 text-xs text-muted">{rows.length} shown</p>
      <div className="grid gap-2 md:grid-cols-2">
        {rows.slice(0, 80).map((item) => (
          <button key={item.id} type="button" onClick={() => setOpen(item.id)} className="block w-full rounded-2xl border border-line bg-paper-2 px-3 py-3 text-left">
            <span className="flex items-center justify-between gap-2">
              <span className="ko text-lg font-bold">{item.ko}</span>
              <Chip className={levelTone(item.level)}>L{item.level}</Chip>
            </span>
            <span className="text-sm text-muted">{item.en}</span>
            {state.cards[item.id] ? <span className="mt-1 block text-xs text-pine">In the deck · {state.cards[item.id]?.interval ?? 0}d</span> : null}
          </button>
        ))}
      </div>
      {rows.length > 80 ? <p className="mt-3 text-sm text-muted">Showing 80. Search to narrow.</p> : null}
      {current ? (
        <Card className="mt-4">
          <p className="ko text-2xl font-bold">{current.ko}</p>
          <p className="text-sm text-muted">{current.rom}</p>
          <p className="mt-2 font-bold">{current.en}</p>
          <p className="ko mt-2">{current.ex}</p>
          <p className="text-sm text-muted">{current.exEn}</p>
          <button type="button" className="mt-3 font-bold text-brand" onClick={() => setOpen(null)}>
            Close
          </button>
        </Card>
      ) : null}
    </div>
  );
}

export function GrammarList() {
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <PageIntro title="Grammar" body="Read the pattern, then drill it as a card. Formation rules are the part TOPIK blanks test." />
      <a href="#/study/grammar" className="mb-3 block rounded-2xl bg-brand px-4 py-3 text-center font-bold text-on-brand">
        Practice today's patterns
      </a>
      <div className="space-y-2">
        {grammar.map((item) => (
          <a key={item.id} href={`#/grammar/${item.id}`} className="block rounded-2xl border border-line bg-paper-2 px-3 py-3">
            <span className="flex items-center justify-between gap-2">
              <span className="ko font-bold">{item.pattern}</span>
              <Chip className={levelTone(item.level)}>L{item.level}</Chip>
            </span>
            <span className="text-sm text-muted">{item.name}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

export function GrammarDetail({ id }: { id: string }) {
  const item = grammarById.get(id);
  const { state } = useStore();
  if (!item) return <p>That pattern is not in the deck.</p>;
  return (
    <div>
      <BackButton onClick={() => history.back()} />
      <Chip className={levelTone(item.level)}>Level {item.level}</Chip>
      <h1 className="ko mt-2 text-3xl font-bold">{item.pattern}</h1>
      <p className="text-muted">{item.name}</p>
      <p className="mt-3 leading-relaxed">{item.meaning}</p>
      <p className="ko mt-3 rounded-2xl bg-[#f7f1e6] p-3">{item.formation}</p>
      <div className="mt-3 space-y-3">
        {item.examples.map((example) => (
          <button
            key={example.ko}
            type="button"
            className="block w-full rounded-2xl border border-line bg-paper-2 p-3 text-left"
            onClick={() => {
              void loadVoices().then((voices) => {
                const picked = pickVoices(voices);
                void speakText(example.ko, { lang: "ko-KR", rate: state.settings.speechRate, voice: picked.korean });
              });
            }}
          >
            <span className="ko text-lg font-bold">{example.ko}</span>
            <span className="mt-1 block text-sm text-muted">{example.en}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 rounded-2xl bg-gold-soft p-3 text-sm text-gold">{item.mistake}</p>
    </div>
  );
}
