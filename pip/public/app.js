// pip.moe: the page. The pure parts (shape, notation, layout, one turn of thinking) live in pip.js.
import {
  STARTER, PALETTE, LIMITS, MODEL, normalize, parse, print, layout, parentsOf, dfsOrder, nextColor, nextName,
  encodeShare, decodeShare, think, demoReply, seeded, stripThink, isName, isEmoji, called, NEW_PIPS, TEMPLATES,
} from "./pip.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const meta = (n) => (document.querySelector(`meta[name="${n}"]`) || {}).content || "";
const REV = meta("pip-rev");
const HOME = (/^https?:\/\//.test(meta("pip-home")) ? meta("pip-home") : location.origin).replace(/\/+$/, "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const coarse = matchMedia("(pointer: coarse)").matches;

// ---- storage (memory when the browser won't keep things) -----------------------------------------------------------
const mem = {};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); if (v != null) return JSON.parse(v); } catch {} return k in mem ? mem[k] : d; },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};

const PROVIDERS = {
  venice: { label: "Venice", base: "https://api.venice.ai/api/v1", keyUrl: "https://venice.ai/settings/api",
    prefer: ["mistral-small-3-2-24b-instruct", "llama-3.3-70b", "qwen3-235b-a22b-instruct-2507", "venice-uncensored"] },
  openrouter: { label: "OpenRouter", base: "https://openrouter.ai/api/v1", keyUrl: "https://openrouter.ai/keys",
    prefer: ["google/gemini-2.5-flash", "openai/gpt-4.1-mini", "openai/gpt-4o-mini", "meta-llama/llama-3.3-70b-instruct"] },
  openai: { label: "OpenAI", base: "https://api.openai.com/v1", keyUrl: "https://platform.openai.com/api-keys",
    prefer: ["gpt-4.1-mini", "gpt-4o-mini", "gpt-5-mini"] },
  custom: { label: "Other", base: "", keyUrl: "", prefer: [] },
};

// ---- the models: what each one is, can do, and costs (Venice's list says the most) ----------------------------------
const TAGS = [["uncensored", /uncensor/i], ["abliterated", /abliterat/i], ["heretic", /heretic/i]];
const KIND_ICON = { image: "🎨", video: "🎬", music: "🎵", tts: "🗣️", asr: "👂", embedding: "🧮", upscale: "🔍", inpaint: "🖌️", text: "💬" };

/** One model as pip sees it: {id, name, type, sees, web, reasons, tools, code, tags, privacy, price: {in, out, image}, ctx, desc}. */
function modelInfo(provider, m) {
  const spec = m.model_spec || {};
  const cap = spec.capabilities || {};
  const arch = m.architecture || {};
  const ins = arch.input_modalities || [];
  const outs = arch.output_modalities || [];
  const text = `${m.id} ${spec.name || m.name || ""} ${spec.description || m.description || ""}`;
  const type = m.type && m.type !== "model" ? m.type : outs.includes("image") && !outs.includes("text") ? "image" : "text";
  const pr = spec.pricing || {};
  const usd = (x) => (x && typeof x === "object" ? Number(x.usd) : Number(x));
  let price = {};
  if (provider === "venice") price = { in: usd(pr.input), out: usd(pr.output), image: usd(pr.generation) };
  else if (m.pricing) price = { in: Number(m.pricing.prompt) * 1e6, out: Number(m.pricing.completion) * 1e6, image: Number(m.pricing.image) || undefined };
  const tags = TAGS.filter(([t, re]) => (t === "uncensored" && spec.uncensored === true) || re.test(text)).map(([t]) => t);
  return {
    id: String(m.id), name: spec.name || m.name || String(m.id), type,
    sees: !!(cap.supportsVision || ins.includes("image")), web: !!cap.supportsWebSearch, reasons: !!cap.supportsReasoning,
    tools: !!cap.supportsFunctionCalling, code: !!cap.optimizedForCode, hears: !!cap.supportsAudioInput,
    tags, privacy: spec.privacy || "", offline: !!spec.offline, beta: !!(spec.betaModel || spec.beta),
    price: Object.fromEntries(Object.entries(price).filter(([, v]) => Number.isFinite(v) && v >= 0)),
    ctx: spec.availableContextTokens || m.context_length || 0,
    desc: String(spec.description || m.description || "").slice(0, 240),
  };
}

const infoOf = (id) => (id && S.models.info && S.models.info[id]) || null;
const modelOf = (tree, name) => (tree.pips[name] && tree.pips[name].model) || S.cfg.model;
/** What a pip can do, from its model: sees images, makes something, can search the web. */
const capsFor = (tree) => (name) => {
  const info = infoOf(modelOf(tree, name));
  if (!info) return { sees: false, makes: null, web: false };
  return { sees: info.sees, makes: ["image", "video", "music"].includes(info.type) ? info.type : null, web: info.web };
};

/** What a call cost: the provider's own number when it sends one, else the model's listed price (estimated). */
function costOf(model, usage, kind) {
  const u = usage || {};
  if (Number.isFinite(Number(u.cost)) && u.cost !== null && u.cost !== undefined && u.cost !== "") return { ...u, cost: Number(u.cost) };
  if (u.cost && typeof u.cost === "object" && Number.isFinite(Number(u.cost.usd))) return { ...u, cost: Number(u.cost.usd) };
  const info = infoOf(model);
  if (!info) return u;
  const p = info.price;
  const c = kind === "image" ? p.image : ((u.prompt_tokens || 0) * (p.in || 0) + (u.completion_tokens || 0) * (p.out || 0)) / 1e6;
  return Number.isFinite(c) && c > 0 ? { ...u, cost: c, estimated: true } : u;
}

const money = (c) => (c >= 1 ? `$${c.toFixed(2)}` : c >= 0.01 ? `$${c.toFixed(3)}` : c > 0 ? `$${c.toFixed(4)}` : "$0");
const perM = (p) => (p.in !== undefined || p.out !== undefined ? `$${(p.in || 0).toFixed(2)} / $${(p.out || 0).toFixed(2)} per 1M` : p.image !== undefined ? `${money(p.image)} a picture` : "");

function badgesHTML(info, { web } = {}) {
  if (!info) return "";
  const b = [];
  if (info.type !== "text") b.push(`<span class="bdg sense">${KIND_ICON[info.type] || "✨"} makes ${esc(info.type === "tts" ? "speech" : info.type)}</span>`);
  if (info.sees) b.push(`<span class="bdg sense">👁️ sees images</span>`);
  if (info.hears) b.push(`<span class="bdg sense">👂 hears</span>`);
  if (info.web) b.push(`<span class="bdg sense">🌐 ${web ? "searching the web" : "can search"}</span>`);
  if (info.reasons) b.push(`<span class="bdg sense">🧠 reasons</span>`);
  if (info.tools) b.push(`<span class="bdg">🛠️ tools</span>`);
  if (info.code) b.push(`<span class="bdg">💻 code</span>`);
  for (const t of info.tags) b.push(`<span class="bdg tag">${t}</span>`);
  if (info.privacy === "private") b.push(`<span class="bdg priv" title="Venice runs it and keeps nothing">🔒 private</span>`);
  if (info.privacy === "anonymized") b.push(`<span class="bdg anon" title="Sent on to its maker without who you are">🎭 anonymized</span>`);
  if (info.beta) b.push(`<span class="bdg">beta</span>`);
  if (info.offline) b.push(`<span class="bdg warn">offline</span>`);
  return `<span class="badges">${b.join("")}</span>`;
}

function loadTree() {
  try { return normalize(store.get("pip.tree", null) || STARTER); } catch { return normalize(STARTER); }
}

const S = {
  tree: loadTree(),
  mine: null,            // your own pip while you look at a shared one
  viewingShared: false,
  path: [],              // tree root ... the pip you're looking inside
  sel: null, selKey: null,
  chats: [],
  cur: "",
  cfg: { provider: "venice", key: "", base: "", model: "", ...store.get("pip.cfg", {}) },
  models: store.get("pip.catalog", { provider: "", ids: [], info: {} }),
  attach: [],
  busy: null,
  live: {},
};
S.path = [S.tree.root];

function newChatObj() {
  const c = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), msgs: [] };
  S.chats.unshift(c);
  return c;
}
function loadChats() {
  const raw = store.get("pip.chats", []);
  const out = [];
  for (const c of Array.isArray(raw) ? raw : []) {
    if (!c || typeof c.id !== "string" || !Array.isArray(c.msgs)) continue;
    const msgs = c.msgs.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-100);
    for (const m of msgs) if (m.images && !Array.isArray(m.images)) delete m.images;
    for (const m of msgs) if (m.live) { delete m.live; m.stopped = true; }
    out.push({ id: c.id, at: Number(c.at) || Date.now(), msgs });
  }
  return out;
}
S.chats = loadChats();
S.cur = store.get("pip.cur", "");
if (!S.chats.some((c) => c.id === S.cur)) S.cur = (S.chats[0] || newChatObj()).id;
const curChat = () => S.chats.find((c) => c.id === S.cur) || (S.cur = newChatObj().id, S.chats[0]);
const chat = () => curChat().msgs;

const viewRoot = () => S.path.at(-1);
const hasKey = () => !!S.cfg.key;
const saveTree = () => { if (!S.viewingShared) store.set("pip.tree", S.tree); };
function saveChat() {
  const keep = S.chats.filter((c) => c.msgs.length).slice(0, 40)
    .map((c) => ({ id: c.id, at: c.at, msgs: c.msgs.filter((m) => !m.live).slice(-100).map(({ tree, ...m }) => (m.images && m.role === "assistant" ? { ...m, images: m.images.map(({ full, ...p }) => p) } : m)) }));
  // Pictures are the heavy part: when the browser runs out of room, the oldest chats let go of theirs first.
  for (let i = keep.length - 1; !store.set("pip.chats", keep) && i >= 0; i--)
    keep[i].msgs = keep[i].msgs.map(({ images, ...m }) => (images ? { ...m, images: [] } : m));
  store.set("pip.cur", S.cur);
}
let saveSoon;
const saveTreeSoon = () => { clearTimeout(saveSoon); saveSoon = setTimeout(saveTree, 400); };

function toast(text, ms = 2600, action = null) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.toggle("has-action", !!action);
  if (action) {
    const b = document.createElement("button");
    b.textContent = action.label;
    b.addEventListener("click", () => { t.classList.remove("on"); action.fn(); });
    t.append(b);
  }
  t.classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("on"), ms);
}

// ---- drawing a pip ----------------------------------------------------------------------------------------------
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const eyeOf = (c) => (luminance(c) > 0.3 ? "#271c38" : "#fff7fd");
/** An emoji as Noto names it: code points in hex, joined by _, without the variation selector. */
const seqOf = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== "fe0f").join("_");
const noAnim = new Set();   // emoji Google hasn't animated: they stay still
const noto = (e, size = 0.86, y = 0) => `<image class="noto" href="/emoji/${seqOf(e)}.png" data-seq="${seqOf(e)}" data-e="${esc(e)}" x="${-size}" y="${(y - size).toFixed(3)}" width="${size * 2}" height="${size * 2}"/>`;

/** Draw `root` and everything inside it into an <svg viewBox="-1.08 -1.08 2.16 2.16">. `px` is roughly how wide it shows,
 *  which decides how much detail (faces, cheeks, names) is worth drawing. */
function drawDot(svg, tree, root, { px = 320, labels = false, badges = false, head = false } = {}) {
  const unit = px / 2.16;
  const nodes = layout(tree, root, { min: 2.2 / unit });
  // With `head`, an emoji mix wears its emoji above the dot instead of on its rim (the svg grows taller to make room).
  head = head && isEmoji(root) && !!(tree.pips[root] || {}).kids?.length;
  svg.setAttribute("viewBox", head ? "-1.08 -1.46 2.16 2.54" : "-1.08 -1.08 2.16 2.16");
  svg.classList.toggle("headed", head);
  const parents = parentsOf(tree);
  const caps = badges ? capsFor(tree) : null;
  const gid = svg.id + "-shine";
  let h = `<defs><radialGradient id="${gid}" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  for (const n of nodes) {
    const p = tree.pips[n.name];
    const rp = n.r * unit;
    const shared = (parents[n.name] || []).length > 1;
    const cls = `pip ${n.mix ? "mix" : "leaf"}${n.depth === 0 ? " root" : ""}${shared ? " shared" : ""}`;
    const style = `--c:${p.color};--eye:${eyeOf(p.color)};--blink:${(seeded(n.key) * 5.5).toFixed(2)}s`;
    h += `<g class="${cls}" data-name="${esc(n.name)}" data-key="${esc(n.key)}" style="${style}" transform="translate(${n.x.toFixed(4)} ${n.y.toFixed(4)}) scale(${n.r.toFixed(4)})">`;
    h += `<title>${esc(called(n.name))}${n.mix ? ` (${p.kids.length} inside)` : ""}</title><circle class="halo" r="1"/><g class="body">`;
    const emoji = isEmoji(n.name);
    if (n.mix) {
      // The root is the dot; mixes inside it are just a dotted line in their colour, wearing their emoji on the rim.
      h += `<circle class="ring${n.depth ? " inner" : ""}" r="1"/>`;
      const rb = Math.min(0.24, 0.13 / n.r);   // the emoji on a mix's rim: the same size on the root as on a small mix
      if (emoji && rp >= 12 && !(head && !n.depth)) h += `${n.depth ? "" : `<circle class="rim-bg" cy="-1" r="${rb.toFixed(3)}"/>`}${noto(n.name, rb * 0.82, -1)}`;
    } else if (emoji) {
      // An emoji pip inside the dot is just its emoji (Noto, animated while it works); alone, it sits on a circle of its colour.
      h += n.depth ? `<circle class="hit" r="1"/>` : `<circle class="tint" r="1"/><circle r="1" fill="url(#${gid})"/>`;
      if (rp >= 4) h += noto(n.name, n.depth ? 0.92 : 0.7);
    } else {
      h += `<circle class="fill" r="1"/><circle r="1" fill="url(#${gid})"/>`;
      if (rp >= 5) {
        h += `<g class="face"><g class="eyes"><ellipse cx="-.3" cy="-.1" rx=".095" ry=".13"/><ellipse cx=".3" cy="-.1" rx=".095" ry=".13"/></g>`;
        h += `<g class="happy"><path d="M-.41 -.06 Q-.3 -.22 -.19 -.06"/><path d="M.19 -.06 Q.3 -.22 .41 -.06"/></g>`;
        if (rp >= 12) h += `<ellipse class="cheek" cx="-.52" cy=".14" rx=".13" ry=".075"/><ellipse class="cheek" cx=".52" cy=".14" rx=".13" ry=".075"/><path class="mouth" d="M-.09 .13 Q0 .22 .09 .13"/>`;
        h += `</g>`;
        if (labels && rp >= 24) h += `<text class="name" y=".64">${esc(n.name)}</text>`;
      }
    }
    if (caps && !n.mix && rp >= 16) {
      const c = caps(n.name);
      const marks = [c.makes ? KIND_ICON[c.makes] : "", c.sees ? "👁️" : "", c.web && p.web ? "🌐" : ""].filter(Boolean).slice(0, 2);
      marks.forEach((m, i) => { const x = 0.74 - i * 0.44, y = -0.74; h += `<circle class="badge-bg" cx="${x}" cy="${y}" r=".2"/><text class="badge" x="${x}" y="${y}">${m}</text>`; });
    }
    h += `</g>`;
    if (shared && rp >= 5) h += `<circle class="share-ring" r="1.1"/>`;
    h += `<circle class="sel-ring" r="${n.mix ? 1.04 : 1.18}"/></g>`;
  }
  if (head) {
    const p = tree.pips[root];
    h += `<g class="pip root head" data-name="${esc(root)}" data-key="${esc(root)}" style="--c:${p.color}"><title>${esc(called(root))}</title>`;
    h += `<circle class="hit" cy="-1.21" r=".24"/>${noto(root, 0.23, -1.21)}</g>`;
  }
  svg.innerHTML = h;
  for (const img of svg.querySelectorAll("image.noto")) img.addEventListener("error", notoFailed, { once: false });
}

/** A Noto picture that didn't come: an animated one falls back to still, a still one to the system's emoji. */
function notoFailed(e) {
  const img = e.currentTarget;
  const seq = img.dataset.seq;
  if ((img.getAttribute("href") || "").endsWith(".webp")) {
    noAnim.add(seq);
    for (const i of $$(`image.noto[data-seq="${seq}"]`)) i.setAttribute("href", `/emoji/${seq}.png`);
    return;
  }
  const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
  t.setAttribute("class", "emo");
  const size = Number(img.getAttribute("width")) / 2;
  t.setAttribute("y", String(Number(img.getAttribute("y")) + size));
  t.style.fontSize = `${size * 1.3}px`;
  t.textContent = img.dataset.e;
  img.replaceWith(t);
}

/** A pip's face for a header or a chat row: its bare emoji (Noto), or the little dot when it's a word pip. */
function avatar(el, name, px = 40) {
  if (!el) return;
  if (isEmoji(name)) {
    const seq = seqOf(name);
    if (el.dataset.seq === seq && el.firstElementChild) return;
    el.dataset.seq = seq;
    el.innerHTML = `<img class="ava-img" src="/emoji/${seq}.png" data-seq="${seq}" data-e="${esc(name)}" alt="" width="${px}" height="${px}" draggable="false">`;
    el.firstElementChild.addEventListener("error", avaFailed);
  } else {
    delete el.dataset.seq;
    el.innerHTML = `<svg class="dot" viewBox="-1.08 -1.08 2.16 2.16" aria-hidden="true"></svg>`;
    drawDot(el.firstElementChild, S.tree, name, { px });
  }
}
function avaFailed(e) {
  const img = e.currentTarget;
  if (img.getAttribute("src").endsWith(".webp")) { noAnim.add(img.dataset.seq); img.src = `/emoji/${img.dataset.seq}.png`; return; }
  const t = document.createElement("span");
  t.className = "ava-txt";
  t.textContent = img.dataset.e;
  img.replaceWith(t);
}

/** Thinking, chosen, skipped, happy: what each pip is doing right now, on every picture of it. */
function applyLive() {
  for (const g of $$(".dot .pip")) {
    const L = S.live[g.dataset.name] || {};
    g.classList.toggle("thinking", L.state === "thinking");
    g.classList.toggle("looking", L.state === "looking");
    g.classList.toggle("happy", L.state === "done");
    g.classList.toggle("skipped", L.state === "skipped");
    g.classList.toggle("oops", L.state === "error");
    g.classList.toggle("chosen", L.w != null && L.state !== "skipped");
    if (L.w != null) g.style.setProperty("--w", L.w.toFixed(3)); else g.style.removeProperty("--w");
    g.classList.toggle("sel", g.dataset.name === S.sel && !!g.closest("#dot"));
    const busy = L.state === "thinking" || L.state === "looking";
    for (const img of g.querySelectorAll(":scope > .body > image.noto, :scope > image.noto")) {
      const seq = img.dataset.seq;
      const want = busy && !noAnim.has(seq) ? `/emoji/${seq}.webp` : `/emoji/${seq}.png`;
      if (img.getAttribute("href") !== want) img.setAttribute("href", want);
    }
  }
  for (const c of $$("#chips .chip")) {
    c.classList.toggle("thinking", (S.live[c.dataset.name] || {}).state === "thinking");
    c.setAttribute("aria-pressed", String(c.dataset.name === S.sel));
  }
  for (const d of $$(".dot")) d.classList.toggle("idle", !S.busy);
  for (const img of $$(".ava.live img.ava-img")) {
    const seq = img.dataset.seq;
    const want = S.busy && !noAnim.has(seq) ? `/emoji/${seq}.webp` : `/emoji/${seq}.png`;
    if (img.getAttribute("src") !== want) img.setAttribute("src", want);
  }
}

// ---- the studio ----------------------------------------------------------------------------------------------------
function fixPath() {
  const p = [S.tree.root];
  for (const n of S.path.slice(1)) {
    if (!(S.tree.pips[p.at(-1)].kids || []).includes(n)) break;
    p.push(n);
  }
  S.path = p;
}

function renderAll() {
  applyAccent();
  renderDots();
  renderCrumbs();
  renderChips();
  renderTemplates();
  renderNotation();
  renderInspector();
  renderHeader();
  renderThreads();
  renderUsage();
  if (!chat().length) renderChat();
}

/** Black and white (Havre's default), or the root pip's colour leading the buttons and your bubbles. */
function applyAccent() {
  const st = document.documentElement.style;
  const props = ["--accent", "--accent-hover", "--accent-soft", "--mine", "--on-accent", "--on-mine"];
  if (S.cfg.accent !== "pip") { props.forEach((p) => st.removeProperty(p)); return; }
  const hex = S.tree.pips[S.tree.root].color;
  const n = parseInt(hex.slice(1), 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const on = luminance(hex) > 0.3 ? "#121216" : "#ffffff";
  const hover = "#" + rgb.map((v) => Math.round(v * 0.86).toString(16).padStart(2, "0")).join("");
  st.setProperty("--accent", hex); st.setProperty("--mine", hex); st.setProperty("--accent-hover", hover);
  st.setProperty("--on-accent", on); st.setProperty("--on-mine", on);
  st.setProperty("--accent-soft", `rgba(${rgb.join(",")},0.16)`);
}

function renderDots() {
  const big = $("#dot");
  drawDot(big, S.tree, viewRoot(), { px: big.clientWidth || 320, labels: true, badges: true, head: true });
  avatar($("#ava"), S.tree.root, 40);
  avatar($("#sideAva"), S.tree.root, 30);
  const hero = $("#hero");
  if (hero) drawDot(hero, S.tree, S.tree.root, { px: hero.clientWidth || 200, head: true });
  applyLive();
}

function renderCrumbs() {
  $("#crumbs").innerHTML = S.path.map((n, i) => `${i ? '<span class="sep">›</span>' : ""}<button data-depth="${i}" style="--c:${S.tree.pips[n].color}"><i></i>${esc(n)}</button>`).join("");
}

function renderChips() {
  const parents = parentsOf(S.tree);
  $("#chips").innerHTML = dfsOrder(S.tree).map((n) => {
    const c = (parents[n] || []).length;
    return `<button class="chip" role="listitem" data-name="${esc(n)}" style="--c:${S.tree.pips[n].color}" aria-pressed="${n === S.sel}" title="${c > 1 ? `inside ${parents[n].join(" and ")}` : ""}"><i></i>${esc(n)}${c > 1 ? `<sup>×${c}</sup>` : ""}</button>`;
  }).join("");
  applyLive();
}

function renderTemplates() {
  $("#templates").innerHTML = `start from ${Object.entries(TEMPLATES).map(([id, t]) => `<button data-template="${id}">${esc(t.label)}</button>`).join("")}`;
}

/** Swap in a template; pips that need a sense get a model that has it, when the catalog has one. */
function useTemplate(id) {
  const tpl = TEMPLATES[id];
  if (!tpl) return;
  const before = S.tree;
  const t = structuredClone(tpl.tree);
  const ids = S.models.ids || [];
  const def = infoOf(S.cfg.model);
  for (const [name, want] of Object.entries(tpl.wants || {})) {
    if (want === "sees" && !(def && def.sees)) t.pips[name].model = ids.find((i) => infoOf(i).type === "text" && infoOf(i).sees && !infoOf(i).offline) || "";
    if (want === "image") t.pips[name].model = ids.find((i) => infoOf(i).type === "image" && /flux|hidream|qwen-image|sd|lustify/i.test(i) && !infoOf(i).offline) || ids.find((i) => infoOf(i).type === "image") || "";
  }
  S.path = [t.root]; S.sel = null;
  if (!commit(t)) return;
  const missing = Object.entries(tpl.wants || {}).filter(([n]) => !S.tree.pips[n].model && !(tpl.wants[n] === "sees" && def && def.sees)).map(([n]) => n);
  toast(missing.length ? `Swapped in ${tpl.label}. Pick a model for ${missing.join(" and ")} to give it its sense.` : `Swapped in ${tpl.label}.`, 5000, { label: "undo", fn: () => { S.path = [before.root]; commit(before); } });
}

function renderNotation() {
  const input = $("#notation");
  if (document.activeElement !== input) input.value = print(S.tree);
  $("#notationErr").hidden = true;
}

function renderHeader() {
  const label = isEmoji(S.tree.root) ? "pip" : S.tree.root;   // the emoji is already the avatar beside it
  $("#pipName").textContent = label;
  $("#sideTitle").textContent = label;
  $("#openStudio").title = called(S.tree.root); $("#openStudio").setAttribute("aria-label", called(S.tree.root));
  const pill = $("#keyPill");
  pill.classList.toggle("on", hasKey());
  const today = spentToday();
  $("span", pill).textContent = !hasKey() ? "add key" : today ? `${money(today)} today` : PROVIDERS[S.cfg.provider].label;
  if (!S.busy) {
    const u = totals();
    $("#status").textContent = u.calls ? `${u.calls} calls this chat${u.cost && showCosts() ? ` · ${u.estimated ? "≈" : ""}${money(u.cost)}` : ""}` : `a dot full of dots${hasKey() ? "" : " · demo"}`;
    $("#status").classList.remove("busy");
  }
}

function spentToday() {
  const d = new Date().toDateString();
  let sum = 0;
  for (const c of S.chats) for (const m of c.msgs) if (m.usage && m.usage.cost && new Date(m.at).toDateString() === d) sum += m.usage.cost;
  return sum;
}

function totals(msgs = chat()) {
  const t = { calls: 0, prompt: 0, completion: 0, cost: 0, estimated: false };
  for (const m of msgs) if (m.usage) { for (const k of ["calls", "prompt", "completion", "cost"]) t[k] += m.usage[k] || 0; if (m.usage.estimated) t.estimated = true; }
  return t;
}
const showCosts = () => S.cfg.costs !== "overview";

function select(name, key) {
  S.sel = name && S.tree.pips[name] ? name : null;
  S.selKey = S.sel ? key || (layout(S.tree, viewRoot()).find((n) => n.name === S.sel) || {}).key || null : null;
  applyLive();
  renderInspector();
}

function dive(name, key) {
  if (!S.tree.pips[name] || !S.tree.pips[name].kids.length) return;
  S.path = key ? [...S.path.slice(0, -1), ...key.split("/")] : [...S.path, name];
  fixPath();
  S.sel = viewRoot(); S.selKey = viewRoot();
  renderDots(); renderCrumbs(); renderInspector();
}

function up() {
  if (S.path.length < 2) return;
  const was = S.path.pop();
  S.sel = was; S.selKey = null;
  select(was);
  renderDots(); renderCrumbs();
}

function commit(next) {
  let t;
  try { t = normalize(next); } catch (e) { toast(e.message, 3600); return false; }
  S.tree = t;
  if (S.sel && !t.pips[S.sel]) { S.sel = null; S.selKey = null; }
  fixPath();
  saveTree();
  renderAll();
  return true;
}

const clone = () => structuredClone(S.tree);

function rename(old, nu) {
  nu = nu.trim();
  if (nu === old) return true;
  if (!isName(nu)) { toast(`A name is a word (letters, digits, _ and -) or emoji, up to ${LIMITS.name} characters.`); return false; }
  if (S.tree.pips[nu]) { toast(`There's already ${called(nu)}.`); return false; }
  const t = clone();
  const pips = {};
  for (const [n, p] of Object.entries(t.pips)) pips[n === old ? nu : n] = { ...p, kids: p.kids.map((k) => (k === old ? nu : k)) };
  t.pips = pips;
  if (t.root === old) t.root = nu;
  S.path = S.path.map((n) => (n === old ? nu : n));
  if (S.sel === old) S.sel = nu;
  S.selKey = S.selKey ? S.selKey.split("/").map((n) => (n === old ? nu : n)).join("/") : null;
  return commit(t);
}

/** Would putting `kid` inside `parent` make a loop? (Is `parent` already somewhere inside `kid`?) */
function wouldLoop(parent, kid) {
  const seen = new Set();
  const go = (n) => { if (n === parent) return true; if (seen.has(n)) return false; seen.add(n); return S.tree.pips[n].kids.some(go); };
  return go(kid);
}

function renderInspector() {
  const name = S.sel || viewRoot();
  const p = S.tree.pips[name];
  const box = $("#inspector");
  if (!p) { box.innerHTML = ""; return; }
  const mix = p.kids.length > 0;
  const parents = parentsOf(S.tree)[name] || [];
  const n = p.kids.length;
  const share = Object.keys(S.tree.pips).filter((x) => x !== name && !p.kids.includes(x) && !wouldLoop(name, x));
  const where = name === S.tree.root ? "your pip" : parents.length > 1 ? `inside ${parents.join(" and ")}` : `inside ${parents[0]}`;
  const model = p.model || S.cfg.model;
  const info = infoOf(model);
  const kind = mix ? `mix of ${n}` : info && info.type !== "text" ? `${info.type} maker` : info && info.sees ? "eyes and voice" : "voice";
  const emojis = [...new Set([...(isEmoji(name) ? [name] : []), ...NEW_PIPS, "🦄", "🤖", "🧠", "🦉", "🔭", "🎨", "🧭", "💭", "🌐", "👁️"])].slice(0, 28);
  box.innerHTML = `
    <div class="insp-head">
      <svg class="dot" id="inspFace" viewBox="-1.08 -1.08 2.16 2.16" width="34" height="34" aria-hidden="true"></svg>
      <input id="iName" value="${esc(name)}" maxlength="${LIMITS.name}" aria-label="Name: a word or an emoji" title="A word or an emoji" spellcheck="false" autocomplete="off" autocapitalize="off">
      <span class="kind">${esc(kind)} · ${esc(where)}</span>
    </div>
    <div class="emo-row" role="group" aria-label="Be an emoji">${emojis.map((e) => `<button data-be="${e}" aria-pressed="${e === name}" title="${S.tree.pips[e] && e !== name ? `${called(e)} is taken` : `be ${called(e)}`}" ${S.tree.pips[e] && e !== name ? "disabled" : ""}>${e}</button>`).join("")}</div>
    <div class="swatches" role="radiogroup" aria-label="Colour">
      ${PALETTE.map((c) => `<button class="swatch" role="radio" data-color="${c}" style="--c:${c}" aria-checked="${c === p.color}" aria-label="${c}"></button>`).join("")}
      <label class="swatch custom" title="Any colour" aria-checked="${!PALETTE.includes(p.color)}"><input type="color" id="iColor" value="${p.color}" aria-label="Any colour"></label>
    </div>
    <label class="field"><span>${mix ? "How it blends and sounds" : "Who this pip is"}</span>
      <textarea id="iPersona" maxlength="${LIMITS.persona}" placeholder="${mix ? "e.g. warm and brief; leans on whoever knows best" : "e.g. a blunt critic who asks the sharp question"}">${esc(p.persona)}</textarea></label>
    <div class="field"><span>Model <small>${p.model ? `<button class="linkish" id="useDefault">use the default</button>` : "the default"}</small></span>
      <button class="modelbtn" id="pickModel"><span class="mname"><b>${esc(info ? info.name : model || "pick one")}</b><small>${esc(model || "no default model yet")}${info && perM(info.price) && showCosts() ? ` · ${esc(perM(info.price))}` : ""}</small></span>›</button>
      ${badgesHTML(info, { web: p.web })}
      ${info && info.web && !info.type.match(/image|video|music/) ? `<div class="switchrow"><span>🌐 Search the web when it helps</span><button class="switch" role="switch" id="iWeb" aria-checked="${p.web}" aria-label="Search the web"></button></div>` : ""}
      ${info && ["video", "music"].includes(info.type) ? `<p class="hint">pip can't run ${info.type} models yet; this pip will sit out.</p>` : ""}
      ${info && info.type === "image" && mix ? `<p class="hint">An image model only makes pictures; a mix needs a text model to blend.</p>` : ""}
    </div>
    ${mix ? `
    <div class="field"><span>Speakers</span>
      <div class="row"><span class="stepper"><button data-k="-1" aria-label="Fewer">−</button><b>${Math.min(p.k, n)}</b><button data-k="1" aria-label="More">+</button></span>
      <span class="muted small">${p.k >= n ? `all ${n} speak every time` : `the best ${p.k} of ${n} speak, picked per message`}</span></div></div>
    <div class="field"><span>Then</span><div class="seg">
      <button data-merge="blend" aria-pressed="${p.merge === "blend"}">braid their drafts</button>
      <button data-merge="pick" aria-pressed="${p.merge === "pick"}">pass the best one up</button></div></div>` : ""}
    <div class="field"><span>Inside</span>
      ${n ? `<div class="kids">${p.kids.map((k) => `<span class="chip" style="--c:${S.tree.pips[k].color}"><i></i><button class="linkish" data-goto="${esc(k)}">${esc(k)}</button><button class="x" data-drop="${esc(k)}" aria-label="Take ${esc(k)} out">×</button></span>`).join("")}</div>` : ""}
      <div class="add-row">
        <button class="btn small" id="addNew" ${n >= LIMITS.kids ? "disabled" : ""}>+ new pip inside</button>
        ${share.length && n < LIMITS.kids ? `<select id="addShared" aria-label="Put an existing pip inside"><option value="">+ share a pip…</option>${share.map((x) => `<option>${esc(x)}</option>`).join("")}</select>` : ""}
      </div>
      ${n ? "" : `<p class="hint">Put pips inside ${esc(name)} to make it a mix.</p>`}
    </div>
    <div class="row">
      ${mix && name !== viewRoot() ? `<button class="btn small" id="dive">look inside</button>` : ""}
      ${name !== S.tree.root ? `<button class="btn small danger" id="delPip">remove ${esc(name)}</button>` : ""}
    </div>`;
  const face = { v: 1, root: name, pips: { [name]: { ...p, kids: [] } } };
  drawDot($("#inspFace"), face, name, { px: 34 });
}

function editPip(name, fn, { redraw = true } = {}) {
  const t = clone();
  fn(t.pips[name], t);
  if (redraw) return commit(t);
  try { S.tree = normalize(t); } catch (e) { toast(e.message); return false; }
  saveTreeSoon();
  return true;
}

function bindStudio() {
  const dot = $("#dot");
  dot.addEventListener("click", (e) => {
    const g = e.target.closest(".pip");
    select(g ? g.dataset.name : null, g ? g.dataset.key : null);
  });
  dot.addEventListener("dblclick", (e) => {
    const g = e.target.closest(".pip");
    if (g && g.classList.contains("mix") && !g.classList.contains("root")) dive(g.dataset.name, g.dataset.key);
  });
  dot.addEventListener("keydown", (e) => {
    const nodes = layout(S.tree, viewRoot());
    const cur = nodes.find((n) => n.key === S.selKey) || nodes[0];
    const parentKey = (k) => k.slice(0, k.lastIndexOf("/"));
    let next = null;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const sibs = nodes.filter((n) => n.depth === cur.depth && parentKey(n.key) === parentKey(cur.key));
      const i = sibs.indexOf(cur);
      next = sibs[(i + (e.key === "ArrowRight" ? 1 : sibs.length - 1)) % sibs.length];
    } else if (e.key === "ArrowDown") next = nodes.find((n) => n.depth === cur.depth + 1 && parentKey(n.key) === cur.key);
    else if (e.key === "ArrowUp") next = nodes.find((n) => n.key === parentKey(cur.key));
    else if (e.key === "Enter") { e.preventDefault(); if (cur.mix && cur.depth > 0) dive(cur.name, cur.key); return; }
    else if (e.key === "Backspace" || (e.key === "Escape" && S.path.length > 1)) { e.preventDefault(); e.stopPropagation(); up(); return; }
    else return;
    e.preventDefault();
    if (next) select(next.name, next.key);
  });
  $("#crumbs").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-depth]");
    if (!b) return;
    const was = S.path[+b.dataset.depth + 1];
    S.path = S.path.slice(0, +b.dataset.depth + 1);
    select(was || viewRoot());
    renderDots(); renderCrumbs();
  });
  $("#chips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    const name = b.dataset.name;
    if (!layout(S.tree, viewRoot()).some((n) => n.name === name)) { S.path = [S.tree.root]; renderDots(); renderCrumbs(); }
    select(name);
  });
  const notation = $("#notation");
  const applyNotation = () => {
    if (notation.value.trim() === print(S.tree)) { $("#notationErr").hidden = true; return; }
    try {
      const t = parse(notation.value, S.tree);
      S.tree = t;
      if (S.sel && !t.pips[S.sel]) S.sel = null;
      fixPath(); saveTree(); notation.blur(); renderAll();
    } catch (e) {
      $("#notationErr").textContent = e.message;
      $("#notationErr").hidden = false;
    }
  };
  notation.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyNotation(); } if (e.key === "Escape") { notation.value = print(S.tree); notation.blur(); } });
  notation.addEventListener("change", applyNotation);

  const box = $("#inspector");
  const current = () => S.sel || viewRoot();
  box.addEventListener("change", (e) => {
    const name = current();
    if (e.target.id === "iName" && !rename(name, e.target.value)) e.target.value = name;
    if (e.target.id === "iModel") {
      const v = e.target.value.trim();
      if (v && !MODEL.test(v)) { toast("That model name has characters it shouldn't."); e.target.value = S.tree.pips[name].model; return; }
      editPip(name, (p) => (p.model = v), { redraw: false });
    }
    if (e.target.id === "addShared" && e.target.value) {
      const kid = e.target.value;
      editPip(name, (p) => p.kids.push(kid));
    }
  });
  box.addEventListener("input", (e) => {
    const name = current();
    if (e.target.id === "iPersona") editPip(name, (p) => (p.persona = e.target.value), { redraw: false });
    if (e.target.id === "iColor") setColor(name, e.target.value);
  });
  box.addEventListener("click", (e) => {
    const name = current();
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.be) { if (rename(name, b.dataset.be)) select(b.dataset.be); }
    else if (b.id === "pickModel") openPicker({ forPip: name, current: S.tree.pips[name].model });
    else if (b.id === "useDefault") editPip(name, (p) => (p.model = ""));
    else if (b.id === "iWeb") editPip(name, (p) => (p.web = !p.web));
    else if (b.dataset.color) setColor(name, b.dataset.color, true);
    else if (b.dataset.k) editPip(name, (p) => (p.k = Math.max(1, Math.min(p.kids.length, Math.min(p.k, p.kids.length) + Number(b.dataset.k)))));
    else if (b.dataset.merge) editPip(name, (p) => (p.merge = b.dataset.merge));
    else if (b.dataset.drop) editPip(name, (p) => (p.kids = p.kids.filter((k) => k !== b.dataset.drop)));
    else if (b.dataset.goto) select(b.dataset.goto);
    else if (b.id === "addNew") {
      const t = clone();
      const kid = nextName(t);
      t.pips[kid] = { color: nextColor(t), persona: "", kids: [] };
      t.pips[name].kids.push(kid);
      if (commit(t)) { select(kid); setTimeout(() => $("#iPersona") && $("#iPersona").focus(), 30); }
    } else if (b.id === "dive") dive(name, S.selKey);
    else if (b.id === "delPip") {
      const t = clone();
      const parents = parentsOf(t)[name] || [];
      for (const p of Object.values(t.pips)) p.kids = p.kids.filter((k) => k !== name);
      delete t.pips[name];
      if (commit(t)) select(parents[0] || viewRoot());
    }
  });
  $("#shareBtn").addEventListener("click", sharePip);
  $("#templates").addEventListener("click", (e) => { const b = e.target.closest("[data-template]"); if (b) useTemplate(b.dataset.template); });
  $("#useShared").addEventListener("click", () => {
    S.viewingShared = false; S.mine = null; saveTree();
    $("#sharedBanner").hidden = true;
    history.replaceState(null, "", location.pathname);
    toast("It's yours now.");
  });
  $("#keepMine").addEventListener("click", () => {
    S.tree = S.mine || loadTree(); S.mine = null; S.viewingShared = false; S.path = [S.tree.root]; S.sel = null;
    $("#sharedBanner").hidden = true;
    history.replaceState(null, "", location.pathname);
    renderAll();
  });
  $("#openStudio").addEventListener("click", () => openStudio(true));
}

let colorRaf;
function setColor(name, color, full = false) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return;
  editPip(name, (p) => (p.color = color.toLowerCase()), { redraw: false });
  cancelAnimationFrame(colorRaf);
  colorRaf = requestAnimationFrame(() => {
    applyAccent();
    renderDots(); renderChips(); renderCrumbs(); renderThreads();
    if (full) renderInspector();
    else drawDot($("#inspFace"), { v: 1, root: name, pips: { [name]: { ...S.tree.pips[name], kids: [] } } }, name, { px: 34 });
    for (const s of $$(".swatch[data-color]")) s.setAttribute("aria-checked", String(s.dataset.color === S.tree.pips[name].color));
  });
}

const narrow = () => matchMedia("(max-width: 899px)").matches;

/** chat | pip | chats. On a phone that's the whole screen; on a wide one the chat stays and the sidebar switches. */
function go(view) {
  const app = $("#app");
  app.dataset.view = view;
  if (view !== "chat") app.dataset.panel = view;
  $("#panel-pip").hidden = app.dataset.panel !== "pip";
  $("#panel-chats").hidden = app.dataset.panel !== "chats";
  $("#panel-usage").hidden = app.dataset.panel !== "usage";
  for (const t of $$(".tabs [role=tab]")) t.setAttribute("aria-selected", String(narrow() ? t.dataset.go === view : t.dataset.go === app.dataset.panel));
  if (view === "pip") setTimeout(() => { renderDots(); $("#dot").focus({ preventScroll: true }); }, 30);
  if (view === "chats") renderThreads();
  if (view === "usage") renderUsage();
  if (view === "chat") { scrollDown(true); if (!coarse) $("#input").focus({ preventScroll: true }); }
}
function openStudio(open) { go(open ? "pip" : "chat"); }

const ago = (t) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
};

function renderThreads() {
  const box = $("#threads");
  const list = [...S.chats].filter((c) => c.msgs.length || c.id === S.cur).sort((a, b) => b.at - a.at);
  if (!list.some((c) => c.msgs.length)) { box.innerHTML = `<li class="none">No chats yet. Say something to ${esc(called(S.tree.root))}.</li>`; return; }
  box.innerHTML = list.map((c) => {
    return `<li data-chat="${esc(c.id)}" aria-current="${c.id === S.cur}"><button class="trow"><span class="ava"></span>
      <span class="ttx"><span class="tline"><span class="tname"></span><span class="tago">${ago(c.at)}</span></span><span class="tsnip"></span></span></button>
      ${c.msgs.length ? `<button class="tdel" data-del="${esc(c.id)}" aria-label="Delete this chat" title="Delete this chat">×</button>` : ""}</li>`;
  }).join("");
  list.forEach((c) => {
    const li = box.querySelector(`li[data-chat="${CSS.escape(c.id)}"]`);
    const first = c.msgs.find((m) => m.role === "user");
    const last = [...c.msgs].reverse().find((m) => m.role === "assistant" && m.content);
    $(".tname", li).textContent = first ? first.content.slice(0, 80) : "New chat";
    $(".tsnip", li).textContent = last ? stripThink(last.content).replace(/\s+/g, " ").slice(0, 120) : "";
    avatar($(".ava", li), S.tree.root, 40);
  });
}

function sharePip() {
  const url = `${HOME}/?p=${encodeShare(S.tree)}`;
  const text = `${print(S.tree)}: my pip, a dot full of dots`;
  if (navigator.share) {
    navigator.share({ title: "pip", text, url }).catch((e) => { if (e && e.name !== "AbortError") copyLink(text, url); });
    return;
  }
  copyLink(text, url);
}
function copyLink(text, url) {
  if (!navigator.clipboard) { toast(url, 6000); return; }
  navigator.clipboard.writeText(`${text}\n${url}`).then(() => toast("Copied. Paste it to a friend."), () => toast(url, 6000));
}

// ---- talking ------------------------------------------------------------------------------------------------------
function inline(s) {
  return esc(s)
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, "$1<em>$2</em>")
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}
function blocks(text) {
  let html = "", para = [], list = null;
  const flushPara = () => { if (para.length) html += `<p>${para.map(inline).join("<br>")}</p>`; para = []; };
  const flushList = () => { if (list) html += `<${list.t}>${list.items.map((x) => `<li>${inline(x)}</li>`).join("")}</${list.t}>`; list = null; };
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^\s*[-*•]\s+(.*)$/)) || (m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      const t = /^\s*\d/.test(line) ? "ol" : "ul";
      flushPara();
      if (!list || list.t !== t) { flushList(); list = { t, items: [] }; }
      list.items.push(m[1]);
      continue;
    }
    flushList();
    if ((m = line.match(/^#{1,6}\s+(.*)$/))) { flushPara(); html += `<h4>${inline(m[1])}</h4>`; continue; }
    if ((m = line.match(/^>\s?(.*)$/))) { flushPara(); html += `<blockquote>${inline(m[1])}</blockquote>`; continue; }
    para.push(line);
  }
  flushPara(); flushList();
  return html;
}
function md(src) {
  return String(src || "").split("```").map((part, i) => {
    if (i % 2 === 0) return blocks(part);
    const nl = part.indexOf("\n");
    return `<pre><code>${esc((nl >= 0 ? part.slice(nl + 1) : part).replace(/\n$/, ""))}</code></pre>`;
  }).join("");
}

const SUGGEST = ["Should I learn Rust or Zig next?", "Name my new cat.", "Plan a tiny weekend project for me.", "What's the strangest true fact you know?"];

function renderChat() {
  const box = $("#msgs");
  if (!chat().length) {
    box.innerHTML = `<div class="empty">
      <svg class="dot" id="hero" viewBox="-1.08 -1.08 2.16 2.16" role="img" aria-label="${esc(called(S.tree.root))}"></svg>
      <h2>Hi, I'm ${esc(called(S.tree.root))}.</h2>
      <p>A dot full of dots. Every message goes to the pips inside me, the best ones answer, and I blend them into one reply. Give a pip a model that sees, or one that makes pictures, and I can too.</p>
      <div class="suggest">${SUGGEST.map((s) => `<button data-say="${esc(s)}">${esc(s)}</button>`).join("")}</div>
      ${hasKey() ? "" : `<div class="keynote">Demo mode: the pips light up, the words are placeholders. <button data-open="settings">Add a key</button></div>`}
    </div>`;
    const hero = $("#hero");
    drawDot(hero, S.tree, S.tree.root, { px: hero.clientWidth || 200, head: true });
    applyLive();
    return;
  }
  box.innerHTML = "";
  chat().forEach((m, i) => box.appendChild(msgEl(m, i)));
  scrollDown(true);
}

const clock = (t) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function picsHTML(pics, mine = false) {
  if (!pics || !pics.length) return "";
  return `<div class="pics">${pics.map((p, i) => `<button data-pic="${i}" title="${esc(p.prompt || "")}"><img src="${esc(p.full || p.src)}" alt="${esc(p.prompt || "a picture")}">${!mine && p.name ? `<span class="who-made">${esc(p.name)}</span>` : ""}</button>`).join("")}</div>`;
}

function msgEl(m, i, live = false) {
  const el = document.createElement("div");
  if (m.role === "user") {
    el.className = "line me" + (live ? "" : " still");
    el.innerHTML = `<div class="said"></div>${picsHTML((m.images || []).map((src) => ({ src })), true)}<div class="stamp"></div>`;
    $(".said", el).textContent = m.content;
    if (!m.content) $(".said", el).remove();
    $(".stamp", el).textContent = clock(m.at) + (m.seen && m.seen.length ? ` · seen by ${m.seen.map((x) => x.name).join(", ")}` : "");
    return el;
  }
  el.className = "line them" + (live ? "" : " still");
  el.innerHTML = `<div class="said"></div><div class="pics-slot"></div><div class="inside"></div><div class="drafts" hidden></div><div class="stamp"></div>`;
  fillBot(el, m);
  return el;
}

/** The colours and root of the pip that answered, even after the pip changed. */
function lookOf(m) {
  if (m.tree) return { root: m.tree.root, color: (n) => (m.tree.pips[n] || {}).color, isMix: (n) => !!((m.tree.pips[n] || {}).kids || []).length };
  const colors = m.colors || {};
  return { root: m.root || S.tree.root, color: (n) => colors[n] || (S.tree.pips[n] || {}).color, isMix: (n) => ((m.trace || {}).items || {})[n]?.kind === "mix" };
}

function weightsOf(trace) {
  const w = {};
  for (const it of Object.values(trace.items || {})) if (it.weights && it.routed !== false) for (const k of it.chosen || []) w[k] = Math.max(w[k] || 0, it.weights[k]);
  return w;
}

/** What each pip cost in one reply, from its calls. */
function costByPip(u) {
  const by = {};
  for (const c of (u && u.byCall) || []) by[c[0]] = (by[c[0]] || 0) + (c[5] || 0);
  return by;
}

function fillBot(el, m) {
  const look = lookOf(m);
  const said = $(".said", el);
  const text = stripThink(m.content);
  if (m.error) {
    said.className = "said err";
    said.innerHTML = `<span></span>${m.code === "key" ? `<button class="btn small" data-open="settings">Key and models</button>` : ""}`;
    $("span", said).textContent = m.error;
  } else if (!text && m.live) {
    said.className = "said typing";
    said.textContent = liveLine(m) || "thinking…";
  } else {
    said.className = "said" + (m.live ? " caret" : "");
    said.innerHTML = md(text) || (m.stopped ? "<p>(stopped)</p>" : "");
  }
  const slot = $(".pics-slot", el);
  const pics = m.images || [];
  if (slot.dataset.n !== String(pics.length)) { slot.dataset.n = String(pics.length); slot.innerHTML = picsHTML(pics); }
  const trace = m.trace || { order: [], items: {} };
  const w = weightsOf(trace);
  const spoke = trace.order.filter((n) => n !== look.root);
  const open = el.dataset.open === "1";
  const seen = m.seenBy || [];
  $(".inside", el).innerHTML = spoke.length || seen.length ? seen.map((s) => `<span class="inside-chip" style="--c:${look.color(s.name) || "#999"}" title="looked at the picture"><i></i>👁️ ${esc(s.name)}</span>`).join("") + spoke.map((n) => {
    const it = trace.items[n] || {};
    const pct = w[n] != null && w[n] < 0.999 ? ` <em>${Math.round(w[n] * 100)}%</em>` : "";
    const live = m.live && S.live[n] && S.live[n].state === "thinking";
    return `<span class="inside-chip${it.error ? " err" : ""}${live ? " live" : ""}" style="--c:${look.color(n) || "#999"}" title="${it.kind === "mix" ? "a mix" : it.kind === "maker" ? "made a picture" : "a voice"}"><i></i>${it.kind === "maker" ? "🎨 " : ""}${esc(n)}${pct}</span>`;
  }).join("") + `<button class="inside-toggle" data-toggle aria-expanded="${open}">${open ? "hide ▴" : "inside ▾"}</button>` : "";
  const drafts = $(".drafts", el);
  drafts.hidden = !open;
  const pipCost = showCosts() ? costByPip(m.usage) : {};
  if (open) drafts.innerHTML = seen.map((s) => `<div class="draft" style="--c:${look.color(s.name) || "#999"}"><div class="dh"><b>${esc(s.name)}</b><span>looked at the picture</span></div>${md(s.text)}</div>`).join("") + trace.order.map((n) => {
    const it = trace.items[n] || {};
    const what = it.kind === "mix" ? (it.picked ? `passed up ${esc(it.picked)}'s draft` : it.chosen ? `braided ${it.chosen.map(esc).join(" + ")}` : "mix") : it.kind === "maker" ? "made a picture" : "voice";
    const body = it.error ? `<p class="bad">${esc(it.error)}</p>` : it.picked ? "" : it.kind === "maker" ? `<p>${esc(it.prompt || "")}</p>` : md(stripThink(it.text || "")) || "<p>…</p>";
    return `<div class="draft" style="--c:${look.color(n) || "#999"}"><div class="dh"><b>${esc(n)}</b><span>${what}</span>${it.ms ? `<span>${(it.ms / 1000).toFixed(1)}s</span>` : ""}${pipCost[n] ? `<span>${money(pipCost[n])}</span>` : ""}</div>${body}</div>`;
  }).join("");
  const u = m.usage;
  $(".stamp", el).textContent = [clock(m.at), u ? `${u.calls} call${u.calls === 1 ? "" : "s"}` : "", u && u.prompt + u.completion ? `${(u.prompt + u.completion).toLocaleString()} tokens` : "",
    u && u.cost && showCosts() ? `${u.estimated ? "≈" : ""}${money(u.cost)}` : "", u && u.ms ? `${(u.ms / 1000).toFixed(1)}s` : "", m.demo ? "demo" : "", m.stopped ? "stopped" : ""].filter(Boolean).join(" · ");
}

function liveLine(m) {
  const looking = Object.entries(S.live).filter(([, v]) => v.state === "looking").map(([k]) => k);
  if (looking.length) return `${looking.join(", ")} ${looking.length === 1 ? "is" : "are"} looking…`;
  const thinking = Object.entries(S.live).filter(([, v]) => v.state === "thinking").map(([k]) => k);
  const look = lookOf(m);
  const leaves = thinking.filter((n) => !look.isMix(n));
  const list = leaves.length ? leaves : thinking;
  if (!list.length) return "";
  if (!leaves.length) return list.length === 1 ? `${list[0]} is braiding…` : `${list.join(", ")} braiding…`;
  return list.length === 1 ? `${list[0]} is thinking…` : `${list.slice(0, -1).join(", ")} and ${list.at(-1)} are thinking…`;
}

function scrollDown(force = false) {
  const s = $("#scroll");
  if (force || s.scrollHeight - s.scrollTop - s.clientHeight < 160) s.scrollTop = s.scrollHeight;
}

let paintRaf = 0;
function paintSoon(el, m) {
  if (paintRaf) return;
  paintRaf = requestAnimationFrame(() => {
    paintRaf = 0;
    fillBot(el, m);
    applyLive();
    const line = liveLine(m);
    if (line) { $("#status").textContent = line; $("#status").classList.add("busy"); }
    scrollDown();
  });
}

/** Mark a pip skipped, and everything inside it that nobody else is using right now. */
function skip(tree, name) {
  const L = S.live[name];
  if (L && L.state) return;
  S.live[name] = { state: "skipped" };
  for (const k of tree.pips[name].kids) skip(tree, k);
}

function onTurnEvent(e, m, el) {
  if (e.type === "look") {
    S.live[e.name] = { ...(S.live[e.name] || {}), state: e.state === "start" ? "looking" : e.state === "done" ? "" : "error" };
    if (e.state === "done" && e.text) (m.seenBy ||= []).push({ name: e.name, text: e.text });
    paintSoon(el, m);
    return;
  }
  if (e.type === "image") { (m.images ||= []).push({ name: e.name, src: e.src, prompt: e.prompt }); paintSoon(el, m); return; }
  const items = m.trace.items;
  const it = (items[e.name] ||= { kind: "voice", text: "" });
  if (e.type === "start") {
    it.kind = e.kind; it.text = "";
    if (!m.trace.order.includes(e.name)) m.trace.order.push(e.name);
    S.live[e.name] = { ...(S.live[e.name] || {}), state: "thinking" };
  } else if (e.type === "gate") {
    it.weights = e.weights; it.chosen = e.chosen; it.routed = e.routed;
    if (e.routed) for (const k of e.chosen) S.live[k] = { ...(S.live[k] || {}), w: e.weights[k] };
    for (const k of e.skipped) skip(m.tree, k);
  } else if (e.type === "token") {
    it.text += e.delta;
    if (e.name === m.tree.root) m.content += e.delta;
  } else if (e.type === "done") {
    it.text = e.text; it.ms = e.ms;
    S.live[e.name] = { ...(S.live[e.name] || {}), state: "done" };
    if (e.name === m.tree.root) m.content = e.text;
  } else if (e.type === "error") {
    it.error = e.error;
    S.live[e.name] = { ...(S.live[e.name] || {}), state: "error" };
  }
  paintSoon(el, m);
}

const baseUrl = () => (S.cfg.provider === "custom" ? S.cfg.base : PROVIDERS[S.cfg.provider].base);

async function post(body, signal, path = "/api/chat") {
  return fetch(path, {
    method: "POST", signal,
    headers: { "content-type": "application/json", "x-llm-key": S.cfg.key, "x-llm-base": baseUrl() },
    body: JSON.stringify(body),
  });
}

/** A message for the provider: text, or text and pictures for a pip whose model sees. */
const wire = (m) => (m.images && m.images.length
  ? { role: m.role, content: [{ type: "text", text: m.content || "(a picture)" }, ...m.images.map((url) => ({ type: "image_url", image_url: { url } }))] }
  : { role: m.role, content: m.content });

async function modelCall({ kind, model, system, messages, onToken, signal, web }) {
  const body = {
    model: model || S.cfg.model,
    messages: [{ role: "system", content: system }, ...messages.map(wire)],
    stream: true,
    temperature: kind === "gate" ? 0.2 : kind === "blend" ? 0.7 : kind === "look" || kind === "prompt" ? 0.4 : 0.85,
    max_tokens: kind === "gate" ? 200 : kind === "blend" ? 900 : kind === "prompt" ? 160 : 450,
    stream_options: { include_usage: true },
  };
  if (!body.model) throw Object.assign(new Error("Pick a default model in Key and models first."), { code: "key" });
  const info = infoOf(body.model);
  if (info && info.type !== "text") throw new Error(`${body.model} is a ${info.type} model, so it can't write. Give this pip a text model.`);
  if (S.cfg.provider === "venice") {
    body.venice_parameters = { include_venice_system_prompt: false };
    if (web) body.venice_parameters.enable_web_search = "auto";
  }
  if (S.cfg.provider === "openrouter") body.usage = { include: true };
  let r = await post(body, signal);
  if (r.status === 400 && (body.stream_options || body.usage)) {
    await r.text();
    delete body.stream_options; delete body.usage;   // a provider that refuses the extras
    r = await post(body, signal);
  }
  if (!r.ok) {
    const t = await r.text();
    let msg = t.slice(0, 240);
    try { const j = JSON.parse(t); msg = (j.error && (j.error.message || j.error)) || j.message || msg; } catch {}
    const key = r.status === 401 || (r.status === 400 && /key/i.test(String(msg)) && !hasKey());
    throw Object.assign(new Error(`${r.status === 401 ? "The provider didn't take that key" : `${body.model} said no (${r.status})`}: ${String(msg).slice(0, 240)}`), { code: key ? "key" : "" });
  }
  if (!(r.headers.get("content-type") || "").includes("event-stream")) {
    const j = await r.json();
    const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
    if (text && onToken) onToken(text);
    return { text, usage: costOf(body.model, { ...(j.usage || {}), cost: j.cost !== undefined ? j.cost : (j.usage || {}).cost }, kind), model: body.model };
  }
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = "", text = "", usage = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      let j;
      try { j = JSON.parse(data); } catch { continue; }
      if (j.error) throw new Error(String(j.error.message || j.error).slice(0, 240));
      const d = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
      if (d) { text += d; if (onToken) onToken(d); }
      if (j.usage) usage = j.usage;
    }
  }
  return { text, usage: costOf(body.model, usage || {}, kind), model: body.model };
}

async function paintCall({ model, prompt, signal }) {
  if (!model) throw new Error("This pip needs an image model.");
  const r = await post({ model, prompt, width: 1024, height: 1024, format: "webp" }, signal, "/api/image");
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`${model} couldn't make that: ${String(j.error || r.status).slice(0, 200)}`), { code: r.status === 401 ? "key" : "" });
  return { src: `data:image/${j.format || "webp"};base64,${j.images[0]}`, usage: costOf(model, {}, "image") };
}

const demoCall = (tree) => async (opts) => {
  await sleep(350 + seeded(opts.name + opts.kind) * 900);
  const text = demoReply(opts, tree);
  if (opts.onToken) for (const w of text.split(/(?<= )/)) {
    if (opts.signal && opts.signal.aborted) throw new DOMException("stopped", "AbortError");
    opts.onToken(w);
    await sleep(22);
  }
  return { text, usage: {} };
};

/** Demo mode's pictures: soft dots in the pip's colour, so you can see where a real one would go. */
const demoPaint = (tree) => async ({ name, prompt }) => {
  await sleep(1200);
  const c = (tree.pips[name] || {}).color || "#b388ff";
  const dots = Array.from({ length: 9 }, (_, i) => { const r = seeded(prompt + i); return `<circle cx="${(20 + r * 60).toFixed(1)}" cy="${(20 + seeded(i + prompt) * 60).toFixed(1)}" r="${(6 + r * 14).toFixed(1)}" fill="${c}" opacity="${(0.35 + r * 0.5).toFixed(2)}"/>`; }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#f7f4ff"/>${dots}<text x="50" y="94" font-size="6" text-anchor="middle" fill="#555" font-family="sans-serif">demo picture</text></svg>`;
  return { src: `data:image/svg+xml;base64,${btoa(svg)}`, usage: {} };
};

/** A picture made smaller and re-encoded as JPEG, for sending (1536px) or keeping (512px). */
function shrink(src, max, quality = 0.86) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const cx = cv.getContext("2d");
      cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h);
      cx.drawImage(img, 0, 0, w, h);
      try { resolve(cv.toDataURL("image/jpeg", quality)); } catch { resolve(src); }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

async function send(text) {
  text = String(text || "").trim();
  const pics = S.attach.splice(0);
  renderAttach();
  if ((!text && !pics.length) || S.busy) return;
  if (chat().length === 0) $("#msgs").innerHTML = "";
  const user = { role: "user", content: text, at: Date.now(), images: pics.map((p) => p.thumb) };
  const m = { role: "assistant", content: "", at: Date.now(), tree: structuredClone(S.tree), trace: { order: [], items: {} }, live: true };
  // Earlier pictures travel as what the eyes saw; only this message's pictures go as pictures.
  const said = (x) => stripThink(x.content) + (x.seen && x.seen.length ? `\n\n${x.seen.map((s) => `[What the image showed, as ${s.name} saw it: ${s.text}]`).join("\n")}` : x.images && x.images.length ? "\n\n[The user sent a picture.]" : "");
  const history = [...chat().filter((x) => !x.error && (x.content || (x.images && x.images.length))).map((x) => ({ role: x.role, content: said(x) })),
    { role: "user", content: text || "(sent a picture)", images: pics.map((p) => p.src) }];
  chat().push(user, m);
  $("#msgs").append(msgEl(user, chat().length - 2, true));
  const el = msgEl(m, chat().length - 1, true);
  $("#msgs").append(el);
  scrollDown(true);
  const ctl = new AbortController();
  S.busy = ctl;
  S.live = {};
  setBusy(true);
  const demo = !hasKey();
  const caps = demo ? (n) => ({ sees: /👀|👁/.test(n), makes: /🎨|🖌|📸/.test(n) && !m.tree.pips[n].kids.length ? "image" : null }) : capsFor(m.tree);
  try {
    const out = await think(m.tree, history, { call: demo ? demoCall(m.tree) : modelCall, paint: demo ? demoPaint(m.tree) : paintCall, caps, onEvent: (e) => onTurnEvent(e, m, el), signal: ctl.signal });
    m.content = out.text;
    m.trace = out.trace;
    m.usage = { ...out.usage, ms: Date.now() - m.at };
    m.images = out.images;
    if (out.seen.length) user.seen = out.seen;
    if (demo) m.demo = true;
  } catch (e) {
    if (e && e.name === "AbortError") m.stopped = true;
    else { m.error = String((e && e.message) || e); if (e && e.code) m.code = e.code; }
  } finally {
    delete m.live;
    m.root = m.tree.root;
    m.colors = Object.fromEntries(Object.entries(m.tree.pips).map(([n, p]) => [n, p.color]));
    delete m.tree;
    curChat().at = Date.now();
    S.busy = null;
    if (paintRaf) { cancelAnimationFrame(paintRaf); paintRaf = 0; }
    // Made pictures stay full size for this visit; a smaller copy is what's kept.
    for (const p of m.images || []) { p.full = p.src; p.src = await shrink(p.src, 640, 0.82); }
    fillBot(el, m);
    saveChat();
    setBusy(false);
    renderThreads();
    renderUsage();
    scrollDown();
    setTimeout(() => { if (!S.busy) { S.live = {}; applyLive(); } }, 1600);
  }
}

// ---- pictures in: the button, paste and drop ---------------------------------------------------------------------
async function addPictures(files) {
  const imgs = [...files].filter((f) => /^image\/(png|jpeg|webp|gif)$/.test(f.type));
  if (!imgs.length) return;
  for (const f of imgs) {
    if (S.attach.length >= LIMITS.images) { toast(`${LIMITS.images} pictures at a time.`); break; }
    const raw = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(""); r.readAsDataURL(f); });
    if (!raw) continue;
    const src = await shrink(raw, 1536);
    S.attach.push({ src, thumb: await shrink(raw, 384, 0.8) });
  }
  renderAttach();
  if (!dfsOrder(S.tree).some((n) => capsFor(S.tree)(n).sees) && hasKey()) toast("No pip here can see yet: give one a model with 👁️ and it'll describe pictures for the rest.", 4200);
}

function renderAttach() {
  const box = $("#attached");
  box.hidden = !S.attach.length;
  box.innerHTML = S.attach.map((p, i) => `<figure><img src="${esc(p.thumb)}" alt="picture ${i + 1}"><button data-unattach="${i}" aria-label="Remove picture">×</button></figure>`).join("");
}

function bindAttach() {
  $("#attachBtn").addEventListener("click", () => $("#fileInput").click());
  $("#fileInput").addEventListener("change", (e) => { addPictures(e.target.files); e.target.value = ""; });
  $("#attached").addEventListener("click", (e) => { const b = e.target.closest("[data-unattach]"); if (b) { S.attach.splice(+b.dataset.unattach, 1); renderAttach(); } });
  $("#input").addEventListener("paste", (e) => {
    const files = [...(e.clipboardData || {}).items || []].filter((i) => i.kind === "file").map((i) => i.getAsFile()).filter(Boolean);
    if (files.length) { e.preventDefault(); addPictures(files); }
  });
  const chatEl = $(".chat");
  chatEl.addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); $("#app").classList.add("dropping"); } });
  chatEl.addEventListener("dragleave", (e) => { if (!chatEl.contains(e.relatedTarget)) $("#app").classList.remove("dropping"); });
  chatEl.addEventListener("drop", (e) => { e.preventDefault(); $("#app").classList.remove("dropping"); addPictures(e.dataTransfer.files); });
  $("#msgs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pic]");
    if (!b) return;
    const img = $("img", b);
    $("#lightboxImg").src = img.src;
    $("#lightboxCap").textContent = b.title || "";
    $("#lightbox").showModal();
  });
  $("#lightbox").addEventListener("click", () => $("#lightbox").close());
}

// ---- what things cost: this reply, this chat, today, all of it, by model and by pip -----------------------------
function renderUsage() {
  const page = $("#usagePage");
  if (!page) return;
  const all = S.chats.flatMap((c) => c.msgs);
  const today = new Date().toDateString();
  const sum = (msgs) => totals(msgs);
  const tAll = sum(all), tChat = sum(chat()), tToday = sum(all.filter((m) => new Date(m.at).toDateString() === today));
  const byModel = {}, byPip = {};
  for (const m of all) for (const c of (m.usage && m.usage.byCall) || []) {
    const [name, model, kind, p, q, cost, est] = c;
    const bm = (byModel[model || "default"] ||= { calls: 0, tokens: 0, cost: 0, est: false, pics: 0 });
    bm.calls++; bm.tokens += p + q; bm.cost += cost || 0; bm.est ||= !!est; if (kind === "image") bm.pics++;
    const bp = (byPip[name] ||= { calls: 0, cost: 0, est: false, color: (m.colors || {})[name] });
    bp.calls++; bp.cost += cost || 0; bp.est ||= !!est;
  }
  const card = (label, t) => `<div class="ucard"><small>${label}</small><b>${t.estimated ? "≈" : ""}${money(t.cost)}</b><span>${t.calls} calls · ${(t.prompt + t.completion).toLocaleString()} tokens</span></div>`;
  const models = Object.entries(byModel).sort((a, b) => b[1].cost - a[1].cost);
  const pips = Object.entries(byPip).sort((a, b) => b[1].cost - a[1].cost);
  const chats = S.chats.filter((c) => c.msgs.length).map((c) => ({ c, t: sum(c.msgs), title: (c.msgs.find((m) => m.role === "user") || {}).content || "a chat" })).sort((a, b) => b.t.cost - a.t.cost).slice(0, 12);
  page.innerHTML = `
    <div class="ucards">${card("This chat", tChat)}${card("Today", tToday)}${card("All of it", tAll)}</div>
    <p class="muted">${showCosts() ? "Costs also show on every reply." : "Costs show only here (Settings can put them back on every reply)."} Your provider's own number is used when it sends one; ≈ means pip worked it out from the model's listed price.</p>
    ${models.length ? `<h3>By model</h3><table class="utable"><tr><th>Model</th><th class="n">Calls</th><th class="n">Tokens</th><th class="n">Cost</th></tr>${models.map(([id, v]) => `<tr><td><code>${esc(id)}</code>${v.pics ? ` · ${v.pics} picture${v.pics === 1 ? "" : "s"}` : ""}</td><td class="n">${v.calls}</td><td class="n">${v.tokens.toLocaleString()}</td><td class="n">${v.est ? "≈" : ""}${money(v.cost)}</td></tr>`).join("")}</table>` : ""}
    ${pips.length ? `<h3>By pip</h3><table class="utable"><tr><th>Pip</th><th class="n">Calls</th><th class="n">Cost</th></tr>${pips.map(([n, v]) => `<tr><td><span class="chip" style="--c:${v.color || "#999"};height:24px"><i></i>${esc(n)}</span></td><td class="n">${v.calls}</td><td class="n">${v.est ? "≈" : ""}${money(v.cost)}</td></tr>`).join("")}</table>` : ""}
    ${chats.length ? `<h3>By chat</h3><table class="utable"><tr><th>Chat</th><th class="n">Calls</th><th class="n">Cost</th></tr>${chats.map(({ c, t, title }) => `<tr><td>${esc(title.slice(0, 60))}</td><td class="n">${t.calls}</td><td class="n">${t.estimated ? "≈" : ""}${money(t.cost)}</td></tr>`).join("")}</table>` : `<p class="muted">Nothing spent yet.</p>`}`;
}

function setBusy(on) {
  const b = $("#send");
  b.classList.toggle("stop", on);
  b.setAttribute("aria-label", on ? "Stop" : "Send");
  b.title = on ? "Stop" : "Send (Enter)";
  applyLive();
  renderHeader();
}

function bindChat() {
  const input = $("#input");
  const grow = () => { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, innerHeight * 0.4) + "px"; };
  let listen;
  input.addEventListener("input", () => {
    grow();
    for (const d of $$(".dot")) d.classList.add("listening");
    clearTimeout(listen);
    listen = setTimeout(() => $$(".dot").forEach((d) => d.classList.remove("listening")), 1200);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !coarse) { e.preventDefault(); submit(); }
  });
  const submit = () => {
    if (S.busy) { S.busy.abort(); return; }
    const t = input.value;
    if (!t.trim() && !S.attach.length) { input.focus(); return; }
    input.value = ""; grow();
    send(t);
  };
  $("#send").addEventListener("click", submit);
  $("#msgs").addEventListener("click", (e) => {
    const say = e.target.closest("[data-say]");
    if (say) { send(say.dataset.say); return; }
    const t = e.target.closest("[data-toggle]");
    if (t) {
      const el = t.closest(".line");
      el.dataset.open = el.dataset.open === "1" ? "0" : "1";
      const i = [...$("#msgs").children].indexOf(el);
      const m = chat()[i];
      if (m) fillBot(el, m);
    }
    if (e.target.closest("#hero")) openStudio(true);
  });
  $("#newChat").addEventListener("click", () => {
    if (S.busy) S.busy.abort();
    if (chat().length) S.cur = newChatObj().id;
    saveChat(); S.live = {};
    renderChat(); renderHeader(); renderThreads();
    if (narrow()) go("chat"); else input.focus();
  });
  $(".tabs").addEventListener("click", (e) => { const t = e.target.closest("[data-go]"); if (t) go(t.dataset.go); });
  $("#threads").addEventListener("click", (e) => {
    const del = e.target.closest("[data-del]");
    if (del) {
      const id = del.dataset.del;
      if (S.busy && id === S.cur) S.busy.abort();
      S.chats = S.chats.filter((c) => c.id !== id);
      if (S.cur === id) S.cur = (S.chats.find((c) => c.msgs.length) || newChatObj()).id;
      saveChat(); renderThreads(); renderChat(); renderHeader();
      toast("Chat deleted.");
      return;
    }
    const li = e.target.closest("li[data-chat]");
    if (!li) return;
    if (S.busy && li.dataset.chat !== S.cur) S.busy.abort();
    S.cur = li.dataset.chat;
    store.set("pip.cur", S.cur);
    S.live = {};
    renderChat(); renderThreads(); renderHeader();
    if (narrow()) go("chat");
  });
}

// ---- key & models --------------------------------------------------------------------------------------------------
const draft = { provider: "venice" };

function openSettings() {
  Object.assign(draft, S.cfg);
  $("#key").value = S.cfg.key;
  $("#base").value = S.cfg.base;
  $("#model").value = S.cfg.model;
  draft.accent = S.cfg.accent === "pip" ? "pip" : "bw";
  for (const x of $$("#accentSeg [data-accent]")) x.setAttribute("aria-checked", String(x.dataset.accent === draft.accent));
  draft.costs = S.cfg.costs === "overview" ? "overview" : "inline";
  for (const x of $$("#costsSeg [data-costs]")) x.setAttribute("aria-checked", String(x.dataset.costs === draft.costs));
  paintProviders();
  const u = totals();
  $("#usageTotal").textContent = u.calls ? `This chat so far: ${u.calls} calls · ${(u.prompt + u.completion).toLocaleString()} tokens${u.cost ? ` · $${u.cost.toFixed(4)}` : ""}.` : "";
  $("#iosHint").hidden = !(/iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone);
  $("#settings").showModal();
  if (S.cfg.key) loadModels(false);
}

function paintProviders() {
  $("#providers").innerHTML = Object.entries(PROVIDERS).map(([id, p]) => `<button role="radio" data-provider="${id}" aria-checked="${draft.provider === id}">${p.label}</button>`).join("");
  const p = PROVIDERS[draft.provider];
  $("#baseRow").hidden = draft.provider !== "custom";
  $("#keyLink").hidden = !p.keyUrl;
  $("#keyLink").href = p.keyUrl || "#";
  $("#keyLink").textContent = `get a ${p.label} key`;
}

// ---- the model picker: Venice's list with what each model can do, its tags, privacy and price ------------------------
const FILTERS = [["all", "All"], ["text", "💬 Text"], ["sees", "👁️ Sees"], ["image", "🎨 Pictures"], ["web", "🌐 Web"], ["reasons", "🧠 Reasons"],
  ["uncensored", "Uncensored"], ["private", "🔒 Private"]];
const picker = { forPip: null, filter: "all", onPick: null };

function openPicker({ forPip = null, current = "", textOnly = false, onPick = null } = {}) {
  Object.assign(picker, { forPip, current, textOnly, onPick, filter: "all" });
  $("#pickerTitle").textContent = forPip ? `A model for ${called(forPip)}` : "The default model";
  $("#pickerSearch").value = "";
  paintPicker();
  const dlg = $("#picker");
  if (!dlg.open) dlg.showModal();
  if (!coarse) $("#pickerSearch").focus();
  if (hasKey() && (!S.models.ids.length || S.models.provider !== S.cfg.provider)) refreshCatalog().then(paintPicker);
}

function paintPicker() {
  $("#pickerFilters").innerHTML = FILTERS.filter(([f]) => !picker.textOnly || !["image"].includes(f))
    .map(([f, label]) => `<button data-filter="${f}" aria-pressed="${picker.filter === f}">${label}</button>`).join("");
  const q = $("#pickerSearch").value.trim().toLowerCase();
  const all = (S.models.ids || []).map((id) => infoOf(id) || { id, name: id, type: "text", tags: [], price: {} });
  const keep = all.filter((m) => {
    if (picker.textOnly && m.type !== "text") return false;
    if (!["text", "image"].includes(m.type) && picker.filter !== "all") return false;
    const f = picker.filter;
    if (f === "text" && m.type !== "text") return false;
    if (f === "sees" && !m.sees) return false;
    if (f === "image" && m.type !== "image") return false;
    if (f === "web" && !m.web) return false;
    if (f === "reasons" && !m.reasons) return false;
    if (f === "uncensored" && !m.tags.length) return false;
    if (f === "private" && m.privacy !== "private") return false;
    return !q || `${m.id} ${m.name} ${m.desc || ""} ${m.tags.join(" ")}`.toLowerCase().includes(q);
  }).sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "text" ? -1 : b.type === "text" ? 1 : a.type.localeCompare(b.type)));
  const rows = keep.slice(0, 200).map((m) => `<button class="mrow" role="option" data-model="${esc(m.id)}" aria-selected="${m.id === picker.current}">
      <span class="mt"><b>${m.type !== "text" ? KIND_ICON[m.type] + " " : ""}${esc(m.name)}</b><code>${esc(m.id)}</code></span>
      <span class="mp">${showCosts() ? esc(perM(m.price)) : ""}${m.ctx ? `<br>${Math.round(m.ctx / 1000)}k context` : ""}</span>
      ${badgesHTML(infoOf(m.id))}${m.desc ? `<span class="md">${esc(m.desc)}</span>` : ""}</button>`);
  const top = picker.forPip ? `<button class="mrow" data-model="" aria-selected="${!picker.current}"><span class="mt"><b>The default</b><code>${esc(S.cfg.model || "none yet")}</code></span><span class="mp"></span></button>` : "";
  $("#pickerList").innerHTML = top + (rows.join("") || `<div class="none">${S.models.ids.length ? "Nothing matches." : hasKey() ? "Looking up models…" : "Add a key first and the models show up here."}</div>`);
  $("#pickerNote").textContent = S.models.ids.length ? `${keep.length} of ${all.length} models from ${PROVIDERS[S.models.provider] ? PROVIDERS[S.models.provider].label : "your provider"}${keep.length > 200 ? " (first 200 shown: search to narrow)" : ""}. Type an id and press Enter to use one that isn't listed.` : "";
}

function choosePicked(id) {
  if (id && !MODEL.test(id)) { toast("That model name has characters it shouldn't."); return; }
  $("#picker").close();
  if (picker.onPick) { picker.onPick(id); return; }
  if (picker.forPip && S.tree.pips[picker.forPip]) editPip(picker.forPip, (p) => { p.model = id; if (!infoOf(id) || !infoOf(id).web) p.web = false; });
}

function bindPicker() {
  const dlg = $("#picker");
  $("#closePicker").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  $("#pickerFilters").addEventListener("click", (e) => { const b = e.target.closest("[data-filter]"); if (b) { picker.filter = b.dataset.filter; paintPicker(); } });
  $("#pickerSearch").addEventListener("input", paintPicker);
  $("#pickerSearch").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const first = $("#pickerList .mrow[data-model]:not([data-model=''])");
    const typed = $("#pickerSearch").value.trim();
    choosePicked(S.models.ids.includes(typed) || !first ? typed : first.dataset.model);
  });
  $("#pickerList").addEventListener("click", (e) => { const b = e.target.closest(".mrow"); if (b) choosePicked(b.dataset.model); });
}

/** Venice's whole catalog (every modality), or the provider's list, normalised and kept for next time. */
async function refreshCatalog(cfg = S.cfg) {
  const base = cfg.provider === "custom" ? cfg.base : PROVIDERS[cfg.provider].base;
  if (!cfg.key || !base) return null;
  const r = await fetch(`/api/models${cfg.provider === "venice" ? "?type=all" : ""}`, { headers: { "x-llm-key": cfg.key, "x-llm-base": base } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && (j.error.message || j.error)) || `HTTP ${r.status}`);
  let list = (j.data || j.models || []).filter((m) => m && m.id && MODEL.test(String(m.id)));
  if (cfg.provider === "openai") list = list.filter((m) => !/(embedding|tts|whisper|audio|realtime|transcribe|moderation|search|davinci|babbage)/.test(m.id));
  const info = {};
  for (const m of list) info[m.id] = modelInfo(cfg.provider, m);
  const ids = Object.keys(info).filter((id) => !["embedding", "upscale", "inpaint", "asr"].includes(info[id].type)).sort();
  S.models = { provider: cfg.provider, ids, info, at: Date.now() };
  store.set("pip.catalog", S.models);
  fillModels();
  return S.models;
}

let modelsReq = 0;
async function loadModels(pickDefault = true) {
  const key = $("#key").value.trim();
  const base = draft.provider === "custom" ? $("#base").value.trim() : PROVIDERS[draft.provider].base;
  const note = $("#modelsNote");
  if (!key || !base) { note.textContent = ""; return; }
  const req = ++modelsReq;
  note.textContent = "Looking up models…";
  try {
    await refreshCatalog({ provider: draft.provider, key, base });
    if (req !== modelsReq) return;
    const ids = S.models.ids.filter((id) => infoOf(id).type === "text");
    const cur = $("#model").value.trim();
    if (pickDefault || !cur || !ids.includes(cur)) {
      const pick = PROVIDERS[draft.provider].prefer.find((id) => ids.includes(id)) || (ids.includes(cur) ? cur : ids[0]) || cur;
      if (!cur || !ids.includes(cur)) $("#model").value = pick || "";
    }
    const by = (f) => S.models.ids.filter((id) => f(infoOf(id))).length;
    note.textContent = ids.length ? `${ids.length} text models (${by((m) => m.sees)} see), ${by((m) => m.type === "image")} picture models. Each pip can use a different one.` : "The provider listed no models: type a model name.";
  } catch (e) {
    if (req === modelsReq) note.textContent = `That didn't work: ${String(e.message || e).slice(0, 160)}`;
  }
}

function fillModels() {
  $("#models").innerHTML = (S.models.ids || []).filter((id) => (infoOf(id) || {}).type !== "image").map((id) => `<option value="${esc(id)}">`).join("");
}

function bindSettings() {
  const dlg = $("#settings");
  $("#settingsBtn").addEventListener("click", openSettings);
  $("#keyPill").addEventListener("click", openSettings);
  $("#costsSeg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-costs]");
    if (!b) return;
    draft.costs = b.dataset.costs;
    for (const x of $$("#costsSeg [data-costs]")) x.setAttribute("aria-checked", String(x.dataset.costs === draft.costs));
  });
  $("#browseModels").addEventListener("click", () => openPicker({ textOnly: true, current: $("#model").value.trim(), onPick: (id) => { $("#model").value = id; $("#settings").showModal(); } }));
  $("#accentSeg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-accent]");
    if (!b) return;
    draft.accent = b.dataset.accent;
    for (const x of $$("#accentSeg [data-accent]")) x.setAttribute("aria-checked", String(x.dataset.accent === draft.accent));
  });
  document.addEventListener("click", (e) => { if (e.target.closest('[data-open="settings"]')) openSettings(); });
  $("#closeSettings").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  $("#providers").addEventListener("click", (e) => {
    const b = e.target.closest("[data-provider]");
    if (!b || b.dataset.provider === draft.provider) return;
    draft.provider = b.dataset.provider;
    $("#model").value = "";
    $("#models").innerHTML = "";
    paintProviders();
    loadModels(true);
  });
  let t;
  $("#key").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => loadModels(!$("#model").value), 600); });
  $("#base").addEventListener("change", () => loadModels(true));
  $("#saveSettings").addEventListener("click", () => {
    const base = $("#base").value.trim().replace(/\/+$/, "");
    const model = $("#model").value.trim();
    if (draft.provider === "custom" && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(base)) { toast("The base URL needs https, like https://example.com/v1."); return; }
    if (model && !MODEL.test(model)) { toast("That model name has characters it shouldn't."); return; }
    const had = hasKey();
    S.cfg = { provider: draft.provider, key: $("#key").value.trim(), base: draft.provider === "custom" ? base : "", model, accent: draft.accent, costs: draft.costs };
    store.set("pip.cfg", S.cfg);
    dlg.close();
    applyAccent(); renderHeader(); renderInspector(); renderDots(); renderUsage();
    if (chat().length) renderChat();
    if (!chat().length) renderChat();
    if (!had && hasKey()) toast(`${S.tree.root} has a brain now. Say something.`);
  });
  $("#forgetKey").addEventListener("click", () => {
    S.cfg = { ...S.cfg, key: "" };
    store.set("pip.cfg", S.cfg);
    $("#key").value = "";
    toast("Key forgotten. Back to demo mode.");
    renderHeader();
    if (!chat().length) renderChat();
  });
  $("#hardRefresh").addEventListener("click", hardRefresh);
}

// ---- app bits: install, updates, offline ------------------------------------------------------------------------
async function hardRefresh() {
  try {
    if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
  } catch {}
  location.reload();
}

async function checkUpdate() {
  if (!REV || REV === "dev" || REV.startsWith("__")) return;
  try {
    const j = await (await fetch("/api/health", { cache: "no-store" })).json();
    if (j.rev && j.rev !== REV) $("#updatePill").hidden = false;
  } catch {}
}

function bindApp() {
  let deferred = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; $("#installBtn").hidden = false; });
  addEventListener("appinstalled", () => { $("#installBtn").hidden = true; deferred = null; });
  $("#installBtn").addEventListener("click", async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice.catch(() => null);
    deferred = null;
    $("#installBtn").hidden = true;
  });
  $("#updatePill").addEventListener("click", hardRefresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkUpdate(); });
  setInterval(checkUpdate, 10 * 60 * 1000);
  addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (e.key === "/" && !typing && !$("#settings").open) { e.preventDefault(); $("#input").focus(); }
    if (e.key === "Escape" && narrow() && $("#app").dataset.view !== "chat" && !$("#settings").open && !typing) go("chat");
  });
  let rz;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(renderDots, 150); });
  addEventListener("load", () => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    checkUpdate();
  });
}

// ---- start ---------------------------------------------------------------------------------------------------------
function start() {
  bindStudio(); bindChat(); bindSettings(); bindApp(); bindPicker(); bindAttach();
  fillModels();
  if (hasKey() && (S.models.provider !== S.cfg.provider || !S.models.ids.length || !S.models.info || Date.now() - (S.models.at || 0) > 86400000))
    refreshCatalog().then(() => { renderDots(); renderInspector(); }).catch(() => {});
  const shared = new URLSearchParams(location.search).get("p");
  if (shared) {
    const t = decodeShare(shared);
    if (t && print(t) + JSON.stringify(t) !== print(S.tree) + JSON.stringify(S.tree)) {
      S.mine = S.tree; S.tree = t; S.viewingShared = true; S.path = [t.root];
      $("#sharedShape").textContent = print(t);
      $("#sharedBanner").hidden = false;
    } else if (!t) toast("That share link didn't hold a pip.");
  }
  renderAll();
  renderChat();
  go(S.viewingShared && narrow() ? "pip" : "chat");
}
start();
