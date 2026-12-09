const CHOSEONG = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"] as const;
const JUNGSEONG = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"] as const;
const JONGSEONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"] as const;

const VOWEL_TIP: Record<string, string> = {
  "ㅓ/ㅗ": "ㅓ and ㅗ swapped. ㅓ is open; ㅗ is round.",
  "ㅜ/ㅡ": "ㅜ and ㅡ swapped. ㅜ is rounded; ㅡ is flat.",
  "ㅐ/ㅔ": "ㅐ and ㅔ are close. Open the mouth a little more for ㅐ.",
  "ㅏ/ㅓ": "ㅏ and ㅓ swapped. ㅏ is brighter.",
};

const FAMILIES = [
  ["ㄱ", "ㅋ", "ㄲ"],
  ["ㄷ", "ㅌ", "ㄸ"],
  ["ㅂ", "ㅍ", "ㅃ"],
  ["ㅅ", "ㅆ"],
  ["ㅈ", "ㅊ", "ㅉ"],
];

export type SyllableMark = "correct" | "close" | "missed";

export interface MarkedSyllable {
  text: string;
  mark: SyllableMark;
}

export interface PronunciationScore {
  score: number;
  syllables: MarkedSyllable[];
  tips: string[];
  heardSyllables: string[];
}

export function hangulSyllables(text: string): string[] {
  const syllables: string[] = [];
  for (const char of text.normalize("NFC")) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0xac00 && code <= 0xd7a3) syllables.push(char);
  }
  return syllables;
}

export function decompose(syllable: string): [string, string, string] {
  const code = (syllable.codePointAt(0) ?? 0) - 0xac00;
  if (code < 0 || code > 11171) return ["", "", ""];
  const cho = Math.floor(code / 588);
  const jung = Math.floor((code % 588) / 28);
  const jong = code % 28;
  return [CHOSEONG[cho] ?? "", JUNGSEONG[jung] ?? "", JONGSEONG[jong] ?? ""];
}

export function jamoDistance(left: string, right: string): number {
  const a = decompose(left);
  const b = decompose(right);
  let distance = 0;
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) distance += 1;
  return distance;
}

function align(target: string[], heard: string[]): Array<{ target: number; heard: number | null; distance: number }> {
  const rows = target.length + 1;
  const cols = heard.length + 1;
  const cost: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));
  const back: Array<Array<"diag" | "up" | "left">> = Array.from({ length: rows }, () => Array(cols).fill("diag"));
  for (let i = 1; i < rows; i += 1) {
    cost[i]![0] = i * 2;
    back[i]![0] = "up";
  }
  for (let j = 1; j < cols; j += 1) {
    cost[0]![j] = j * 2;
    back[0]![j] = "left";
  }
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const sub = cost[i - 1]![j - 1]! + jamoDistance(target[i - 1]!, heard[j - 1]!);
      const del = cost[i - 1]![j]! + 2;
      const ins = cost[i]![j - 1]! + 2;
      if (sub <= del && sub <= ins) {
        cost[i]![j] = sub;
        back[i]![j] = "diag";
      } else if (del <= ins) {
        cost[i]![j] = del;
        back[i]![j] = "up";
      } else {
        cost[i]![j] = ins;
        back[i]![j] = "left";
      }
    }
  }
  const pairs: Array<{ target: number; heard: number | null; distance: number }> = [];
  let i = target.length;
  let j = heard.length;
  while (i > 0 || j > 0) {
    const step = back[i]![j]!;
    if (step === "diag" && i > 0 && j > 0) {
      pairs.push({ target: i - 1, heard: j - 1, distance: jamoDistance(target[i - 1]!, heard[j - 1]!) });
      i -= 1;
      j -= 1;
    } else if (step === "up" && i > 0) {
      pairs.push({ target: i - 1, heard: null, distance: 3 });
      i -= 1;
    } else if (j > 0) {
      j -= 1;
    } else {
      break;
    }
  }
  return pairs.reverse();
}

function pairKey(left: string, right: string): string {
  return [left, right].sort().join("/");
}

function sameFamily(left: string, right: string): boolean {
  return FAMILIES.some((family) => family.includes(left) && family.includes(right));
}

export function scorePronunciation(target: string, heard: string): PronunciationScore {
  const targetSyllables = hangulSyllables(target);
  const heardSyllables = hangulSyllables(heard);
  if (targetSyllables.length === 0) {
    return { score: 0, syllables: [], tips: [], heardSyllables };
  }
  const pairs = align(targetSyllables, heardSyllables);
  const syllables: MarkedSyllable[] = targetSyllables.map((text) => ({ text, mark: "missed" }));
  const tips = new Set<string>();
  for (const pair of pairs) {
    const mark: SyllableMark = pair.distance === 0 ? "correct" : pair.distance === 1 ? "close" : "missed";
    syllables[pair.target] = { text: targetSyllables[pair.target]!, mark };
    if (pair.heard == null || pair.distance === 0) continue;
    const [tCho, tJung, tJong] = decompose(targetSyllables[pair.target]!);
    const [hCho, hJung, hJong] = decompose(heardSyllables[pair.heard]!);
    if (tJung !== hJung) {
      const tip = VOWEL_TIP[pairKey(tJung, hJung)];
      if (tip) tips.add(tip);
    }
    if (tCho !== hCho && sameFamily(tCho, hCho)) {
      tips.add("The first consonant was tense or aspirated differently. Tight ㄲ, ㄸ, ㅃ, ㅆ, ㅉ; a puff of air for ㅋ, ㅌ, ㅍ, ㅊ.");
    }
    if ((tCho === "ㄹ") !== (hCho === "ㄹ") || (tJong === "ㄹ") !== (hJong === "ㄹ")) {
      tips.add("ㄹ did not match. Touch the tongue to the ridge just behind the teeth.");
    }
    if (tJong !== hJong) {
      tips.add("The batchim, the final consonant, did not match. Close the syllable on it.");
    }
  }
  const credit = syllables.reduce((sum, syllable) => sum + (syllable.mark === "correct" ? 1 : syllable.mark === "close" ? 0.6 : 0), 0);
  return {
    score: Math.round((100 * credit) / syllables.length),
    syllables,
    tips: [...tips].slice(0, 2),
    heardSyllables,
  };
}

export function bestPronunciation(target: string, alternatives: string[]): PronunciationScore {
  const heard = alternatives.map((item) => item.trim()).filter(Boolean);
  if (heard.length === 0) return scorePronunciation(target, "");
  return heard
    .map((item) => scorePronunciation(target, item))
    .sort((a, b) => b.score - a.score)[0]!;
}

/* ---------- Pronunciation-aware matching ---------- */

const SPLIT_FINAL: Record<string, [string, string]> = {
  ㄳ: ["ㄱ", "ㅅ"],
  ㄵ: ["ㄴ", "ㅈ"],
  ㄶ: ["ㄴ", "ㅎ"],
  ㄺ: ["ㄹ", "ㄱ"],
  ㄻ: ["ㄹ", "ㅁ"],
  ㄼ: ["ㄹ", "ㅂ"],
  ㄽ: ["ㄹ", "ㅅ"],
  ㄾ: ["ㄹ", "ㅌ"],
  ㄿ: ["ㄹ", "ㅍ"],
  ㅀ: ["ㄹ", "ㅎ"],
  ㅄ: ["ㅂ", "ㅅ"],
};

const NEUTRAL_FINAL: Record<string, string> = {
  ㄲ: "ㄱ", ㅋ: "ㄱ", ㄳ: "ㄱ", ㄺ: "ㄱ",
  ㅅ: "ㄷ", ㅆ: "ㄷ", ㅈ: "ㄷ", ㅊ: "ㄷ", ㅌ: "ㄷ", ㅎ: "ㄷ",
  ㅍ: "ㅂ", ㅄ: "ㅂ", ㄿ: "ㅂ",
  ㄵ: "ㄴ", ㄶ: "ㄴ",
  ㄼ: "ㄹ", ㄽ: "ㄹ", ㄾ: "ㄹ", ㅀ: "ㄹ",
  ㄻ: "ㅁ",
};

const ASPIRATE: Record<string, string> = { ㄱ: "ㅋ", ㄷ: "ㅌ", ㅂ: "ㅍ", ㅈ: "ㅊ" };
const TENSE: Record<string, string> = { ㄱ: "ㄲ", ㄷ: "ㄸ", ㅂ: "ㅃ", ㅅ: "ㅆ", ㅈ: "ㅉ" };
const NASAL: Record<string, string> = { ㄱ: "ㅇ", ㄷ: "ㄴ", ㅂ: "ㅁ" };

export function compose(cho: string, jung: string, jong: string): string {
  const c = CHOSEONG.indexOf(cho as (typeof CHOSEONG)[number]);
  const v = JUNGSEONG.indexOf(jung as (typeof JUNGSEONG)[number]);
  const f = JONGSEONG.indexOf(jong as (typeof JONGSEONG)[number]);
  if (c < 0 || v < 0 || f < 0) return "";
  return String.fromCodePoint(0xac00 + c * 588 + v * 28 + f);
}

/**
 * Rewrite spelled Hangul the way it is said: linking, ㅎ, final neutralizing,
 * nasal and ㄹ changes, and tense consonants. Syllable count does not change,
 * so marks still line up with the written line.
 */
export function pronounced(syllables: string[]): string[] {
  const parts = syllables.map((syllable) => decompose(syllable));
  for (let i = 0; i < parts.length; i += 1) {
    const cur = parts[i]!;
    const next = parts[i + 1];
    if (!next) continue;
    let fin = cur[2];
    if (!fin) continue;
    // ㅎ final
    if (fin === "ㅎ" || fin === "ㄶ" || fin === "ㅀ") {
      const keep = fin === "ㅎ" ? "" : SPLIT_FINAL[fin]![0];
      if (next[0] === "ㅇ") {
        cur[2] = "";
        if (keep) next[0] = keep;
        continue;
      }
      if (ASPIRATE[next[0]]) {
        next[0] = ASPIRATE[next[0]]!;
        cur[2] = keep;
        continue;
      }
      if (next[0] === "ㅅ") {
        next[0] = "ㅆ";
        cur[2] = keep;
        continue;
      }
    }
    // obstruent + ㅎ → aspirated
    if (next[0] === "ㅎ") {
      const base = NEUTRAL_FINAL[fin] ?? fin;
      if (ASPIRATE[base] && !SPLIT_FINAL[fin]) {
        cur[2] = "";
        next[0] = ASPIRATE[fin === "ㅅ" || fin === "ㅈ" || fin === "ㅊ" ? "ㄷ" : base]!;
        continue;
      }
    }
    // linking into a silent ㅇ
    if (next[0] === "ㅇ" && fin !== "ㅇ") {
      const split = SPLIT_FINAL[fin];
      if (split) {
        cur[2] = split[0];
        next[0] = split[1] === "ㅅ" ? "ㅆ" : split[1];
      } else {
        cur[2] = "";
        next[0] = fin;
      }
      continue;
    }
    fin = NEUTRAL_FINAL[fin] ?? fin;
    cur[2] = fin;
    if ((next[0] === "ㄴ" || next[0] === "ㅁ") && NASAL[fin]) {
      cur[2] = NASAL[fin]!;
      continue;
    }
    if (next[0] === "ㄹ") {
      if (fin === "ㄴ" || fin === "ㄹ") {
        cur[2] = "ㄹ";
        continue;
      }
      next[0] = "ㄴ";
      if (NASAL[fin]) cur[2] = NASAL[fin]!;
      continue;
    }
    if (fin === "ㄹ" && next[0] === "ㄴ") {
      next[0] = "ㄹ";
      continue;
    }
    if ((fin === "ㄱ" || fin === "ㄷ" || fin === "ㅂ") && TENSE[next[0]]) {
      next[0] = TENSE[next[0]]!;
    }
  }
  const last = parts[parts.length - 1];
  if (last && last[2]) last[2] = NEUTRAL_FINAL[last[2]] ?? last[2];
  return parts.map(([cho, jung, jong], index) => compose(cho, jung, jong) || syllables[index]!);
}

/* ---------- Romanization (Revised Romanization, letters only) ---------- */

const ROM_CHO: Record<string, string> = {
  ㄱ: "g", ㄲ: "kk", ㄴ: "n", ㄷ: "d", ㄸ: "tt", ㄹ: "r", ㅁ: "m", ㅂ: "b", ㅃ: "pp", ㅅ: "s",
  ㅆ: "ss", ㅇ: "", ㅈ: "j", ㅉ: "jj", ㅊ: "ch", ㅋ: "k", ㅌ: "t", ㅍ: "p", ㅎ: "h",
};
const ROM_JUNG: Record<string, string> = {
  ㅏ: "a", ㅐ: "ae", ㅑ: "ya", ㅒ: "yae", ㅓ: "eo", ㅔ: "e", ㅕ: "yeo", ㅖ: "ye", ㅗ: "o", ㅘ: "wa", ㅙ: "wae",
  ㅚ: "oe", ㅛ: "yo", ㅜ: "u", ㅝ: "wo", ㅞ: "we", ㅟ: "wi", ㅠ: "yu", ㅡ: "eu", ㅢ: "ui", ㅣ: "i",
};
const ROM_JONG: Record<string, string> = {
  "": "", ㄱ: "k", ㄴ: "n", ㄷ: "t", ㄹ: "l", ㅁ: "m", ㅂ: "p", ㅇ: "ng",
};

export function romanize(text: string): string {
  const syllables = pronounced(hangulSyllables(text));
  return syllables
    .map((syllable) => {
      const [cho, jung, jong] = decompose(syllable);
      return (ROM_CHO[cho] ?? "") + (ROM_JUNG[jung] ?? "") + (ROM_JONG[NEUTRAL_FINAL[jong] ?? jong] ?? "");
    })
    .join("");
}

function looseLatin(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace(/eo/g, "o")
    .replace(/eu/g, "u")
    .replace(/ae/g, "e")
    .replace(/([a-z])\1+/g, "$1")
    .replace(/[rl]/g, "l")
    .replace(/[gk]/g, "k")
    .replace(/[dt]/g, "t")
    .replace(/[bp]/g, "p")
    .replace(/[jc]h?/g, "j");
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const keep = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length]!;
}

/* ---------- Numbers the recognizer writes as digits ---------- */

const SINO = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];
const NATIVE_ONES = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"];
const NATIVE_TENS = ["", "열", "스물", "서른", "마흔", "쉰", "예순", "일흔", "여든", "아흔"];

function sinoNumber(value: number): string {
  if (value === 0) return "영";
  const units: [number, string][] = [[10000, "만"], [1000, "천"], [100, "백"], [10, "십"]];
  let rest = value;
  let out = "";
  for (const [size, name] of units) {
    const digit = Math.floor(rest / size);
    if (digit > 0) out += (digit === 1 ? "" : sinoNumber(digit)) + name;
    rest %= size;
  }
  return out + SINO[rest];
}

function nativeNumber(value: number): string | null {
  if (value <= 0 || value >= 100) return null;
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  if (value === 20) return "스무";
  return NATIVE_TENS[tens]! + NATIVE_ONES[ones]!;
}

/** Spoken-form variants of a transcript that has digits in it. */
export function numberVariants(text: string): string[] {
  if (!/\d/.test(text)) return [text];
  const sino = text.replace(/\d+/g, (digits) => sinoNumber(Number(digits)));
  const native = text.replace(/\d+/g, (digits) => nativeNumber(Number(digits)) ?? sinoNumber(Number(digits)));
  return [...new Set([text, sino, native])];
}

/* ---------- One take, judged ---------- */

export interface TakeResult {
  /** null when nothing usable was heard. Do not save a score then. */
  score: PronunciationScore | null;
  /** The best raw text that came back, for display. */
  heard: string;
  reason: "ok" | "empty" | "not-korean";
}

function pronouncedScore(target: string, heard: string): PronunciationScore {
  const written = scorePronunciation(target, heard);
  const targetSyllables = hangulSyllables(target);
  const spoken = scorePronunciation(pronounced(targetSyllables).join(""), pronounced(hangulSyllables(heard)).join(""));
  if (spoken.score <= written.score) return written;
  return {
    ...spoken,
    syllables: spoken.syllables.map((syllable, index) => ({ ...syllable, text: targetSyllables[index] ?? syllable.text })),
    heardSyllables: written.heardSyllables,
  };
}

export function judgeTake(target: string, alternatives: string[]): TakeResult {
  const heard = alternatives.map((item) => item.trim()).filter(Boolean);
  if (heard.length === 0) return { score: null, heard: "", reason: "empty" };
  const korean = heard.flatMap((item) => numberVariants(item)).filter((item) => hangulSyllables(item).length > 0);
  if (korean.length > 0) {
    const scored = korean.map((item) => ({ item, score: pronouncedScore(target, item) }));
    scored.sort((a, b) => b.score.score - a.score.score);
    return { score: scored[0]!.score, heard: scored[0]!.item, reason: "ok" };
  }
  // The recognizer wrote Latin letters, e.g. "annyeonghaseyo". Compare by sound.
  const goal = looseLatin(romanize(target));
  let best = { item: heard[0]!, ratio: 0 };
  for (const item of heard) {
    const loose = looseLatin(item);
    if (!loose || !goal) continue;
    const ratio = 1 - editDistance(goal, loose) / Math.max(goal.length, loose.length);
    if (ratio > best.ratio) best = { item, ratio };
  }
  if (best.ratio < 0.35) return { score: null, heard: best.item, reason: "not-korean" };
  const value = Math.round(best.ratio * 100);
  const mark: SyllableMark = value >= 85 ? "correct" : value >= 60 ? "close" : "missed";
  return {
    score: {
      score: value,
      syllables: hangulSyllables(target).map((text) => ({ text, mark })),
      tips: [],
      heardSyllables: [],
    },
    heard: best.item,
    reason: "ok",
  };
}
