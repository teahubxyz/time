// Draw pip's mark (one pip) for the icons, and the link-preview card: `node art.mjs`, then render the PNGs on hb-5
// with the factory's render.mjs (node .agents/skills/standard-issue/render.mjs pip/public).
//   public/icon.svg           the mark, one lavender pip, on transparent (icon-192, icon-512)
//   public/icon-maskable.svg  the same on a white ground, inside the middle 80% (maskable, apple-touch-icon)
//   public/favicon.svg        the same for the tab
//   public/og.html            the 1200x630 card (og.png)
import { writeFileSync } from "node:fs";

// The mark is one pip: a lavender dot with a soft shine. Same on the tab, the home screen and the page.
const LAV = "#b388ff";
const mark = (cx, cy, r, id) => `<defs><radialGradient id="${id}" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`
  + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${LAV}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const svg = (size, body, bg = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${bg}${body}</svg>\n`;

writeFileSync(new URL("./public/icon.svg", import.meta.url), svg(512, mark(256, 256, 232, "i")));
writeFileSync(new URL("./public/icon-maskable.svg", import.meta.url), svg(512, mark(256, 256, 168, "m"), `<rect width="512" height="512" fill="#ffffff"/>`));
writeFileSync(new URL("./public/favicon.svg", import.meta.url), svg(64, mark(32, 32, 29, "f")));

const og = `<!doctype html>
<html><head><meta charset="utf-8"><title>pip</title>
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #ffffff; color: #121216;
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; -webkit-font-smoothing: antialiased; }
  .card { position: relative; width: 1200px; height: 630px; display: flex; align-items: center; }
  .words { padding: 0 0 0 84px; width: 640px; display: flex; flex-direction: column; gap: 22px; }
  h1 { margin: 0; font-size: 132px; line-height: 0.9; letter-spacing: -0.05em; font-weight: 800; }
  .tag { font-size: 44px; line-height: 1.1; font-weight: 750; letter-spacing: -0.03em; }
  p { margin: 0; font-size: 26px; line-height: 1.4; color: #5f6170; max-width: 520px; }
  .shape { font: 500 26px/1.3 ui-monospace, "SF Mono", Menlo, monospace; color: #3d3f4a; background: #f3f4f6; border-radius: 14px; padding: 12px 18px; align-self: flex-start; }
  .domain { position: absolute; left: 84px; bottom: 46px; font-size: 24px; font-weight: 650; display: flex; gap: 10px; align-items: center; }
  .domain i { width: 14px; height: 14px; border-radius: 50%; background: ${LAV}; }
  svg { position: absolute; right: 70px; top: 50%; transform: translateY(-50%); }
</style></head>
<body><div class="card">
  <div class="words">
    <h1>pip</h1>
    <div class="tag">a dot full of dots</div>
    <p>A mixture of experts you build out of emoji. Ask once; the best pips answer.</p>
    <div class="shape">🦄(🎨(💭, 🦉), 🧭(🦉, 🔭))</div>
  </div>
  <div class="domain"><i></i>pip.moe</div>
  <svg width="440" height="440" viewBox="0 0 440 440">${mark(220, 220, 214, "o")}</svg>
</div></body></html>
`;
writeFileSync(new URL("./public/og.html", import.meta.url), og);
console.log("wrote icon.svg, icon-maskable.svg, favicon.svg, og.html");
