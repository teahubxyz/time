// Draw pip's icons and the link-preview card from the same layout the page uses: `node art.mjs`, then render the PNGs on hb-5
// with the factory's render.mjs (node .agents/skills/standard-issue/render.mjs pip/public).
//   public/icon.svg           the starter pip on transparent (icon-192, icon-512)
//   public/icon-maskable.svg  the same on a full-bleed ground, inside the middle 80% (maskable, apple-touch-icon)
//   public/favicon.svg        a simpler mark for the tab: one dot, three pips, no faces
//   public/og.html            the 1200x630 card (og.png)
import { writeFileSync } from "node:fs";
import { STARTER, normalize, layout } from "./public/pip.js";

const tree = normalize(STARTER);
const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
};
const f = (n) => +n.toFixed(2);

/** The pip as SVG elements in a box of `size` px centred at (cx, cy), faces drawn where they're big enough. */
export function pipSvg(t, { cx, cy, R, faces = true, id = "s", ringWidth = 0.022 }) {
  let h = `<defs><radialGradient id="${id}" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  for (const n of layout(t, t.root, { R: 1 })) {
    const p = t.pips[n.name];
    const x = cx + n.x * R, y = cy + n.y * R, r = n.r * R;
    if (n.mix) {
      h += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${p.color}" fill-opacity="${n.depth ? 0.16 : 0.2}" stroke="${p.color}" stroke-width="${f(R * ringWidth * (n.depth ? 0.7 : 1))}"/>`;
      continue;
    }
    const eye = lum(p.color) > 0.3 ? "#271c38" : "#fff7fd";
    h += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${p.color}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${id})"/>`;
    if (!faces || r < 6) continue;
    h += `<g transform="translate(${f(x)} ${f(y)}) scale(${f(r)})" fill="${eye}">`
      + `<ellipse cx="-.3" cy="-.1" rx=".095" ry=".13"/><ellipse cx=".3" cy="-.1" rx=".095" ry=".13"/>`
      + `<ellipse cx="-.52" cy=".14" rx=".13" ry=".075" fill="#ff8fab" opacity=".5"/><ellipse cx=".52" cy=".14" rx=".13" ry=".075" fill="#ff8fab" opacity=".5"/>`
      + `<path d="M-.09 .13 Q0 .22 .09 .13" fill="none" stroke="${eye}" stroke-width=".075" stroke-linecap="round"/></g>`;
  }
  return h;
}

const three = normalize({ root: "pip", pips: { pip: { color: "#b388ff", kids: ["a", "b", "c"] }, a: { color: "#ff7eb6" }, b: { color: "#5ce1e6" }, c: { color: "#ffd166" } } });
const svg = (size, body, bg = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${bg}${body}</svg>\n`;

writeFileSync(new URL("./public/icon.svg", import.meta.url), svg(512, pipSvg(three, { cx: 256, cy: 256, R: 236, id: "i" })));
writeFileSync(new URL("./public/icon-maskable.svg", import.meta.url),
  svg(512, pipSvg(three, { cx: 256, cy: 256, R: 178, id: "m" }), `<rect width="512" height="512" fill="#17191d"/>`));
writeFileSync(new URL("./public/favicon.svg", import.meta.url), svg(64, pipSvg(three, { cx: 32, cy: 32, R: 29, faces: false, id: "f", ringWidth: 0.07 })));

const og = `<!doctype html>
<html><head><meta charset="utf-8"><title>pip</title>
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #ffffff; color: #121216;
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; -webkit-font-smoothing: antialiased; }
  .card { position: relative; width: 1200px; height: 630px; display: flex; align-items: center; }
  .words { padding: 0 0 0 84px; width: 600px; display: flex; flex-direction: column; gap: 22px; }
  h1 { margin: 0; font-size: 132px; line-height: 0.9; letter-spacing: -0.05em; font-weight: 800; }
  .tag { font-size: 38px; line-height: 1.15; font-weight: 650; letter-spacing: -0.02em; }
  p { margin: 0; font-size: 25px; line-height: 1.4; color: #5f6170; max-width: 470px; }
  .shape { font: 500 18px/1.3 ui-monospace, "SF Mono", Menlo, monospace; color: #3d3f4a; background: #f3f4f6; border-radius: 12px; padding: 10px 14px; align-self: flex-start; }
  .domain { position: absolute; left: 84px; bottom: 46px; font-size: 24px; font-weight: 650; display: flex; gap: 10px; align-items: center; }
  .domain i { width: 12px; height: 12px; border-radius: 50%; background: #b388ff; }
  svg { position: absolute; right: 46px; top: 50%; transform: translateY(-50%); }
</style></head>
<body><div class="card">
  <div class="words">
    <h1>pip</h1>
    <div class="tag">a dot full of dots</div>
    <p>A moe mixture of experts. Colour your pips, put pips inside pips, and watch the best ones answer.</p>
    <div class="shape">pip(muse(dreamer, critic), sage(critic, scout))</div>
  </div>
  <div class="domain"><i></i>pip.moe</div>
  <svg width="490" height="490" viewBox="0 0 540 540">${pipSvg(tree, { cx: 270, cy: 270, R: 258, id: "o", ringWidth: 0.012 })}</svg>
</div></body></html>
`;
writeFileSync(new URL("./public/og.html", import.meta.url), og);
console.log("wrote icon.svg, icon-maskable.svg, favicon.svg, og.html");
