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

export const LIMITS = { pips: 24, kids: 8, depth: 6, name: 24, persona: 600, model: 120, images: 4 };
export const PALETTE = ["#b388ff", "#ff7eb6", "#5ce1e6", "#ffd166", "#c77dff", "#7bd389", "#ff9f68", "#8ecbff",
  "#f15bb5", "#00bbf9", "#fee440", "#9b5de5"];
// A name is a word (letters, digits, _ and -) or emoji, up to 24 characters: pip(🦾, 💡, 👀) is as good as pip(b, c, d).
const NAMECHAR = "[\\p{L}\\p{N}_-]|\\p{Extended_Pictographic}|\\p{Emoji_Modifier}|\\p{Regional_Indicator}|[\\u200d\\ufe0f\\u20e3]";
export const NAME = new RegExp(`^(?:${NAMECHAR})+$`, "u");
export const isName = (n) => typeof n === "string" && n.length <= 24 && NAME.test(n);
export const MODEL = /^[\w.:\/@+-]{1,120}$/;
const HEX = /^#[0-9a-f]{6}$/i;

export const STARTER = {
  v: 1,
  root: "🦄",
  pips: {
    "🦄": { color: "#b388ff", persona: "Warm, quick and a little playful. Speaks as one voice, never as a committee.", kids: ["🎨", "🧭"], k: 2, merge: "blend" },
    "🎨": { color: "#ff7eb6", persona: "The imaginative half: reframes, images, the unexpected angle.", kids: ["💭", "🦉"], k: 1, merge: "blend" },
    "🧭": { color: "#5ce1e6", persona: "The grounded half: facts, plans, what to do next.", kids: ["🦉", "🔭"], k: 1, merge: "blend" },
    "💭": { color: "#ffd166", persona: "The dreamer. Brainstorms freely: metaphors, wild ideas, playful leaps. Never says 'it depends'." },
    "🦉": { color: "#c77dff", persona: "The critic. Finds the weak spot and asks the sharp question. Kind, but keeps everyone honest." },
    "🔭": { color: "#7bd389", persona: "The scout. Practical and concrete: steps, numbers, tools, the first thing to try today." },
  },
};

/** Places to start: the two halves (the starter), an org chart of specialists, and senses (eyes and a painter). */
export const TEMPLATES = {
  halves: { label: "🦄 two halves", tree: STARTER },
  org: {
    label: "👑 an org",
    tree: {
      v: 1, root: "👑",
      pips: {
        "👑": { color: "#b388ff", persona: "The CEO. Decisive and warm; turns the advice in the room into one clear call and the next step.", kids: ["💰", "🛠️", "📣", "⚖️"], k: 2, merge: "blend" },
        "💰": { color: "#7bd389", persona: "The CFO. Numbers first: costs, runway, pricing, and what could sink the money." },
        "🛠️": { color: "#8ecbff", persona: "The CTO. How it gets built: architecture, tradeoffs, what breaks first and how to ship it small." },
        "📣": { color: "#ff7eb6", persona: "The CMO. Who it's for and how they hear about it: the story, the channels, the positioning." },
        "⚖️": { color: "#ffd166", persona: "Counsel. What could go wrong legally or ethically, and the simplest way to stay clear of it." },
      },
    },
  },
  senses: {
    label: "👀 senses",
    tree: {
      v: 1, root: "🦄",
      pips: {
        "🦄": { color: "#b388ff", persona: "Warm, quick and a little playful. Speaks as one voice.", kids: ["👀", "🎨", "💡"], k: 2, merge: "blend" },
        "👀": { color: "#ff9f68", persona: "The eyes. Describes pictures plainly and notices the small things." },
        "🎨": { color: "#ff7eb6", persona: "The painter. Bright, playful pictures with soft light." },
        "💡": { color: "#ffd166", persona: "Ideas and answers in plain words." },
      },
    },
    wants: { "👀": "sees", "🎨": "image" },
  },
};

const clean = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** Is this one emoji (a single grapheme)? Emoji names are drawn as themselves instead of a face. */
export const isEmoji = (s) => cleanEmoji(s) === s && s !== "";
export function cleanEmoji(s) {
  const t = String(s ?? "").trim();
  if (!t || t.length > 16 || /\s/.test(t) || /^[\p{L}\p{N}\p{P}]+$/u.test(t)) return "";
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const parts = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(t)];
    if (parts.length !== 1) return "";
  }
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(t) ? t : "";
}

// The kids of every pip, as a list, for walking the graph.
const kidsOf = (pips, name) => (pips[name] && pips[name].kids) || [];

/** A validated copy of a tree: names checked, settings clamped, unreachable pips dropped. Throws with a sentence a person
 *  can act on when the shape itself is wrong (a cycle, too deep, too many). */
export function normalize(input) {
  if (!input || typeof input !== "object" || !input.pips || typeof input.pips !== "object") throw new Error("That isn't a pip.");
  const root = String(input.root || "");
  if (!isName(root) || !Object.hasOwn(input.pips, root)) throw new Error("A pip needs a root that exists.");
  const pips = {};
  const order = [];
  // Walk from the root: depth-first, refusing cycles, measuring depth.
  const walk = (name, stack) => {
    if (stack.includes(name)) throw new Error(`"${name}" ends up inside itself.`);
    if (stack.length >= LIMITS.depth) throw new Error(`That's more than ${LIMITS.depth} pips deep.`);
    const raw = input.pips[name];
    if (!raw || typeof raw !== "object") throw new Error(`"${stack.at(-1)}" has "${name}" inside, but there's no such pip.`);
    const kids = Array.isArray(raw.kids) ? raw.kids.map(String) : [];
    for (const k of kids) if (!isName(k)) throw new Error(`"${k}" isn't a name pip can use: a word (letters, digits, _ and -) or emoji.`);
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
      web: raw.web === true,
      emoji: raw.emoji === true && isEmoji(name),   // a pip is a coloured dot; an emoji pip can wear its emoji instead
    };
    order.push(name);
  };
  for (const name of Object.keys(input.pips)) if (!isName(name)) throw new Error(`"${clean(name, 30)}" isn't a name pip can use: a word (letters, digits, _ and -) or emoji, up to 24 characters.`);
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

/** Emoji a new pip can be, in order. */
export const NEW_PIPS = ["🦊", "🐝", "🌸", "⚡", "🎲", "🪄", "🫧", "🐙", "🍵", "🌙", "🔥", "🧪", "🛠️", "📚", "🎭", "💡", "👀", "🦾", "🐸", "🍄", "🧊", "🎧", "🌈", "🦋"];

/** Whether a pip shows its emoji. A pip is a coloured dot, like the pips on a die; an emoji-named one can wear its emoji. */
export const showsEmoji = (tree, n) => isEmoji(n) && !!(tree.pips[n] || {}).emoji;

/** How to say a pip's name in a sentence: emoji pips are "pip 🦄", word pips are themselves. */
export const called = (n) => (isEmoji(n) ? `pip ${n}` : n);

/** A fresh name for a new pip: the next emoji nobody's using, then a, b, c ... */
export function nextName(tree) {
  const free = NEW_PIPS.find((e) => !tree.pips[e]);
  if (free) return free;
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
  const re = new RegExp(`\\s*(?:((?:${NAMECHAR})+)|([(),])|(\\S))`, "uy");
  let m;
  while (re.lastIndex < src.length && (m = re.exec(src))) {
    if (m[3]) throw new Error(`pip doesn't know what "${m[3]}" means here. Names (words or emoji), commas and brackets only.`);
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

/** Where each kid sits inside a unit circle: where the pips sit on a die. One in the middle; two and three on the diagonal;
 *  four in the corners; five with one in the middle; six in two columns; seven as six around one. Eight go on a ring.
 *  Read in order: left to right, top to bottom. */
export function dice(n) {
  const S = 1 / 3, q = 0.4714, f = 0.4142, c6 = 0.309;
  const faces = {
    1: [[0, 0, 0.62]],
    2: [[-0.3536, -0.3536, 0.5], [0.3536, 0.3536, 0.5]],
    3: [[-q, -q, S], [0, 0, S], [q, q, S]],
    4: [[-f, -f, f], [f, -f, f], [-f, f, f], [f, f, f]],
    5: [[-q, -q, S], [q, -q, S], [0, 0, S], [-q, q, S], [q, q, S]],
    6: [[-c6, -2 * c6, c6], [c6, -2 * c6, c6], [-c6, 0, c6], [c6, 0, c6], [-c6, 2 * c6, c6], [c6, 2 * c6, c6]],
    7: [[0, 0, S], ...Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 3; return [(2 / 3) * Math.cos(a), (2 / 3) * Math.sin(a), S]; })],
  };
  if (!faces[n]) return ring(n);
  // a little air between them and the rim, like the ring has
  return faces[n].map(([x, y, r]) => ({ x: x * 0.97, y: y * 0.97, r: r * (n === 1 ? 1 : 0.86) }));
}

/** The shape as a die face: `root` is the face; the pips inside it sit where a die puts its pips; the pips inside those hang
 *  off them on lines, each drawn once (a shared pip gets a line from every pip it's in). Sizes shrink a step per level and
 *  the dots are packed so none overlap (placed one by one where there's most room, then relaxed). Deterministic.
 *  Returns { nodes: [{ name, key, x, y, r, depth, mix, parents }], edges: [{ from, to }] } in a box from -1 to 1, the face
 *  being the first node (radius `R`). `depth` stops it that many levels down. */
export function graph(tree, root = tree.root, { R = 0.94, depth = Infinity } = {}) {
  const pips = tree.pips;
  if (!pips[root]) return { nodes: [], edges: [] };
  // who's in view, how deep (the shallowest way down), and by which path
  const level = new Map([[root, 0]]), key = new Map([[root, root]]), parents = new Map(), order = [root];
  for (let i = 0; i < order.length; i++) {
    const n = order[i];
    if (level.get(n) >= depth) continue;
    for (const k of kidsOf(pips, n)) {
      if (!level.has(k)) { level.set(k, level.get(n) + 1); key.set(k, key.get(n) + "/" + k); order.push(k); }
      if (k !== root) { if (!parents.has(k)) parents.set(k, []); parents.get(k).push(n); }
    }
  }
  const top = kidsOf(pips, root).filter((k) => level.get(k) === 1);
  const deeper = order.some((n) => level.get(n) >= 2);
  const face = { name: root, key: root, x: 0, y: 0, r: R, depth: 0, mix: top.length > 0, parents: [] };
  const nodes = [face], at = new Map([[root, face]]);
  // the first pips sit like a die's; with more below them they draw in to leave room
  const pull = deeper ? 0.7 : 1;
  dice(top.length).forEach((c, i) => {
    const n = { name: top[i], key: key.get(top[i]), x: c.x * R * pull, y: c.y * R * pull, r: c.r * R * (deeper ? 0.5 : 1), depth: 1, ax: 0, ay: 0 };
    n.ax = n.x; n.ay = n.y;
    nodes.push(n); at.set(n.name, n);
  });
  const rim = R * 0.96, gap = R * 0.05;
  const room = (x, y, r, skip) => {
    let c = rim - Math.hypot(x, y) - r;
    for (const m of nodes) if (m !== face && m !== skip) c = Math.min(c, Math.hypot(x - m.x, y - m.y) - r - m.r - gap);
    return c;
  };
  // everyone else, in order: near their parents, where there's most room
  for (const name of order) {
    if (at.has(name)) continue;
    const ps = (parents.get(name) || []).map((p) => at.get(p)).filter(Boolean);
    if (!ps.length) continue;
    const big = Math.min(...ps.map((p) => p.r));
    const r = Math.max(R * 0.035, big * 0.64);
    const cx = ps.reduce((a, p) => a + p.x, 0) / ps.length, cy = ps.reduce((a, p) => a + p.y, 0) / ps.length;
    let best = null;
    const tries = ps.length > 1 ? [0, 0.12, 0.24].map((d) => [d * R, 16]) : [[big + r + gap * 4, 24], [big + r + gap * 6, 24]];
    for (const [d, steps] of tries) for (let i = 0; i < (d ? steps : 1); i++) {
      const a = (i / steps) * 2 * Math.PI + 0.3;
      const x = cx + d * Math.cos(a), y = cy + d * Math.sin(a);
      const c = room(x, y, r);
      if (!best || c > best.c + 1e-9) best = { x, y, c };
    }
    const n = { name, key: key.get(name), x: best.x, y: best.y, r, depth: level.get(name) };
    nodes.push(n); at.set(name, n);
  }
  // relax: nothing overlaps, lines stay short, the first pips stay near their spots, all inside the face
  const edges = [];
  for (const n of nodes) if (n !== face) for (const p of parents.get(n.name) || []) if (p !== root && at.has(p)) edges.push({ from: p, to: n.name });
  for (let it = 0; it < (deeper ? 220 : 0); it++) {   // a plain die face is already packed
    for (let i = 1; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j];
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      const want = a.r + b.r + gap * 1.8;
      if (d >= want) continue;
      if (d < 1e-6) { dx = Math.cos(i + j); dy = Math.sin(i + j); d = 1; }
      const push = (want - d) / 2, ux = dx / d, uy = dy / d;
      const wa = a.depth === 1 ? 0.35 : 1, wb = b.depth === 1 ? 0.35 : 1;
      a.x -= ux * push * wa; a.y -= uy * push * wa; b.x += ux * push * wb; b.y += uy * push * wb;
    }
    for (const e of edges) {
      const a = at.get(e.from), b = at.get(e.to);
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
      const want = a.r + b.r + gap * 4.5;
      if (d <= want) continue;
      const k = (d - want) * 0.08;
      b.x -= (dx / d) * k; b.y -= (dy / d) * k;
      if (a.depth > 1) { a.x += (dx / d) * k * 0.5; a.y += (dy / d) * k * 0.5; }
    }
    for (const n of nodes) {
      if (n === face) continue;
      if (n.depth === 1) { n.x += (n.ax - n.x) * 0.06; n.y += (n.ay - n.y) * 0.06; }
      const d = Math.hypot(n.x, n.y), lim = rim - n.r;
      if (d > lim) { n.x *= lim / d; n.y *= lim / d; }
    }
  }
  // fill the face: grow (or shrink) everything about the middle so the outermost pip comes near the rim
  if (deeper) {
    const reach = Math.max(...nodes.slice(1).map((n) => Math.hypot(n.x, n.y) + n.r));
    const f = Math.min(1.5, (rim * 0.94) / reach);
    for (const n of nodes.slice(1)) { n.x *= f; n.y *= f; n.r *= f; }
  }
  for (const n of nodes) { n.mix = kidsOf(pips, n.name).length > 0 && n.depth < depth; n.parents = parents.get(n.name) || []; delete n.ax; delete n.ay; }
  return { nodes, edges };
}

/** Every place a pip appears under `root`, outermost first: {key (its path), name, x, y, r, depth, parent, mix}.
 *  Coordinates are in a box from -1 to 1 with the root at radius `R`. Tiny circles (r < `min`) are left out. */
export function layout(tree, root = tree.root, { R = 0.94, min = 0.012 } = {}) {
  const out = [];
  const go = (name, x, y, r, depth, path, parent) => {
    if (r < min) return;
    const kids = kidsOf(tree.pips, name);
    out.push({ key: path, name, x, y, r, depth, parent, mix: kids.length > 0 });
    dice(kids.length).forEach((c, i) => go(kids[i], x + c.x * r, y + c.y * r, c.r * r, depth + 1, path + "/" + kids[i], name));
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
    if (p.web) o.w = 1;
    if (p.emoji) o.e = 1;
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
        kids: Array.isArray(p.i) ? p.i : [], k: p.k, merge: p.g, web: p.w === 1, emoji: p.e === 1 };
    }
    return normalize({ v: 1, root: o.r, pips });
  } catch {
    return null;
  }
}

// ---- one turn -------------------------------------------------------------------------------------------------------

export const HISTORY = 12;     // messages a pip sees
export const MAX_CALLS = 60;   // model calls one turn may make

/** What a pip can do, decided by its model (the page knows the models): sees images, makes something (image, video, music)
 *  instead of talking, searches the web. Unknown models are plain text voices. */
const PLAIN = { sees: false, makes: null, web: false };
const sense = (caps, name) => ({ ...PLAIN, ...((caps && caps(name)) || {}) });
const ability = (c) => [c.makes ? `makes ${c.makes}s` : "", c.sees ? "sees images" : "", c.web ? "searches the web" : ""].filter(Boolean).join(", ");

export function voicePrompt(tree, name) {
  const p = tree.pips[name];
  const alone = name === tree.root;
  return [
    alone ? `You are ${name}.` : `You are ${name}, one small pip inside a bigger pip called ${tree.root}.`,
    p.persona ? `Who you are: ${p.persona}` : "",
    alone ? "Reply naturally." : "Your reply is a draft the pips around you will weigh and blend, so give your own angle plainly in a few sentences (under 120 words). No preamble, no hedging.",
  ].filter(Boolean).join("\n");
}

export function gatePrompt(tree, name, caps) {
  const p = tree.pips[name];
  const lines = p.kids.map((k) => { const a = ability(sense(caps, k)); return `- ${k}${a ? ` (${a})` : ""}: ${tree.pips[k].persona || "(no description)"}`; });
  const eg = Object.fromEntries(p.kids.map((k, i) => [k, i === 0 ? 0.8 : +(0.6 / p.kids.length).toFixed(2)]));
  return [
    `You route messages inside a pip called ${name}${p.persona ? ` (${p.persona})` : ""}. It holds these pips:`,
    ...lines,
    "Read the conversation and score how well each pip suits the next reply, from 0 to 1. A pip that makes images only helps when a picture is wanted.",
    `Answer with one JSON object and nothing else, like ${JSON.stringify(eg)}`,
  ].join("\n");
}

export function blendPrompt(tree, name, drafts) {
  const p = tree.pips[name];
  const top = name === tree.root;
  const body = drafts.map((d) => `[${d.name} · ${Math.round(d.w * 100)}%]\n${d.text.trim()}`).join("\n\n");
  return [
    `You are ${name}.${p.persona ? " " + p.persona : ""}`,
    "You are a pip made of smaller pips. For the latest message they each wrote a draft; the percentage is how much the router trusted each one here. A draft in square brackets saying a pip made an image means that image is shown with your reply.",
    "",
    body,
    "",
    top
      ? `Write the reply ${name} sends: one voice, keeping the best of the drafts in proportion to their weights. Don't mention the drafts or the pips unless you're asked about them.`
      : `Write ${name}'s own draft for the pip around you (under 150 words): one voice, keeping the best of these in proportion to their weights. Don't mention the drafts.`,
  ].join("\n");
}

export function lookPrompt(tree, name) {
  const p = tree.pips[name];
  return [`You are ${name}, the eyes of a pip called ${tree.root}.${p.persona ? " " + p.persona : ""}`,
    "Describe the attached image(s) for pips that can't see them: what is there, any text in it, and whatever bears on the user's message. Plain and specific, under 150 words."].join("\n");
}

export function paintPrompt(tree, name) {
  const p = tree.pips[name];
  return [`You write prompts for ${name}, an image-making pip inside ${tree.root}.${p.persona ? ` Its style: ${p.persona}` : ""}`,
    "Write one image prompt (under 60 words) that answers the latest message. Only the prompt, no quotes or preamble."].join("\n");
}

/** Gate scores from a model's answer: JSON (maybe wrapped in prose or a code fence), names matched case-insensitively,
 *  never negative, normalised to sum 1 (so 0..1, 0..10 and percentages all work). Anything unreadable gives every pip the
 *  same weight. */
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

/** The latest message as text for pips that can't see: what the eyes saw goes in after the words. */
export function withSight(content, seen, count) {
  if (!count) return content;
  if (!seen.length) return `${content}\n\n[The user attached ${count === 1 ? "an image" : count + " images"}, but no pip here can see images.]`;
  return `${content}\n\n${seen.map((s) => `[What the image shows, as ${s.name} saw it: ${s.text.trim()}]`).join("\n")}`;
}

/**
 * One turn of a pip.
 *   tree     a normalized tree
 *   history  [{role, content, images?}] ending with the user's message; `images` (data URLs) only on that last one
 *   call     async ({kind: "voice"|"gate"|"blend"|"look"|"prompt", name, model, system, messages, web, onToken}) -> {text, usage?}
 *            messages may carry `images` for pips that see; model "" means the default text model
 *   paint    async ({name, model, prompt}) -> {src, usage?}  for pips that make images
 *   caps     (name) -> {sees, makes, web}  what each pip's model can do
 *   onEvent  ({type: "start"|"look"|"gate"|"token"|"done"|"reuse"|"error"|"image", name, ...})
 * Returns {text, images: [{name, src, prompt}], seen: [{name, text}], trace, usage: {calls, prompt, completion, cost, byCall}}.
 */
export async function think(tree, history, { call, paint, caps, onEvent = () => {}, signal } = {}) {
  const msgs = history.slice(-HISTORY).map((m) => ({ role: m.role, content: String(m.content) }));
  const last = history.at(-1) || {};
  const attached = Array.isArray(last.images) ? last.images.slice(0, LIMITS.images) : [];
  const usage = { calls: 0, prompt: 0, completion: 0, cost: 0, byCall: [] };
  const items = {};
  const order = [];
  const memo = new Map();
  const images = [];

  const tally = (name, model, kind, u = {}) => {
    const c = Number(u.cost) || 0;
    usage.prompt += u.prompt_tokens || 0;
    usage.completion += u.completion_tokens || 0;
    usage.cost += c;
    usage.byCall.push([name, model || "", kind, u.prompt_tokens || 0, u.completion_tokens || 0, c, u.estimated ? 1 : 0]);
    if (u.estimated) usage.estimated = true;
  };
  const ask = async (opts) => {
    if (signal && signal.aborted) throw new DOMException("stopped", "AbortError");
    if (++usage.calls > MAX_CALLS) throw new Error(`That pip needs more than ${MAX_CALLS} calls for one message. Make it smaller.`);
    const model = opts.model !== undefined ? opts.model : tree.pips[opts.name].model || "";
    const r = await call({ ...opts, model, web: opts.web || false, signal });
    tally(opts.name, (r && r.model) || model, opts.kind, (r && r.usage) || {});
    return stripThink(r && r.text);
  };

  // The eyes look first: every pip that sees describes what was attached, once, for everyone who can't.
  const seen = [];
  if (attached.length) {
    const eyes = dfsOrder(tree).filter((n) => { const c = sense(caps, n); return c.sees && !c.makes; });
    const withImages = [...msgs.slice(0, -1), { ...msgs.at(-1), images: attached }];
    await Promise.all(eyes.map(async (name) => {
      onEvent({ type: "look", name, state: "start" });
      try {
        const text = await ask({ kind: "look", name, system: lookPrompt(tree, name), messages: withImages.slice(-1) });
        if (text) seen.push({ name, text });
        onEvent({ type: "look", name, state: "done", text });
      } catch (e) {
        if (e && e.name === "AbortError") throw e;
        onEvent({ type: "look", name, state: "error", error: String((e && e.message) || e).slice(0, 300) });
      }
    }));
    seen.sort((a, b) => eyes.indexOf(a.name) - eyes.indexOf(b.name));
  }
  const textMsgs = attached.length ? [...msgs.slice(0, -1), { ...msgs.at(-1), content: withSight(msgs.at(-1).content, seen, attached.length) }] : msgs;
  const sightMsgs = attached.length ? [...msgs.slice(0, -1), { ...msgs.at(-1), images: attached }] : msgs;
  const messagesFor = (name) => (sense(caps, name).sees ? sightMsgs : textMsgs);

  const run = (name) => {
    if (memo.has(name)) { onEvent({ type: "reuse", name }); return memo.get(name); }
    const p = (async () => {
      const pip = tree.pips[name];
      const c = sense(caps, name);
      const t0 = Date.now();
      const item = (items[name] = { kind: pip.kids.length ? "mix" : c.makes ? "maker" : "voice", text: "" });
      order.push(name);
      onEvent({ type: "start", name, kind: item.kind });
      const onToken = (delta) => { item.text += delta; onEvent({ type: "token", name, delta }); };
      try {
        if (!pip.kids.length && c.makes) {
          if (c.makes !== "image" || !paint) throw new Error(`${name} uses a ${c.makes} model; pip can only make images so far.`);
          const prompt = (await ask({ kind: "prompt", name, model: "", system: paintPrompt(tree, name), messages: textMsgs })).replace(/^["']|["']$/g, "").slice(0, 1500);
          if (signal && signal.aborted) throw new DOMException("stopped", "AbortError");
          if (++usage.calls > MAX_CALLS) throw new Error(`That pip needs more than ${MAX_CALLS} calls for one message. Make it smaller.`);
          const r = await paint({ name, model: pip.model, prompt, signal });
          tally(name, pip.model, "image", (r && r.usage) || {});
          images.push({ name, src: r.src, prompt });
          Object.assign(item, { prompt, image: r.src });
          onEvent({ type: "image", name, src: r.src, prompt });
          item.text = `[${name} made an image: ${prompt}]`;
        } else if (!pip.kids.length) {
          item.text = "";
          item.text = await ask({ kind: "voice", name, system: voicePrompt(tree, name), messages: messagesFor(name), web: !!(pip.web && c.web), onToken });
        } else {
          // Every pip speaks when k covers them all: no router call, equal weights. Otherwise the router scores them.
          const routed = pip.k < pip.kids.length;
          const weights = routed
            ? readWeights(await ask({ kind: "gate", name, system: gatePrompt(tree, name, caps), messages: textMsgs.slice(-6) }), pip.kids)
            : Object.fromEntries(pip.kids.map((k) => [k, 1 / pip.kids.length]));
          const chosen = choose(weights, pip.kids, pip.k);
          Object.assign(item, { weights, chosen, routed });
          onEvent({ type: "gate", name, weights, chosen, routed, skipped: pip.kids.filter((k) => !chosen.includes(k)) });
          const settled = await Promise.allSettled(chosen.map(run));
          const drafts = [];
          settled.forEach((r, i) => { if (r.status === "fulfilled" && r.value) drafts.push({ name: chosen[i], text: r.value, w: weights[chosen[i]] }); });
          if (!drafts.length) {
            const first = settled.find((r) => r.status === "rejected");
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
            item.text = await ask({ kind: "blend", name, system: blendPrompt(tree, name, drafts), messages: messagesFor(name), web: !!(pip.web && c.web), onToken });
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

  let text = await run(tree.root);
  // A pip that only makes an image answers with the image and its prompt, not with the bracketed note.
  if (images.length && /^\[[^\]]+ made an image: [\s\S]*\]$/.test(text.trim())) text = images.map((i) => i.prompt).join("\n\n");
  return { text, images, seen, trace: { order, items }, usage };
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
  const last = [...String((messages.at(-1) || {}).content || "").split("\n")[0]].slice(0, 60).join("");
  if (kind === "gate") {
    const kids = tree.pips[name].kids;
    return JSON.stringify(Object.fromEntries(kids.map((k) => [k, +seeded(k + last).toFixed(2)])));
  }
  const persona = (tree.pips[name].persona || "").split(/[.:;!?]/)[0].toLowerCase();
  if (kind === "look") return `(demo) ${name} sees a picture here. With a key, a real description goes to every pip that can't see.`;
  if (kind === "prompt") return `a cheerful little ${name} painting “${last}” in soft pastel dots`;
  if (kind === "blend") {
    const kids = (system.match(/^\[([^\]·]+) ·/gm) || []).map((s) => s.slice(1, -2).trim());
    return `(demo) ${name} here, blending ${kids.join(" + ")}. With a key, this is where the real answer to “${last}” goes.`;
  }
  return `(demo) ${name}${persona ? `, ${persona},` : ""} would take a swing at “${last}”.`;
}
