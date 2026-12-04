import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { vocabRows } from "./data-vocab.mjs";
import { grammar } from "./data-grammar.mjs";
import { lessons } from "./data-audio.mjs";
import { readings, listenings } from "./data-passages.mjs";
import { drills, prompts, toolkit } from "./data-writing.mjs";
import { mocks } from "./data-mocks.mjs";
import { plan } from "./data-plan.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "content");
mkdirSync(root, { recursive: true });

const vocab = vocabRows.map((row, index) => {
  const [ko, rom, en, pos, level, topic, ex, exEn] = row;
  return {
    id: `v${String(index + 1).padStart(3, "0")}`,
    ko,
    rom,
    en,
    pos,
    level,
    topic,
    ex,
    exEn,
  };
});

const files = {
  "vocab.json": vocab,
  "grammar.json": grammar,
  "lessons.json": lessons,
  "readings.json": readings,
  "listenings.json": listenings,
  "drills.json": drills,
  "prompts.json": prompts,
  "toolkit.json": toolkit,
  "mocks.json": mocks,
  "plan.json": plan,
};

for (const [name, data] of Object.entries(files)) {
  writeFileSync(join(root, name), `${JSON.stringify(data, null, 2)}\n`);
}

console.log(`Wrote ${Object.keys(files).length} files, ${vocab.length} vocab cards.`);
