// stage/lighten.js: a character's file, made light. Most of one is its pictures, often four times the size anything here
// shows them at; they're drawn again, no more than `max` pixels a side, and the rest of the file stays byte for byte. A phone
// has room for a whole cast that way, and it opens at once the next time. Back office uses this file as it is.
const canvas = (w, h) => (globalThis.OffscreenCanvas ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h }));
const blobOf = (c, type, quality) => (c.convertToBlob ? c.convertToBlob({ type, quality }) : new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), type, quality)));

/** a .vrm's bytes, its pictures (by number) and the one that's only its thumbnail. null when it isn't one */
export function open(buf) {
  const D = new DataView(buf); if (buf.byteLength < 28 || D.getUint32(0, true) !== 0x46546c67) return null; const n = D.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), bin = new Uint8Array(buf, 28 + n, D.getUint32(20 + n, true));
  const x = g.extensions || {}, t0 = x.VRM && x.VRM.meta ? x.VRM.meta.texture : null, one = x.VRMC_vrm && x.VRMC_vrm.meta ? x.VRMC_vrm.meta.thumbnailImage : t0 != null && t0 >= 0 && g.textures && g.textures[t0] ? g.textures[t0].source : null, used = new Set((g.textures || []).filter((_, i) => i !== t0).map((t) => t.source));
  return { g, views: g.bufferViews.map((v) => bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)), thumb: one != null && !used.has(one) ? one : -1 };
}
/** the same file with these views in it */
export function close({ g, views }) {
  let at = 0; const put = g.bufferViews.map((v, i) => { at += (4 - (at % 4)) % 4; const o = at; at += views[i].length; return { ...v, byteOffset: o, byteLength: views[i].length }; }); at += (4 - (at % 4)) % 4;
  let j = new TextEncoder().encode(JSON.stringify({ ...g, bufferViews: put, buffers: [{ byteLength: at }] })); const n = j.length + ((4 - (j.length % 4)) % 4), out = new Uint8Array(28 + n + at), D = new DataView(out.buffer); out.fill(32, 20 + j.length, 20 + n); out.set(j, 20);
  for (const [o, v] of [[0, 0x46546c67], [4, 2], [8, out.length], [12, n], [16, 0x4e4f534a], [20 + n, at], [24 + n, 0x004e4942]]) D.setUint32(o, v, true); put.forEach((v, i) => out.set(views[i], 28 + n + v.byteOffset)); return out.buffer;
}
export async function lighten(buf, max = 1024) {
  let f; try { f = open(buf); } catch { return buf; } if (!f || !globalThis.createImageBitmap) return buf; let less = 0;
  for (const [i, im] of (f.g.images || []).entries()) {
    if (im.bufferView == null) continue; const was = f.views[im.bufferView]; try {
      if (i === f.thumb) { const b = await blobOf(canvas(1, 1), "image/png"); f.views[im.bufferView] = new Uint8Array(await b.arrayBuffer()); im.mimeType = b.type; less += was.length; continue; }
      const p = await createImageBitmap(new Blob([was], { type: im.mimeType || "image/png" })), k = Math.min(1, max / Math.max(p.width, p.height)); if (k === 1 && was.length < 600e3) { p.close(); continue; }
      const c = canvas(Math.max(1, Math.round(p.width * k)), Math.max(1, Math.round(p.height * k))), d = c.getContext("2d"); d.imageSmoothingQuality = "high"; d.drawImage(p, 0, 0, c.width, c.height); p.close(); const b = await blobOf(c, "image/webp", 0.9);      // (a browser that doesn't write webp gives a png)
      if (k < 1 || b.size < was.length * 0.8) { f.views[im.bufferView] = new Uint8Array(await b.arrayBuffer()); im.mimeType = b.type; less += was.length - b.size; }
    } catch { /* that picture stays as it was */ }
  }
  return less ? close(f) : buf;
}
