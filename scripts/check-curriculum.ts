import assert from "node:assert/strict";
import { grammar, lessons, listenings, prompts, readings, vocab } from "../src/content/index.ts";
import { curriculumQueue } from "../src/lib/curriculum.ts";
import { freshState } from "../src/lib/persist.ts";
import { taughtSet, textAllowed } from "../src/lib/taught.ts";
import { promptUnlocked } from "../src/lib/unlock.ts";
import { buildRecallSequence } from "../src/lib/lesson.ts";

assert.ok(vocab.length >= 1500, `vocab ${vocab.length}`);
assert.ok(grammar.length >= 85 && grammar.length <= 100, `grammar ${grammar.length}`);
assert.ok(lessons.filter((lesson) => !lesson.id.startsWith("h-")).length >= 40);
assert.ok(readings.length >= 20);
assert.ok(listenings.length >= 15);
assert.ok(prompts.some((prompt) => prompt.task === "51"));
assert.ok(prompts.some((prompt) => prompt.task === "52"));
assert.ok(prompts.some((prompt) => prompt.task === "53"));
assert.ok(prompts.some((prompt) => prompt.task === "54"));

for (const passage of readings) {
  for (const paragraph of passage.paragraphs) {
    assert.ok(paragraph.en, `${passage.id} missing English`);
    assert.notEqual(paragraph.en, passage.title);
  }
}

const queue = curriculumQueue(freshState());
assert.equal(queue.some((item) => item.id.includes("h-")), false);
assert.equal(queue[0]?.id, "audio:a01");
assert.ok(queue.some((item) => item.id === "audio:a11"));
assert.ok(queue.some((item) => item.id === "reading:r11"));
assert.ok(queue.some((item) => item.id === "listening:l08"));
assert.equal(queue.some((item) => item.kind === "writing"), false, "locked writing stays out of a fresh queue");

const state = freshState();
for (const lesson of lessons.filter((item) => !item.id.startsWith("h-")).slice(0, 12)) {
  state.lessonStep[lesson.id] = buildRecallSequence(lesson.items.length).length;
  state.activities.push({
    id: `done-${lesson.id}`,
    at: "2026-12-04T10:00:00.000Z",
    day: "2026-12-04",
    kind: "audio",
    ref: lesson.id,
    correct: true,
    score: 1,
  });
}
const taught = taughtSet(state);
assert.ok(taught.vocabIds.length >= 40, `taught words ${taught.vocabIds.length}`);
const unlocked = prompts.filter((prompt) => promptUnlocked(prompt, state));
for (const prompt of unlocked) {
  assert.equal(textAllowed(prompt.model, taught), true, prompt.id);
}
assert.ok(grammar.some((item) => item.level >= 3));
assert.ok(vocab.some((item) => item.level === 4));

console.log(`curriculum ok · ${vocab.length} words · ${grammar.length} grammar · ${lessons.length} lesson rows`);
