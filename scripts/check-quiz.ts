import assert from "node:assert/strict";
import { freshState } from "../src/lib/persist.ts";
import { mergeProgress } from "../src/lib/sync-merge.ts";
import { buildQuiz, quizScore } from "../src/lib/quiz.ts";
import { dayAfter, placedMocks, scheduledMocks } from "../src/lib/mock-schedule.ts";

const seeds = [
  { ko: "만나서 반가워요", en: "Nice to meet you.", skill: "listening" as const },
  { ko: "저는 학생이에요", en: "I am a student.", skill: "vocab" as const, vocabId: "v001" },
  { ko: "도서관에 가요", en: "I go to the library.", skill: "reading" as const },
  { ko: "내일 만나요", en: "See you tomorrow.", skill: "grammar" as const, grammarId: "g001" },
  { ko: "버스를 기다려요", en: "I wait for the bus.", skill: "listening" as const },
  { ko: "국을 먹어요", en: "I eat soup.", skill: "vocab" as const },
];
const quiz = buildQuiz(seeds);
assert.ok(quiz.length >= 5 && quiz.length <= 10, `quiz length ${quiz.length}`);
const kinds = new Set(quiz.map((item) => item.kind));
assert.ok(kinds.has("meaning") || kinds.has("listening"));
assert.ok(kinds.has("blank") || kinds.has("order"));
for (const item of quiz) {
  assert.ok(item.answer >= 0 && item.answer < item.choices.length);
  assert.equal(new Set(item.choices).size, item.choices.length);
  if (item.kind === "blank") assert.ok(item.promptKo?.includes("____"));
  if (item.kind === "listening") assert.ok(item.audioKo);
}
const perfect = quizScore(quiz, quiz.map((item) => item.answer));
assert.equal(perfect.correct, quiz.length);
assert.equal(perfect.misses.length, 0);

const phone = freshState();
const laptop = freshState();
phone.quizzes = [
  { id: "q1", at: "2026-12-04T10:00:00.000Z", source: "audio", ref: "a01", title: "Hello", correct: 4, total: 6, items: [{ skill: "listening", correct: false }] },
];
laptop.quizzes = [
  { id: "q2", at: "2026-12-05T10:00:00.000Z", source: "read", ref: "r01", title: "Note", correct: 5, total: 6, items: [{ skill: "reading", correct: true }] },
];
laptop.mockMoves = { "full:2026-12-06": { to: "2026-12-07", at: "2026-12-06T12:00:00.000Z" } };
const merged = mergeProgress(phone, laptop);
assert.equal(merged.quizzes.length, 2);
assert.equal(merged.mockMoves["full:2026-12-06"]?.to, "2026-12-07");

const slots = scheduledMocks();
const sunday = slots.find((slot) => slot.date === "2026-12-06" && slot.kind === "full");
assert.ok(sunday);
assert.equal(sunday.paper, "I");
assert.equal(sunday.start, "09:00");
assert.equal(sunday.minutes, 100);
const march = slots.find((slot) => slot.date === "2027-03-07" && slot.kind === "full");
assert.ok(march);
assert.equal(march.paper, "II");
assert.equal(march.minutes, 180);
const thursday = slots.filter((slot) => slot.kind === "section");
assert.ok(thursday.some((slot) => slot.date === "2026-12-10"));
assert.equal(slots.filter((slot) => slot.date === "2027-07-11").length, 0);
const juneWednesday = slots.find((slot) => slot.id.startsWith("full-extra:") && slot.date >= "2027-06-01");
assert.ok(juneWednesday);
assert.equal(juneWednesday.start, "09:00");
const moved = placedMocks({ "full:2026-12-06": { to: "2026-12-07", at: "2026-12-06T12:00:00.000Z" } });
assert.equal(moved.find((slot) => slot.id === "full:2026-12-06")?.when, "2026-12-07");
assert.equal(dayAfter("2027-07-10"), null);
assert.equal(dayAfter("2026-12-06"), "2026-12-07");

console.log("quiz and mock schedule ok");
