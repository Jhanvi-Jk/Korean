import type { WritingPrompt } from "../types";
import { countCells } from "./text";

export interface WriteFeedback {
  chars: number;
  lengthOk: boolean;
  ending: string;
  endingOk: boolean;
  missing: string[];
  modelOverlap: number;
  notes: string[];
}

function endingKind(text: string): "formal" | "plain" | "polite" | "mixed" | "none" {
  const formal = /습니다|ㅂ니다|입니다/.test(text);
  const plain = /(?:다|ㄴ다|는다)\s*[.。]?$/.test(text.trim()) || /[가-힣]다\./.test(text);
  const polite = /요[.。!?]?\s*$/.test(text.trim()) || /요\./.test(text);
  const kinds = [formal, plain, polite].filter(Boolean).length;
  if (kinds > 1) return "mixed";
  if (formal) return "formal";
  if (plain) return "plain";
  if (polite) return "polite";
  return "none";
}

export function localWriteFeedback(prompt: WritingPrompt, text: string): WriteFeedback {
  const chars = countCells(text);
  const lengthOk = chars >= prompt.targetMin && chars <= prompt.targetMax;
  const ending = endingKind(text);
  const wantPlain = prompt.task === "52" || prompt.task === "54";
  const endingOk = wantPlain ? ending === "plain" || ending === "formal" : ending === "formal" || ending === "polite";
  const missing = prompt.patterns.filter((pattern) => {
    const korean = pattern.replace(/[^가-힣]/g, "");
    return korean.length >= 2 && !text.includes(korean);
  });
  const modelTokens = prompt.model.split(/\s+/).filter((token) => token.length > 1);
  const hit = modelTokens.filter((token) => text.includes(token.replace(/[.,]/g, ""))).length;
  const modelOverlap = modelTokens.length ? Math.round((hit / modelTokens.length) * 100) : 0;
  const notes = [
    lengthOk ? `Length ${chars} is inside ${prompt.targetMin}–${prompt.targetMax}.` : `Length ${chars} is outside ${prompt.targetMin}–${prompt.targetMax}.`,
    endingOk ? `Endings look consistent (${ending}).` : `Endings look ${ending}. Question ${prompt.task} wants ${wantPlain ? "plain or formal written" : "polite or formal"} endings.`,
    missing.length ? `Not yet used: ${missing.join(", ")}` : "The listed patterns show up in the draft.",
    `Shared wording with the model: ${modelOverlap}%. Your answer can differ.`,
  ];
  return { chars, lengthOk, ending, endingOk, missing, modelOverlap, notes };
}
