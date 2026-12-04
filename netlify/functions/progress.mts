import { getStore } from "@netlify/blobs";
import { claimsFrom, progressKey } from "./accounts.ts";
import { migrateState, type Persisted } from "../../src/lib/persist.ts";
import { mergeProgress } from "../../src/lib/sync-merge.ts";

export default async (req: Request) => {
  if (req.method !== "PUT") {
    return Response.json({ error: "Use PUT with the progress JSON." }, { status: 405 });
  }
  const claims = await claimsFrom(req);
  if (!claims) return Response.json({ error: "Sign in again to sync." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Progress JSON was not readable." }, { status: 400 });
  }
  const incoming = migrateState(body);
  try {
    const merged = await mergeAndStore(claims.sub, incoming);
    return Response.json(merged);
  } catch {
    return Response.json({ error: "Progress could not be saved." }, { status: 503 });
  }
};

async function mergeAndStore(userId: string, incoming: Persisted): Promise<Persisted> {
  const blobs = getStore({ name: "hangyeoreum", consistency: "strong" });
  const key = progressKey(userId);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const entry = await blobs.getWithMetadata(key, { type: "json", consistency: "strong" });
    if (entry === null) {
      const created = await blobs.setJSON(key, incoming, { onlyIfNew: true });
      if (created.modified) return incoming;
      continue;
    }
    const remote = migrateState(entry.data);
    const merged = mergeProgress(remote, incoming);
    const saved = await blobs.setJSON(key, merged, { onlyIfMatch: entry.etag });
    if (saved.modified) return merged;
  }
  throw new Error("progress conflict");
}
