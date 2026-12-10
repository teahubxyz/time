// pip.moe: drawing a pip. Shared by the chat (app.js) and the landing page (landing.js); the shapes come from pip.js.
import { glyph, rows, isEmoji, showsEmoji, called, seeded, INK } from "./pip.js";

const dark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
/** The colour to paint a pip: its own, except that black follows the page and turns near-white in the dark. */
export const tint = (c) => (dark && c === INK ? "#ecedef" : c);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const KIND_ICON = { image: "🎨", video: "🎬", music: "🎵", tts: "🗣️", asr: "👂", embedding: "🧮", upscale: "🔍", inpaint: "🖌️", text: "💬" };

export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const eyeOf = (c) => (luminance(c) > 0.3 ? "#271c38" : "#fff7fd");
/** An emoji as Noto names it: code points in hex, joined by _, without the variation selector. */
export const seqOf = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== "fe0f").join("_");
export const noAnim = new Set();   // emoji Google hasn't animated: they stay still
export const noto = (e, size = 0.86, y = 0) => `<image class="noto" href="/emoji/${seqOf(e)}.png" data-seq="${seqOf(e)}" data-e="${esc(e)}" x="${-size}" y="${(y - size).toFixed(3)}" width="${size * 2}" height="${size * 2}"/>`;

/** Draw `root` as its glyph (pip.js glyph): a small tree, the way a game tree or a Dynkin diagram is drawn. Every pip is
 *  one dot, drawn once, with a line to each pip it sits inside; a pip wearing its emoji shows the emoji instead. `px` is
 *  roughly how wide it shows; `depth` stops it that many layers down; `labels` writes names small inside the dots. */
export function drawDot(svg, tree, root, { px = 320, labels = false, depth = Infinity } = {}) {
  const unit = px / 2.16;
  const { nodes, edges } = glyph(tree, root, { depth });
  if (!nodes.length) { svg.innerHTML = ""; return; }
  svg.setAttribute("viewBox", "-1.08 -1.08 2.16 2.16");
  const gid = (svg.id || "d" + Math.round(seeded(root + px) * 1e6)) + "-shine";
  const at = new Map(nodes.map((n) => [n.name, n]));
  let h = `<defs><radialGradient id="${gid}" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  // the lines: from the edge of one dot to the edge of the next, so a faded dot doesn't show a line through it
  for (const e of edges) {
    const a = at.get(e.from), b = at.get(e.to), d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, gap = a.r * 1.12;
    h += `<line class="link" data-from="${esc(e.from)}" data-to="${esc(e.to)}" style="--c:${tint(tree.pips[e.to].color)}" x1="${(a.x + ux * gap).toFixed(4)}" y1="${(a.y + uy * gap).toFixed(4)}" x2="${(b.x - ux * gap).toFixed(4)}" y2="${(b.y - uy * gap).toFixed(4)}"/>`;
  }
  for (const n of nodes) {
    const p = tree.pips[n.name], rp = n.r * unit;
    const cls = `pip ${n.mix ? "mix" : "leaf"}${n.depth === 0 ? " root" : ""}${n.parents.length > 1 ? " shared" : ""}`;
    h += `<g class="${cls}" data-name="${esc(n.name)}" data-key="${esc(n.name)}" style="--c:${tint(p.color)};--eye:${eyeOf(tint(p.color))}" transform="translate(${n.x.toFixed(4)} ${n.y.toFixed(4)}) scale(${n.r.toFixed(4)})">`;
    h += `<title>${esc(called(n.name))}${n.mix ? ` (${p.kids.length} inside)` : ""}${n.parents.length > 1 ? ` · in ${n.parents.map(called).join(" and ")}` : ""}</title><circle class="halo" r="1"/><g class="body">`;
    if (showsEmoji(tree, n.name) && rp >= 5) h += `<circle class="hit" r="1"/>${noto(n.name, 1.02)}`;
    else {
      h += `<circle class="fill" r="1"/><circle r="1" fill="url(#${gid})"/>`;
      if (labels && rp >= 20) {
        const fs = isEmoji(n.name) ? 0.62 : Math.min(0.5, 1.5 / Math.max(1, [...n.name].length));
        h += `<text class="pname" y=".04" font-size="${fs.toFixed(3)}">${esc(n.name)}</text>`;
      }
    }
    h += `</g></g>`;
  }
  svg.innerHTML = h;
  for (const img of svg.querySelectorAll("image.noto")) img.addEventListener("error", notoFailed);
}

/** Light the lines up with the pips: the line down to a pip that was picked takes its weight, one to a pip that sat
 *  out fades. */
export function linkStates(root = document) {
  for (const l of root.querySelectorAll(".dot .link")) {
    const svg = l.ownerSVGElement;
    const to = svg && svg.querySelector(`.pip[data-name="${CSS.escape(l.dataset.to)}"]`);
    const c = to ? to.classList : null;
    const live = !!c && (c.contains("thinking") || c.contains("looking") || c.contains("chosen") || c.contains("happy"));
    l.classList.toggle("skipped", !!c && c.contains("skipped"));
    l.classList.toggle("live", live);
    if (live) l.style.setProperty("--w", to.style.getPropertyValue("--w") || "0.6"); else l.style.removeProperty("--w");
  }
}

/** A Noto picture that didn't come: an animated one falls back to still, a still one to the system's emoji. */
export function notoFailed(e) {
  const img = e.currentTarget;
  const seq = img.dataset.seq;
  const animated = (img.getAttribute("href") || img.getAttribute("src") || "").endsWith(".webp");
  if (animated) {
    noAnim.add(seq);
    for (const i of document.querySelectorAll(`image.noto[data-seq="${seq}"]`)) i.setAttribute("href", `/emoji/${seq}.png`);
    for (const i of document.querySelectorAll(`img.emo-img[data-seq="${seq}"]`)) i.src = `/emoji/${seq}.png`;
    return;
  }
  if (img.tagName.toLowerCase() === "img") {
    const t = document.createElement("span");
    t.className = "emo-txt";
    t.textContent = img.dataset.e;
    img.replaceWith(t);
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

/** A pip as a flip card: the front is its coloured dot (or its emoji, if it wears one); the back is its glyph, the small
 *  tree of every pip inside it. The card's element gets
 *  `.flipped` to turn over; callers decide when (hover, tap, a timer). */
export function flipCard(el, tree, root, { px = 40, depth = Infinity, animate = false } = {}) {
  if (!el) return;
  const p = tree.pips[root];
  if (!p) return;
  if (!el.querySelector(":scope > .flip")) {
    el.innerHTML = `<span class="flip"><span class="face front"></span><span class="face back"><svg class="dot" aria-hidden="true"></svg></span></span>`;
  }
  const front = el.querySelector(".front");
  const key = showsEmoji(tree, root) ? "e:" + seqOf(root) : "d:" + p.color;
  if (front.dataset.key !== key) {
    front.dataset.key = key;
    if (showsEmoji(tree, root)) {
      const seq = seqOf(root);
      const src = animate && !noAnim.has(seq) ? `/emoji/${seq}.webp` : `/emoji/${seq}.png`;
      front.innerHTML = `<img class="emo-img" src="${src}" data-seq="${seq}" data-e="${esc(root)}" alt="" width="${px}" height="${px}" draggable="false">`;
      front.firstElementChild.addEventListener("error", notoFailed);
    } else front.innerHTML = `<i class="pdot" style="--c:${tint(p.color)}"></i>`;
  }
  drawDot(el.querySelector(".back svg"), tree, root, { px, depth });
}

/** The same shape as a nest: the list the chat's sidebar shows, one row per place a pip appears, indented on rails under
 *  the pip it sits inside. Read-only, for pages that show a pip rather than edit it. */
export function drawNest(el, tree, root = tree.root) {
  el.innerHTML = rows(tree, root).map((r) => {
    const p = tree.pips[r.name];
    const guides = r.depth ? r.guides.map((on) => `<span class="rg${on ? " on" : ""}"></span>`).join("") + `<span class="rg elbow${r.last ? " last" : ""}"></span>` : "";
    const face = showsEmoji(tree, r.name) ? `<span class="rdot emo">${esc(r.name)}</span>` : `<i class="rdot"></i>`;
    const meta = r.alias ? "same pip" : r.mix ? (p.k >= r.kids ? `all ${r.kids} speak` : `picks ${p.k} of ${r.kids}`) : "";
    return `<div class="rrow${r.alias ? " alias" : ""}" data-name="${esc(r.name)}" style="--c:${tint(p.color)}">${guides}${face}<span class="rname">${esc(r.name)}</span><span class="rmeta">${esc(meta)}</span></div>`;
  }).join("");
}
