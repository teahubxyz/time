import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "../build.mjs";
import worker, { okBase, cleanChat, serviceWorker } from "../src/worker.js";

const env = { REV: "abc123", HOME: "https://pip.moe" };
const get = (path, init = {}) => worker.fetch(new Request("https://pip.yolopreneur.lol" + path, init), env);

test("src/assets.js is the build of public/ (run npm run build)", () => {
  assert.equal(readFileSync(new URL("../src/assets.js", import.meta.url), "utf8"), build());
});

test("the page comes with its revision, home and a strict CSP", async () => {
  const r = await get("/");
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /<meta name="pip-rev" content="abc123">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/pip\.moe\/og\.png">/);
  assert.doesNotMatch(html, /__HOME__|__REV__/);
  assert.match(r.headers.get("content-security-policy"), /script-src 'self'/);
  assert.equal(r.headers.get("x-frame-options"), "DENY");
  assert.equal((await get("/?p=abc")).status, 200, "share links land on the page");
});

test("assets, the service worker and the manifest are served", async () => {
  for (const [path, type] of [["/app.js", "text/javascript"], ["/pip.js", "text/javascript"], ["/app.css", "text/css"],
    ["/manifest.webmanifest", "application/manifest+json"], ["/favicon.svg", "image/svg+xml"]]) {
    const r = await get(path);
    assert.equal(r.status, 200, path);
    assert.ok(r.headers.get("content-type").startsWith(type), path);
  }
  const sw = await get("/sw.js");
  assert.equal(sw.headers.get("cache-control"), "no-cache");
  assert.match(await sw.text(), /pip-abc123/);
  assert.match(serviceWorker("x"), /startsWith\("\/api\/"\)/, "the service worker leaves the API alone");
  assert.equal((await get("/og.html")).status, 404, "og.html is a source, not a page");
  assert.equal((await get("/nope")).status, 404);
  assert.equal((await get("/favicon.ico")).status, 301);
});

test("health answers without a key", async () => {
  assert.deepEqual(await (await get("/api/health")).json(), { ok: true, rev: "abc123", byok: true });
});

test("the model proxy needs a key and a public https base", async () => {
  let r = await get("/api/chat", { method: "POST", body: "{}" });
  assert.equal(r.status, 401);
  assert.equal((await r.json()).code, "key");
  r = await get("/api/models", { headers: { "x-llm-key": "sk-test-12345678", "x-llm-base": "http://localhost:8080/v1" } });
  assert.equal(r.status, 400);
  r = await get("/api/chat", { method: "POST", headers: { "x-llm-key": "sk-test-12345678", origin: "https://evil.example" }, body: "{}" });
  assert.equal(r.status, 403);
  r = await get("/api/chat", { method: "POST", headers: { "x-llm-key": "sk-test-12345678" }, body: '{"model":"x"}' });
  assert.equal(r.status, 400);
  assert.equal((await get("/api/nope")).status, 404);
});

test("okBase refuses anything that isn't a public https host", () => {
  assert.ok(okBase("https://api.venice.ai/api/v1"));
  assert.ok(okBase("https://openrouter.ai/api/v1"));
  for (const b of ["http://api.venice.ai", "https://localhost/v1", "https://10.0.0.1/v1", "https://[::1]/v1", "https://user:pw@x.com",
    "https://x.com/v1?a=1", "https://box.internal/v1", "https://router.lan", "nope"]) assert.equal(okBase(b), false, b);
});

test("cleanChat passes only what a chat completion needs", () => {
  const out = cleanChat({ model: "mistral-small-3-2-24b-instruct", messages: [{ role: "system", content: "s", extra: 1 }, { role: "user", content: "hi" }],
    stream: true, temperature: 0.7, max_tokens: 400, stream_options: { include_usage: true }, venice_parameters: { include_venice_system_prompt: false, other: 1 },
    tools: [{}], user: "x" });
  assert.deepEqual(out, { model: "mistral-small-3-2-24b-instruct", messages: [{ role: "system", content: "s" }, { role: "user", content: "hi" }], stream: true,
    temperature: 0.7, max_tokens: 400, stream_options: { include_usage: true }, venice_parameters: { include_venice_system_prompt: false } });
  assert.equal(cleanChat({ model: "bad model", messages: [{ role: "user", content: "x" }] }), null);
  assert.equal(cleanChat({ model: "m", messages: [{ role: "tool", content: "x" }] }), null);
  assert.equal(cleanChat({ model: "m", messages: [] }), null);
  assert.equal(cleanChat({ model: "m", messages: [{ role: "user", content: "x" }], max_tokens: 99999 }).max_tokens, undefined);
});
