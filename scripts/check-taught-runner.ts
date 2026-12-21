import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});
try {
  await server.ssrLoadModule("/scripts/check-taught.ts");
  await server.ssrLoadModule("/scripts/check-mini.ts");
  await server.ssrLoadModule("/scripts/check-queue.ts");
  await server.ssrLoadModule("/scripts/check-recall.ts");
  await server.ssrLoadModule("/scripts/check-curriculum.ts");
} finally {
  await server.close();
}
