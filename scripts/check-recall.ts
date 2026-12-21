import assert from "node:assert/strict";
import { clozeFrom, recallClozes, recallLines, scoreProduction } from "../src/lib/recall.ts";
import { localWriteFeedback } from "../src/lib/write-feedback.ts";
import { prompts } from "../src/content/index.ts";
import { freshState } from "../src/lib/persist.ts";
import { lessonById } from "../src/content/index.ts";
import { buildRecallSequence } from "../src/lib/lesson.ts";

const spaced = scoreProduction("저는 학생이에요.", "저는학생이에요");
assert.equal(spaced.ok, true);
const missed = scoreProduction("학교에 가요.", "학교 가요");
assert.equal(missed.ok, false);
assert.ok(missed.notes.some((note) => note.includes("에")));
const ending = scoreProduction("학교에 가요.", "학교에 갑니다.");
assert.equal(ending.ok, false);
assert.ok(ending.notes.length > 0);

const cloze = clozeFrom("학교에 가요.", "I go to school.");
assert.ok(cloze);
assert.equal(cloze?.answer, "에");
assert.equal(scoreProduction(cloze!.answer, "에").ok, true);
assert.equal(scoreProduction(cloze!.answer, "에서").ok, false);

const state = freshState();
const lesson = lessonById.get("a01");
assert.ok(lesson);
state.lessonStep.a01 = buildRecallSequence(lesson!.items.length).length;
state.activities.push({
  id: "done-a01",
  at: "2026-12-04T10:00:00.000Z",
  day: "2026-12-04",
  kind: "audio",
  ref: "a01",
  correct: true,
  score: 1,
});
const lines = recallLines(state, "a01");
assert.ok(lines.length > 0);
assert.equal(lines.some((line) => line.ko.includes("도서관")), false);
assert.ok(recallClozes(state, "a01").length > 0);

const prompt = prompts.find((item) => item.task === "54");
assert.ok(prompt);
const feedback = localWriteFeedback(prompt!, "짧다.");
assert.equal(feedback.lengthOk, false);
assert.ok(feedback.notes.length >= 3);

console.log("active recall ok");
