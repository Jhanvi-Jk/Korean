import { createHmac, timingSafeEqual } from "node:crypto";

export interface SessionClaims {
  sub: string;
  email: string;
  exp: number;
}

function b64url(bytes: Buffer | string): string {
  const buffer = typeof bytes === "string" ? Buffer.from(bytes) : bytes;
  return buffer.toString("base64url");
}

export function signSession(claims: SessionClaims, secret: string): string {
  const body = b64url(JSON.stringify(claims));
  const sig = createHmac("sha256", secret).update(body).digest();
  return `${body}.${b64url(sig)}`;
}

export function readSession(token: string, secret: string): SessionClaims | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret).update(body).digest();
  const actual = Buffer.from(sig, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionClaims;
    if (!claims.sub || !claims.email || claims.exp < Date.now()) return null;
    return claims;
  } catch {
    return null;
  }
}
