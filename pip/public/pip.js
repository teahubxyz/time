// pip.js: the pure part of pip, shared by the page, the Worker's tests and nothing else (no DOM, no network).
//   the shape of a pip   normalize(), defaults, limits
//   its notation         parse("pip(b(c, d), e(c, f))", old) and print(tree)
//   its picture          layout(tree, root): circles inside circles, one node per place a pip appears
//   its share links      encodeShare(tree) / decodeShare(text)
//   one turn             think(tree, history, {call, onEvent}): the mixture of experts, recursively
//
// A pip is a dot. A pip with pips inside is a mix: for each message a router scores its pips, the best k of them speak,
// and the mix blends their drafts in its own voice (or passes the best one up as it is). A pip with nothing inside is a
// voice: one model, one persona. Names are ids, so the same pip can sit inside two parents (pip(b(c, d), e(c, f)) has one
// c, shared by b and e). The tree is really a graph without cycles, and a shared pip thinks once per turn: both parents
// get the same draft.

export const LIMITS = { pips: 24, kids: 8, depth: 6, name: 24, persona: 600, model: 120 };
export const PALETTE = ["#b388ff", "#ff7eb6", "#5ce1e6", "#ffd166", "#c77dff", "#7bd389", "#ff9f68", "#8ecbff",
  "#f15bb5", "#00bbf9", "#fee440", "#9b5de5"];
export const NAME = /^[\p{L}\p{N}_-]{1,24}$/u;
export const MODEL = /^[\w.:\/@+-]{1,120}$/;
const HEX = /^#[0-9a-f]{6}$/i;

export const STARTER = {
  v: 1,
  root: "pip",
  pips: {
    pip: { color: "#b388ff", persona: "Warm, quick and a little playful. Speaks as one voice, never as a committee.", kids: ["muse", "sage"], k: 2, merge: "blend" },
    muse: { color: "#ff7eb6", persona: "The imaginative half: reframes, images, the unexpected angle.", kids: ["dreamer", "critic"], k: 1, merge: "blend" },
    sage: { color: "#5ce1e6", persona: "The grounded half: facts, plans, what to do next.", kids: ["critic", "scout"], k: 1, merge: "blend" },
    dreamer: { color: "#ffd166", persona: "Brainstorms freely. Metaphors, wild ideas, playful leaps. Never says 'it depends'." },
    critic: { color: "#c77dff", persona: "Finds the weak spot and asks the sharp question. Kind, but keeps everyone honest." },
    scout: { color: "#7bd389", persona: "Practical and concrete: steps, numbers, tools, the first thing to try today." },
  },
};

const clean = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

// The kids of every pip, as a list, for walking the graph.
const kidsOf = (pips, name) => (pips[name] && pips[name].kids) || [];

/** A validated copy of a tree: names checked, settings clamped, unreachable pips dropped. Throws with a sentence a person
 *  can act on when the shape itself is wrong (a cycle, too deep, too many). */
export function normalize(input) {
  if (!input || typeof input !== "object" || !input.pips || typeof input.pips !== "object") throw new Error("That isn't a pip.");
  const root = String(input.root || "");
  if (!NAME.test(root) || !Object.hasOwn(input.pips, root)) throw new Error("A pip needs a root that exists.");
  const pips = {};
  const order = [];
  // Walk from the root: depth-first, refusing cycles, measuring depth.
  const walk = (name, stack) => {
    if (stack.includes(name)) throw new Error(`"${name}" ends up inside itself.`);
    if (stack.length >= LIMITS.depth) throw new Error(`That's more than ${LIMITS.depth} pips deep.`);
    const raw = input.pips[name];
    if (!raw || typeof raw !== "object") throw new Error(`"${stack.at(-1)}" has "${name}" inside, but there's no such pip.`);
    const kids = Array.isArray(raw.kids) ? raw.kids.map(String) : [];
    for (const k of kids) if (!NAME.test(k)) throw new Error(`"${k}" isn't a name pip can use: letters, digits, _ and - only.`);
    if (new Set(kids).size !== kids.length) throw new Error(`"${name}" has the same pip inside twice.`);
    if (kids.length > LIMITS.kids) throw new Error(`"${name}" has more than ${LIMITS.kids} pips inside.`);
    for (const k of kids) walk(k, [...stack, name]);
    if (pips[name]) return;
    const k = Number.isInteger(raw.k) ? raw.k : 2;
    pips[name] = {
      color: HEX.test(raw.color || "") ? raw.color.toLowerCase() : PALETTE[order.length % PALETTE.length],
      persona: clean(raw.persona, LIMITS.persona),
      model: MODEL.test(raw.model || "") ? raw.model : "",
      kids,
      k: Math.min(LIMITS.kids, Math.max(1, k)),
      merge: raw.merge === "pick" ? "pick" : "blend",
    };
    order.push(name);
  };
  for (const name of Object.keys(input.pips)) if (!NAME.test(name)) throw new Error(`"${clean(name, 30)}" isn't a name pip can use: letters, digits, _ and - only.`);
  walk(root, []);
  if (order.length > LIMITS.pips) throw new Error(`That's more than ${LIMITS.pips} pips.`);
  // Keep the order a person reads them in: the order they first appear in the notation.
  const sorted = {};
  for (const n of dfsOrder({ root, pips })) sorted[n] = pips[n];
  return { v: 1, root, pips: sorted };
}

/** Every pip once, in the order the notation first mentions it. */
export function dfsOrder(tree) {
  const seen = new Set();
  const out = [];
  const go = (n) => { if (seen.has(n)) return; seen.add(n); out.push(n); kidsOf(tree.pips, n).forEach(go); };
  go(tree.root);
  return out;
}

/** How many parents each pip has (a shared pip has two or more). */
export function parentsOf(tree) {
  const count = {};
  for (const n of Object.keys(tree.pips)) for (const k of kidsOf(tree.pips, n)) (count[k] ||= []).push(n);
  return count;
}

/** The next colour from the palette that the tree isn't using yet. */
export function nextColor(tree) {
  const used = new Set(Object.values(tree.pips).map((p) => p.color));
  return PALETTE.find((c) => !used.has(c)) || PALETTE[Object.keys(tree.pips).length % PALETTE.length];
}

/** A fresh name for a new pip: a, b, c ... like the notation people write by hand, then a2, b2 ... */
export function nextName(tree) {
  for (let round = 1; round < 9; round++)
    for (const c of "abcdefghijklmnopqrstuvwxyz") {
      const n = round === 1 ? c : c + round;
      if (!tree.pips[n]) return n;
    }
  return "pip" + Date.now().toString(36);
}

// ---- notation -------------------------------------------------------------------------------------------------------

/** "pip(b(c, d), e(c, f))" -> a tree. Settings (colour, persona, model, k, merge) carry over from `old` by name, so editing
 *  the notation only moves things around. The notation is the whole shape: a bare name is a voice unless it gets its
 *  insides somewhere else in the same line. */
export function parse(text, old = null) {
  const src = String(text || "");
  const tokens = [];
  const re = /\s*(?:([\p{L}\p{N}_-]+)|([(),])|(\S))/uy;
  let m;
  while (re.lastIndex < src.length && (m = re.exec(src))) {
    if (m[3]) throw new Error(`pip doesn't know what "${m[3]}" means here. Names, commas and brackets only.`);
    if (m[1] || m[2]) tokens.push(m[1] ? { name: m[1] } : { p: m[2] });
  }
  if (!tokens.length) throw new Error("Write a pip, like pip(b, c).");
  let i = 0;
  const defs = new Map();       // name -> kids (from the first time it appears with brackets)
  const mentioned = [];
  const expr = () => {
    const t = tokens[i++];
    if (!t || !t.name) throw new Error(t ? `Expected a name, found "${t.p}".` : "The line ends too soon.");
    if (t.name.length > LIMITS.name) throw new Error(`"${t.name.slice(0, 30)}…" is longer than ${LIMITS.name} letters.`);
    mentioned.push(t.name);
    if (tokens[i] && tokens[i].p === "(") {
      i++;
      const kids = [];
      if (tokens[i] && tokens[i].p === ")") throw new Error(`"${t.name}()" is empty: drop the brackets to make it a voice.`);
      for (;;) {
        kids.push(expr());
        const s = tokens[i++];
        if (s && s.p === ",") continue;
        if (s && s.p === ")") break;
        throw new Error(s ? `Expected "," or ")" after ${kids.at(-1)}, found "${s.name || s.p}".` : `"${t.name}(" is never closed.`);
      }
      if (defs.has(t.name) && defs.get(t.name).join() !== kids.join())
        throw new Error(`"${t.name}" has two different insides. Write them once; elsewhere just say ${t.name}.`);
      defs.set(t.name, kids);
    }
    return t.name;
  };
  const root = expr();
  if (i < tokens.length) throw new Error(`One pip on the outside, please: everything goes inside ${root}( … ).`);
  const pips = {};
  const fresh = { pips: { ...(old ? old.pips : {}) } };
  for (const n of mentioned) {
    if (pips[n]) continue;
    const before = old && old.pips[n];
    const color = before ? before.color : nextColor({ pips: { ...fresh.pips, ...pips } });
    pips[n] = { ...(before || {}), color, kids: defs.get(n) || [] };
    if (!before) fresh.pips[n] = pips[n];
  }
  return normalize({ v: 1, root, pips });
}

/** A tree -> its notation. A pip with insides is written out the first time it appears and by name after that. */
export function print(tree) {
  const seen = new Set();
  const go = (n) => {
    const kids = kidsOf(tree.pips, n);
    if (!kids.length || seen.has(n)) return n;
    seen.add(n);
    return `${n}(${kids.map(go).join(", ")})`;
  };
  return go(tree.root);
}

// ---- the picture ----------------------------------------------------------------------------------------------------

/** Where each kid sits inside a unit circle: equal circles on a ring, touching their neighbours and the rim, reading
 *  left to right (two side by side, three as a triangle point up, and so on). */
export function ring(n) {
  if (n <= 0) return [];
  if (n === 1) return [{ x: 0, y: 0.02, r: 0.6 }];
  const s = Math.sin(Math.PI / n);
  const raw = s / (1 + s);
  const r = raw * 0.86, d = (1 - raw) * 0.97;
  const base = n === 2 ? Math.PI : -Math.PI / 2;
  return Array.from({ length: n }, (_, i) => {
    const a = base + (i * 2 * Math.PI) / n;
    return { x: d * Math.cos(a), y: d * Math.sin(a), r };
  });
}

/** Every place a pip appears under `root`, outermost first: {key (its path), name, x, y, r, depth, parent, mix}.
 *  Coordinates are in a box from -1 to 1 with the root at radius `R`. Tiny circles (r < `min`) are left out. */
export function layout(tree, root = tree.root, { R = 0.94, min = 0.012 } = {}) {
  const out = [];
  const go = (name, x, y, r, depth, path, parent) => {
    if (r < min) return;
    const kids = kidsOf(tree.pips, name);
    out.push({ key: path, name, x, y, r, depth, parent, mix: kids.length > 0 });
    ring(kids.length).forEach((c, i) => go(kids[i], x + c.x * r, y + c.y * r, c.r * r, depth + 1, path + "/" + kids[i], name));
  };
  if (tree.pips[root]) go(root, 0, 0, R, 0, root, null);
  return out;
}

// ---- share links ----------------------------------------------------------------------------------------------------

const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** A tree -> the text after ?p= in a share link (base64url JSON, short keys, defaults left out). Never carries keys or chats. */
export function encodeShare(tree) {
  const t = normalize(tree);
  const pips = {};
  for (const [n, p] of Object.entries(t.pips)) {
    const o = { c: p.color };
    if (p.persona) o.p = p.persona;
    if (p.model) o.m = p.model;
    if (p.kids.length) { o.i = p.kids; if (p.k !== 2) o.k = p.k; if (p.merge !== "blend") o.g = p.merge; }
    pips[n] = o;
  }
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, r: t.root, p: pips }));
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** The text after ?p= -> a validated tree, or null when it isn't one. */
export function decodeShare(text) {
  try {
    if (!/^[A-Za-z0-9_-]{8,24000}$/.test(String(text || ""))) return null;
    const o = JSON.parse(new TextDecoder().decode(unb64u(text)));
    if (!o || o.v !== 1 || typeof o.p !== "object") return null;
    const pips = {};
    for (const [n, p] of Object.entries(o.p)) {
      if (!p || typeof p !== "object") return null;
      pips[n] = { color: p.c, persona: typeof p.p === "string" ? p.p : "", model: typeof p.m === "string" ? p.m : "",
        kids: Array.isArray(p.i) ? p.i : [], k: p.k, merge: p.g };
    }
    return normalize({ v: 1, root: o.r, pips });
  } catch {
    return null;
  }
}

// ---- one turn -------------------------------------------------------------------------------------------------------

export const HISTORY = 12;     // messages a pip sees
export const MAX_CALLS = 60;   // model calls one turn may make

export function voicePrompt(tree, name) {
  const p = tree.pips[name];
  const alone = name === tree.root;
  return [
    alone ? `You are ${name}.` : `You are ${name}, one small pip inside a bigger pip called ${tree.root}.`,
    p.persona ? `Who you are: ${p.persona}` : "",
    alone ? "Reply naturally." : "Your reply is a draft the pips around you will weigh and blend, so give your own angle plainly in a few sentences (under 120 words). No preamble, no hedging.",
  ].filter(Boolean).join("\n");
}

export function gatePrompt(tree, name) {
  const p = tree.pips[name];
  const lines = p.kids.map((k) => `- ${k}: ${tree.pips[k].persona || "(no description)"}`);
  const eg = Object.fromEntries(p.kids.map((k, i) => [k, i === 0 ? 0.8 : +(0.6 / p.kids.length).toFixed(2)]));
  return [
    `You route messages inside a pip called ${name}${p.persona ? ` (${p.persona})` : ""}. It holds these pips:`,
    ...lines,
    "Read the conversation and score how well each pip suits the next reply, from 0 to 1.",
    `Answer with one JSON object and nothing else, like ${JSON.stringify(eg)}`,
  ].join("\n");
}

export function blendPrompt(tree, name, drafts) {
  const p = tree.pips[name];
  const top = name === tree.root;
  const body = drafts.map((d) => `[${d.name} · ${Math.round(d.w * 100)}%]\n${d.text.trim()}`).join("\n\n");
  return [
    `You are ${name}.${p.persona ? " " + p.persona : ""}`,
    "You are a pip made of smaller pips. For the latest message they each wrote a draft; the percentage is how much the router trusted each one here.",
    "",
    body,
    "",
    top
      ? `Write the reply ${name} sends: one voice, keeping the best of the drafts in proportion to their weights. Don't mention the drafts or the pips unless you're asked about them.`
      : `Write ${name}'s own draft for the pip around you (under 150 words): one voice, keeping the best of these in proportion to their weights. Don't mention the drafts.`,
  ].join("\n");
}

/** Gate scores from a model's answer: JSON (maybe wrapped in prose or a code fence), names matched case-insensitively,
 *  never negative, normalised to sum 1 (so 0..1, 0..10 and percentages all work). Anything unreadable gives every pip the same weight. */
export function readWeights(text, kids) {
  const even = Object.fromEntries(kids.map((k) => [k, 1 / kids.length]));
  const m = String(text || "").replace(/<think>[\s\S]*?<\/think>/g, "").match(/\{[\s\S]*\}/);
  if (!m) return even;
  let o;
  try { o = JSON.parse(m[0]); } catch { return even; }
  if (!o || typeof o !== "object") return even;
  const lower = Object.fromEntries(Object.entries(o).map(([k, v]) => [String(k).toLowerCase(), v]));
  const raw = kids.map((k) => { const v = Number(lower[k.toLowerCase()]); return Number.isFinite(v) ? Math.max(0, v) : 0; });
  const sum = raw.reduce((a, b) => a + b, 0);
  if (!(sum > 0)) return even;
  return Object.fromEntries(kids.map((k, i) => [k, raw[i] / sum]));
}

/** The pips that speak: the k heaviest (ties go to the one written first), leaving out any under 5% unless that would
 *  leave none. */
export function choose(weights, kids, k) {
  const ranked = kids.map((n, i) => ({ n, w: weights[n] || 0, i })).sort((a, b) => b.w - a.w || a.i - b.i);
  const picked = ranked.slice(0, Math.max(1, k)).filter((x, j) => j === 0 || x.w >= 0.05);
  return picked.sort((a, b) => a.i - b.i).map((x) => x.n);
}

export const stripThink = (s) => String(s || "").replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim();

/**
 * One turn of a pip.
 *   tree     a normalized tree
 *   history  [{role: "user"|"assistant", content}] ending with the user's message
 *   call     async ({kind: "voice"|"gate"|"blend", name, model, system, messages, onToken}) -> {text, usage?}
 *   onEvent  ({type: "start"|"gate"|"token"|"done"|"reuse"|"error", name, ...})
 * Returns {text, trace: {order, items: {name: {kind, text, weights, chosen, ms, error}}}, usage: {calls, prompt, completion, cost}}.
 */
export async function think(tree, history, { call, onEvent = () => {}, signal } = {}) {
  const msgs = history.slice(-HISTORY).map((m) => ({ role: m.role, content: String(m.content) }));
  const usage = { calls: 0, prompt: 0, completion: 0, cost: 0 };
  const items = {};
  const order = [];
  const memo = new Map();

  const ask = async (opts) => {
    if (signal && signal.aborted) throw new DOMException("stopped", "AbortError");
    if (++usage.calls > MAX_CALLS) throw new Error(`That pip needs more than ${MAX_CALLS} calls for one message. Make it smaller.`);
    const r = await call({ ...opts, model: tree.pips[opts.name].model || "", signal });
    const u = (r && r.usage) || {};
    usage.prompt += u.prompt_tokens || 0;
    usage.completion += u.completion_tokens || 0;
    usage.cost += Number(u.cost) || 0;
    return stripThink(r && r.text);
  };

  const run = (name) => {
    if (memo.has(name)) { onEvent({ type: "reuse", name }); return memo.get(name); }
    const p = (async () => {
      const pip = tree.pips[name];
      const t0 = Date.now();
      const item = (items[name] = { kind: pip.kids.length ? "mix" : "voice", text: "" });
      order.push(name);
      onEvent({ type: "start", name, kind: item.kind });
      const onToken = (delta) => { item.text += delta; onEvent({ type: "token", name, delta }); };
      try {
        if (!pip.kids.length) {
          item.text = "";
          item.text = await ask({ kind: "voice", name, system: voicePrompt(tree, name), messages: msgs, onToken });
        } else {
          // Every pip speaks when k covers them all: no router call, equal weights. Otherwise the router scores them.
          const routed = pip.k < pip.kids.length;
          const weights = routed
            ? readWeights(await ask({ kind: "gate", name, system: gatePrompt(tree, name), messages: msgs.slice(-6) }), pip.kids)
            : Object.fromEntries(pip.kids.map((k) => [k, 1 / pip.kids.length]));
          const chosen = choose(weights, pip.kids, pip.k);
          Object.assign(item, { weights, chosen, routed });
          onEvent({ type: "gate", name, weights, chosen, routed, skipped: pip.kids.filter((k) => !chosen.includes(k)) });
          const settled = await Promise.allSettled(chosen.map(run));
          const drafts = [];
          settled.forEach((s, i) => { if (s.status === "fulfilled" && s.value) drafts.push({ name: chosen[i], text: s.value, w: weights[chosen[i]] }); });
          if (!drafts.length) {
            const first = settled.find((s) => s.status === "rejected");
            throw first ? first.reason : new Error(`Nothing came back from inside ${name}.`);
          }
          const sum = drafts.reduce((a, d) => a + d.w, 0) || 1;
          drafts.forEach((d) => (d.w = d.w / sum));
          if (pip.merge === "pick" || drafts.length === 1) {
            const best = drafts.reduce((a, d) => (d.w > a.w ? d : a));
            item.text = best.text;
            item.picked = best.name;
          } else {
            item.text = "";
            item.text = await ask({ kind: "blend", name, system: blendPrompt(tree, name, drafts), messages: msgs, onToken });
          }
        }
        item.ms = Date.now() - t0;
        onEvent({ type: "done", name, text: item.text, ms: item.ms });
        return item.text;
      } catch (e) {
        item.error = e && e.name === "AbortError" ? "stopped" : String((e && e.message) || e).slice(0, 300);
        item.ms = Date.now() - t0;
        onEvent({ type: "error", name, error: item.error });
        throw e;
      }
    })();
    memo.set(name, p);
    return p;
  };

  const text = await run(tree.root);
  return { text, trace: { order, items }, usage };
}

// ---- demo mode ------------------------------------------------------------------------------------------------------

/** A seeded number in [0, 1) from a string, so demo mode answers the same message the same way. */
export function seeded(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/** Words a pip says when there's no key: enough to watch the mixture work, clearly not a real answer. */
export function demoReply({ kind, name, system, messages }, tree) {
  const last = String((messages.at(-1) || {}).content || "").slice(0, 60);
  if (kind === "gate") {
    const kids = tree.pips[name].kids;
    return JSON.stringify(Object.fromEntries(kids.map((k) => [k, +seeded(k + last).toFixed(2)])));
  }
  const persona = (tree.pips[name].persona || "").split(/[.:;!?]/)[0].toLowerCase();
  if (kind === "blend") {
    const kids = (system.match(/^\[([^\]·]+) ·/gm) || []).map((s) => s.slice(1, -2).trim());
    return `(demo) ${name} here, blending ${kids.join(" + ")}. With a key, this is where the real answer to “${last}” goes.`;
  }
  return `(demo) ${name}${persona ? `, ${persona},` : ""} would take a swing at “${last}”.`;
}
