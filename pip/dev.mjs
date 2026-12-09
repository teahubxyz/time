// Run pip locally: `npm start`, then http://localhost:8788/ (rebuilds the assets first so public/ edits show up).
// Model calls go to the real provider with whatever key you put in the page; without one, pip runs in demo mode.
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { build } from "./build.mjs";

writeFileSync(new URL("./src/assets.js", import.meta.url), build());
const { default: worker } = await import("./src/worker.js");
const env = { REV: process.env.REV || "dev", HOME: process.env.HOME_URL || "" };
const port = Number(process.env.PORT || 8788);

createServer(async (q, s) => {
  const chunks = [];
  for await (const c of q) chunks.push(c);
  const body = chunks.length && q.method !== "GET" && q.method !== "HEAD" ? Buffer.concat(chunks) : undefined;
  const r = await worker.fetch(new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: q.headers, body, duplex: "half" }), env);
  s.writeHead(r.status, Object.fromEntries(r.headers));
  if (r.body) for await (const chunk of r.body) s.write(chunk);
  s.end();
}).listen(port, () => console.log(`pip on http://localhost:${port}/`));
