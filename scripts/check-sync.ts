import assert from "node:assert/strict";
import { freshState, type Persisted } from "../src/lib/persist.ts";
import { mergeProgress } from "../src/lib/sync-merge.ts";
import { newCard, reviewCard } from "../src/lib/srs.ts";

function withCards(base: Persisted, cards: Persisted["cards"], settingsAt?: string): Persisted {
  return settingsAt === undefined ? { ...base, cards } : { ...base, cards, settingsAt };
}

const phone = freshState();
const laptop = freshState();

const early = new Date("2026-12-04T10:00:00.000Z");
const later = new Date("2026-12-05T10:00:00.000Z");
const phoneCard = reviewCard(newCard("v001", "vocab", early), "good", early);
const laptopCard = reviewCard(newCard("v001", "vocab", later), "easy", later);
phoneCard.last = early.toISOString();
laptopCard.last = later.toISOString();

const merged = mergeProgress(
  withCards(phone, { v001: phoneCard, v002: reviewCard(newCard("v002", "vocab", early), "good", early) }, "2026-12-04T00:00:00.000Z"),
  withCards(
    {
      ...laptop,
      settings: { ...laptop.settings, name: "Mina" },
      settingsAt: "2026-12-05T00:00:00.000Z",
      mistakes: [
        {
          id: "m2",
          at: "2026-12-05T12:00:00.000Z",
          source: "r01",
          skill: "reading",
          level: 1,
          prompt: "Where?",
          choices: ["A", "B"],
          answer: 1,
          chosen: 0,
          why: "front",
          lapses: 1,
          hits: 0,
          resolved: false,
        },
      ],
      checks: { "2026-12-05:vocab": true },
      activities: [
        { id: "a2", at: "2026-12-05T12:00:00.000Z", day: "2026-12-05", kind: "vocab", ref: "v001", correct: true },
      ],
      writings: {
        w54a: {
          id: "w54a",
          promptId: "w54a",
          text: "laptop essay",
          updated: "2026-12-05T08:00:00.000Z",
          ticks: [true],
          submitted: false,
        },
      },
      lessonStep: { a01: 4 },
    },
    { v001: laptopCard },
  ),
);

assert.equal(merged.cards.v001?.interval, laptopCard.interval, "newer card review wins");
assert.ok(merged.cards.v002, "card that exists on only one device is kept");
assert.equal(merged.settings.name, "Mina", "newer settings win");
assert.equal(merged.mistakes.length, 1);
assert.equal(merged.checks["2026-12-05:vocab"], true);
assert.equal(merged.activities.some((activity) => activity.id === "a2"), true);
assert.equal(merged.writings.w54a?.text, "laptop essay");
assert.equal(merged.lessonStep.a01, 4);

const again = mergeProgress(
  {
    ...phone,
    mistakes: [
      {
        id: "shared",
        at: "2026-12-04T01:00:00.000Z",
        source: "l01",
        skill: "listening",
        level: 1,
        prompt: "Picture",
        choices: ["umbrella"],
        answer: 0,
        chosen: 1,
        why: "rain",
        lapses: 1,
        hits: 0,
        resolved: false,
      },
    ],
    checks: { "2026-12-04:reading": true },
  },
  {
    ...laptop,
    mistakes: [
      {
        id: "shared",
        at: "2026-12-06T01:00:00.000Z",
        source: "l01",
        skill: "listening",
        level: 1,
        prompt: "Picture",
        choices: ["umbrella"],
        answer: 0,
        chosen: 0,
        why: "rain",
        lapses: 1,
        hits: 2,
        resolved: true,
      },
      {
        id: "only-laptop",
        at: "2026-12-06T02:00:00.000Z",
        source: "r02",
        skill: "reading",
        level: 1,
        prompt: "Lunch",
        choices: ["fish"],
        answer: 0,
        chosen: 1,
        why: "Tuesday",
        lapses: 1,
        hits: 0,
        resolved: false,
      },
    ],
    checks: { "2026-12-04:reading": false, "2026-12-06:audio": true },
  },
);

assert.equal(again.mistakes.length, 2, "mistake log is a union");
assert.equal(again.mistakes.find((mistake) => mistake.id === "shared")?.resolved, true, "later mistake update wins");
assert.equal(again.checks["2026-12-04:reading"], true, "a completed task stays completed");
assert.equal(again.checks["2026-12-06:audio"], true);

const stable = mergeProgress(again, again);
assert.equal(JSON.stringify(stable), JSON.stringify(again), "merging a copy with itself changes nothing");

console.log("sync merge ok");
