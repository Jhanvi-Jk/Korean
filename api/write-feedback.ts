import { requireIdentity } from "../cursor/identity.ts";
import { refuseCrossSite } from "../src/server/guard.ts";

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  const key = process.env.GEMINI_API_KEY?.trim() ?? "";
  if (!key) return Response.json({ gateway: false, notes: "" }, { status: 503 });
  const body = (await request.json()) as { text?: string; task?: string; model?: string };
  const text = (body.text ?? "").slice(0, 2000);
  if (!text.trim()) return Response.json({ error: "Write something first." }, { status: 400 });
  try {
    const { GoogleGenAI } = await import("@google/genai");
    const client = new GoogleGenAI({ apiKey: key });
    const result = await client.models.generateContent({
      model: "gemini-3.8-flash",
      contents: `TOPIK writing tutor. Task ${body.task ?? ""}. Four short English notes. Draft:\n${text}`,
    });
    return Response.json({ gateway: true, notes: result.text ?? "" });
  } catch {
    return Response.json({ gateway: false, notes: "" }, { status: 503 });
  }
}
