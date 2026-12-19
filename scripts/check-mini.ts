import assert from "node:assert/strict";
import { drills, lessonById, prompts, sampleExams, toolkit } from "../src/content/index.ts";
import { buildRecallSequence } from "../src/lib/lesson.ts";
import { buildMiniSection, coverageOf, examIsTaught, TOPIK_I_PATTERNS, TOPIK_I_SENTENCES, TOPIK_I_WORDS } from "../src/lib/mini-mock.ts";
import { freshState, type Persisted } from "../src/lib/persist.ts";
import { buildQuiz } from "../src/lib/quiz.ts";
import { seedsFor } from "../src/lib/quiz-source.ts";
import { speakItems } from "../src/lib/speak-queue.ts";
import { koreanTokens, quizKorean, taughtSet, textAllowed, tokenAllowed } from "../src/lib/taught.ts";

const banned = ["안녕하세요", "학생이에요", "도서관", "축구", "자전거", "공원에서", "알맞은", "고르세요"];

function finish(ids: string[], name = ""): Persisted {
  const state = freshState();
  state.settings = { ...state.settings, name };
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

function assertTaught(label: string, blob: string, view: ReturnType<typeof taughtSet>) {
  for (const token of koreanTokens(blob)) {
    assert.equal(tokenAllowed(token, view), true, `${label} token ${token} is not taught`);
  }
}

const fresh = freshState();
assert.equal(coverageOf(taughtSet(fresh)).stage, "hangul");
assert.equal(buildMiniSection(fresh)?.title, "Hangul check");
assert.equal(seedsFor("audio", "a01", fresh).length, 0);
assert.equal(speakItems(fresh).length, 0);

const hangul = finish(["h-ja", "h-ja2", "h-mo", "h-bat"]);
const hangulView = taughtSet(hangul);
assert.equal(coverageOf(hangulView).stage, "hangul");
assert.equal(hangulView.vocabIds.length, 0);
assert.equal(hangulView.grammarIds.length, 0);
const hangulMock = buildMiniSection(hangul, "mini");
assert.ok(hangulMock);
assert.equal(hangulMock.title, "Hangul check");
for (const leak of banned) assert.equal(JSON.stringify(hangulMock).includes(leak), false, leak);
assertTaught("hangul mock", JSON.stringify(hangulMock), hangulView);
assert.equal(seedsFor("audio", "a01", hangul).length, 0);
const hangulQuiz = buildQuiz(seedsFor("audio", "h-ja", hangul));
for (const item of hangulQuiz) assertTaught("hangul quiz", [item.promptKo, item.audioKo, item.why, ...item.choices].join("\n"), hangulView);

const named = freshState();
named.settings = { ...named.settings, name: "Mina" };
assert.equal(coverageOf(taughtSet(named)).stage, "hangul", "a saved account keeps Hangul");
assert.ok(buildMiniSection(named));

const studied = finish(["a01", "a02"]);
const studiedView = taughtSet(studied);
const studiedCoverage = coverageOf(studiedView);
assert.equal(studiedCoverage.stage, "sentences");
assert.ok(studiedCoverage.toward < 100);
assert.ok(studiedCoverage.words < TOPIK_I_WORDS || studiedCoverage.patterns < TOPIK_I_PATTERNS || studiedCoverage.sentences < TOPIK_I_SENTENCES);
const studiedMock = buildMiniSection(studied, "mock-i-listen");
assert.ok(studiedMock);
assert.notEqual(studiedMock.title, "Full TOPIK I mock");
for (const leak of ["도서관", "축구", "자전거", "공원에서", "알맞은"]) {
  assert.equal(JSON.stringify(studiedMock).includes(leak), false, leak);
}
assertTaught("lesson mock", JSON.stringify(studiedMock), studiedView);

let quizzes = 0;
for (const [source, ref] of [
  ["audio", "a01"],
  ["audio", "a02"],
  ["study", "vocab"],
  ["study", "grammar"],
  ["study", "mix"],
  ["plan", "2026-12-04"],
] as const) {
  for (let want = 5; want <= 8; want += 1) {
    const quiz = buildQuiz(seedsFor(source, ref, studied), want);
    quizzes += 1;
    for (const item of quiz) {
      for (const token of quizKorean(item)) assert.equal(tokenAllowed(token, studiedView), true, `${source} ${token}`);
    }
  }
}
assert.ok(quizzes >= 20);

for (const drill of drills) {
  const blob = [drill.hint, ...(drill.bank ?? []), ...(drill.accept ?? [])].join("\n");
  const shown = studiedView.grammarIds.includes(drill.grammarId) && textAllowed(blob, studiedView);
  if (shown) assertTaught(`drill ${drill.id}`, blob, studiedView);
}
for (const prompt of prompts) {
  const chips = prompt.task === "53" ? toolkit.graph : prompt.task === "54" ? toolkit.essay : toolkit.sentence;
  const blob = [prompt.model, prompt.stem ?? "", ...prompt.patterns, ...chips].join("\n");
  if (textAllowed(blob, studiedView)) assertTaught(`prompt ${prompt.id}`, blob, studiedView);
}
for (const exam of sampleExams) assert.equal(examIsTaught(exam, studiedView), false);

const spoken = speakItems(hangul);
assert.equal(spoken.length, 0, "Speak does not open on Hangul letters");
const studiedSpeak = speakItems(studied);
assert.ok(studiedSpeak.length > 0);
assert.equal(studiedSpeak.some((item) => item.source === "hangul" || item.ko.includes("ㄱ")), false);
for (const item of studiedSpeak) assertTaught("speak", item.ko, studiedView);

console.log(`mini mocks ok · ${studiedCoverage.words} words · ${studiedCoverage.patterns} patterns · ${studiedCoverage.sentences} sentences · ${quizzes} quizzes`);
