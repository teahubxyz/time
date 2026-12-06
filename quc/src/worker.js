// quc: page + API in one Worker (no build step; the same module runs on Cloudflare and under dev.mjs).
//   GET  /, /run/:id               the page (start screen, or the chair / replay)
//   GET  /chair.svg                the chair-in-the-corner motif
//   GET  /sw.js, /manifest.webmanifest, /favicon.svg, /icon-*.png, /og.png ...   standard issue (assets.js, from assets/)
//   GET  /api/health               {ok, rev, byok: true}
//   POST /api/runs                 {repo, task} -> {id}            sets the visitor cookie; needs x-venice-key
//   GET  /api/runs/:id?after=N     {run, events, owner}             anyone with the link
//   POST /api/runs/:id/step        advance one step                  owner only; needs x-venice-key
//   POST /api/runs/:id/safeword    stop, throw the work away         owner only
//   POST /api/runs/:id/say         {text}: talk from the chair       owner only
//   GET  /api/runs/:id/patch       the run's changes as a unified diff
// Bring your own key, any OpenAI-compatible provider: the visitor's key (x-llm-key; x-venice-key still accepted), base URL
// (x-llm-base, default Venice) and model names (x-llm-coder, x-llm-persona) live in their browser and arrive on each request
// that calls a model. The Worker passes them straight to the provider and never stores or logs them; no key of ours is bound.
// Bindings: KV (a KV namespace), REV, CODER_MODEL, PERSONA_MODEL, RUNS_PER_DAY (per visitor, default 5), RUNS_PER_DAY_ALL
// (default 300), ALLOW_OFFLINE (dev and tests only: no key means canned offline answers instead of a 401).
import { PAGE, CHAIR } from "./page.js";
import { createRun, getRun, getEvents, publicRun, memoryStore } from "./runs.js";
import { step, safeword, say, patch } from "./engine.js";
import { ASSETS } from "./assets.js";

export { validate } from "./validate.js";
export { PAGE, CHAIR };

const COOKIE = "quc_v";
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
const fallback = memoryStore();   // dev and tests only: a deployed Worker always has KV bound
const NEED_KEY = "Bring your own API key (Venice, OpenRouter, OpenAI or any OpenAI-compatible provider): paste it in the key box. It stays in your browser.";

// A base URL quc may call: https, a real hostname (no IP literals, localhost or internal names), no credentials or query.
export function okBase(s) {
  let u;
  try { u = new URL(s); } catch { return false; }
  const h = u.hostname;
  return u.protocol === "https:" && !u.username && !u.password && !u.search && !u.hash && h.includes(".")
    && !/^[\d.]+$/.test(h) && !h.includes(":") && !/^\[/.test(h) && !/(^|\.)(localhost|local|internal|lan|home|arpa)$/i.test(h);
}
const MODEL = /^[\w.:\/@+-]{1,120}$/;

// The visitor's model settings from the request. Only shapes are checked here; the provider decides whether they're good.
function llmOf(req) {
  const h = (n) => (req.headers.get(n) || "").trim();
  const key = h("x-llm-key") || h("x-venice-key"), base = h("x-llm-base"), coder = h("x-llm-coder"), persona = h("x-llm-persona");
  if (base && !okBase(base)) return { error: "That base URL won't do: it needs https and a public hostname, like https://openrouter.ai/api/v1." };
  if ((coder && !MODEL.test(coder)) || (persona && !MODEL.test(persona))) return { error: "A model name has characters it shouldn't." };
  return { key: /^[\x21-\x7e]{8,512}$/.test(key) ? key : "", base, coder, persona };
}
const withLlm = (env, l) => ({ ...env, LLM_KEY: l.key, VENICE_API_KEY: "", LLM_BASE: l.base || "",
  CODER_MODEL: l.coder || env.CODER_MODEL, PERSONA_MODEL: l.persona || env.PERSONA_MODEL });

function visitorOf(req) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{16,64})`));
  return m ? m[1] : null;
}

async function underCap(store, visitor, env) {
  const day = new Date().toISOString().slice(0, 10);
  const mine = `cap:${day}:${visitor}`, all = `cap:${day}:*`;
  const [a, b] = [Number(await store.get(mine)) || 0, Number(await store.get(all)) || 0];
  if (a >= Number(env.RUNS_PER_DAY || 5) || b >= Number(env.RUNS_PER_DAY_ALL || 300)) return false;
  await store.put(mine, String(a + 1), { expirationTtl: 172800 });
  await store.put(all, String(b + 1), { expirationTtl: 172800 });
  return true;
}

async function api(req, env, url) {
  const store = env.KV || fallback;
  const path = url.pathname;
  if (path === "/api/health") return json({ ok: true, rev: env.REV || "", byok: true });
  const llmCfg = llmOf(req);
  if (llmCfg.error) return json({ error: llmCfg.error, code: "key" }, 400);
  const key = llmCfg.key;
  if (req.method === "POST") {
    const origin = req.headers.get("origin");
    if (origin && origin !== url.origin) return json({ error: "cross-site request" }, 403);
  }
  let visitor = visitorOf(req);
  const setCookie = {};
  if (!visitor) {
    visitor = crypto.randomUUID().replace(/-/g, "");
    setCookie["set-cookie"] = `${COOKIE}=${visitor}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${url.protocol === "https:" ? "; Secure" : ""}`;
  }
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};

  if (path === "/api/runs" && req.method === "POST") {
    try {
      const repo = String(body.repo || "").trim(), task = String(body.task || "").trim();
      if (!key && !env.ALLOW_OFFLINE) return json({ error: NEED_KEY, code: "key" }, 401, setCookie);
      const active = await store.get(`active:${visitor}`);
      if (!active && !(await underCap(store, visitor, env))) return json({ error: "That's enough for today. The chair needs a rest; come back tomorrow." }, 429, setCookie);
      const run = await createRun(store, { repo, task, visitor });
      return json({ id: run.id }, 201, setCookie);
    } catch (e) {
      if (e.code === "active") return json({ error: e.message, id: e.id }, 409, setCookie);
      if (e.code === "invalid") return json({ error: Object.values(e.errors)[0], errors: e.errors }, 400, setCookie);
      throw e;
    }
  }

  const m = path.match(/^\/api\/runs\/([a-z0-9]{6,16})(?:\/(step|safeword|say|patch))?$/);
  if (!m) return json({ error: "not found" }, 404);
  const [, id, action] = m;
  const run = await getRun(store, id);
  if (!run) return json({ error: "no such run" }, 404, setCookie);
  const owner = run.visitor === visitor;

  if (!action && req.method === "GET") {
    const after = Number(url.searchParams.get("after")) || 0;
    const events = (await getEvents(store, id)).filter((e) => e.seq > after);
    return json({ run: publicRun(run), events, owner }, 200, setCookie);
  }
  if (action === "patch" && req.method === "GET") {
    const text = await patch(store, id);
    return new Response(text, { headers: { "content-type": "text/x-diff; charset=utf-8", "content-disposition": `attachment; filename="quc-${id}.patch"` } });
  }
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (!owner) return json({ error: "Only the one in the chair can do that." }, 403, setCookie);
  try {
    if (action === "step") {
      if (!key && !env.ALLOW_OFFLINE) return json({ error: NEED_KEY, code: "key" }, 401, setCookie);
      return json({ run: publicRun(await step(store, id, key ? withLlm(env, llmCfg) : env)) });
    }
    if (action === "safeword") return json({ run: publicRun(await safeword(store, id)) });
    if (action === "say") return json({ reply: await say(store, id, body.text) });
  } catch (e) {
    if (e.code) return json({ error: e.message }, 400);
    throw e;
  }
  return json({ error: "not found" }, 404);
}

export default {
  async fetch(req, env = {}) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith("/api/")) return await api(req, env, url);
    } catch (e) {
      return json({ error: "Something broke in the corner: " + String(e.message || e).slice(0, 200) }, 500);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405 });
    if (url.pathname === "/favicon.ico") return Response.redirect(url.origin + "/favicon-32.png?v=5", 301); // browsers that ask for /favicon.ico get the bare chair
    if (url.pathname === "/tour") return Response.redirect(url.origin + "/tour/", 301);
    const key = url.pathname.endsWith("/") && url.pathname.startsWith("/tour/") ? url.pathname + "index.html" : url.pathname;
    const asset = Object.hasOwn(ASSETS, key) && ASSETS[key];
    if (asset) {
      const [type, cache, body] = asset;
      const binary = type === "image/png" || type === "font/woff2" || type === "video/mp4" || type === "audio/mpeg";
      if (!binary) return new Response(body, { headers: { "content-type": type, "cache-control": cache } });
      const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
      const headers = { "content-type": type, "cache-control": cache, "accept-ranges": "bytes" };
      // Media needs byte ranges: iPhone Safari won't play audio or video from a plain 200.
      const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
      if (m && (m[1] || m[2])) {
        const size = bytes.length;
        let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
        let end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
        if (start >= size || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
        return new Response(bytes.slice(start, end + 1), { status: 206, headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}` } });
      }
      return new Response(bytes, { headers });
    }
    if (url.pathname === "/chair.svg") return new Response(CHAIR, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=3600" } });
    if (url.pathname === "/" || url.pathname === "/index.html" || /^\/run\/[\w-]+$/.test(url.pathname))
      return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", "referrer-policy": "same-origin" } });
    return new Response("not found", { status: 404 });
  },
};
