import { randomBytes, randomUUID } from "node:crypto";
import {
  hashSecret,
  issueSession,
  matches,
  normalizeEmail,
  recoveryCode,
  store,
  userKey,
  progressKey,
  claimsFrom,
  type UserRecord,
} from "./accounts.ts";

interface Body {
  action?: string;
  email?: string;
  password?: string;
  recoveryCode?: string;
}

export default async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Use POST." }, { status: 405 });
  }
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: "The request was not readable." }, { status: 400 });
  }
  try {
    if (body.action === "signup") return await signup(body);
    if (body.action === "login") return await login(body);
    if (body.action === "recover") return await recover(body);
    if (body.action === "delete") return await remove(req);
    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch {
    return Response.json({ error: "The account store did not answer. Try again in a moment." }, { status: 503 });
  }
};

function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function signup(body: Body): Promise<Response> {
  const email = normalizeEmail(body.email ?? "");
  const password = body.password ?? "";
  if (!validEmail(email)) return Response.json({ error: "Enter a real email address." }, { status: 400 });
  if (password.length < 8) return Response.json({ error: "Use at least 8 characters." }, { status: 400 });
  const salt = randomBytes(16);
  const recovery = recoveryCode();
  const recoverySalt = randomBytes(16);
  const user: UserRecord = {
    id: randomUUID(),
    email,
    salt: salt.toString("base64"),
    hash: await hashSecret(password, salt),
    recoverySalt: recoverySalt.toString("base64"),
    recoveryHash: await hashSecret(recovery, recoverySalt),
    createdAt: new Date().toISOString(),
  };
  const created = await store().setJSON(userKey(email), user, { onlyIfNew: true });
  if (!created.modified) return Response.json({ error: "That email already has an account." }, { status: 409 });
  return Response.json({ token: await issueSession(user), email, recoveryCode: recovery });
}

async function login(body: Body): Promise<Response> {
  const email = normalizeEmail(body.email ?? "");
  const password = body.password ?? "";
  const user = await store().get(userKey(email), { type: "json", consistency: "strong" });
  if (!user) return Response.json({ error: "No account for that email." }, { status: 401 });
  const record = user as UserRecord;
  if (!(await matches(password, record.salt, record.hash))) {
    return Response.json({ error: "Wrong password." }, { status: 401 });
  }
  return Response.json({ token: await issueSession(record), email: record.email });
}

async function recover(body: Body): Promise<Response> {
  const email = normalizeEmail(body.email ?? "");
  const code = (body.recoveryCode ?? "").trim().toUpperCase();
  const password = body.password ?? "";
  if (password.length < 8) return Response.json({ error: "Use at least 8 characters." }, { status: 400 });
  const blobs = store();
  const entry = await blobs.getWithMetadata(userKey(email), { type: "json", consistency: "strong" });
  if (entry === null) return Response.json({ error: "No account for that email." }, { status: 401 });
  const record = entry.data as UserRecord;
  if (!(await matches(code, record.recoverySalt, record.recoveryHash))) {
    return Response.json({ error: "That recovery code does not match." }, { status: 401 });
  }
  const salt = randomBytes(16);
  const next: UserRecord = { ...record, salt: salt.toString("base64"), hash: await hashSecret(password, salt) };
  const saved = await blobs.setJSON(userKey(email), next, { onlyIfMatch: entry.etag });
  if (!saved.modified) return Response.json({ error: "Try that recovery again." }, { status: 409 });
  return Response.json({ token: await issueSession(next), email });
}

async function remove(req: Request): Promise<Response> {
  const claims = await claimsFrom(req);
  if (!claims) return Response.json({ error: "Sign in again." }, { status: 401 });
  const blobs = store();
  await blobs.delete(userKey(claims.email));
  await blobs.delete(progressKey(claims.sub));
  return Response.json({ ok: true });
}
