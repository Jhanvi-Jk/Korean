import { migrateState, type Persisted } from "./persist";

const PROGRESS = "/.netlify/functions/progress";
const AUTH = "/.netlify/functions/auth";
export const TOKEN_KEY = "hangyeoreum-token";

export type SyncResult =
  | { ok: true; state: Persisted }
  | { ok: false; status: number; message: string };

export function sessionToken(): string {
  return localStorage.getItem(TOKEN_KEY) ?? "";
}

export function saveToken(token: string) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function pushProgress(local: Persisted): Promise<SyncResult> {
  const token = sessionToken();
  if (!token) return { ok: false, status: 401, message: "Sign in again to sync." };
  try {
    const response = await fetch(PROGRESS, {
      method: "PUT",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(local),
    });
    if (response.status === 401) {
      saveToken("");
      return { ok: false, status: 401, message: "Sign in again to sync." };
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, status: response.status, message: body?.error ?? "Sync did not reach the server." };
    }
    return { ok: true, state: migrateState(await response.json()) };
  } catch {
    return { ok: false, status: 0, message: "The network did not answer. Your study stays on this device." };
  }
}

export interface AuthOk {
  ok: true;
  token: string;
  email: string;
  recoveryCode?: string;
}

export interface AuthFail {
  ok: false;
  status: number;
  message: string;
}

export async function authRequest(
  action: "signup" | "login" | "recover" | "delete",
  fields: { email?: string; password?: string; recoveryCode?: string } = {},
): Promise<AuthOk | AuthFail> {
  try {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (action === "delete") headers.authorization = `Bearer ${sessionToken()}`;
    const response = await fetch(AUTH, {
      method: "POST",
      headers,
      body: JSON.stringify({ action, ...fields }),
    });
    const body = (await response.json().catch(() => null)) as { error?: string; token?: string; email?: string; recoveryCode?: string } | null;
    if (!response.ok) {
      return { ok: false, status: response.status, message: body?.error ?? "That did not work." };
    }
    if (action === "delete") return { ok: true, token: "", email: "" };
    if (!body?.token || !body.email) return { ok: false, status: 500, message: "The server answer was incomplete." };
    saveToken(body.token);
    return { ok: true, token: body.token, email: body.email, recoveryCode: body.recoveryCode };
  } catch {
    return { ok: false, status: 0, message: "The network did not answer. Try again. Your study stays on this device." };
  }
}
