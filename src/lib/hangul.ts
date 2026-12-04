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
  for (const char of text) {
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
