import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lessonById } from "../src/content/index.ts";
import { catchUpSlots, mockDone } from "../src/components/MockAgenda.tsx";
import { vocabIdForForm } from "../src/lib/conjugate.ts";
import { curriculumQueue, nextQueueItems, reviewReady } from "../src/lib/curriculum.ts";
import { buildRecallSequence } from "../src/lib/lesson.ts";
import { buildTaughtExam } from "../src/lib/mini-mock.ts";
import { placedMocks } from "../src/lib/mock-schedule.ts";
import { freshState, type Persisted } from "../src/lib/persist.ts";
import { buildDay } from "../src/lib/plan.ts";
import { seedsFor } from "../src/lib/quiz-source.ts";
import { speakItems } from "../src/lib/speak-queue.ts";
import { taughtSet } from "../src/lib/taught.ts";

assert.equal(vocabIdForForm("가요"), lessonWord("가다"));
assert.equal(vocabIdForForm("공부했어요"), lessonWord("공부하다"));
assert.ok(vocabIdForForm("만났어요"));

function lessonWord(ko: string): string {
  const id = vocabIdForForm(ko);
  if (!id) throw new Error(`no vocab for ${ko}`);
  return id;
}

function finish(ids: string[]): Persisted {
  const state = freshState();
  for (const id of ids) {
    const lesson = lessonById.get(id);
    if (!lesson) throw new Error(id);
    state.lessonStep[id] = buildRecallSequence(lesson.items.length).length;
    state.activities.push({
      id: `done-${id}`,
      at: "2026-12-04T10:00:00.000Z",
      day: "2026-12-04",
      kind: "audio",
      ref: id,
      correct: true,
      score: 1,
    });
  }
  return state;
}

const studied = finish(["a01", "a02", "a04"]);
const taught = taughtSet(studied);
assert.ok(taughtSet(finish(["a01"])).vocabIds.includes(lessonWord("보다")), "봐요 counts 보다 as taught");
assert.ok(taught.vocabIds.includes(lessonWord("가다")), "가요 counts 가다 as taught");
assert.ok(taught.grammarIds.includes("g-ayo"));

const later = finish(["a09"]);
const laterTaught = taughtSet(later);
assert.ok(laterTaught.grammarIds.includes("g-decide"), "기로 했어요");
assert.ok(laterTaught.grammarIds.includes("g-said"), "다고 했어요");
assert.ok(laterTaught.grammarIds.includes("g-since"), "시작한 지");

const reading = freshState();
reading.activities.push({
  id: "read-r01",
  at: "2026-12-04T10:00:00.000Z",
  day: "2026-12-04",
  kind: "reading",
  ref: "r01",
  correct: true,
  score: 1,
});
const readingSeeds = seedsFor("read", "r01", reading);
assert.ok(readingSeeds.length > 0);
assert.equal(readingSeeds.some((seed) => seed.en === "A text after school"), false);
assert.ok(readingSeeds.some((seed) => seed.en.includes("in front of the school")));

const passageSource = readFileSync(new URL("../src/screens/Passage.tsx", import.meta.url), "utf8");
assert.ok(passageSource.includes("Show script"));
assert.ok(passageSource.includes("showScript"));

const freshQueue = curriculumQueue(freshState());
assert.equal(freshQueue.some((item) => item.id.includes("h-")), false);
const audioIds = freshQueue.filter((item) => item.kind === "audio").map((item) => item.id);
assert.deepEqual(audioIds.slice(0, 10), ["audio:a01", "audio:a02", "audio:a03", "audio:a04", "audio:a05", "audio:a06", "audio:a07", "audio:a08", "audio:a09", "audio:a10"]);
assert.ok(audioIds.includes("audio:a11"));
assert.ok(audioIds.length > 10);
assert.equal(nextQueueItems(freshState(), 1)[0]?.id, "audio:a01");
const afterFirst = finish(["a01"]);
assert.equal(nextQueueItems(afterFirst, 1)[0]?.id, "reading:r01");
const skipped = finish(["a01", "a03"]);
assert.equal(curriculumQueue(skipped).find((item) => item.id === "audio:a02")?.done, false);
assert.ok(nextQueueItems(skipped, 4).some((item) => item.id === "audio:a02"));

const day = buildDay(new Date("2026-12-20T12:00:00"), freshState());
assert.equal(day.tasks.some((task) => task.ref?.startsWith("h-")), false);
assert.equal(day.tasks.some((task) => task.href.includes("/write/") && task.auto === "writing"), false);
assert.ok(day.tasks.some((task) => task.ref === "a01"));
assert.equal(reviewReady(freshState()), false);
assert.equal(day.tasks.some((task) => task.href.includes("/study/")), false, "Today must not open an empty review");
assert.equal(day.tasks[0]?.ref, "a01");
const studiedDay = buildDay(new Date("2026-12-20T12:00:00"), finish(["a01"]));
if (!reviewReady(finish(["a01"]))) {
  assert.equal(studiedDay.tasks.some((task) => task.href.includes("/study/")), false);
} else {
  assert.ok(studiedDay.tasks.some((task) => task.href.includes("/study/")));
}

const slots = placedMocks({});
const missed = slots.filter((slot) => slot.when < "2026-12-19");
assert.ok(missed.length >= 2);
const catchState = freshState();
assert.equal(catchUpSlots(catchState, "2026-12-19").length, missed.length);
const first = catchUpSlots(catchState, "2026-12-19")[0]!;
catchState.activities.push({
  id: "mock-1",
  at: "2026-12-19T10:00:00.000Z",
  day: "2026-12-19",
  kind: "mock",
  ref: first.id,
  score: 1,
  correct: true,
});
assert.equal(mockDone(catchState, first, first.when), true);
assert.equal(catchUpSlots(catchState, "2026-12-19").length, missed.length - 1);

const speak = speakItems(studied);
assert.equal(speak.some((item) => item.ko.includes("ㄱ") || item.source === "hangul"), false);
assert.ok(speak.some((item) => item.ko.includes("학생") || item.ko.includes("안녕")));

assert.equal(buildTaughtExam(studied), null);

console.log("queue and taught forms ok");
