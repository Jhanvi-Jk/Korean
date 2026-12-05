import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";
import { GoogleGenAI } from "@google/genai";

const MAX_BYTES = 1_000_000;
const MODELS = new Set(["gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.7-flash", "gemini-3.5-flash-lite", "gemini-flash-latest"]);

interface SyllableJudgment {
  syllable: string;
  heard_as: string;
  match: "exact" | "close" | "wrong";
  confidence: number;
}

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return Response.json({ error: "POST an audio clip." }, { status: 405 });
  }
  const gemini = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_BASE_URL);
  const openai = Boolean(process.env.OPENAI_BASE_URL);
  if (!gemini && !openai) {
    return Response.json({ gateway: false, error: "AI gateway is not active." }, { status: 503 });
  }
  if (!gemini) {
    return Response.json({ gateway: true, audio: false, error: "No Gemini audio model is configured." }, { status: 503 });
  }

  const url = new URL(req.url);
  const approach = url.searchParams.get("approach") ?? "";
  const model = url.searchParams.get("model") ?? "gemini-3.8-flash";
  const target = (url.searchParams.get("target") ?? "").slice(0, 80);
  if (approach !== "a" && approach !== "b" && approach !== "c") {
    return Response.json({ error: "approach must be a, b, or c." }, { status: 400 });
  }
  if (!MODELS.has(model)) {
    return Response.json({ error: "That model is not in the eval list." }, { status: 400 });
  }
  if ((approach === "a" || approach === "c") && !target) {
    return Response.json({ error: "approach a and c need a target." }, { status: 400 });
  }

  const audio = await req.arrayBuffer();
  if (audio.byteLength < 800 || audio.byteLength > MAX_BYTES) {
    return Response.json({ error: "Audio must be under 1 MB and long enough to score." }, { status: 413 });
  }
  const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
  if (await overLimit(ip)) {
    return Response.json({ error: "Eval rate limit reached." }, { status: 429 });
  }

  const mime = (req.headers.get("content-type") || "audio/mpeg").split(";")[0]?.trim() || "audio/mpeg";
  const started = Date.now();
  try {
    const client = new GoogleGenAI({});
    if (approach === "b") {
      const text = await ask(client, model, audio, mime, phoneticPrompt(), 0);
      return Response.json({ approach, model, provider: "gemini", ms: Date.now() - started, transcript: hangulSpaced(text) });
    }
    if (approach === "a") {
      const text = await ask(client, model, audio, mime, assessPrompt(target), 0);
      return Response.json({
        approach,
        model,
        provider: "gemini",
        ms: Date.now() - started,
        syllables: parseSyllables(text, target),
        raw: text.slice(0, 500),
      });
    }
    const samples = await Promise.all([0, 0.2, 0.3].map((temperature) => ask(client, model, audio, mime, assessPrompt(target), temperature)));
    const parsed = samples.map((text) => parseSyllables(text, target));
    return Response.json({
      approach,
      model,
      provider: "gemini",
      ms: Date.now() - started,
      syllables: mergeSamples(parsed),
      samples: parsed,
    });
  } catch {
    return Response.json({ error: "The eval call failed." }, { status: 502 });
  }
};

function assessPrompt(target: string): string {
  return [
    "You are scoring a non-native learner of Korean.",
    `They tried to say: ${target}`,
    "Judge the audio strictly by the sound you hear. Never assume they produced the intended word.",
    "Return only JSON with one object per target syllable, in order:",
    '{"syllables":[{"syllable":"저","heard_as":"조","match":"close","confidence":0.9}]}',
    "match is exact when the syllable you hear is the target syllable, close when it is one jamo off, and wrong otherwise.",
    "heard_as is the Hangul syllable you actually heard. confidence is 0 to 1.",
  ].join(" ");
}

function phoneticPrompt(): string {
  return "Write only the Hangul sounds you hear. Do not normalize them into real words or correct spelling. Put one space between syllables. Do not add any other text.";
}

async function ask(client: GoogleGenAI, model: string, audio: ArrayBuffer, mime: string, prompt: string, temperature: number): Promise<string> {
  const result = await client.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          { inlineData: { mimeType: mime, data: Buffer.from(audio).toString("base64") } },
        ],
      },
    ],
    config: { temperature },
  });
  return result.text ?? "";
}

function parseSyllables(text: string, target: string): SyllableJudgment[] {
  const expected = [...target].filter((char) => {
    const code = char.codePointAt(0) ?? 0;
    return code >= 0xac00 && code <= 0xd7a3;
  });
  const match = text.match(/\{[\s\S]*\}/);
  let rows: SyllableJudgment[] = [];
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as { syllables?: SyllableJudgment[] };
      if (Array.isArray(parsed.syllables)) rows = parsed.syllables;
    } catch {
      rows = [];
    }
  }
  return expected.map((syllable, index) => {
    const row = rows[index];
    const mark = row?.match === "exact" || row?.match === "close" || row?.match === "wrong" ? row.match : "wrong";
    const confidence = typeof row?.confidence === "number" ? Math.max(0, Math.min(1, row.confidence)) : 0;
    return {
      syllable,
      heard_as: typeof row?.heard_as === "string" ? row.heard_as : "",
      match: row ? mark : "wrong",
      confidence: row ? confidence : 0,
    };
  });
}

function mergeSamples(samples: SyllableJudgment[][]): SyllableJudgment[] {
  const length = samples[0]?.length ?? 0;
  const merged: SyllableJudgment[] = [];
  for (let index = 0; index < length; index += 1) {
    const votes = samples.map((sample) => sample[index]).filter((row): row is SyllableJudgment => Boolean(row));
    const flagged = votes.find((row) => row.match !== "exact" && row.confidence >= 0.7);
    const base = votes[0] ?? { syllable: "", heard_as: "", match: "exact" as const, confidence: 0 };
    merged.push(
      flagged
        ? { syllable: base.syllable, heard_as: flagged.heard_as || base.heard_as, match: flagged.match, confidence: flagged.confidence }
        : { ...base, match: "exact" },
    );
  }
  return merged;
}

function hangulSpaced(text: string): string {
  const parts = text.match(/[가-힣]/g);
  return parts ? parts.join(" ") : "";
}

async function overLimit(ip: string): Promise<boolean> {
  try {
    const store = getStore({ name: "transcribe-eval-limit", consistency: "strong" });
    const key = createHash("sha256").update(ip).digest("hex").slice(0, 24);
    const now = Date.now();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const entry = await store.getWithMetadata(key, { type: "json", consistency: "strong" });
      const times = Array.isArray(entry?.data) ? (entry.data as number[]).filter((stamp) => now - stamp < 10 * 60 * 1000) : [];
      if (times.length >= 240) return true;
      times.push(now);
      if (entry === null) {
        const created = await store.setJSON(key, times, { onlyIfNew: true });
        if (created.modified) return false;
      } else {
        const saved = await store.setJSON(key, times, { onlyIfMatch: entry.etag });
        if (saved.modified) return false;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export const config: Config = {
  path: "/api/transcribe-eval",
  method: "POST",
};
