import assert from "node:assert/strict";
import { bestPronunciation, hangulSyllables, jamoDistance, judgeTake, pronounced, scorePronunciation } from "../src/lib/hangul.ts";

assert.deepEqual(hangulSyllables("  저는, 학생이에요! "), ["저", "는", "학", "생", "이", "에", "요"]);
const perfect = scorePronunciation("저는 학생이에요.", "저는 학생이에요");
assert.equal(perfect.score, 100);
assert.ok(perfect.syllables.every((syllable) => syllable.mark === "correct"));
assert.deepEqual(perfect.tips, []);

const vowel = scorePronunciation("저", "조");
assert.equal(vowel.syllables[0]?.mark, "close");
assert.equal(jamoDistance("저", "조"), 1);
assert.ok(vowel.tips.some((tip) => tip.includes("ㅓ") && tip.includes("ㅗ")));
assert.ok(vowel.score > 0 && vowel.score < 100);

const batchim = scorePronunciation("물", "무");
assert.equal(batchim.syllables[0]?.mark, "close");
assert.ok(batchim.tips.some((tip) => tip.includes("batchim") || tip.includes("ㄹ")));

const rieul = scorePronunciation("라면", "나면");
assert.ok(rieul.tips.some((tip) => tip.includes("ㄹ")));

const tense = scorePronunciation("가", "까");
assert.ok(tense.tips.some((tip) => tip.includes("tense") || tip.includes("aspirated")));

const missed = scorePronunciation("학교", "");
assert.equal(missed.score, 0);
assert.ok(missed.syllables.every((syllable) => syllable.mark === "missed"));
assert.deepEqual(missed.tips, []);

const best = bestPronunciation("안녕하세요", ["안녕", "안녕하세요", "안녕하세여"]);
assert.equal(best.score, 100);

// A correct take must never score zero, whatever form the listener writes it in.
for (const [target, heard] of [
  ["안녕하세요", "안녕하세요."],
  ["안녕하세요", "annyeonghaseyo"],
  ["안녕하세요", "Annyeong haseyo"],
  ["감사합니다", "감사함니다"],
  ["먹어요", "머거요"],
  ["세 시예요", "3시예요"],
  ["저는 학생이에요.", "저는 학생이에요"],
] as const) {
  const take = judgeTake(target, [heard]);
  assert.equal(take.reason, "ok", `${target} / ${heard}`);
  assert.ok((take.score?.score ?? 0) >= 90, `${target} / ${heard} scored ${take.score?.score}`);
}
assert.equal(pronounced(hangulSyllables("한국말")).join(""), "한궁말");
assert.equal(judgeTake("안녕하세요", []).score, null);
assert.equal(judgeTake("안녕하세요", ["   "]).reason, "empty");
assert.equal(judgeTake("안녕하세요", ["what time is it"]).score, null);
assert.ok((judgeTake("학교", ["학고"]).score?.score ?? 100) < 100);

console.log("hangul score ok");
