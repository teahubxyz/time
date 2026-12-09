// pip.moe: drawing a pip. Shared by the chat (app.js) and the landing page (landing.js); the shapes come from pip.js.
import { layout, parentsOf, isEmoji, showsEmoji, called, seeded } from "./pip.js";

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

/** Draw `root` and everything inside it into an <svg>. `px` is roughly how wide it shows, which decides how much detail is
 *  worth drawing. `depth` stops the drawing that many levels down (a mix there shows as itself, not its insides); `head`
 *  lifts the root's emoji above the dot; `caps(name)` adds sense badges; `labels` names word pips. */
export function drawDot(svg, tree, root, { px = 320, labels = false, caps = null, head = false, depth = Infinity, rim = true } = {}) {
  const unit = px / 2.16;
  const nodes = layout(tree, root, { min: 2.2 / unit }).filter((n) => n.depth <= depth);
  const parents = parentsOf(tree);
  head = head && showsEmoji(tree, root) && !!(tree.pips[root] || {}).kids?.length && depth > 0;
  svg.setAttribute("viewBox", head ? "-1.08 -1.46 2.16 2.54" : "-1.08 -1.08 2.16 2.16");
  svg.classList.toggle("headed", head);
  const gid = (svg.id || "d" + Math.round(seeded(root + px) * 1e6)) + "-shine";
  let h = `<defs><radialGradient id="${gid}" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  for (const n of nodes) {
    const p = tree.pips[n.name];
    const rp = n.r * unit;
    const mix = n.mix && n.depth < depth;
    const shared = (parents[n.name] || []).length > 1;
    const cls = `pip ${mix ? "mix" : "leaf"}${n.depth === 0 ? " root" : ""}${shared ? " shared" : ""}`;
    const style = `--c:${p.color};--eye:${eyeOf(p.color)};--blink:${(seeded(n.key) * 5.5).toFixed(2)}s`;
    h += `<g class="${cls}" data-name="${esc(n.name)}" data-key="${esc(n.key)}" style="${style}" transform="translate(${n.x.toFixed(4)} ${n.y.toFixed(4)}) scale(${n.r.toFixed(4)})">`;
    h += `<title>${esc(called(n.name))}${n.mix ? ` (${p.kids.length} inside)` : ""}</title><circle class="halo" r="1"/><g class="body">`;
    const emoji = showsEmoji(tree, n.name);
    if (mix) {
      // The root is the dot; mixes inside it are a dotted line in their colour, wearing their emoji on the rim.
      h += `<circle class="ring${n.depth ? " inner" : ""}" r="1"/>`;
      const rb = Math.min(0.24, 0.13 / n.r);
      if (emoji && rp >= 12 && (n.depth || (rim && !head))) h += `${n.depth ? "" : `<circle class="rim-bg" cy="-1" r="${rb.toFixed(3)}"/>`}${noto(n.name, rb * 0.82, -1)}`;
    } else if (emoji) {
      // An emoji pip inside the dot is just its emoji (Noto, animated while it works); alone, it sits on a circle of its colour.
      h += n.depth ? `<circle class="hit" r="1"/>` : `<circle class="tint" r="1"/><circle r="1" fill="url(#${gid})"/>`;
      if (rp >= 4) h += noto(n.name, n.depth ? 0.92 : 0.7);
    } else {
      // A coloured dot: a word pip (with a face when there's room) or an emoji pip set to look like a dot (just the dot).
      h += `<circle class="fill" r="1"/><circle r="1" fill="url(#${gid})"/>`;
      if (!isEmoji(n.name) && rp >= 5) {
        h += `<g class="face"><g class="eyes"><ellipse cx="-.3" cy="-.1" rx=".095" ry=".13"/><ellipse cx=".3" cy="-.1" rx=".095" ry=".13"/></g>`;
        h += `<g class="happy"><path d="M-.41 -.06 Q-.3 -.22 -.19 -.06"/><path d="M.19 -.06 Q.3 -.22 .41 -.06"/></g>`;
        if (rp >= 12) h += `<ellipse class="cheek" cx="-.52" cy=".14" rx=".13" ry=".075"/><ellipse class="cheek" cx=".52" cy=".14" rx=".13" ry=".075"/><path class="mouth" d="M-.09 .13 Q0 .22 .09 .13"/>`;
        h += `</g>`;
        if (labels && rp >= 24) h += `<text class="name" y=".64">${esc(n.name)}</text>`;
      }
    }
    if (caps && !mix && rp >= 16) {
      const c = caps(n.name);
      const marks = [c.makes ? KIND_ICON[c.makes] : "", c.sees ? "👁️" : "", c.web && p.web ? "🌐" : ""].filter(Boolean).slice(0, 2);
      marks.forEach((m, i) => { const x = 0.74 - i * 0.44, y = -0.74; h += `<circle class="badge-bg" cx="${x}" cy="${y}" r=".2"/><text class="badge" x="${x}" y="${y}">${m}</text>`; });
    }
    h += `</g>`;
    if (shared && rp >= 5) h += `<circle class="share-ring" r="1.1"/>`;
    h += `<circle class="sel-ring" r="${mix ? 1.04 : 1.18}"/></g>`;
  }
  if (head) {
    const p = tree.pips[root];
    h += `<g class="pip root head" data-name="${esc(root)}" data-key="${esc(root)}" style="--c:${p.color}"><title>${esc(called(root))}</title>`;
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

/** A pip's face as a flip card: the front is its emoji (Noto) or its coloured dot; the back is the dot with its pips inside,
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
