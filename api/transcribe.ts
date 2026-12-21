import { requireIdentity } from "../cursor/identity.ts";
import { refuseCrossSite } from "../src/server/guard.ts";

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;

  const target = new URL(request.url).searchParams.get("hint")?.slice(0, 80).trim() ?? "";
  if (!target) return Response.json({ error: "The line to check was missing." }, { status: 400 });

  const key = process.env.GEMINI_API_KEY?.trim() ?? "";
  if (!key) {
    return Response.json({
      local: true,
      transcript: "",
      syllables: [],
      error: "Use the browser listener. Local syllable scoring works without an AI key.",
    });
  }

  const audio = await request.arrayBuffer();
  if (audio.byteLength < 800) return Response.json({ error: "That recording was too short to check." }, { status: 400 });
  if (audio.byteLength > 1_000_000) return Response.json({ error: "That recording is over 1 MB." }, { status: 413 });

  try {
    const { GoogleGenAI } = await import("@google/genai");
    const client = new GoogleGenAI({ apiKey: key });
    const mime = (request.headers.get("content-type") || "audio/webm").split(";")[0]?.trim() || "audio/webm";
    const result = await client.models.generateContent({
      model: "gemini-3.8-flash",
      contents: [
        {
          role: "user",
          parts: [
            { text: `Score this Korean learner audio against: ${target}. Return JSON {"syllables":[{"syllable":"저","heard_as":"저","match":"exact","confidence":0.9}]}` },
            { inlineData: { mimeType: mime, data: Buffer.from(audio).toString("base64") } },
          ],
        },
      ],
    });
    const text = result.text ?? "";
    const match = text.match(/\{[\s\S]*\}/);
    const parsed = match ? (JSON.parse(match[0]) as { syllables?: { heard_as?: string; syllable?: string }[] }) : {};
    const syllables = Array.isArray(parsed.syllables) ? parsed.syllables : [];
    const transcript = syllables.map((row) => row.heard_as || row.syllable || "").join("");
    return Response.json({ transcript, syllables, provider: "gemini" });
  } catch {
    return Response.json({ local: true, transcript: "", syllables: [], error: "The AI checker did not answer. Use the browser listener." });
  }
}
