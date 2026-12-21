import { getIdentity } from "../cursor/identity.ts";

export async function GET(request: Request) {
  const identity = await getIdentity(request);
  if (!identity.verified || identity.kind !== "person") {
    return Response.json({ signedIn: false }, { status: 401, headers: { "cache-control": "private, no-store" } });
  }
  return Response.json(
    { signedIn: true, email: identity.email, name: identity.name },
    { headers: { "cache-control": "private, no-store" } },
  );
}
