import { getDatabase } from "@netlify/database";
import { getUser } from "@netlify/identity";
import { migrateState, type Persisted } from "../../src/lib/persist.ts";
import { mergeProgress } from "../../src/lib/sync-merge.ts";

export default async (req: Request) => {
  if (req.method !== "PUT") {
    return Response.json({ error: "Use PUT with the progress JSON." }, { status: 405 });
  }

  const user = await getUser();
  if (!user?.id) {
    return Response.json({ error: "Sign in to sync." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Progress JSON was not readable." }, { status: 400 });
  }
  const incoming = migrateState(body);

  try {
    const merged = await mergeAndStore(user.id, incoming);
    return Response.json(merged);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "";
    const ready = !/not been configured|database not found|ECONNREFUSED/i.test(detail);
    return Response.json(
      {
        error: ready
          ? "Progress could not be saved."
          : "Netlify Database is not ready yet. Enable it on a credit-based plan and redeploy.",
      },
      { status: 503 },
    );
  }
};

async function mergeAndStore(userId: string, incoming: Persisted): Promise<Persisted> {
  const db = getDatabase();
  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query<{ payload: unknown }>(
      "SELECT payload FROM progress WHERE user_id = $1 FOR UPDATE",
      [userId],
    );
    const row = existing.rows[0];
    const remote = row ? migrateState(row.payload) : null;
    const merged = remote ? mergeProgress(remote, incoming) : incoming;
    await client.query(
      `INSERT INTO progress (user_id, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (user_id)
       DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [userId, JSON.stringify(merged)],
    );
    await client.query("COMMIT");
    return merged;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
