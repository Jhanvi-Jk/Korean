import assert from "node:assert/strict";
import { lessonById, vocab } from "../src/content/index.ts";
import { buildRecallSequence } from "../src/lib/lesson.ts";
import { freshState, type Persisted } from "../src/lib/persist.ts";
import { buildQuiz } from "../src/lib/quiz.ts";
import { seedsFor } from "../src/lib/quiz-source.ts";
import { sessionIds } from "../src/lib/queue.ts";
import { speakItems } from "../src/lib/speak-queue.ts";
import { mergeProgress } from "../src/lib/sync-merge.ts";
import { quizKorean, stampTaught, taughtSet, tokenAllowed } from "../src/lib/taught.ts";

const banned = ["역에서", "잠시만", "추워요", "교실에", "국을", "집에", "도서관", "고기를", "바빠요"];

function finishLessons(ids: string[]): Persisted {
  const state = freshState();
  for (const id of ids) {
    const lesson = lessonById.get(id);
    if (!lesson) throw new Error(id);
    const steps = buildRecallSequence(lesson.items.length);
    state.lessonStep[id] = steps.length;
    state.activities.push({
      id: `done-${id}`,
      at: "2026-12-05T12:00:00.000Z",
      day: "2026-12-05",
      kind: "audio",
      ref: id,
      correct: true,
      score: 1,
    });
  }
  return state;
}

assert.equal(speakItems(freshState()).length, 0, "a new learner has no starter lines");
assert.equal(seedsFor("audio", "a01", freshState()).length, 0);
const freshPlan = seedsFor("plan", "2026-12-05", freshState());
assert.ok(freshPlan.every((seed) => !seed.ko.includes("학생")), "a new learner is not quizzed on sentence lessons");
assert.equal(freshPlan.some((seed) => banned.some((leak) => seed.ko.includes(leak))), false);

const state = finishLessons(["a01", "a02"]);
const taught = taughtSet(state);
assert.ok(taught.phrases.length >= 16, `phrases ${taught.phrases.length}`);
assert.ok(taught.vocabIds.includes("v001"), "저는 학생이에요 teaches 저");
assert.ok(!taught.vocabIds.includes("v002"), "나는 집에 가요 was never taught");
assert.equal(tokenAllowed("도서관", taught), false);
assert.equal(tokenAllowed("집에", taught), false);

const sources: [string, string][] = [
  ["audio", "a01"],
  ["audio", "a02"],
  ["study", "vocab"],
  ["study", "grammar"],
  ["study", "mix"],
  ["plan", "2026-12-05"],
];
let quizzes = 0;
for (const [source, ref] of sources) {
  for (let want = 5; want <= 10; want += 1) {
    const quiz = buildQuiz(seedsFor(source, ref, state), want);
    quizzes += 1;
    assert.ok(quiz.length === 0 || quiz.length >= 5, `${source} ${ref} length ${quiz.length}`);
    for (const item of quiz) {
      const blob = [item.prompt, item.promptKo, item.audioKo, item.why, ...item.choices].join("\n");
      for (const leak of banned) assert.equal(blob.includes(leak), false, `${leak} leaked in ${source}/${ref}: ${blob}`);
      for (const token of quizKorean(item)) {
        assert.equal(
          tokenAllowed(token, taught),
          true,
          `${token} is outside the taught set and the introduced particles. ${source}/${ref} ${item.kind} ${blob}`,
        );
      }
      assert.ok(item.choices.length >= 1 && item.choices.length <= 4);
      assert.ok(item.choices.length < 4 || new Set(item.choices).size === item.choices.length);
    }
  }
}
assert.ok(quizzes >= 24, `generated ${quizzes}`);
assert.equal(buildQuiz(seedsFor("audio", "a03", state)).length, 0, "lesson 3 was not taught");

const spoken = speakItems(state);
assert.ok(spoken.length > 0);
for (const item of spoken) {
  for (const leak of banned) assert.equal(item.ko.includes(leak), false, `${leak} in speak ${item.ko}`);
  for (const token of item.ko.split(/[^0-9가-힣]+/).filter((token) => /[가-힣]/.test(token))) {
    assert.equal(tokenAllowed(token, taught), true, `speak token ${token} from ${item.ko}`);
  }
}

const reviewIds = sessionIds({
  items: vocab,
  state,
  levels: [1, 2, 3, 4],
  newLimit: 20,
  allowIds: new Set(taught.vocabIds),
});
assert.ok(reviewIds.length > 0);
for (const id of reviewIds) assert.ok(taught.vocabIds.includes(id), id);
assert.equal(reviewIds.includes("v002"), false);

const phone = stampTaught(finishLessons(["a01"]));
const laptop = stampTaught(finishLessons(["a02"]));
const merged = mergeProgress(phone, laptop);
const mergedTaught = taughtSet(merged);
assert.ok(mergedTaught.phrases.some((phrase) => phrase.ref === "a01"));
assert.ok(mergedTaught.phrases.some((phrase) => phrase.ref === "a02"));
assert.ok(merged.taught.phrases.some((phrase) => phrase.ref === "a01"));
assert.ok(merged.taught.phrases.some((phrase) => phrase.ref === "a02"));
assert.ok(taughtSet(mergeProgress(finishLessons(["a01"]), finishLessons(["a02"]))).phrases.length >= 16);

const tiny = buildQuiz(
  [
    { ko: "안녕하세요.", en: "Hello.", skill: "listening" },
    { ko: "감사합니다.", en: "Thank you.", skill: "listening" },
  ],
  5,
);
assert.ok(tiny.some((item) => item.choices.length < 4), "a small taught pool uses fewer options");
for (const item of tiny) {
  for (const leak of banned) assert.equal([item.promptKo, item.audioKo, ...item.choices].join(" ").includes(leak), false);
}

console.log(
  `taught set ok · ${taught.vocabIds.length} words · ${taught.grammarIds.length} patterns · ${taught.attachments.length} particles/endings · ${quizzes} quizzes`,
);
