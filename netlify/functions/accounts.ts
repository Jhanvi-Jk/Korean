import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { readSession, signSession, type SessionClaims } from "./session.ts";

const STORE = "hangyeoreum";

export interface UserRecord {
  id: string;
  email: string;
  salt: string;
  hash: string;
  recoverySalt: string;
  recoveryHash: string;
  createdAt: string;
}

function store() {
  return getStore({ name: STORE, consistency: "strong" });
}

function envSecret(): string | undefined {
  const holder = globalThis as {
    Netlify?: { env: { get(name: string): string | undefined } };
    process?: { env?: Record<string, string | undefined> };
  };
  return holder.Netlify?.env.get("AUTH_SECRET") || holder.process?.env?.AUTH_SECRET;
}

export async function signingSecret(): Promise<string> {
  const fromEnv = envSecret();
  if (fromEnv) return fromEnv;
  const blobs = store();
  const existing = await blobs.get("secret", { consistency: "strong", type: "text" });
  if (existing) return existing;
  const fresh = randomBytes(32).toString("base64url");
  const created = await blobs.set("secret", fresh, { onlyIfNew: true });
  if (created.modified) return fresh;
  const again = await blobs.get("secret", { consistency: "strong", type: "text" });
  if (!again) throw new Error("The signing secret could not be stored.");
  return again;
}

function scryptHash(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, { N: 16384, r: 8, p: 1 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashSecret(password: string, salt: Buffer): Promise<string> {
  return (await scryptHash(password, salt)).toString("base64");
}

export async function matches(password: string, saltB64: string, hashB64: string): Promise<boolean> {
  const salt = Buffer.from(saltB64, "base64");
  const actual = await scryptHash(password, salt);
  const expected = Buffer.from(hashB64, "base64");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function userKey(email: string): string {
  return `user:${encodeURIComponent(email)}`;
}

export function progressKey(userId: string): string {
  return `progress:${userId}`;
}

export function recoveryCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

export async function issueSession(user: UserRecord): Promise<string> {
  const secret = await signingSecret();
  const claims: SessionClaims = {
    sub: user.id,
    email: user.email,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
  };
  return signSession(claims, secret);
}

export async function claimsFrom(req: Request): Promise<SessionClaims | null> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  return readSession(token, await signingSecret());
}

export { store };
