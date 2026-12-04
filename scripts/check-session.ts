import assert from "node:assert/strict";
import { readSession, signSession } from "../netlify/functions/session.ts";

const secret = "test-secret";
const token = signSession({ sub: "user-1", email: "mina@example.com", exp: Date.now() + 60_000 }, secret);
const claims = readSession(token, secret);
assert.equal(claims?.email, "mina@example.com");
assert.equal(readSession(token, "other"), null);
assert.equal(readSession(token.slice(0, -2) + "aa", secret), null);
const expired = signSession({ sub: "user-1", email: "mina@example.com", exp: Date.now() - 1000 }, secret);
assert.equal(readSession(expired, secret), null);
console.log("session ok");
