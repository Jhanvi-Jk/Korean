import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";
import { GoogleGenAI } from "@google/genai";

const MAX_BYTES = 1_000_000;
const MODEL = "gemini-3.8-flash";

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Send the recording with POST." }, { status: 405 });
  }

  const openai = Boolean(process.env.OPENAI_BASE_URL);
  const gemini = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_BASE_URL);
  if (!openai && !gemini) {
    return Response.json(
      {
        gateway: false,
        error: "The pronunciation checker isn't on for this site yet. It needs the Netlify AI gateway on a credit-based plan.",
      },
      { status: 503 },
    );
  }
  if (!gemini) {
    return Response.json(
      {
        gateway: true,
        audio: false,
        error: "This site's AI gateway has no Korean transcription model right now.",
      },
      { status: 503 },
    );
  }

  const audio = await req.arrayBuffer();
  if (audio.byteLength < 800) {
    return Response.json({ error: "That recording was too short to check." }, { status: 400 });
  }
  if (audio.byteLength > MAX_BYTES) {
    return Response.json({ error: "That recording is over 1 MB. Keep it under 10 seconds." }, { status: 413 });
  }

  const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
  if (await overLimit(ip)) {
    return Response.json({ error: "Too many checks just now. Wait a few minutes and try again." }, { status: 429 });
  }

  const mime = (req.headers.get("content-type") || "audio/webm").split(";")[0]?.trim() || "audio/webm";
  const target = new URL(req.url).searchParams.get("hint")?.slice(0, 80).trim() ?? "";
  if (!target) return Response.json({ error: "The line to check was missing." }, { status: 400 });

  try {
    const client = new GoogleGenAI({});
    const result = await client.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: "user",
          parts: [
            { text: assessPrompt(target) },
            { inlineData: { mimeType: mime, data: Buffer.from(audio).toString("base64") } },
          ],
        },
      ],
      config: { temperature: 0 },
    });
    const syllables = parseSyllables(result.text ?? "", target);
    const transcript = syllables.map((row) => hangulOnly(row.heard_as) || row.syllable).join("");
    return Response.json({ transcript, syllables, model: MODEL, provider: "gemini" });
  } catch {
    return Response.json({ error: "The checker didn't answer. Try the line again." }, { status: 502 });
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

function parseSyllables(text: string, target: string): { syllable: string; heard_as: string; match: string; confidence: number }[] {
  const expected = [...target].filter((char) => {
    const code = char.codePointAt(0) ?? 0;
    return code >= 0xac00 && code <= 0xd7a3;
  });
  const match = text.match(/\{[\s\S]*\}/);
  let rows: { syllable?: string; heard_as?: string; match?: string; confidence?: number }[] = [];
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as { syllables?: typeof rows };
      if (Array.isArray(parsed.syllables)) rows = parsed.syllables;
    } catch {
      rows = [];
    }
  }
  return expected.map((syllable, index) => {
    const row = rows[index];
    const mark = row?.match === "exact" || row?.match === "close" || row?.match === "wrong" ? row.match : "exact";
    return {
      syllable,
      heard_as: typeof row?.heard_as === "string" && row.heard_as ? row.heard_as : syllable,
      match: row ? mark : "exact",
      confidence: typeof row?.confidence === "number" ? row.confidence : 0,
    };
  });
}

function hangulOnly(text: string): string {
  const parts = text.match(/[가-힣]+/g);
  return parts ? parts.join("") : "";
}

async function overLimit(ip: string): Promise<boolean> {
  try {
    const store = getStore({ name: "transcribe-limit", consistency: "strong" });
    const key = createHash("sha256").update(ip).digest("hex").slice(0, 24);
    const now = Date.now();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const entry = await store.getWithMetadata(key, { type: "json", consistency: "strong" });
      const times = Array.isArray(entry?.data) ? (entry.data as number[]).filter((stamp) => now - stamp < 10 * 60 * 1000) : [];
      if (times.length >= 12) return true;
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
  path: "/api/transcribe",
  method: "POST",
};
