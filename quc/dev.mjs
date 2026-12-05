// Run the Worker locally: `npm start` in quc/, then http://localhost:8787/
// Like production, the page sends your own Venice key with each request (paste it in the key box) and the agent uses the real
// models; without a key, dev gives canned offline answers instead of asking for one (ALLOW_OFFLINE).
import { createServer } from "node:http";
import worker from "./src/worker.js";
import { memoryStore } from "./src/runs.js";

const env = { REV: "dev", KV: memoryStore(), ALLOW_OFFLINE: "1" };

createServer(async (q, s) => {
  const chunks = [];
  for await (const c of q) chunks.push(c);
  const body = chunks.length && q.method !== "GET" && q.method !== "HEAD" ? Buffer.concat(chunks) : undefined;
  const r = await worker.fetch(new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: q.headers, body }), env);
  s.writeHead(r.status, Object.fromEntries(r.headers));
  s.end(Buffer.from(await r.arrayBuffer()));
}).listen(process.env.PORT || 8787, () => console.log(`quc on http://localhost:${process.env.PORT || 8787}/`));
