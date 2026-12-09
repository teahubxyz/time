import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "../build.mjs";
import worker, { okBase, cleanChat, cleanImage, serviceWorker, emojiSources } from "../src/worker.js";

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
  assert.match(html, /<link rel="stylesheet" href="\/landing\.css">/, "/ is the landing page");
  assert.match(html, /href="\/chat"/, "it leads into the chat");
});

test("the chat lives at /chat; old share links and template links are sent there", async () => {
  const r = await get("/chat");
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /<script type="module" src="\/app\.js">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/pip\.moe\/chat">/);
  assert.match(r.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  const old = await get("/?p=abc");
  assert.equal(old.status, 302);
  assert.equal(old.headers.get("location"), "https://pip.yolopreneur.lol/chat?p=abc");
  assert.equal((await get("/?t=org")).headers.get("location"), "https://pip.yolopreneur.lol/chat?t=org");
  assert.equal((await get("/index.html")).status, 301);
  assert.equal((await get("/landing.html")).status, 301, "the page sources aren't served as files");
  const m = JSON.parse(await (await get("/manifest.webmanifest")).text());
  assert.equal(m.start_url, "/chat", "the installed app opens straight into the chat");
  assert.equal(m.id, "/", "and stays the same app for people who installed it already");
});

test("assets, the service worker and the manifest are served", async () => {
  for (const [path, type] of [["/app.js", "text/javascript"], ["/pip.js", "text/javascript"], ["/dot.js", "text/javascript"],
    ["/landing.js", "text/javascript"], ["/landing.css", "text/css"], ["/app.css", "text/css"],
    ["/manifest.webmanifest", "application/manifest+json"], ["/favicon.svg", "image/svg+xml"]]) {
    const r = await get(path);
    assert.equal(r.status, 200, path);
    assert.ok(r.headers.get("content-type").startsWith(type), path);
  }
  const sw = await get("/sw.js");
  assert.equal(sw.headers.get("cache-control"), "no-cache");
  const swText = await sw.text();
  assert.match(swText, /pip-abc123/);
  assert.match(swText, /"\/chat"/, "the service worker keeps both pages for offline");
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

test("cleanChat lets pictures in for eyes, and Venice's web and thinking switches", () => {
  const img = "data:image/png;base64,iVBORw0KGgo=";
  const out = cleanChat({ model: "m", messages: [{ role: "user", content: [{ type: "text", text: "what is it" }, { type: "image_url", image_url: { url: img, detail: "x" } }] }],
    venice_parameters: { enable_web_search: "auto", enable_web_citations: true, strip_thinking_response: true, character_slug: "nope" }, reasoning_effort: "low" });
  assert.deepEqual(out.messages[0].content[1], { type: "image_url", image_url: { url: img } });
  assert.deepEqual(out.venice_parameters, { enable_web_citations: true, strip_thinking_response: true, enable_web_search: "auto" });
  assert.equal(out.reasoning_effort, "low");
  assert.equal(cleanChat({ model: "m", messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: "javascript:alert(1)" } }] }] }), null);
  assert.equal(cleanChat({ model: "m", messages: [{ role: "assistant", content: [{ type: "text", text: "x" }] }] }), null, "only the user sends parts");
  const five = Array.from({ length: 5 }, () => ({ type: "image_url", image_url: { url: img } }));
  assert.equal(cleanChat({ model: "m", messages: [{ role: "user", content: five }] }), null, "four pictures at most");
});

test("cleanImage passes a model, a prompt and sizes only", () => {
  assert.deepEqual(cleanImage({ model: "flux-dev", prompt: " a fox ", width: 1024, height: 1024, format: "webp", steps: 99, hide_watermark: true }),
    { model: "flux-dev", prompt: "a fox", width: 1024, height: 1024, format: "webp" });
  assert.equal(cleanImage({ model: "flux dev", prompt: "x" }), null);
  assert.equal(cleanImage({ model: "m", prompt: "" }), null);
  assert.equal(cleanImage({ model: "m", prompt: "x", width: 99999 }).width, undefined);
});

test("the image endpoint needs a key like the rest", async () => {
  assert.equal((await get("/api/image", { method: "POST", body: "{}" })).status, 401);
  assert.equal((await get("/api/image", { method: "POST", headers: { "x-llm-key": "sk-test-12345678" }, body: '{"model":"m"}' })).status, 400);
});

test("Noto emoji come from two known places and nowhere else", async () => {
  assert.deepEqual(emojiSources("1f984", "webp"), ["https://fonts.gstatic.com/s/e/notoemoji/latest/1f984/512.webp"]);
  assert.match(emojiSources("1f469_200d_1f4bb", "png")[0], /noto-emoji@main\/png\/512\/emoji_u1f469_200d_1f4bb\.png$/);
  assert.equal(emojiSources("../etc", "png"), null);
  assert.equal(emojiSources("1F984", "png"), null, "lower case only");
  assert.equal((await get("/emoji/../../x.png")).status, 404);
});
