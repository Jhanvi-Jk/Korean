import { grammarById, lessons, listenings, readings, vocab, vocabById } from "../content";
import { vocabIdForForm } from "./conjugate";
import { buildRecallSequence } from "./lesson";
import type { Persisted, TaughtPhrase, TaughtRecord } from "./persist";
import type { QuizItem } from "./quiz";
import type { Question } from "../types";

export type { TaughtPhrase, TaughtRecord };

export interface TaughtView extends TaughtRecord {
  tokens: string[];
  stems: string[];
  attachments: string[];
}

const PARTICLES = [
  "에서는",
  "에서",
  "으로",
  "부터",
  "까지",
  "보다",
  "처럼",
  "은",
  "는",
  "을",
  "를",
  "과",
  "와",
  "도",
  "만",
  "에",
  "로",
  "의",
  "이",
  "가",
  "께",
  "서",
];

const ENDINGS = [
  "겠습니다",
  "겠어요",
  "입니다",
  "습니다",
  "이에요",
  "예요",
  "하세요",
  "주세요",
  "아요",
  "어요",
  "해요",
  "봐요",
  "워요",
  "세요",
  "져요",
  "나요",
];

const ATTACHMENTS = [...ENDINGS, ...PARTICLES].sort((a, b) => b.length - a.length);

export function koreanTokens(text: string): string[] {
  return text
    .replace(/\{\{|\}\}/g, " ")
    .split(/[^0-9A-Za-z\u3131-\u318E가-힣]+/)
    .filter((token) => /[\u3131-\u318E가-힣]/.test(token));
}

export function cleanPhrase(ko: string): string {
  return ko.replace(/\{\{|\}\}/g, "").replace(/\s+/g, " ").trim();
}

function peelsToEmpty(rest: string, allowed: string[]): boolean {
  if (rest === "") return true;
  for (const suffix of allowed) {
    if (rest === suffix) return true;
    if (rest.endsWith(suffix) && rest.length > suffix.length && peelsToEmpty(rest.slice(0, -suffix.length), allowed)) return true;
  }
  return false;
}

function wordInToken(token: string, word: string): boolean {
  if (token === word) return true;
  if (!token.startsWith(word) || token.length === word.length) return false;
  const rest = token.slice(word.length);
  return peelsToEmpty(rest, word.length === 1 ? PARTICLES : ATTACHMENTS);
}

function grammarIdsIn(phrases: string[]): string[] {
  const text = phrases.join("\n");
  const tokens = phrases.flatMap((phrase) => koreanTokens(phrase));
  const ids = new Set<string>();
  const add = (id: string, hit: boolean) => {
    if (hit && grammarById.has(id)) ids.add(id);
  };
  add("g-ieyo", /이에요|예요/.test(text));
  add("g-ayo", tokens.some((token) => /(?:아요|어요|해요|봐요|워요|세요|져요|나요|하세요)$/.test(token)));
  add("g-eun", tokens.some((token) => token.length > 1 && (token.endsWith("은") || token.endsWith("는"))));
  add("g-iga", tokens.some((token) => token.length > 1 && (token.endsWith("이") || token.endsWith("가")) && !token.endsWith("이에요")));
  add("g-eul", tokens.some((token) => token.length > 1 && (token.endsWith("을") || token.endsWith("를"))));
  add("g-eseo", /에서/.test(text));
  add("g-e", tokens.some((token) => token.length > 1 && token.endsWith("에") && !token.endsWith("에서")));
  add("g-do", tokens.some((token) => token.length > 1 && token.endsWith("도")));
  add("g-an", /(^|\s)안\s/.test(text));
  add("g-mot", tokens.some((token) => token === "못" || token.startsWith("못")));
  add("g-go", /[가-힣]고\s+[가-힣]/.test(text) && !/그리고/.test(text));
  add("g-want", /고 싶/.test(text));
  add("g-please", /주세요/.test(text));
  add("g-juseyo", /[아어해]\s?주세요/.test(text));
  add("g-lets", /까요/.test(text));
  add("g-past", /았어요|었어요|했어요|였/.test(text));
  add("g-future", /거예요|거에요/.test(text));
  add("g-ing", /고 있/.test(text));
  add("g-must", /어야|아야/.test(text));
  add("g-dont", /지 마/.test(text));
  add("g-can", /수 있/.test(text));
  add("g-try", /[아어해]\s?보/.test(text));
  add("g-if", /으면/.test(text));
  add("g-aseo", /아서|어서|해서|만나서/.test(text));
  add("g-because", /때문에/.test(text));
  add("g-neyo", /네요/.test(text));
  add("g-promise", /게요/.test(text));
  add("g-than", /보다/.test(text));
  add("g-not", /지 않/.test(text));
  add("g-before", /기 전/.test(text));
  add("g-after", /후에/.test(text));
  add("g-seems", /것 같/.test(text));
  add("g-decide", /기로\s*(하|했|할|합)/.test(text));
  add("g-intend", /려면/.test(text));
  add("g-while", /다가/.test(text));
  add("g-soon", /자마자/.test(text));
  add("g-since", /(?:은|는|ㄴ|한|운)\s*지/.test(text));
  add("g-become", /어지|아지/.test(text));
  add("g-endup", /게 되/.test(text));
  add("g-evenif", /더라도/.test(text));
  add("g-said", /(?:다|라)고\s*(?:하|했|할|합|생각)/.test(text));
  add("g-order", /기 위해/.test(text));
  add("g-sothat", /도록/.test(text));
  add("g-more", /수록/.test(text));
  add("g-wind", /바람에/.test(text));
  add("g-instead", /대신에/.test(text));
  add("g-compared", /에 비해/.test(text));
  add("g-notonly", /뿐만 아니라/.test(text));
  add("g-although", /기는 하지만/.test(text));
  add("g-whether", /는지/.test(text));
  add("g-tend", /편이다|편이에요/.test(text));
  add("g-advance", /[아어해]\s?놓/.test(text));
  add("g-formal", /습니다|ㅂ니다|입니다/.test(text));
  add("g-plain", /[가-힣](ㄴ다|는다)(?:\.|$|\s)/.test(text) || /이다\./.test(text));
  add("g-honor", /[가-힣]시(?:어요|었어요|ㅂ니다|면)/.test(text));
  add("g-nikka", /니까/.test(text));
  add("g-jiman", /지만/.test(text));
  add("g-geona", /거나/.test(text));
  add("g-myeonseo", /면서/.test(text));
  add("g-gonaseo", /고 나서/.test(text));
  add("g-experience", /[은ㄴ]\s*적/.test(text));
  add("g-dongan", /동안/.test(text));
  add("g-따라", /에 따르면/.test(text));
  add("g-daehae", /에 대해/.test(text));
  add("g-tonghae", /을 통해|를 통해/.test(text));
  add("g-inhe", /로 인해/.test(text));
  add("g-jocha", /조차/.test(text));
  add("g-bakke", /밖에/.test(text));
  add("g-mankeum", /만큼/.test(text));
  add("g-cheoreom", /처럼/.test(text));
  add("g-subakke", /수밖에 없/.test(text));
  add("g-manhada", /만하/.test(text));
  add("g-ryeogo", /려고/.test(text));
  add("g-dorok", /도록/.test(text));
  add("g-passive", /[이히리기]어|된다|됩니다/.test(text));
  add("g-causative", /[이히리기우]게 하/.test(text));
  add("g-indirect-q", /냐고/.test(text));
  add("g-indirect-cmd", /라고 하|달라고/.test(text));
  add("g-nominal", /는 것|기 위해/.test(text));
  add("g-eunda", /는다|ㄴ다/.test(text));
  add("g-myeon-formal", /으면|면/.test(text));
  add("g-giro", /기로/.test(text));
  add("g-deut", /듯이|듯하다/.test(text));
  add("g-ppun", /뿐만/.test(text));
  add("g-tende", /텐데/.test(text));
  add("g-eul-geot", /을 것이다|ㄹ 것이다|것입니다/.test(text));
  add("g-aseo-formal", /아서|어서/.test(text));
  add("g-jamkkan", /는 중이다|고 있다/.test(text));
  add("g-boda", /보다/.test(text));
  return [...ids];
}

function reachedIndexes(count: number, cursor: number, finished: boolean): number[] {
  const steps = buildRecallSequence(count);
  if (finished || cursor >= steps.length) return Array.from({ length: count }, (_, index) => index);
  const seen = new Set<number>();
  const stop = Math.min(Math.max(cursor, 0), steps.length);
  for (let index = 0; index < stop; index += 1) seen.add(steps[index]!.itemIndex);
  return [...seen];
}

export function deriveTaught(state: Persisted): TaughtRecord {
  const finishedAudio = new Set(
    state.activities.filter((activity) => activity.kind === "audio" && activity.ref).map((activity) => activity.ref!),
  );
  const phrases: TaughtPhrase[] = [];
  const seen = new Set<string>();
  const push = (phrase: TaughtPhrase) => {
    const ko = cleanPhrase(phrase.ko);
    if (!ko || seen.has(ko)) return;
    seen.add(ko);
    phrases.push({ ...phrase, ko });
  };

  for (const lesson of lessons) {
    const cursor = state.lessonStep[lesson.id] ?? 0;
    const finished = finishedAudio.has(lesson.id);
    if (!finished && cursor <= 0) continue;
    for (const index of reachedIndexes(lesson.items.length, cursor, finished)) {
      const line = lesson.items[index];
      if (!line) continue;
      push({
        ko: line.ko,
        en: line.en,
        source: lesson.id.startsWith("h-") ? "hangul" : "audio",
        ref: lesson.id,
      });
    }
  }

  if (!phrases.some((phrase) => phrase.source === "hangul") && accountKnewHangul(state)) {
    for (const lesson of lessons) {
      if (!lesson.id.startsWith("h-")) continue;
      for (const line of lesson.items) push({ ko: line.ko, en: line.en, source: "hangul", ref: lesson.id });
    }
  }

  const finishedReadings = new Set(
    state.activities.filter((activity) => activity.kind === "reading" && activity.ref).map((activity) => activity.ref!),
  );
  for (const passage of readings) {
    if (!finishedReadings.has(passage.id)) continue;
    for (const paragraph of passage.paragraphs) {
      push({ ko: paragraph.ko, en: paragraph.en || passage.title, source: "reading", ref: passage.id });
      for (const [word, gloss] of Object.entries(paragraph.glosses)) {
        push({ ko: word, en: gloss, source: "reading", ref: passage.id });
      }
    }
  }

  const finishedListening = new Set(
    state.activities.filter((activity) => activity.kind === "listening" && activity.ref).map((activity) => activity.ref!),
  );
  for (const set of listenings) {
    if (!finishedListening.has(set.id)) continue;
    for (const clip of set.clips) {
      for (const line of clip.lines) push({ ko: line.ko, en: line.en, source: "listening", ref: set.id });
    }
  }

  const lessonPhrases = phrases.filter((phrase) => phrase.source !== "hangul");
  const tokens = lessonPhrases.flatMap((phrase) => koreanTokens(phrase.ko));
  const vocabIds = vocab
    .filter((word) =>
      tokens.some((token) => wordInToken(token, word.ko) || vocabIdForForm(token) === word.id),
    )
    .map((word) => word.id);
  const grammarIds = new Set(grammarIdsIn(lessonPhrases.map((phrase) => phrase.ko)));
  const declaredVocab = new Set(vocabIds);
  const addDeclared = (meta?: { vocabIds: string[]; grammarIds: string[] }) => {
    if (!meta) return;
    for (const id of meta.vocabIds) if (vocabById.has(id)) declaredVocab.add(id);
    for (const id of meta.grammarIds) if (grammarById.has(id)) grammarIds.add(id);
  };
  for (const lesson of lessons) {
    if (finishedAudio.has(lesson.id)) addDeclared(lesson.teaches);
  }
  for (const passage of readings) {
    if (finishedReadings.has(passage.id)) addDeclared(passage.teaches);
  }
  for (const set of listenings) {
    if (finishedListening.has(set.id)) addDeclared(set.teaches);
  }
  return { vocabIds: [...declaredVocab], grammarIds: [...grammarIds], phrases };
}

export function taughtView(record: TaughtRecord): TaughtView {
  const tokenSet = new Set<string>();
  const stemSet = new Set<string>();
  const attachmentSet = new Set<string>();
  for (const phrase of record.phrases) {
    for (const token of koreanTokens(phrase.ko)) {
      tokenSet.add(token);
      let rest = token;
      for (let peel = 0; peel < 3; peel += 1) {
        const suffix = ATTACHMENTS.find((item) => rest.endsWith(item) && rest.length > item.length);
        if (!suffix) break;
        attachmentSet.add(suffix);
        rest = rest.slice(0, -suffix.length);
        if (rest) stemSet.add(rest);
      }
      if (attachmentSet.has(token) || ATTACHMENTS.includes(token)) attachmentSet.add(token);
    }
  }
  for (const id of record.vocabIds) {
    const word = vocabById.get(id);
    if (!word) continue;
    tokenSet.add(word.ko);
    stemSet.add(word.ko);
  }
  return {
    ...record,
    tokens: [...tokenSet],
    stems: [...stemSet],
    attachments: [...attachmentSet].sort((a, b) => b.length - a.length),
  };
}

export function taughtSet(state: Persisted): TaughtView {
  return taughtView(deriveTaught(state));
}

export function stampTaught<T extends Persisted>(state: T): T {
  return { ...state, taught: deriveTaught(state) };
}

export function tokenAllowed(token: string, view: TaughtView): boolean {
  const tokens = new Set(view.tokens);
  const stems = new Set([...view.stems, ...view.tokens]);
  const attachments = view.attachments;
  if (tokens.has(token) || attachments.includes(token)) return true;
  let rest = token;
  for (let peel = 0; peel < 3; peel += 1) {
    const suffix = attachments.find((item) => rest.endsWith(item) && rest.length > item.length);
    if (!suffix) break;
    rest = rest.slice(0, -suffix.length);
    if (stems.has(rest) || tokens.has(rest)) return true;
  }
  return false;
}

export function textAllowed(text: string, view: TaughtView, also = ""): boolean {
  const extra = new Set(koreanTokens(also));
  return koreanTokens(text).every((token) => extra.has(token) || tokenAllowed(token, view));
}

/** Saved accounts from before Hangul lessons were stored were already treated as able to read Hangul. */
export function accountKnewHangul(_state: Persisted): boolean {
  return true;
}

export function phraseForWord(word: string, view: TaughtView): TaughtPhrase | null {
  return view.phrases.find((phrase) => koreanTokens(phrase.ko).some((token) => wordInToken(token, word))) ?? null;
}

export function lineForVocab(id: string, view: TaughtView): { ko: string; en: string } | null {
  const word = vocabById.get(id);
  if (!word || !view.vocabIds.includes(id)) return null;
  if (textAllowed(word.ex, view)) return { ko: cleanPhrase(word.ex), en: word.exEn };
  const phrase = phraseForWord(word.ko, view);
  if (phrase) return phrase;
  if (textAllowed(word.ko, view)) return { ko: word.ko, en: word.en };
  return null;
}

export function linesForGrammar(id: string, view: TaughtView): { ko: string; en: string }[] {
  const pattern = grammarById.get(id);
  if (!pattern || !view.grammarIds.includes(id)) return [];
  const lines: { ko: string; en: string }[] = [];
  const seen = new Set<string>();
  const push = (ko: string, en: string) => {
    const clean = cleanPhrase(ko);
    if (!clean || seen.has(clean) || !textAllowed(clean, view) || koreanTokens(clean).length === 0) return;
    seen.add(clean);
    lines.push({ ko: clean, en });
  };
  for (const example of pattern.examples) push(example.ko, example.en);
  for (const phrase of view.phrases) {
    if (grammarIdsIn([phrase.ko]).includes(id)) push(phrase.ko, phrase.en);
  }
  return lines.slice(0, 2);
}

export function presentQuestion(question: Question, view: TaughtView, also = ""): Question | null {
  if (question.choices.some((choice) => !textAllowed(choice, view, also))) return null;
  return {
    ...question,
    stemKo: question.stemKo && textAllowed(question.stemKo, view, also) ? question.stemKo : undefined,
    why: textAllowed(question.why, view, also) ? question.why : question.stem,
  };
}

export function quizKorean(item: QuizItem): string[] {
  return koreanTokens([item.prompt, item.promptKo, item.audioKo, item.why, ...item.choices].filter(Boolean).join("\n"));
}
