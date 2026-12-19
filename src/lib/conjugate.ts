import { vocab } from "../content";

const IRREGULAR_PRESENT: Record<string, string> = {
  하다: "해요",
  가다: "가요",
  오다: "와요",
  보다: "봐요",
  되다: "돼요",
  주다: "줘요",
  쓰다: "써요",
  크다: "커요",
  모르다: "몰라요",
  부르다: "불러요",
  듣다: "들어요",
  걷다: "걸어요",
  묻다: "물어요",
  돕다: "도와요",
  곱다: "고와요",
  춥다: "추워요",
  덥다: "더워요",
  어렵다: "어려워요",
  쉽다: "쉬워요",
  맵다: "매워요",
  반갑다: "반가워요",
  고맙다: "고마워요",
  그렇다: "그래요",
  이렇다: "이래요",
  저렇다: "저래요",
  어떻다: "어때요",
  파랗다: "파래요",
  하얗다: "하얘요",
  까맣다: "까매요",
};

function lastVowel(stem: string): string {
  const code = stem.charCodeAt(stem.length - 1) - 0xac00;
  if (code < 0) return "";
  const vowels = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
  return vowels[Math.floor((code % 588) / 28)] ?? "";
}

function politePresent(dict: string): string {
  if (IRREGULAR_PRESENT[dict]) return IRREGULAR_PRESENT[dict]!;
  if (dict.endsWith("하다")) return `${dict.slice(0, -2)}해요`;
  const stem = dict.slice(0, -1);
  if (stem.endsWith("르")) return `${stem.slice(0, -1)}라요`;
  const vowel = lastVowel(stem);
  const open = stem.charCodeAt(stem.length - 1) >= 0xac00 && (stem.charCodeAt(stem.length - 1) - 0xac00) % 28 === 0;
  if (vowel === "ㅡ") return `${stem.slice(0, -1)}어요`;
  if ((vowel === "ㅏ" || vowel === "ㅗ") && open) return `${stem.slice(0, -1)}${vowel === "ㅗ" ? "와요" : "아요"}`;
  if (vowel === "ㅏ" || vowel === "ㅗ") return `${stem}아요`;
  if (vowel === "ㅣ" && open) return `${stem.slice(0, -1)}여요`;
  if (vowel === "ㅓ" && open) return `${stem.slice(0, -1)}어요`;
  if (vowel === "ㅜ" && open) return `${stem.slice(0, -1)}워요`;
  return `${stem}어요`;
}

function politePast(dict: string): string {
  const present = politePresent(dict);
  if (present.endsWith("해요")) return `${present.slice(0, -2)}했어요`;
  if (present.endsWith("아요")) return `${present.slice(0, -2)}았어요`;
  if (present.endsWith("어요")) return `${present.slice(0, -2)}었어요`;
  if (present.endsWith("워요")) return `${present.slice(0, -2)}웠어요`;
  if (present.endsWith("와요")) return `${present.slice(0, -2)}왔어요`;
  if (present.endsWith("봐요")) return `${present.slice(0, -2)}봤어요`;
  if (present.endsWith("돼요")) return `${present.slice(0, -2)}됐어요`;
  if (present.endsWith("줘요")) return `${present.slice(0, -2)}줬어요`;
  if (present.endsWith("여요")) return `${present.slice(0, -2)}였어요`;
  if (present.endsWith("라요")) return `${present.slice(0, -2)}랐어요`;
  if (present.endsWith("커요")) return `${present.slice(0, -2)}컸어요`;
  if (present.endsWith("써요")) return `${present.slice(0, -2)}썼어요`;
  return `${present.slice(0, -1)}ㅆ어요`;
}

function stemOf(dict: string): string {
  return dict.endsWith("다") ? dict.slice(0, -1) : dict;
}

export function formsOf(dict: string): string[] {
  if (!dict.endsWith("다")) return [dict];
  const stem = stemOf(dict);
  const present = politePresent(dict);
  const past = politePast(dict);
  const forms = new Set<string>([
    dict,
    stem,
    present,
    past,
    `${stem}고`,
    `${stem}서`,
    `${stem}면`,
    `${stem}지`,
    `${stem}는`,
    `${stem}기`,
    `${stem}세요`,
    `${present.slice(0, -1)}서`,
    `${past.slice(0, -1)}`,
    dict.endsWith("하다") ? `${dict.slice(0, -2)}한` : `${stem}ㄴ`,
    dict.endsWith("하다") ? `${dict.slice(0, -2)}할` : `${stem}ㄹ`,
    `${stem}습니다`,
    `${stem}ㅂ니다`,
  ]);
  if (dict.endsWith("하다")) {
    forms.add(`${dict.slice(0, -2)}하고`);
    forms.add(`${dict.slice(0, -2)}해서`);
    forms.add(`${dict.slice(0, -2)}하면`);
    forms.add(`${dict.slice(0, -2)}하지`);
    forms.add(`${dict.slice(0, -2)}하는`);
    forms.add(`${dict.slice(0, -2)}하기`);
  }
  return [...forms].filter((form) => form.length > 0);
}

const FORM_TO_ID = new Map<string, string>();
for (const word of vocab) {
  if (word.pos !== "verb" && word.pos !== "adjective") continue;
  for (const form of formsOf(word.ko)) {
    if (!FORM_TO_ID.has(form)) FORM_TO_ID.set(form, word.id);
  }
}

const DICT_TO_ID = new Map(
  vocab.filter((word) => word.pos === "verb" || word.pos === "adjective").map((word) => [word.ko, word.id]),
);

function idForDict(dict: string): string | undefined {
  return DICT_TO_ID.get(dict);
}

function reverseForm(token: string): string | undefined {
  const tries: string[] = [];
  const add = (dict: string) => {
    if (dict.endsWith("다")) tries.push(dict);
  };
  if (token.endsWith("했어요")) add(`${token.slice(0, -3)}하다`);
  if (token.endsWith("했어요")) add(`${token.slice(0, -3)}다`);
  if ((token.endsWith("어요") || token.endsWith("아요")) && token.length >= 3) {
    const past = token[token.length - 3]!;
    const code = past.charCodeAt(0) - 0xac00;
    if (code >= 0 && code % 28 === 20) {
      const open = String.fromCharCode(past.charCodeAt(0) - 20);
      add(`${token.slice(0, -3)}${open}다`);
    }
  }
  if (token.endsWith("았어요") || token.endsWith("었어요") || token.endsWith("였어요")) add(`${token.slice(0, -3)}다`);
  if (token.endsWith("갔어요")) add("가다");
  if (token.endsWith("왔어요")) add("오다");
  if (token.endsWith("봤어요")) add("보다");
  if (token.endsWith("해요")) add(`${token.slice(0, -2)}하다`);
  if (token.endsWith("아요") || token.endsWith("어요") || token.endsWith("워요") || token.endsWith("와요")) add(`${token.slice(0, -2)}다`);
  if (token.endsWith("요") && token.length > 1) add(`${token.slice(0, -1)}다`);
  for (const ending of ["고", "서", "면", "지", "는", "은", "을", "기", "세요", "습니다"]) {
    if (token.endsWith(ending) && token.length > ending.length) add(`${token.slice(0, -ending.length)}다`);
  }
  if (token.endsWith("한") || token.endsWith("할")) add(`${token.slice(0, -1)}하다`);
  for (const dict of tries) {
    const id = idForDict(dict);
    if (id) return id;
  }
  return undefined;
}

export function vocabIdForForm(token: string): string | undefined {
  const direct = FORM_TO_ID.get(token) ?? reverseForm(token);
  if (direct) return direct;
  const stripped = token.replace(/(은|는|이|가|을|를|에|에서|도|만|으로|로|과|와|의)$/u, "");
  if (stripped !== token) return FORM_TO_ID.get(stripped) ?? reverseForm(stripped);
  return undefined;
}
