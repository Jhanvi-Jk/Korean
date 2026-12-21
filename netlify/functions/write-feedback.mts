import type { Config, Context } from "@netlify/functions";
import { GoogleGenAI } from "@google/genai";

export default async (req: Request, _context: Context) => {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "Cross-site requests are blocked." }, { status: 403 });
  }
  if (req.method !== "POST") return Response.json({ error: "Send the draft with POST." }, { status: 405 });
  const gemini = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_BASE_URL);
  if (!gemini) {
    return Response.json({ gateway: false, error: "AI feedback is off. The local rubric still works." }, { status: 503 });
  }
  const body = (await req.json()) as { text?: string; task?: string; model?: string };
  const text = (body.text ?? "").slice(0, 2000);
  if (!text.trim()) return Response.json({ error: "Write something first." }, { status: 400 });
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: process.env.GOOGLE_GEMINI_BASE_URL ? { baseUrl: process.env.GOOGLE_GEMINI_BASE_URL } : undefined,
  });
  const result = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: `You are a TOPIK writing tutor. Task ${body.task ?? ""}. Give 4 short English notes on length, ending consistency, required patterns, and one concrete fix. Do not rewrite the whole answer. Draft:\n${text}\nModel for comparison only:\n${body.model ?? ""}`,
  });
  return Response.json({ gateway: true, notes: result.text ?? "" });
};

export const config: Config = { path: "/api/write-feedback" };
