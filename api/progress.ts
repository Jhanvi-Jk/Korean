import { requireIdentity } from "../cursor/identity.ts";
import { migrateState, type Persisted } from "../src/lib/persist.ts";
import { mergeProgress } from "../src/lib/sync-merge.ts";
import { sql } from "../src/server/db.ts";
import { refuseCrossSite } from "../src/server/guard.ts";

export async function PUT(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind !== "person") return Response.json({ error: "Sign in to sync." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Progress JSON was not readable." }, { status: 400 });
  }
  const incoming = migrateState(body);
  const owner = `${identity.stage}:${identity.sub}`;
  const rows = await sql<{ state: Persisted }>("select state from progress where owner = $1", [owner]);
  const merged = rows[0] ? mergeProgress(migrateState(rows[0].state), incoming) : incoming;
  await sql(
    `insert into progress (owner, state, updated_at) values ($1, $2::jsonb, now())
     on conflict (owner) do update set state = excluded.state, updated_at = now()`,
    [owner, JSON.stringify(merged)],
  );
  return Response.json(merged, { headers: { "cache-control": "private, no-store" } });
}
