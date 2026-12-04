import { migrateState, type Persisted } from "./persist";

const ENDPOINT = "/.netlify/functions/progress";

export type SyncResult =
  | { ok: true; state: Persisted }
  | { ok: false; status: number; message: string };

export async function pushProgress(local: Persisted): Promise<SyncResult> {
  try {
    const response = await fetch(ENDPOINT, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(local),
    });
    if (response.status === 401) {
      return { ok: false, status: 401, message: "Sign in again to sync." };
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      return {
        ok: false,
        status: response.status,
        message: body?.error ?? "Sync did not reach the server.",
      };
    }
    return { ok: true, state: migrateState(await response.json()) };
  } catch {
    return { ok: false, status: 0, message: "Offline. This device keeps your progress." };
  }
}
