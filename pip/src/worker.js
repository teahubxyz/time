// pip.moe: the page and a thin model proxy in one Worker (no dependencies; dev.mjs runs the same module under Node).
//   GET  /                     the page (index.html with its revision and home address filled in)
//   GET  /sw.js                the service worker, written for this revision, never cached
//   GET  /app.js, /pip.js, /app.css, /manifest.webmanifest, icons, /og.png ...   from assets.js (built from public/)
//   GET  /api/health           {ok, rev}
//   GET  /api/models           the provider's model list                       needs x-llm-key (+ x-llm-base)
//   POST /api/chat             one chat completion, streamed straight through  needs x-llm-key (+ x-llm-base)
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

// Only the fields a chat completion needs go upstream, each checked.
export function cleanChat(b) {
  if (!b || typeof b !== "object") return null;
  if (typeof b.model !== "string" || !MODEL.test(b.model)) return null;
  if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > 80) return null;
  const messages = [];
  for (const m of b.messages) {
    if (!m || !["system", "user", "assistant"].includes(m.role) || typeof m.content !== "string" || m.content.length > 60000) return null;
    messages.push({ role: m.role, content: m.content });
  }
  const out = { model: b.model, messages, stream: b.stream === true };
  if (typeof b.temperature === "number" && b.temperature >= 0 && b.temperature <= 2) out.temperature = b.temperature;
  if (Number.isInteger(b.max_tokens) && b.max_tokens > 0 && b.max_tokens <= 4000) out.max_tokens = b.max_tokens;
  if (out.stream && b.stream_options && b.stream_options.include_usage === true) out.stream_options = { include_usage: true };
  if (b.venice_parameters && typeof b.venice_parameters.include_venice_system_prompt === "boolean")
    out.venice_parameters = { include_venice_system_prompt: b.venice_parameters.include_venice_system_prompt };
  if (b.usage && b.usage.include === true) out.usage = { include: true };   // OpenRouter: cost in the usage block
  return out;
}

const passThrough = (r) => new Response(r.body, {
  status: r.status,
  headers: { "content-type": r.headers.get("content-type") || "application/json", "cache-control": "no-store" },
});

async function api(req, env, url) {
  const path = url.pathname;
  if (path === "/api/health") return json({ ok: true, rev: env.REV || "", byok: true });
  if (path !== "/api/models" && path !== "/api/chat") return json({ error: "not found" }, 404);
  const l = llmOf(req);
  if (l.error) return l.error;
  if (path === "/api/models") {
    if (req.method !== "GET") return json({ error: "method not allowed" }, 405);
    return passThrough(await fetch(l.base + "/models", { headers: { authorization: `Bearer ${l.key}`, accept: "application/json" } }));
  }
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "cross-site request" }, 403);
  const text = await req.text();
  if (text.length > 400000) return json({ error: "That conversation is too long to send in one go." }, 413);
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
  const shell = ["/", "/app.css", "/app.js", "/pip.js", "/manifest.webmanifest", "/favicon.svg", "/favicon-32.png", "/icon-192.png"];
  return `// pip's service worker, revision ${rev}: network first, the cache when offline. Never touches /api/.
const C = "pip-${rev}";
const SHELL = ${JSON.stringify(shell)};
self.addEventListener("install", (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  const key = e.request.mode === "navigate" ? "/" : e.request;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then((c) => c.put(key, copy)); }
    return r;
  }).catch(() => caches.match(key).then((r) => r || caches.match("/"))));
});
`;
}

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; "
  + "manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export function page(env, origin) {
  const home = (env.HOME || origin).replace(/\/+$/, "");
  return ASSETS["/index.html"][2].replaceAll("__REV__", env.REV || "dev").replaceAll("__HOME__", home);
}

export default {
  async fetch(req, env = {}) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith("/api/")) return await api(req, env, url);
    } catch (e) {
      return json({ error: "pip tripped over something: " + String((e && e.message) || e).slice(0, 200) }, 502);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405 });
    if (url.pathname === "/" || url.pathname === "/index.html")
      return new Response(page(env, url.origin), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache",
        "content-security-policy": CSP, "x-frame-options": "DENY", "referrer-policy": "same-origin", "x-content-type-options": "nosniff" } });
    if (url.pathname === "/sw.js")
      return new Response(serviceWorker(env.REV || "dev"), { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" } });
    if (url.pathname === "/favicon.ico") return Response.redirect(url.origin + "/favicon-32.png", 301);
    const asset = Object.hasOwn(ASSETS, url.pathname) && url.pathname !== "/index.html" && ASSETS[url.pathname];
    if (!asset) return new Response("not found", { status: 404 });
    const [type, cache, body, binary] = asset;
    const bytes = binary ? Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) : body;
    return new Response(bytes, { headers: { "content-type": type, "cache-control": cache, "x-content-type-options": "nosniff" } });
  },
};
