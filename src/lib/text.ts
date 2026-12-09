export function countCells(text: string): number {
  return [...text.replace(/\r?\n/g, "")].length;
}

export function normalizeKo(text: string): string {
  return text.normalize("NFC").replace(/[\s.?!~。！？,，"'“”]/g, "").trim();
}

export interface GlossPart {
  type: "text" | "gloss";
  text: string;
  en?: string;
}

export function splitGloss(ko: string, glosses: Record<string, string>): GlossPart[] {
  const bits = ko.split(/(\{\{.+?\}\})/g).filter((bit) => bit.length > 0);
  return bits.map((bit) => {
    const match = bit.match(/^\{\{(.+)\}\}$/);
    if (!match) return { type: "text", text: bit };
    const word = match[1] ?? bit;
    return { type: "gloss", text: word, en: glosses[word] ?? "" };
  });
}

export function lengthTone(count: number, min: number, max: number): "short" | "ok" | "long" {
  if (count < min) return "short";
  if (count > max) return "long";
  return "ok";
}
