import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "content");
const load = (name) => JSON.parse(readFileSync(join(root, name), "utf8"));

const vocab = load("vocab.json");
const grammar = load("grammar.json");
const lessons = load("lessons.json");
const hangulLessons = load("hangul.json");
const readings = load("readings.json");
const listenings = load("listenings.json");
const drills = load("drills.json");
const prompts = load("prompts.json");
const mocks = load("mocks.json");
const plan = load("plan.json");

const hangul = /[가-힣]/;
const errors = [];
const scenes = new Set([
  "umbrella",
  "soccer",
  "bowl",
  "bed",
  "books",
  "bus",
  "bike",
  "library",
  "pharmacy",
  "park",
  "cafe",
  "market",
  "train",
  "class",
  "music",
  "snow",
  "grocery",
  "phone",
]);

function unique(list, label) {
  const seen = new Set();
  for (const item of list) {
    if (!item.id) errors.push(`${label} missing id`);
    else if (seen.has(item.id)) errors.push(`duplicate id ${item.id}`);
    else seen.add(item.id);
  }
}

unique(vocab, "vocab");
unique(grammar, "grammar");
unique(lessons, "lesson");
unique(hangulLessons, "hangul");
for (const lesson of hangulLessons) {
  for (const item of lesson.items) {
    if (!hangul.test(item.ko) && !/[\u3131-\u318E]/.test(item.ko)) errors.push(`${item.id} needs a letter or syllable`);
  }
}
unique(readings, "reading");
unique(listenings, "listening");
unique(drills, "drill");
unique(prompts, "prompt");
unique(mocks, "mock");

if (vocab.length < 1500) errors.push(`vocab deck is ${vocab.length}, want at least 1500`);
if (grammar.length < 85 || grammar.length > 100) errors.push(`grammar deck is ${grammar.length}, want 85 to 100`);
for (const lesson of lessons) {
  if (!lesson.teaches?.vocabIds?.length) errors.push(`lesson ${lesson.id} missing taught metadata`);
}
for (const passage of readings) {
  if (!passage.teaches?.vocabIds) errors.push(`reading ${passage.id} missing taught metadata`);
  for (const paragraph of passage.paragraphs) {
    if (!paragraph.en || paragraph.en === passage.title) errors.push(`${passage.id} paragraph needs its own English meaning`);
  }
}
for (const set of listenings) {
  if (!set.teaches?.vocabIds) errors.push(`listening ${set.id} missing taught metadata`);
}

const grammarIds = new Set(grammar.map((item) => item.id));
for (const card of vocab) {
  if (!hangul.test(card.ko) || !hangul.test(card.ex)) errors.push(`vocab ${card.id} missing Hangul`);
  if (![1, 2, 3, 4].includes(card.level)) errors.push(`vocab ${card.id} bad level`);
}

for (const item of grammar) {
  if (!hangul.test(item.pattern) || item.examples.length < 2) errors.push(`grammar ${item.id} thin`);
}

for (const drill of drills) {
  if (!grammarIds.has(drill.grammarId)) errors.push(`drill ${drill.id} unknown grammar`);
  if (!drill.accept?.length) errors.push(`drill ${drill.id} needs accept`);
}

function checkQuestion(q, where) {
  if (!q || q.answer < 0 || q.answer >= q.choices.length) errors.push(`${where} bad answer`);
  if (!q.why) errors.push(`${where} missing why`);
  for (const scene of q.scenes ?? []) {
    if (!scenes.has(scene)) errors.push(`${where} unknown scene ${scene}`);
  }
}

for (const passage of readings) {
  for (const q of passage.questions) checkQuestion(q, q.id);
  if (passage.chart) {
    for (const group of passage.chart.groups) {
      if (!JSON.stringify(passage.paragraphs).includes(String(group.value))) {
        errors.push(`${passage.id} chart value ${group.value} missing from text`);
      }
    }
  }
}

for (const set of listenings) {
  for (const clip of set.clips) {
    for (const q of clip.questions) checkQuestion(q, q.id);
  }
}

for (const mock of mocks) {
  for (const clip of mock.clips ?? []) {
    for (const q of clip.questions) checkQuestion(q, q.id);
  }
  for (const passage of mock.passages ?? []) {
    for (const q of passage.questions) checkQuestion(q, q.id);
  }
  for (const id of mock.writingIds ?? []) {
    if (!prompts.some((prompt) => prompt.id === id)) errors.push(`mock missing prompt ${id}`);
  }
}

for (const prompt of prompts) {
  const count = [...prompt.model.replace(/\n/g, "")].length;
  if (count < prompt.targetMin || count > prompt.targetMax) {
    errors.push(`${prompt.id} model length ${count} outside ${prompt.targetMin}-${prompt.targetMax}`);
  }
  if (prompt.chart) {
    for (const group of prompt.chart.groups) {
      if (!prompt.model.includes(String(group.value))) errors.push(`${prompt.id} missing ${group.value}`);
    }
  }
}

for (const phase of plan.phases) {
  if (phase.templates.length !== 7) errors.push(`${phase.id} template must have 7 weekdays`);
  for (const theme of phase.themes) {
    for (const id of theme.grammarIds) {
      if (!grammarIds.has(id)) errors.push(`${phase.id} theme unknown grammar ${id}`);
    }
  }
}

const types = new Set();
for (const passage of readings) for (const q of passage.questions) types.add(q.type);
for (const set of listenings) for (const clip of set.clips) for (const q of clip.questions) types.add(q.type);
for (const need of ["picture", "notice", "main-idea", "inference", "blank", "order", "dialogue"]) {
  if (!types.has(need)) errors.push(`missing question type ${need}`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(
  [
    `vocab ${vocab.length}`,
    `grammar ${grammar.length}`,
    `lessons ${lessons.length}`,
    `readings ${readings.length}`,
    `listenings ${listenings.length}`,
    `drills ${drills.length}`,
    `prompts ${prompts.length}`,
    `mocks ${mocks.length}`,
  ].join(", "),
);
