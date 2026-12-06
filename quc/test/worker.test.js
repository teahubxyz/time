import test from "node:test";
import assert from "node:assert/strict";
import worker, { validate } from "../src/worker.js";

const get = (path, env = {}, method = "GET") => worker.fetch(new Request("http://x" + path, { method }), env);

test("health reports ok, the revision, and that visitors bring their own key", async () => {
  const r = await get("/api/health", { REV: "abc" });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, rev: "abc", byok: true });
});

test("the page is responsive html, the motif is an svg, unknown paths 404", async () => {
  const r = await get("/");
  assert.match(r.headers.get("content-type"), /text\/html/);
  const html = await r.text();
  assert.match(html, /name="viewport" content="width=device-width/);
  assert.match(html, /<form id="form"/);
  assert.match(html, /Replays are public/);
  assert.match(html, /<input id="key" type="password"/);
  assert.match(html, /not affiliated with any of them/);
  assert.match(html, /<select id="provider">/);
  assert.match(html, /value="openrouter"/);
  const svg = await get("/chair.svg");
  assert.equal(svg.headers.get("content-type"), "image/svg+xml");
  assert.match(await svg.text(), /^<svg/);
  assert.equal((await get("/nope")).status, 404);
  assert.equal((await get("/run/a/b")).status, 404);
  assert.equal((await get("/", {}, "POST")).status, 405);
});

test("validate accepts a repo + task and rejects bad shapes", () => {
  const task = "Fix the flaky date test";
  assert.deepEqual(validate("https://github.com/a/b", task), {});
  assert.deepEqual(validate("https://github.com/a/b.git/", task), {});
  for (const bad of ["", "github.com/a/b", "http://github.com/a/b", "https://gitlab.com/a/b", "https://github.com/a", "https://github.com/a/b/tree/x"])
    assert.ok(validate(bad, task).repo, bad);
  assert.ok(validate("https://github.com/a/b", "short").task);
  assert.ok(validate("https://github.com/a/b", "x".repeat(201)).task);
});

test("the shipped script parses", async () => {
  const html = await (await get("/run/abc123def0")).text();
  new Function(html.match(/<script type="module">([\s\S]*)<\/script>/)[1]);
});

test("standard issue: manifest, icons, preview card and service worker are served, and assets.js is up to date", async () => {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [new URL("../assets/build.mjs", import.meta.url).pathname, "--check"]);
  const man = await get("/manifest.webmanifest");
  assert.equal(man.headers.get("cache-control"), "no-cache");
  const m = await man.json();
  assert.equal(m.display, "standalone");
  assert.deepEqual(m.icons.map((i) => i.sizes + " " + i.purpose), ["192x192 any", "512x512 any", "512x512 maskable"]);
  for (const p of ["/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png", "/favicon-32.png", "/og.png"]) {
    const r = await get(p);
    assert.equal(r.headers.get("content-type"), "image/png", p);
    assert.deepEqual([...new Uint8Array(await r.arrayBuffer()).slice(0, 4)], [0x89, 0x50, 0x4e, 0x47], p);
  }
  const sw = await get("/sw.js");
  assert.equal(sw.headers.get("cache-control"), "no-cache");
  assert.match(await sw.text(), /startsWith\("\/api\/"\)/);
  const html = await (await get("/")).text();
  for (const tag of ['rel="manifest"', 'property="og:image" content="https://quc.lol/og.png"', 'name="twitter:card" content="summary_large_image"', "viewport-fit=cover", 'register("/sw.js")'])
    assert.ok(html.includes(tag), tag);
  assert.equal((await get("/toString")).status, 404);
});

test("the tour: /tour redirects, the player page and the live composition are served, fonts are binary", async () => {
  const r = await get("/tour");
  assert.equal(r.status, 301);
  assert.equal(r.headers.get("location"), "http://x/tour/");
  const page = await get("/tour/");
  assert.match(page.headers.get("content-type"), /text\/html/);
  const html = await page.text();
  assert.match(html, /<hyperframes-player src="film\/index.html"/);
  assert.match(html, /@hyperframes\/player@/);
  const film = await (await get("/tour/film/index.html")).text();
  assert.match(film, /hyperframe\.runtime\.iife\.js/);
  assert.match(film, /data-composition-src="compositions\/end.html"/);
  assert.match(await (await get("/tour/film/compositions/end.html")).text(), /Watch again/);
  assert.match(await (await get("/tour/film/compositions/end.html")).text(), /quc: "go"/);
  assert.match(html, /quc === "go"\) location\.href = "\/"/);
  const font = await get("/tour/film/assets/fonts/young-serif.woff2");
  assert.equal(font.headers.get("content-type"), "font/woff2");
  assert.deepEqual([...new Uint8Array(await font.arrayBuffer()).slice(0, 4)], [0x77, 0x4f, 0x46, 0x32]);
  assert.match(await (await get("/")).text(), /href="\/tour\/"/);
});

test("/favicon.ico points at the bare chair", async () => {
  const r = await get("/favicon.ico");
  assert.equal(r.status, 301);
  assert.match(r.headers.get("location"), /\/favicon-32\.png/);
});

test("the tour MP4 is served as video", async () => {
  const r = await get("/tour/quc-tour.mp4");
  assert.equal(r.headers.get("content-type"), "video/mp4");
  const head = new Uint8Array(await r.arrayBuffer()).slice(4, 8);
  assert.equal(String.fromCharCode(...head), "ftyp");
});

test("the tour has sound: Alba's lines and the bed are served as audio", async () => {
  const film = await (await get("/tour/film/index.html")).text();
  assert.match(film, /<audio id="vo-1"[^>]*src="assets\/audio\/v1\.mp3"/);
  assert.match(film, /<audio id="bed"/);
  const r = await get("/tour/film/assets/audio/v1.mp3");
  assert.equal(r.headers.get("content-type"), "audio/mpeg");
  assert.match(await (await get("/tour/")).text(), /id="snd"/);
});

test("media answers byte ranges (iPhone Safari needs them)", async () => {
  const r = await worker.fetch(new Request("http://x/tour/quc-tour.mp4", { headers: { range: "bytes=0-7" } }), {});
  assert.equal(r.status, 206);
  assert.match(r.headers.get("content-range"), /^bytes 0-7\/\d+$/);
  assert.equal(String.fromCharCode(...new Uint8Array(await r.arrayBuffer()).slice(4, 8)), "ftyp");
});

test("the tour waits for a tap (so it plays with sound), and the homepage can play it in the hero", async () => {
  const tour = await (await get("/tour/")).text();
  assert.match(tour, /id="go"/);
  assert.doesNotMatch(tour, /<hyperframes-player[^>]*\bmuted\b/);
  const home = await (await get("/")).text();
  assert.match(home, /id="tour-go" href="\/tour\/"/);
  assert.match(home, /function inlineTour/);
});
