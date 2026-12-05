import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";
import { GoogleGenAI } from "@google/genai";

const MAX_BYTES = 1_000_000;
const MODELS = ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-flash-latest"];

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
  const hint = new URL(req.url).searchParams.get("hint")?.slice(0, 80).trim() ?? "";
  const prompt = hint
    ? `The speaker intended something close to: ${hint}. Transcribe exactly what you hear in Hangul, including mistakes. Do not replace it with the intended sentence. Output only Hangul.`
    : "Transcribe this Korean speech verbatim in Hangul. Do not translate. Do not correct pronunciation, spelling, or grammar. Output only the Hangul you hear.";

  try {
    const client = new GoogleGenAI({});
    let lastError = "The checker could not read that recording.";
    for (const model of MODELS) {
      try {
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
          config: { temperature: 0 },
        });
        const transcript = hangulOnly(result.text ?? "");
        if (!transcript) {
          lastError = "No Hangul came back from the checker.";
          continue;
        }
        return Response.json({ transcript, model, provider: "gemini" });
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (/not found|invalid model|unsupported|404/i.test(message)) {
          lastError = message;
          continue;
        }
        return Response.json({ error: "The checker didn't answer. Try the line again." }, { status: 502 });
      }
    }
    return Response.json({ error: lastError }, { status: 502 });
  } catch {
    return Response.json({ error: "The checker didn't answer. Try the line again." }, { status: 502 });
  }
};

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
