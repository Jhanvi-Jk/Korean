import assert from "node:assert/strict";
import { bestPronunciation, hangulSyllables, jamoDistance, scorePronunciation } from "../src/lib/hangul.ts";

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

console.log("hangul score ok");
