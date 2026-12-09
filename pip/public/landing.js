// pip.moe: the landing page. Draws with dot.js, reads your pip (if you have one) so the card on the front is yours.
import { STARTER, TEMPLATES, normalize, print, called, showsEmoji } from "./pip.js";
import { drawDot, flipCard, seqOf, notoFailed, noAnim } from "./dot.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const meta = (n) => (document.querySelector(`meta[name="${n}"]`) || {}).content || "";
const HOME = (/^https?:\/\//.test(meta("pip-home")) ? meta("pip-home") : location.origin).replace(/\/+$/, "");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("on"), 2600);
}

// Yours if you've been here before, else the starter.
let mine = null;
try { const raw = localStorage.getItem("pip.tree"); if (raw) mine = normalize(JSON.parse(raw)); } catch { mine = null; }
const tree = mine || normalize(STARTER);

const BLURB = {
  halves: "An imaginer and a grounder, with a wise owl shared between them.",
  org: "A CEO who hears from finance, engineering, marketing and counsel, then makes the call.",
  senses: "Eyes for your pictures, a painter for new ones, and ideas in plain words.",
};
const NAME = { halves: "Two halves", org: "An org", senses: "Senses" };
const FEATS = [
  ["👀", "Senses", "A pip with a vision model looks at your pictures and tells the pips that can't see. A pip with an image model paints."],
  ["🧶", "Braid", "Each mix picks its best pips for every message and braids their drafts into one, or passes the best one up."],
  ["🧪", "Any model", "Venice's whole catalog: reasoning, web search, uncensored, private or anonymized, all marked so you can tell."],
  ["💸", "What it costs", "Every reply, chat and day in dollars and cents. Or keep it all on one Usage page."],
  ["🔗", "Share a pip", "A link carries the shape, colours, personas and models. Never your key, never your chats."],
  ["📱", "Install it", "Add it to your home screen or dock. It opens offline and keeps everything on your device."],
];
const emo = (e, cls = "") => `<img class="emo-img ${cls}" src="/emoji/${seqOf(e)}.png" data-seq="${seqOf(e)}" data-e="${esc(e)}" alt="" draggable="false">`;

function hero() {
  const card = $("#heroAva");
  flipCard(card, tree, tree.root, { px: 220, depth: Infinity });
  const front = $(".front img", card);
  // the front comes alive once the page has settled (the animated one is big; the still one shows first)
  if (front && !still) addEventListener("load", () => setTimeout(() => {
    const seq = front.dataset.seq;
    if (!noAnim.has(seq)) front.src = `/emoji/${seq}.webp`;
  }, 400));
  const flip = $(".flip", card);
  $("#heroCard").addEventListener("click", () => { flip.classList.toggle("flipped"); $("#flipNote").classList.add("gone"); });
  $("#heroCard").setAttribute("aria-label", `Turn ${called(tree.root)} over`);
  // one turn over and back, so it's clear the card has another side
  if (!still) setTimeout(() => { flip.classList.add("flipped"); setTimeout(() => flip.classList.remove("flipped"), 2200); }, 1400);
  if (mine) {
    const who = showsEmoji(tree, tree.root) ? `pip ${tree.root}` : "your pip";
    $("#heroCta").textContent = `Back to ${who}`;
    $("#navCta").textContent = "Open your pip";
    $("#flipNote").textContent = "your pip · tap to turn it over";
  }
}

function shape() {
  const t = normalize(STARTER);
  $("#shapeLine").textContent = print(t);
  drawDot($("#shapeDot"), t, t.root, { px: 340, head: true });
}

function cards() {
  $("#cards").innerHTML = Object.keys(TEMPLATES).map((id) => {
    const t = normalize(TEMPLATES[id].tree);
    return `<a class="tcard" href="/chat?t=${id}">
      <svg class="dot" id="tpl-${id}" role="img" aria-label="${esc(NAME[id] || id)}, drawn"></svg>
      <b>${esc(NAME[id] || TEMPLATES[id].label)}</b>
      <code>${esc(print(t))}</code>
      <span>${esc(BLURB[id] || "")}</span>
      <i>Try it →</i></a>`;
  }).join("");
  for (const id of Object.keys(TEMPLATES)) {
    const t = normalize(TEMPLATES[id].tree);
    drawDot($(`#tpl-${id}`), t, t.root, { px: 180, head: true });
  }
}

function feats() {
  $("#feats").innerHTML = FEATS.map(([e, h, p]) => `<div class="feat"><span class="fe">${emo(e)}</span><b>${esc(h)}</b><p>${esc(p)}</p></div>`).join("");
}

function bind() {
  for (const img of document.querySelectorAll("img.emo-img")) img.addEventListener("error", notoFailed);
  $("#shareBtn").addEventListener("click", async () => {
    const data = { title: "pip · a dot full of dots", text: "A mixture of experts you build out of emoji.", url: HOME + "/" };
    if (navigator.share) { try { await navigator.share(data); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(data.url); toast("Link copied."); } catch { toast(data.url); }
  });
  let ask = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e; $("#installBtn").hidden = false; });
  $("#installBtn").addEventListener("click", async () => { if (!ask) return; ask.prompt(); await ask.userChoice.catch(() => {}); ask = null; $("#installBtn").hidden = true; });
  addEventListener("appinstalled", () => { $("#installBtn").hidden = true; });
  addEventListener("load", () => { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}

hero(); shape(); cards(); feats(); bind();
