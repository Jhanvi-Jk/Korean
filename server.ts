import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { GET as me } from "./api/me.ts";
import { PUT as progress } from "./api/progress.ts";
import { POST as transcribe } from "./api/transcribe.ts";
import { POST as writeFeedback } from "./api/write-feedback.ts";

const port = Number(process.env.PORT || 47321);
const root = join(process.cwd(), "dist");

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

async function bodyOf(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

async function toRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host || "127.0.0.1";
  const url = `http://${host}${req.url || "/"}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  const method = req.method || "GET";
  const body = method === "GET" || method === "HEAD" ? undefined : await bodyOf(req);
  return new Request(url, { method, headers, body: body ? new Uint8Array(body) : undefined });
}

async function send(res: ServerResponse, response: Response) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(Buffer.from(await response.arrayBuffer()));
}

createServer(async (req, res) => {
  try {
    const path = (req.url || "/").split("?")[0] || "/";
    if (path === "/api/me") return send(res, await me(await toRequest(req)));
    if (path === "/api/progress" && req.method === "PUT") return send(res, await progress(await toRequest(req)));
    if (path === "/api/transcribe" && req.method === "POST") return send(res, await transcribe(await toRequest(req)));
    if (path === "/api/write-feedback" && req.method === "POST") return send(res, await writeFeedback(await toRequest(req)));
    if (path.startsWith("/api/")) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }
    const safe = normalize(path).replace(/^(\.\.[/\\])+/, "");
    let file = join(root, safe === "/" ? "index.html" : safe);
    try {
      const info = await stat(file);
      if (info.isDirectory()) file = join(file, "index.html");
    } catch {
      file = join(root, "index.html");
    }
    const data = await readFile(file);
    res.setHeader("content-type", types[extname(file)] || "application/octet-stream");
    res.end(data);
  } catch {
    res.statusCode = 500;
    res.end("Server error");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`listening on http://127.0.0.1:${port}`);
});
