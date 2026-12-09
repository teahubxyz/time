// pip.moe: the page and a thin model proxy in one Worker (no dependencies; dev.mjs runs the same module under Node).
//   GET  /                     the landing page (landing.html with its revision and home address filled in)
//   GET  /chat                 the chat (index.html, likewise); old /?p= share links land here
//   GET  /sw.js                the service worker, written for this revision, never cached
//   GET  /app.js, /pip.js, /app.css, /manifest.webmanifest, icons, /og.png ...   from assets.js (built from public/)
//   GET  /emoji/<seq>.png      a Noto emoji, still (googlefonts/noto-emoji, Apache 2.0); <seq> is its code points in hex, joined by _
//   GET  /emoji/<seq>.webp     the same emoji animated (Noto Animated Emoji, CC BY 4.0), when Google has drawn one
//   GET  /api/health           {ok, rev}
//   GET  /api/models?type=all  the provider's model list (Venice: every modality) needs x-llm-key (+ x-llm-base)
//   POST /api/chat             one chat completion, streamed straight through   needs x-llm-key (+ x-llm-base)
//   POST /api/image            one picture: Venice /image/generate, else /images/generations, as {images: [base64]}
// Bring your own key, any OpenAI-compatible provider: the key and base URL live in the visitor's browser and arrive with
// each model request. The Worker checks their shape, hands them to the provider and never stores or logs them.
// Bindings: REV (revision), HOME (canonical origin, e.g. https://pip.moe).
import { ASSETS } from "./assets.js";

export const VENICE = "https://api.venice.ai/api/v1";
const NEED_KEY = "pip needs a key to think: Venice, OpenRouter, OpenAI or any OpenAI-compatible provider. It stays in your browser.";
const MODEL = /^[\w.:\/@+-]{1,120}$/;
const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

// A base URL pip may call: https, a real public hostname (no IP literals, localhost or internal names), no credentials or query.
export function okBase(s) {
  let u;
  try { u = new URL(s); } catch { return false; }
  const h = u.hostname;
  return u.protocol === "https:" && !u.username && !u.password && !u.search && !u.hash && h.includes(".")
    && !/^[\d.]+$/.test(h) && !h.includes(":") && !/^\[/.test(h) && !/(^|\.)(localhost|local|internal|lan|home|arpa)$/i.test(h);
}

function llmOf(req) {
  const key = (req.headers.get("x-llm-key") || "").trim();
  const base = ((req.headers.get("x-llm-base") || "").trim() || VENICE).replace(/\/+$/, "");
  if (!/^[\x21-\x7e]{8,512}$/.test(key)) return { error: json({ error: NEED_KEY, code: "key" }, 401) };
  if (!okBase(base)) return { error: json({ error: "That base URL won't do: it needs https and a public hostname, like https://openrouter.ai/api/v1.", code: "base" }, 400) };
  return { key, base };
}

const IMAGE_URL = /^(data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s"'<>]+)$/;
const TYPES = new Set(["all", "text", "image", "video", "music", "tts", "asr", "embedding", "upscale", "inpaint", "code"]);

/** A message's content: a string, or text and image parts (at most 4 images, 10 MB each as data URLs). */
function cleanContent(c) {
  if (typeof c === "string") return c.length <= 60000 ? c : null;
  if (!Array.isArray(c) || !c.length || c.length > 12) return null;
  const out = [];
  let images = 0;
  for (const part of c) {
    if (part && part.type === "text" && typeof part.text === "string" && part.text.length <= 60000) out.push({ type: "text", text: part.text });
    else if (part && part.type === "image_url" && part.image_url && typeof part.image_url.url === "string" && part.image_url.url.length <= 10_000_000
      && IMAGE_URL.test(part.image_url.url) && ++images <= 4) out.push({ type: "image_url", image_url: { url: part.image_url.url } });
    else return null;
  }
  return out;
}

// Only the fields a chat completion needs go upstream, each checked.
export function cleanChat(b) {
  if (!b || typeof b !== "object") return null;
  if (typeof b.model !== "string" || !MODEL.test(b.model)) return null;
  if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > 80) return null;
  const messages = [];
  for (const m of b.messages) {
    const content = m && ["system", "user", "assistant"].includes(m.role) ? cleanContent(m.content) : null;
    if (content === null || (typeof content !== "string" && m.role !== "user")) return null;
    messages.push({ role: m.role, content });
  }
  const out = { model: b.model, messages, stream: b.stream === true };
  if (typeof b.temperature === "number" && b.temperature >= 0 && b.temperature <= 2) out.temperature = b.temperature;
  if (Number.isInteger(b.max_tokens) && b.max_tokens > 0 && b.max_tokens <= 4000) out.max_tokens = b.max_tokens;
  if (out.stream && b.stream_options && b.stream_options.include_usage === true) out.stream_options = { include_usage: true };
  const v = b.venice_parameters;
  if (v && typeof v === "object") {
    const vp = {};
    for (const k of ["include_venice_system_prompt", "enable_web_citations", "strip_thinking_response", "disable_thinking"])
      if (typeof v[k] === "boolean") vp[k] = v[k];
    if (["auto", "on", "off"].includes(v.enable_web_search)) vp.enable_web_search = v.enable_web_search;
    if (Object.keys(vp).length) out.venice_parameters = vp;
  }
  if (["none", "minimal", "low", "medium", "high"].includes(b.reasoning_effort)) out.reasoning_effort = b.reasoning_effort;
  if (b.usage && b.usage.include === true) out.usage = { include: true };   // OpenRouter: cost in the usage block
  return out;
}

const passThrough = (r) => new Response(r.body, {
  status: r.status,
  headers: { "content-type": r.headers.get("content-type") || "application/json", "cache-control": "no-store" },
});

// One picture request: model, prompt and a few sizes; nothing else goes upstream.
export function cleanImage(b) {
  if (!b || typeof b !== "object" || typeof b.model !== "string" || !MODEL.test(b.model)) return null;
  if (typeof b.prompt !== "string" || !b.prompt.trim() || b.prompt.length > 7500) return null;
  const out = { model: b.model, prompt: b.prompt.trim() };
  for (const k of ["width", "height"]) if (Number.isInteger(b[k]) && b[k] >= 256 && b[k] <= 2048) out[k] = b[k];
  if (["webp", "png", "jpeg"].includes(b.format)) out.format = b.format;
  if (typeof b.negative_prompt === "string" && b.negative_prompt.length <= 2000) out.negative_prompt = b.negative_prompt;
  if (typeof b.safe_mode === "boolean") out.safe_mode = b.safe_mode;
  return out;
}

async function image(req, env, url, l) {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "cross-site request" }, 403);
  let body;
  try { body = cleanImage(JSON.parse(await req.text())); } catch { body = null; }
  if (!body) return json({ error: "That isn't a picture request pip can pass on." }, 400);
  const venice = new URL(l.base).hostname === "api.venice.ai";
  const r = await fetch(l.base + (venice ? "/image/generate" : "/images/generations"), {
    method: "POST",
    headers: { authorization: `Bearer ${l.key}`, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(venice ? body : { model: body.model, prompt: body.prompt, n: 1, size: `${body.width || 1024}x${body.height || 1024}`, response_format: "b64_json" }),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) return json({ error: (data && data.error && (data.error.message || data.error)) || `The provider said ${r.status}.` }, r.ok ? 502 : r.status);
  const images = venice ? data.images || [] : (data.data || []).map((d) => d.b64_json).filter(Boolean);
  if (!images.length) return json({ error: "The provider sent no picture back (it may have been filtered)." }, 502);
  return json({ images: images.slice(0, 1), format: body.format || "webp", blurred: r.headers.get("x-venice-is-blurred") === "true" });
}

async function api(req, env, url) {
  const path = url.pathname;
  if (path === "/api/health") return json({ ok: true, rev: env.REV || "", byok: true });
  if (path !== "/api/models" && path !== "/api/chat" && path !== "/api/image") return json({ error: "not found" }, 404);
  const l = llmOf(req);
  if (l.error) return l.error;
  if (path === "/api/models") {
    if (req.method !== "GET") return json({ error: "method not allowed" }, 405);
    const type = url.searchParams.get("type");
    const q = type && TYPES.has(type) ? `?type=${type}` : "";
    return passThrough(await fetch(l.base + "/models" + q, { headers: { authorization: `Bearer ${l.key}`, accept: "application/json" } }));
  }
  if (path === "/api/image") return image(req, env, url, l);
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "cross-site request" }, 403);
  const text = await req.text();
  if (text.length > 16_000_000) return json({ error: "That conversation is too long to send in one go." }, 413);
  let body;
  try { body = cleanChat(JSON.parse(text)); } catch { body = null; }
  if (!body) return json({ error: "That isn't a chat request pip can pass on." }, 400);
  const r = await fetch(l.base + "/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${l.key}`, "content-type": "application/json", accept: body.stream ? "text/event-stream" : "application/json",
      "http-referer": env.HOME || url.origin, "x-title": "pip.moe" },
    body: JSON.stringify(body),
  });
  return passThrough(r);
}

export function serviceWorker(rev) {
  const shell = ["/", "/chat", "/app.css", "/app.js", "/pip.js", "/dot.js", "/landing.css", "/landing.js", "/manifest.webmanifest", "/favicon.svg", "/favicon-32.png", "/icon-192.png"];
  return `// pip's service worker, revision ${rev}: network first, the cache when offline. Never touches /api/.
const C = "pip-${rev}";
const SHELL = ${JSON.stringify(shell)};
self.addEventListener("install", (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  const page = u.pathname === "/chat" ? "/chat" : "/";
  const key = e.request.mode === "navigate" ? page : e.request;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && !r.redirected) { const copy = r.clone(); caches.open(C).then((c) => c.put(key, copy)); }
    return r;
  }).catch(() => caches.match(key).then((r) => r || caches.match(page))));
});
`;
}

// Cloudflare's own analytics beacon is the one outside script allowed (the zone injects it).
const CSP = "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
  + "connect-src 'self' https://cloudflareinsights.com; "
  + "manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

// Noto's emoji, served from here so the page stays same-origin (and the service worker keeps them for offline).
const SEQ = /^[0-9a-f]{2,6}(?:_[0-9a-f]{2,6}){0,9}$/;
export function emojiSources(seq, kind) {
  if (!SEQ.test(seq)) return null;
  return kind === "webp"
    ? [`https://fonts.gstatic.com/s/e/notoemoji/latest/${seq}/512.webp`]
    : [`https://cdn.jsdelivr.net/gh/googlefonts/noto-emoji@main/png/512/emoji_u${seq}.png`, `https://fonts.gstatic.com/s/e/notoemoji/latest/${seq}/512.png`];
}
async function emoji(seq, kind) {
  const sources = emojiSources(seq, kind);
  if (!sources) return new Response("not found", { status: 404 });
  for (const src of sources) {
    const r = await fetch(src, { cf: { cacheTtl: 2592000, cacheEverything: true } }).catch(() => null);
    if (r && r.ok && (r.headers.get("content-type") || "").startsWith("image/"))
      return new Response(r.body, { headers: { "content-type": r.headers.get("content-type"), "cache-control": "public, max-age=2592000, immutable", "x-content-type-options": "nosniff" } });
  }
  return new Response("no such emoji", { status: 404, headers: { "cache-control": "public, max-age=86400" } });
}

/** One of the two pages with its revision and home address filled in: "/index.html" (the chat) or "/landing.html". */
export function page(env, origin, which = "/index.html") {
  const home = (env.HOME || origin).replace(/\/+$/, "");
  return ASSETS[which][2].replaceAll("__REV__", env.REV || "dev").replaceAll("__HOME__", home);
}
const PAGES = { "/": "/landing.html", "/chat": "/index.html" };

export default {
  async fetch(req, env = {}) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith("/api/")) return await api(req, env, url);
    } catch (e) {
      return json({ error: "pip tripped over something: " + String((e && e.message) || e).slice(0, 200) }, 502);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405 });
    // share links used to be /?p=...; they open the chat now
    if (url.pathname === "/" && (url.searchParams.has("p") || url.searchParams.has("t")))
      return Response.redirect(url.origin + "/chat" + url.search, 302);
    if (url.pathname === "/index.html" || url.pathname === "/landing.html" || url.pathname === "/chat/") return Response.redirect(url.origin + (url.pathname === "/chat/" ? "/chat" : "/"), 301);
    if (Object.hasOwn(PAGES, url.pathname))
      return new Response(page(env, url.origin, PAGES[url.pathname]), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache",
        "content-security-policy": CSP, "x-frame-options": "DENY", "referrer-policy": "same-origin", "x-content-type-options": "nosniff" } });
    if (url.pathname === "/sw.js")
      return new Response(serviceWorker(env.REV || "dev"), { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" } });
    if (url.pathname === "/favicon.ico") return Response.redirect(url.origin + "/favicon-32.png", 301);
    const em = url.pathname.match(/^\/emoji\/([0-9a-f_]{2,80})\.(png|webp)$/);
    if (em) return emoji(em[1], em[2]);
    const asset = Object.hasOwn(ASSETS, url.pathname) && !Object.values(PAGES).includes(url.pathname) && ASSETS[url.pathname];
    if (!asset) return new Response("not found", { status: 404 });
    const [type, cache, body, binary] = asset;
    const bytes = binary ? Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) : body;
    return new Response(bytes, { headers: { "content-type": type, "cache-control": cache, "x-content-type-options": "nosniff" } });
  },
};
