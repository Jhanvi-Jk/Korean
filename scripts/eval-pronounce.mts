import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { scorePronunciation } from "../src/lib/hangul.ts";

const manifest = JSON.parse(readFileSync(new URL("./pronounce-eval.json", import.meta.url), "utf8")) as {
  voice: string;
  items: { id: string; target: string; wrongs: { id: string; text: string; kind: string }[] }[];
};
const base = process.env.EVAL_URL;
if (!base) {
  console.error("The /api/transcribe-eval route was removed so it cannot spend gateway credits. Set EVAL_URL only if you run that comparison somewhere else.");
  process.exit(1);
}
const dir = "/tmp/pronounce-eval";
const model = process.env.EVAL_MODEL ?? "gemini-3.8-flash";
const approaches = (process.env.EVAL_APPROACHES ?? "a,b,c").split(",");

interface Clip {
  itemId: string;
  clipId: string;
  target: string;
  said: string;
  kind: string;
  correct: boolean;
  file: string;
}

function syllables(text: string): string[] {
  return [...text].filter((char) => {
    const code = char.codePointAt(0) ?? 0;
    return code >= 0xac00 && code <= 0xd7a3;
  });
}

function clips(): Clip[] {
  mkdirSync(dir, { recursive: true });
  const rows: Clip[] = [];
  for (const item of manifest.items) {
    rows.push({ itemId: item.id, clipId: "correct", target: item.target, said: item.target, kind: "correct", correct: true, file: `${dir}/${item.id}-correct.mp3` });
    for (const wrong of item.wrongs) {
      rows.push({
        itemId: item.id,
        clipId: wrong.id,
        target: item.target,
        said: wrong.text,
        kind: wrong.kind,
        correct: false,
        file: `${dir}/${item.id}-${wrong.id}.mp3`,
      });
    }
  }
  for (const row of rows) {
    if (existsSync(row.file)) continue;
    const made = spawnSync("python3", ["-m", "edge_tts", "--voice", manifest.voice, "--text", row.said, "--write-media", row.file], { stdio: "inherit" });
    if (made.status !== 0) throw new Error(`TTS failed for ${row.said}`);
  }
  return rows;
}

function errorIndexes(target: string, said: string): number[] {
  const left = syllables(target);
  const right = syllables(said);
  const indexes: number[] = [];
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    if (left[i] !== right[i]) indexes.push(i);
  }
  return indexes;
}

async function callEval(clip: Clip, approach: string): Promise<{ ms: number; body: Record<string, unknown> }> {
  const started = Date.now();
  const params = new URLSearchParams({ approach, model, target: clip.target });
  const response = await fetch(`${base}?${params}`, {
    method: "POST",
    headers: { "content-type": "audio/mpeg" },
    body: readFileSync(clip.file),
  });
  const raw = await response.text();
  if (raw.trim().startsWith("<")) {
    throw new Error(`${base} is not deployed yet (HTTP ${response.status}).`);
  }
  const body = JSON.parse(raw) as Record<string, unknown>;
  if (!response.ok) throw new Error(`${approach} ${clip.clipId} HTTP ${response.status} ${JSON.stringify(body).slice(0, 240)}`);
  return { ms: Date.now() - started, body };
}

function marksFromBody(approach: string, target: string, body: Record<string, unknown>): ("exact" | "close" | "wrong")[] {
  if (approach === "b") {
    const scored = scorePronunciation(target, String(body.transcript ?? ""));
    return scored.syllables.map((syllable) => (syllable.mark === "correct" ? "exact" : syllable.mark === "close" ? "close" : "wrong"));
  }
  const rows = body.syllables as { match?: string }[] | undefined;
  const expected = syllables(target);
  return expected.map((_, index) => {
    const match = rows?.[index]?.match;
    return match === "exact" || match === "close" || match === "wrong" ? match : "wrong";
  });
}

const rows = clips();
const summary: { approach: string; recall: number; falseAlarms: number; meanMs: number; caught: number; errors: number; clean: number; correctClips: number }[] = [];

for (const approach of approaches) {
  let errors = 0;
  let caught = 0;
  let correctClips = 0;
  let clean = 0;
  let ms = 0;
  let n = 0;
  for (const clip of rows) {
    const result = await callEval(clip, approach);
    ms += result.ms;
    n += 1;
    const marks = marksFromBody(approach, clip.target, result.body);
    if (clip.correct) {
      correctClips += 1;
      if (marks.every((mark) => mark === "exact")) clean += 1;
    } else {
      for (const index of errorIndexes(clip.target, clip.said)) {
        errors += 1;
        if (marks[index] && marks[index] !== "exact") caught += 1;
      }
    }
    console.log(approach, clip.itemId, clip.clipId, result.ms, marks.join(","));
  }
  summary.push({
    approach,
    recall: errors ? caught / errors : 0,
    falseAlarms: correctClips ? (correctClips - clean) / correctClips : 0,
    meanMs: n ? Math.round(ms / n) : 0,
    caught,
    errors,
    clean,
    correctClips,
  });
}

console.log("SUMMARY");
console.log(JSON.stringify(summary, null, 2));
writeFileSync("/tmp/pronounce-eval-summary.json", JSON.stringify(summary, null, 2));
