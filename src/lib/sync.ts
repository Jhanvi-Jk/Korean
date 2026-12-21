import { migrateState, type Persisted } from "./persist";

export type SyncResult =
  | { ok: true; state: Persisted }
  | { ok: false; status: number; message: string };

export async function readViewer(): Promise<{ email: string; name: string } | null> {
  try {
    const response = await fetch("/api/me");
    if (!response.ok) return null;
    const body = (await response.json()) as { signedIn?: boolean; email?: string; name?: string };
    if (!body.signedIn) return null;
    return { email: body.email || "Signed in", name: body.name || "" };
  } catch {
    return null;
  }
}

export async function pushProgress(local: Persisted): Promise<SyncResult> {
  try {
    const response = await fetch("/api/progress", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(local),
    });
    if (response.status === 401) return { ok: false, status: 401, message: "Sign in again to sync." };
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, status: response.status, message: body?.error ?? "Sync did not reach the server." };
    }
    return { ok: true, state: migrateState(await response.json()) };
  } catch {
    return { ok: false, status: 0, message: "The network did not answer. Your study stays on this device." };
  }
}
