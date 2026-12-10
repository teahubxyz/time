// pip.moe: the landing page. A pip is a dot (and the copy calls it a pip): everything here is drawn in pips joined by lines (dot.js), and the
// card at the top is a pip you can turn over. If you've been here before, it's your pip.
import { STARTER, HALVES, INK, TEMPLATES, normalize, parse, print, called } from "./pip.js";
import { drawDot, drawNest, flipCard, linkStates, tint } from "./dot.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const meta = (n) => (document.querySelector(`meta[name="${n}"]`) || {}).content || "";
const HOME = (/^https?:\/\//.test(meta("pip-home")) ? meta("pip-home") : location.origin).replace(/\/+$/, "");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("on"), 2600);
}

let mine = null;
try { const raw = localStorage.getItem("pip.tree"); if (raw) mine = normalize(JSON.parse(raw)); } catch { mine = null; }
// the old default root was lavender; the chat turns it black on its next open, so show it black here too
if (mine && !localStorage.getItem("pip.inked") && mine.pips[mine.root].color === "#b388ff") mine.pips[mine.root].color = "#121216";
const tree = mine || normalize(STARTER);
const kidsOf = (t, n) => (t.pips[n] ? t.pips[n].kids : []);

const NAME = { halves: "Two halves", org: "An org", senses: "Senses" };
const BLURB = {
  halves: "An imaginer and a grounder, with a critic shared between them.",
  org: "A CEO who hears from finance, engineering, marketing and counsel, then makes the call.",
  senses: "Eyes for your pictures, a painter for new ones, and ideas in plain words.",
};
const FEATS = [
  ["Senses", "A pip with a vision model looks at your pictures and tells the pips that can't see. A pip with an image model paints."],
  ["Braid", "Each pip picks its best pips for every message and braids their drafts into one, or passes the best one up."],
  ["Any model", "Venice's whole catalog: reasoning, web search, uncensored, private or anonymized, all marked so you can tell."],
  ["What it costs", "Every reply, chat and day in dollars and cents. Or keep it all on one Usage page."],
  ["Share a pip", "A link carries the shape, colours, personas and models. Never your key, never your chats."],
  ["Install it", "Add it to your home screen or dock. It opens offline and keeps everything on your device."],
];
const TINTS = ["#ff7eb6", "#5ce1e6", "#ffd166", "#7bd389", "#8ecbff", "#ff9f68"];

/** The shape written in pips: each pip a dot of its colour, a shared pip the same colour wherever it sits. */
function dotLine(t, n = t.root) {
  const p = t.pips[n];
  const me = `<i class="nd" style="--c:${tint(p.color)}" title="${esc(called(n))}"></i>`;
  return p.kids.length ? `${me}<span class="nb">(</span>${p.kids.map((k) => dotLine(t, k)).join('<span class="nc">, </span>')}<span class="nb">)</span>` : me;
}
const sw = (c) => `<i class="nd sm" style="--c:${tint(c)}"></i>`;

// ---- the card at the top: your pip. Its dot (or emoji) on the front, its tree on the back; a tap turns it over. --------
function hero() {
  const card = $("#heroAva");
  // a pip with nothing inside yet would show one dot on both sides, so the card shows the worked example: black on the front, its tree on the back
  const shown = kidsOf(tree, tree.root).length ? tree : (() => { const t = normalize(HALVES); return t; })();
  flipCard(card, shown, shown.root, { px: 260 });
  const flip = $(".flip", card);
  $("#heroCard").setAttribute("aria-label", `Turn ${called(tree.root)} over`);
  if (mine) {
    $("#heroCta").textContent = "Back to your pip";
    $("#navCta").textContent = "Open your pip";
  }
  $("#heroCard").addEventListener("click", () => flip.classList.toggle("flipped"));
}

// ---- the worked example: its tree, with a turn played out on it over and over ---------------------------------------
const demo = normalize(HALVES);
const BEATS = ["A message comes in.", "Each pip picks its best pips.", "They answer.", "pip braids them into one reply."];
const stage = () => $("#shapeDot");
function mark(name, cls, on, w) {
  for (const g of $$(`.pip[data-name="${CSS.escape(name)}"]`, stage())) {
    g.classList.toggle(cls, on);
    if (cls === "chosen") on ? g.style.setProperty("--w", String(w ?? 1)) : g.style.removeProperty("--w");
  }
  linkStates(stage().parentNode);
}
function clear() {
  for (const g of $$(".pip", stage())) { g.classList.remove("thinking", "chosen", "skipped", "happy"); g.style.removeProperty("--w"); }
  linkStates(stage().parentNode);
}
/** Who speaks this time: each mix picks its k best (here, a rotating few) and the picked mixes do the same inside. */
function picks(t, round) {
  const chosen = new Set([t.root]), skipped = new Set(), leaves = [], mixes = [];
  const walk = (n, depth) => {
    const kids = kidsOf(t, n);
    if (!kids.length) { if (n !== t.root) leaves.push(n); return; }
    mixes.push([n, depth]);
    const k = Math.min(t.pips[n].k || 2, kids.length);
    const start = (round + depth) % kids.length;
    const on = Array.from({ length: k }, (_, i) => kids[(start + i) % kids.length]);
    for (const c of kids) (on.includes(c) ? chosen : skipped).add(c);
    for (const c of on) walk(c, depth + 1);
  };
  walk(t.root, 0);
  for (const c of chosen) skipped.delete(c);   // a shared pip picked anywhere answers (once)
  return { chosen, skipped, leaves: [...new Set(leaves)].filter((n) => chosen.has(n)), mixes: mixes.sort((a, b) => b[1] - a[1]).map(([n]) => n).filter((n) => chosen.has(n)) };
}
async function play(round = 0) {
  const t = demo, beat = $("#beat");
  const { chosen, skipped, leaves, mixes } = picks(t, round);
  beat.textContent = BEATS[0]; mark(t.root, "thinking", true);
  await sleep(1100);
  beat.textContent = BEATS[1];
  for (const n of chosen) if (n !== t.root) mark(n, "chosen", true, 0.7 + 0.3 * ((n.length * 7) % 10) / 10);
  for (const n of skipped) mark(n, "skipped", true);
  await sleep(1300);
  beat.textContent = BEATS[2];
  mark(t.root, "thinking", false);
  for (const n of leaves) mark(n, "thinking", true);
  await sleep(1700);
  beat.textContent = BEATS[3];
  for (const n of leaves) { mark(n, "thinking", false); mark(n, "happy", true); }
  for (const n of mixes) { mark(n, "thinking", true); await sleep(380); mark(n, "thinking", false); }
  await sleep(300);
  clear(); mark(t.root, "happy", true);
  await sleep(1400);
  clear();
  beat.innerHTML = "&nbsp;";
}

function shape() {
  const t = demo;
  $("#shapeLine").innerHTML = dotLine(t);
  $("#shapeText").textContent = print(t);
  const c = (n) => t.pips[n].color;
  $("#legend").innerHTML = [
    `${sw(c("🦄"))} is the pip you talk to, the one voice.`,
    `${sw(c("🎨"))} imagines and ${sw(c("🧭"))} keeps it grounded, each picking the best of the two inside.`,
    `${sw(c("🦉"))} sits in both. A shared pip answers once per message, and both of them hear it.`,
  ].map((l) => `<li>${l}</li>`).join("");
  drawDot(stage(), t, t.root, { px: 340 });
  drawNest($("#shapeNest"), t);
  if (still) return;
  // play a turn whenever the drawing is on screen, with a breath between turns
  let seen = false, round = 0, busy = false;
  const loop = async () => {
    if (busy) return;
    busy = true;
    while (seen) { await play(round++); await sleep(1600); }
    busy = false;
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) loop(); }, { threshold: 0.4 }).observe(stage());
}

function cards() {
  $("#cards").innerHTML = Object.keys(TEMPLATES).map((id) => {
    const t = normalize(TEMPLATES[id].tree);
    return `<a class="tcard" href="/chat?t=${id}">
      <span class="view"><svg class="dot" id="tpl-${id}" role="img" aria-label="${esc(NAME[id] || id)}, drawn in pips"></svg><span class="nest" id="nest-${id}"></span></span>
      <b>${esc(NAME[id] || TEMPLATES[id].label)}</b>
      <span class="dotline small">${dotLine(t)}</span>
      <span class="blurb">${esc(BLURB[id] || "")}</span>
      <i>Try it →</i></a>`;
  }).join("");
  for (const id of Object.keys(TEMPLATES)) {
    const t = normalize(TEMPLATES[id].tree);
    drawDot($(`#tpl-${id}`), t, t.root, { px: 180 });
    drawNest($(`#nest-${id}`), t);
  }
}

/** Each thing a pip can do gets a small glyph of its own: six little shapes, one pip bigger each time. */
const SHAPES = ["a", "a(b)", "a(b, c)", "a(b(d), c)", "a(b(d, e), c)", "a(b(d, e), c(e, f))"];
function feats() {
  $("#feats").innerHTML = FEATS.map(([h, p], i) => `<div class="feat"><svg class="dot ficon" id="feat-${i}" aria-hidden="true"></svg><b>${esc(h)}</b><p>${esc(p)}</p></div>`).join("");
  FEATS.forEach((_, i) => {
    const t = parse(SHAPES[i]);
    Object.keys(t.pips).forEach((n, j) => { t.pips[n].color = j ? TINTS[(i + j) % TINTS.length] : INK; });
    drawDot($(`#feat-${i}`), t, t.root, { px: 44 });
  });
}

/** Every drawing of a shape can show it as a tree or as a nest (the chat's list). The switch turns them all; tapping one turns just that one. */
function views() {
  const set = (v) => {
    for (const el of $$(".view")) el.classList.toggle("as-nest", v === "nest");
    for (const b of $$("#viewSeg [data-view]")) b.setAttribute("aria-checked", String(b.dataset.view === v));
  };
  $("#viewSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) set(b.dataset.view); });
  document.addEventListener("click", (e) => {
    const v = e.target.closest(".view");
    if (!v) return;
    e.preventDefault();
    v.classList.toggle("as-nest");
  });
}

function bind() {
  $("#shareBtn").addEventListener("click", async () => {
    const data = { title: "Pip · a pip full of pips", text: "A mixture of experts you build out of pips.", url: HOME + "/" };
    if (navigator.share) { try { await navigator.share(data); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(data.url); toast("Link copied."); } catch { toast(data.url); }
  });
  let ask = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e; $("#installBtn").hidden = false; });
  $("#installBtn").addEventListener("click", async () => { if (!ask) return; ask.prompt(); await ask.userChoice.catch(() => {}); ask = null; $("#installBtn").hidden = true; });
  addEventListener("appinstalled", () => { $("#installBtn").hidden = true; });
  addEventListener("load", () => { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}

hero(); shape(); cards(); feats(); views(); bind();
