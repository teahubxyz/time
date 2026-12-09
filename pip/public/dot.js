// pip.moe: drawing a pip. Shared by the chat (app.js) and the landing page (landing.js); the shapes come from pip.js.
import { graph, isEmoji, showsEmoji, called, seeded } from "./pip.js";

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

/** Draw `root` as a die face: the face is the pip, its pips sit on it like a die's, and their pips hang off them on lines
 *  (pip.js graph). `px` is roughly how wide it shows, which decides how much detail is worth drawing. `depth` stops the
 *  drawing that many levels down; `head` lifts the root's emoji above the face (when it wears one); `caps(name)` adds
 *  sense badges; `labels` writes names small inside the dots. */
export function drawDot(svg, tree, root, { px = 320, labels = false, caps = null, head = false, depth = Infinity, rim = true } = {}) {
  const unit = px / 2.16;
  const { nodes, edges } = graph(tree, root, { depth });
  if (!nodes.length) { svg.innerHTML = ""; return; }
  head = head && showsEmoji(tree, root) && !!(tree.pips[root] || {}).kids?.length && depth > 0;
  svg.setAttribute("viewBox", head ? "-1.08 -1.46 2.16 2.54" : "-1.08 -1.08 2.16 2.16");
  svg.classList.toggle("headed", head);
  const gid = (svg.id || "d" + Math.round(seeded(root + px) * 1e6)) + "-shine";
  const at = new Map(nodes.map((n) => [n.name, n]));
  let h = `<defs><radialGradient id="${gid}" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  const style = (n) => `--c:${tree.pips[n.name].color};--eye:${eyeOf(tree.pips[n.name].color)}`;
  // the face: the pip itself
  const face = nodes[0], fp = tree.pips[face.name];
  h += `<g class="pip ${face.mix ? "mix" : "leaf"} root" data-name="${esc(face.name)}" data-key="${esc(face.key)}" style="${style(face)}" transform="scale(${face.r.toFixed(4)})">`;
  h += `<title>${esc(called(face.name))}${fp.kids.length ? ` (${fp.kids.length} inside)` : ""}</title><circle class="halo" r="1"/><g class="body">`;
  if (face.mix || !showsEmoji(tree, face.name)) h += `<circle class="${face.mix ? "ring" : "fill"}" r="1"/>${face.mix ? "" : `<circle r="1" fill="url(#${gid})"/>`}`;
  else h += `<circle class="tint" r="1"/><circle r="1" fill="url(#${gid})"/>`;
  if (showsEmoji(tree, face.name)) {
    if (!face.mix) h += noto(face.name, 0.7);
    else if (rim && !head && face.r * unit >= 12) h += `<circle class="rim-bg" cy="-1" r=".13"/>${noto(face.name, 0.107, -1)}`;
  }
  h += `</g><circle class="sel-ring" r="1.04"/></g>`;
  // the lines between a pip and the pips inside it
  for (const e of edges) {
    const a = at.get(e.from), b = at.get(e.to);
    h += `<line class="link" data-from="${esc(e.from)}" data-to="${esc(e.to)}" style="--c:${tree.pips[e.to].color}" x1="${a.x.toFixed(4)}" y1="${a.y.toFixed(4)}" x2="${b.x.toFixed(4)}" y2="${b.y.toFixed(4)}"/>`;
  }
  // the pips, deepest first so the first ones sit on top
  for (const n of nodes.slice(1).sort((a, b) => b.depth - a.depth)) {
    const p = tree.pips[n.name];
    const rp = n.r * unit;
    if (rp < 1.2) continue;
    const cls = `pip ${n.mix ? "mix" : "leaf"}${n.parents.length > 1 ? " shared" : ""}`;
    h += `<g class="${cls}" data-name="${esc(n.name)}" data-key="${esc(n.key)}" style="${style(n)};--blink:${(seeded(n.key) * 5.5).toFixed(2)}s" transform="translate(${n.x.toFixed(4)} ${n.y.toFixed(4)}) scale(${n.r.toFixed(4)})">`;
    h += `<title>${esc(called(n.name))}${n.mix ? ` (${p.kids.length} inside)` : ""}${n.parents.length > 1 ? ` · in ${n.parents.join(" and ")}` : ""}</title><circle class="halo" r="1"/><g class="body">`;
    if (showsEmoji(tree, n.name)) {
      // wearing its emoji: just the emoji (Noto, animated while it works)
      h += `<circle class="hit" r="1"/>`;
      if (rp >= 4) h += noto(n.name, 0.92);
    } else {
      // a pip: a coloured dot, like the pips on a die. Where there's room to edit, its name sits small inside.
      h += `<circle class="fill" r="1"/><circle r="1" fill="url(#${gid})"/>`;
      if (labels && rp >= 20) {
        const len = [...n.name].length;
        const fs = isEmoji(n.name) ? 0.62 : Math.min(0.5, 1.5 / Math.max(1, len));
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
    h += `<g class="pip root head" data-name="${esc(root)}" data-key="${esc(root)}" style="--c:${fp.color}"><title>${esc(called(root))}</title>`;
    h += `<circle class="hit" cy="-1.21" r=".24"/>${noto(root, 0.23, -1.21)}</g>`;
  }
  svg.innerHTML = h;
  for (const img of svg.querySelectorAll("image.noto")) img.addEventListener("error", notoFailed);
}

/** Light up the lines with the pips: a line to a pip that's working glows, a line to one that sat out fades. */
export function linkStates(root = document) {
  for (const l of root.querySelectorAll(".dot .link")) {
    const svg = l.ownerSVGElement;
    const to = svg && svg.querySelector(`.pip[data-name="${CSS.escape(l.dataset.to)}"]`);
    const c = to ? to.classList : null;
    l.classList.toggle("skipped", !!c && c.contains("skipped"));
    l.classList.toggle("live", !!c && (c.contains("thinking") || c.contains("looking") || c.contains("chosen")));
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

/** A pip's face as a flip card: the front is its coloured dot (or its emoji, if it wears one); the back is the dot with its pips inside,
 *  drawn one level deep so it reads at small sizes (`depth: Infinity` for the whole thing). The card's element gets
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
