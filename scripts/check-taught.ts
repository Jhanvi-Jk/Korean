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
import { newCard } from "../src/lib/srs.ts";
import { paperUnlocked, syllabusStatus, unitById, units, unitTaughtIds } from "../src/lib/syllabus.ts";
import { personalDay } from "../src/lib/today.ts";
import { unitSeeds } from "../src/lib/quiz-source.ts";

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
assert.equal(seedsFor("plan", "2026-12-05", freshState()).length, 0);

const state = finishLessons(["a01", "a02"]);
let taught = taughtSet(state);
assert.ok(taught.phrases.length >= 16, `phrases ${taught.phrases.length}`);
// Words are taught by the unit's learn step, not guessed from lesson text.
assert.equal(taught.vocabIds.length, 0, "finishing an audio lesson alone teaches no flashcard words");
for (const id of unitById.get("u01")!.vocabIds) state.cards[id] = newCard(id, "vocab");
for (const id of unitById.get("u01")!.grammarIds) state.cards[id] = newCard(id, "grammar");
const learned = taughtSet(state);
assert.ok(learned.vocabIds.includes("v001"), "unit 1 words step teaches 저");
for (const id of learned.vocabIds) assert.ok(unitById.get("u01")!.vocabIds.includes(id), `${id} is not a unit 1 word`);
assert.equal(tokenAllowed("도서관", taught), false, "도서관 allowed");
assert.equal(tokenAllowed("집에", taught), false, "집에 allowed");

taught = taughtSet(state);
assert.equal(tokenAllowed("도서관", taught), false, "도서관 allowed");
const sources: [string, string][] = [
  ["practice", "all"],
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

// ---- Syllabus gating ----
{
  const fresh = freshState();
  const statuses = syllabusStatus(fresh);
  assert.equal(statuses[0]!.state, "current");
  assert.ok(statuses.slice(1).every((status) => status.state === "locked"));
  assert.equal(paperUnlocked(statuses, "I"), false);
  assert.equal(taughtSet(fresh).vocabIds.length, 0);

  // Every word, pattern, lesson, reading, and listening belongs to exactly one unit.
  const owners = new Map<string, number>();
  for (const unit of units) for (const id of [...unit.vocabIds, ...unit.grammarIds]) owners.set(id, (owners.get(id) ?? 0) + 1);
  assert.equal(owners.size, vocab.length + 52);
  assert.ok([...owners.values()].every((count) => count === 1));

  // The daily plan never links to a locked unit's lesson.
  const locked = new Set(statuses.filter((status) => status.state === "locked").map((status) => status.unit));
  const lockedHrefs = new Set(
    [...locked].flatMap((unit) => [
      unit.audioId && `#/audio/${unit.audioId}`,
      unit.readingId && `#/read/${unit.readingId}`,
      unit.listeningId && `#/listen/${unit.listeningId}`,
      ...unit.drillIds.map((id) => `#/write/${id}`),
      ...unit.writingIds.map((id) => `#/write/${id}`),
    ]).filter(Boolean),
  );
  for (const day of ["2026-12-04", "2026-12-20", "2027-02-10", "2027-04-02", "2027-06-13"]) {
    for (const task of personalDay(day, fresh).tasks) {
      assert.equal(lockedHrefs.has(task.href), false, `${day} links to locked ${task.href}`);
      assert.ok(!task.href.startsWith("#/mock/") && !task.href.startsWith("#/exam/"), `${day} offers a locked paper ${task.href}`);
    }
  }

  // A failed unit test teaches nothing. A pass at 80% teaches the whole unit.
  const attempt = (correct: number) => ({ id: `t${correct}`, at: "2026-12-06T10:00:00Z", source: "unit", ref: "u03", title: "", correct, total: 20, items: [] });
  const failed = { ...freshState(), quizzes: [attempt(15)] };
  assert.equal(unitTaughtIds(syllabusStatus(failed)).vocabIds.length, 0);
  assert.equal(taughtSet(failed).vocabIds.length, 0);
  const passed = { ...freshState(), quizzes: [attempt(16)] };
  const passedStatus = syllabusStatus(passed);
  assert.equal(passedStatus.find((status) => status.unit.id === "u03")!.state, "done");
  assert.equal(passedStatus[0]!.state, "current", "testing out of unit 3 leaves unit 1 current");
  assert.deepEqual(new Set(taughtSet(passed).vocabIds), new Set(unitById.get("u03")!.vocabIds));
  assert.ok(buildQuiz(unitSeeds("u03"), 16, 16).length >= 12, "a unit test has enough questions");
}

console.log(
  `taught set ok · ${taught.vocabIds.length} words · ${taught.grammarIds.length} patterns · ${taught.attachments.length} particles/endings · ${quizzes} quizzes`,
);
