// pip.moe: drawing a pip. Shared by the chat (app.js) and the landing page (landing.js); the shapes come from pip.js.
import { die, parentsOf, isEmoji, showsEmoji, called, seeded } from "./pip.js";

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

/** Draw `root` as dice, all the way down (pip.js die): the root is a die face, its pips sit where a die puts them, and a
 *  pip with pips of its own is a smaller die in that spot. `px` is roughly how wide it shows, which decides how much
 *  detail is worth drawing. `depth` stops the dice that many levels down (a pip with pips there is just its dot); `head`
 *  lifts the root's emoji above the face (when it wears one); `caps(name)` adds sense badges; `labels` writes names
 *  small inside the dots. */
export function drawDot(svg, tree, root, { px = 320, labels = false, caps = null, head = false, depth = Infinity, rim = true } = {}) {
  const unit = px / 2.16;
  const nodes = die(tree, root, { depth, min: 1.2 / unit });
  if (!nodes.length) { svg.innerHTML = ""; return; }
  head = head && showsEmoji(tree, root) && nodes[0].face;
  svg.setAttribute("viewBox", head ? "-1.08 -1.46 2.16 2.54" : "-1.08 -1.08 2.16 2.16");
  svg.classList.toggle("headed", head);
  const gid = (svg.id || "d" + Math.round(seeded(root + px) * 1e6)) + "-shine";
  const homes = parentsOf(tree);
  let h = `<defs><radialGradient id="${gid}" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  // outermost first, so each die sits on the face it belongs to
  for (const n of nodes) {
    const p = tree.pips[n.name], rp = n.h * unit, top = n.depth === 0;
    const twice = (homes[n.name] || []).length > 1;
    const cls = `pip ${n.mix ? "mix" : "leaf"}${top ? " root" : ""}${n.face ? " die" : ""}${twice ? " shared" : ""}`;
    const at = top ? `scale(${n.h.toFixed(4)})` : `translate(${n.x.toFixed(4)} ${n.y.toFixed(4)}) scale(${n.h.toFixed(4)})`;
    h += `<g class="${cls}" data-name="${esc(n.name)}" data-key="${esc(n.key)}" style="--c:${p.color};--eye:${eyeOf(p.color)};--blink:${(seeded(n.key) * 5.5).toFixed(2)}s" transform="${at}">`;
    h += `<title>${esc(called(n.name))}${n.mix ? ` (${p.kids.length} inside)` : ""}${twice ? ` · in ${homes[n.name].map(called).join(" and ")}` : ""}</title>`;
    if (n.face) {
      // a die: a rounded square of the pip's colour, with its pips on it
      const rx = top ? 0.3 : 0.36, sq = (o, r) => `x="${-o}" y="${-o}" width="${2 * o}" height="${2 * o}" rx="${r}"`;
      h += `<rect class="halo" ${sq(1, rx)}/><g class="body"><rect class="ring${top ? "" : " sub"}" ${sq(1, rx)}/>`;
      if (showsEmoji(tree, n.name) && rim && !(top && head) && rp >= 12) {
        const r = Math.min(0.34, Math.max(0.13, 7 / rp));
        h += `<circle class="rim-bg" cy="-1" r="${r.toFixed(3)}"/>${noto(n.name, r * 0.82, -1)}`;
      }
      h += `</g><rect class="sel-ring" ${sq(1.1, rx + 0.06)}/></g>`;
      continue;
    }
    h += `<circle class="halo" r="1"/><g class="body">`;
    if (showsEmoji(tree, n.name)) {
      // wearing its emoji: just the emoji (Noto, animated while it works)
      h += `<circle class="hit" r="1"/>`;
      if (rp >= 4) h += noto(n.name, 0.92);
    } else {
      // a pip: a coloured dot, like the pips on a die. Where there's room to edit, its name sits small inside.
      h += `<circle class="fill" r="1"/><circle r="1" fill="url(#${gid})"/>`;
      if (labels && rp >= 20) {
        const fs = isEmoji(n.name) ? 0.62 : Math.min(0.5, 1.5 / Math.max(1, [...n.name].length));
        h += `<text class="pname" y=".04" font-size="${fs.toFixed(3)}">${esc(n.name)}</text>`;
      }
    }
    if (caps && !n.mix && rp >= 16) {
      const c = caps(n.name);
      const marks = [c.makes ? KIND_ICON[c.makes] : "", c.sees ? "👁️" : "", c.web && p.web ? "🌐" : ""].filter(Boolean).slice(0, 2);
      marks.forEach((m, i) => { const x = 0.74 - i * 0.44, y = -0.74; h += `<circle class="badge-bg" cx="${x}" cy="${y}" r=".2"/><text class="badge" x="${x}" y="${y}">${m}</text>`; });
    }
    h += `</g><circle class="sel-ring" r="1.18"/></g>`;
  }
  if (head) {
    h += `<g class="pip root head" data-name="${esc(root)}" data-key="${esc(root)}" style="--c:${tree.pips[root].color}"><title>${esc(called(root))}</title>`;
    h += `<circle class="hit" cy="-1.21" r=".24"/>${noto(root, 0.23, -1.21)}</g>`;
  }
  svg.innerHTML = h;
  for (const img of svg.querySelectorAll("image.noto")) img.addEventListener("error", notoFailed);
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

/** A pip as a flip card: the front is its coloured dot (or its emoji, if it wears one); the back is its die, with its pips
 *  on it, one level deep so it reads at small sizes (`depth: Infinity` for dice all the way down). The card's element gets
 *  `.flipped` to turn over; callers decide when (hover, tap, a timer). */
export function flipCard(el, tree, root, { px = 40, depth = 1, animate = false } = {}) {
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
    } else front.innerHTML = `<i class="pdot" style="--c:${p.color}"></i>`;
  }
  drawDot(el.querySelector(".back svg"), tree, root, { px, depth, rim: false });
}
