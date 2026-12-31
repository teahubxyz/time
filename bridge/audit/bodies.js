// stage/bodies.js: who can be cast. Seven bodies come with the stage; there are 1,268 more on the list (roster.js), and any
// other .vrm can be dropped on it, and stays in this browser. A body is only ever a file: what it does is worked out in
// actor.js, the same for all of them.
import * as T from "./lib/three.js";
import * as Roster from "./roster.js";

export const BODIES = [
  { id: "moon-jelly", name: "Moon Jelly", by: "matcha", tune: { spread: 0.1 } },
  { id: "crowley", name: "Crowley", by: "Polygonal Mind", cc0: true },
  { id: "agnes", name: "Agnes", by: "Polygonal Mind", cc0: true },
  { id: "urban-tv", name: "Urban TV", by: "Polygonal Mind", cc0: true },
  { id: "two-tails", name: "Two-Tails", by: "Polygonal Mind", cc0: true, tune: { size: 1.08 } },
  { id: "eugenia", name: "Eugenia", by: "Polygonal Mind", cc0: true },
  { id: "lil-shark", name: "Lil Shark", by: "Polygonal Mind", cc0: true, tune: { size: 1.4 } },
];
export const bodyOf = (id) => BODIES.find((b) => b.id === id) || null;

const loader = new T.GLTFLoader(); loader.register((p) => new T.VRMLoaderPlugin(p));
/** a .vrm's bytes (plain or gzipped) → a body ready to act */
export async function dress(buf) {
  const h = new Uint8Array(buf, 0, 2); if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  let gltf; try { gltf = await loader.parseAsync(buf, ""); } catch { throw new Error("That file didn't open. It needs to be a .vrm."); }
  const vrm = gltf.userData.vrm; if (!vrm || !vrm.humanoid) throw new Error("That's a 3D file, but not a VRM: it has no body to move.");
  // (one that says it faces you, with its left arm on its right, has its back to you: it's turned round like the older kind)
  const side = (b) => { const n = vrm.humanoid.getRawBoneNode(b); return n ? n.getWorldPosition(new T.Vector3()).x : 0; }; gltf.scene.updateMatrixWorld(true); if (vrm.meta && vrm.meta.metaVersion === "1" && side("leftUpperArm") < side("rightUpperArm")) vrm.meta.metaVersion = "0";
  T.VRMUtils.rotateVRM0(vrm); T.VRMUtils.combineSkeletons(gltf.scene);
  vrm.scene.traverse((o) => { o.frustumCulled = false; if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return vrm;
}
const files = new Map();
/** a body that comes with the stage, by id. Its bytes are fetched once; every call dresses a fresh one */
export async function load(id, base = new URL("./", import.meta.url).href) {
  if (!files.has(id)) files.set(id, fetch(base + "bodies/" + id + ".vrm.gz").then((r) => { if (!r.ok) throw new Error("This body didn't load (" + r.status + ")."); return r.arrayBuffer(); }).catch((e) => { files.delete(id); throw e; }));
  return dress(await files.get(id));
}

// ---------- a body nobody has tried on before ----------
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), part = (a, k) => (a.length ? a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))] : 0);
/**
 * how it goes on the stage: { size, spread }. The room is made for people: someone very tall or very small is brought to a
 * height it has room for, someone very wide to a width, and arms that would hang inside a wide body are held out of it
 */
export function fit(vrm) {
  const { height: h, wide, hang } = measure(vrm); if (!(h > 0.05)) return {}; let size = h > 2.05 ? 2.05 / h : h < 1.15 ? 1.15 / h : 1; if (wide * size > 1.35) size = Math.max(1.35 / wide, 0.8 / h);
  return { size, spread: cl((hang - 0.16) * 0.9, 0, 0.5) };
}
/** its shape as it stands, in meters: { height, wide (its trunk, ears and wings left out), hang (how far out an arm has to go to clear the trunk, in radians) } */
export function measure(vrm) {
  const H = vrm.humanoid, v = new T.Vector3(), at = (b) => { const n = H.getRawBoneNode(b); return n ? n.getWorldPosition(new T.Vector3()) : null; }, arms = new Set(), trunk = [], xs = [], out = []; let top = 0, low = Infinity; vrm.scene.updateMatrixWorld(true);
  for (const b of ["leftUpperArm", "rightUpperArm"]) { const n = H.getRawBoneNode(b); if (n) n.traverse((o) => arms.add(o)); }
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.visible) return; const P = o.geometry.attributes.position, I = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, step = Math.max(1, Math.floor(P.count / 4000));
    for (let i = 0; i < P.count; i += step) {
      if (o.isSkinnedMesh) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = W.getComponent(i, k); if (x > w) { w = x; b = I.getComponent(i, k); } } if (arms.has(o.skeleton.bones[b])) continue; }
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); if (!Number.isFinite(v.y)) continue; top = Math.max(top, v.y); low = Math.min(low, v.y); trunk.push([Math.abs(v.x), v.y, v.z]);
    }
  });
  const sh = at("leftUpperArm") || v.set(0.15, top * 0.75, 0).clone(), el = at("leftLowerArm") || sh, hand = at("leftHand") || el, arm = sh.distanceTo(el) + el.distanceTo(hand) + 0.1 * top, hips = at("hips") || v.set(0, top / 2, 0).clone(), x0 = Math.abs(sh.x);
  for (const [x, y, z] of trunk) { if (Math.abs(z - sh.z) < 0.13 * top && y < sh.y - 0.25 * arm && y > sh.y - arm) out.push(Math.atan2(x - x0 + 0.03 * top, sh.y - y)); if (y > hips.y * 0.8 && y < sh.y && Math.abs(z) < 0.2 * top) xs.push(x); }
  return { height: top, low, wide: part(xs, 0.95) * 2, hang: part(out, 0.92), shoulder: [x0, sh.y], arm, hips: hips.y };
}
