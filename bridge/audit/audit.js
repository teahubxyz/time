import * as T from "./lib/three.js"; import { Actor } from "./actor.js"; import { readMoves } from "./moves.js"; import { dress, measure, fit } from "./bodies.js"; import { lighten } from "./lighten.js";
const c = document.getElementById("c"), R = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setClearAlpha(0); R.outputColorSpace = T.SRGBColorSpace;
const M = readMoves(await (await fetch("moves.bin")).arrayBuffer()), S = new T.Scene(); S.add(new T.AmbientLight(0xffffff, 1.6)); const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(1, 4, 3); S.add(sun);
const errors = []; addEventListener("error", (e) => errors.push(String(e.message))); addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));
const texturesOf = (m) => [...Object.values(m), ...Object.values(m.uniforms || {}).map((u) => u && u.value)].filter((t) => t && t.isTexture);
/** a picture of them: whole figure when w/h is a figure's, else the face */
function shoot(A, w, h, mode) {
  R.setSize(w, h, false); const cam = new T.PerspectiveCamera(20, w / h, 0.1, 60); A.root.updateMatrixWorld(true);
  if (mode === "face") { const e = new T.Vector3(); A.eyes(e); const t = 0.3, up = A.crown * 0.42, d = Math.min(3.4, Math.max(1.3, A.crown * 5.2)); cam.position.set(e.x + Math.sin(t) * d, e.y + up + 0.05, e.z + Math.cos(t) * d); cam.lookAt(e.x, e.y + up, e.z); }
  else {
    // fitted to what they really cover, seen a little from the side
    const box = new T.Box3(), v = new T.Vector3(); A.root.traverse((o) => { if (!o.isMesh || !o.visible) return; const P = o.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / 2500)); for (let i = 0; i < P.count; i += st) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); if (Number.isFinite(v.x)) box.expandByPoint(v); } });
    const t = 0.26, W = (box.max.x - box.min.x) * Math.cos(t) + (box.max.z - box.min.z) * Math.sin(t), Hh = box.max.y - box.min.y, k = Math.tan((10 * Math.PI) / 180), d = Math.max(Hh / 2 / k, W / 2 / k / (w / h)) * 1.05 + (box.max.z - box.min.z) / 2, m = box.getCenter(new T.Vector3()); cam.position.set(m.x + Math.sin(t) * d, m.y + 0.06 * d, m.z + Math.cos(t) * d); cam.lookAt(m);
  }
  R.render(S, cam); return c.toDataURL("image/webp", 0.92);
}
window.audit = async (url, rule = {}) => {
  errors.length = 0; let buf = await (await fetch(url)).arrayBuffer(); const was = buf.byteLength, tl = performance.now(); if (rule.light) buf = await lighten(buf, rule.light); const t0 = performance.now(), vrm = await dress(buf, { turned: /NeonGlitch86-collection_11/.test(url) }), t1 = performance.now(), m = measure(vrm), t2 = performance.now(), out = { bytes: was, light: buf.byteLength, lighten: Math.round(t0 - tl), open: Math.round(t1 - t0), look: Math.round(t2 - t1), ...m };
  let tris = 0, meshes = 0; const tex = new Map(), mats = {}; vrm.scene.traverse((o) => { if (!o.isMesh) return; meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; for (const mt of [].concat(o.material)) { mats[mt.type] = (mats[mt.type] || 0) + 1; for (const t of texturesOf(mt)) if (t.image) tex.set(t.source.uuid, [t.image.width, t.image.height]); } });
  Object.assign(out, { tris: Math.round(tris), meshes, mats, tex: [...tex.values()], version: vrm.meta && vrm.meta.metaVersion, license: vrm.meta && (vrm.meta.licenseName || vrm.meta.licenseUrl), author: vrm.meta && (vrm.meta.author || (vrm.meta.authors || [])[0]), title: vrm.meta && (vrm.meta.title || vrm.meta.name), faces: vrm.expressionManager ? Object.keys(vrm.expressionManager.expressionMap) : [], bones: ["spine", "chest", "neck", "leftShoulder", "leftHand", "leftToes", "leftEye", "leftIndexProximal"].filter((b) => vrm.humanoid.getRawBoneNode(b)) });
  const tune = fit(vrm), A = new Actor(vrm, M, tune, 7); A.id = "t"; S.add(A.root); A.root.visible = true; A.place({ x: 0, z: 0, h: 0 }); for (let i = 0; i < 45; i++) { A.update(1 / 30); A.root.updateMatrixWorld(true); A.eyes(new T.Vector3()); }
  Object.assign(out, tune); out.crown = A.crown; out.headY = A.headY; out.figure = shoot(A, 480, 600, "figure"); out.face = shoot(A, 288, 288, "face");
  // sat on something, from the side: do they come down on it?
  A.place({ x: 0, z: 0, h: 0.7 }, "sat", { h: 0.7, y: 0.45 }); for (let i = 0; i < 20; i++) { A.update(1 / 30); A.root.updateMatrixWorld(true); A.eyes(new T.Vector3()); } out.sat = shoot(A, 240, 300, "figure"); out.lifted = A.lifted;
  A.dispose(T.VRMUtils); R.renderLists.dispose(); out.errors = [...errors]; return out;
};
window.ready = true;
