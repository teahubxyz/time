// stage/roster.js: everyone who can be cast, beyond the seven who live here. It's the list Skoot Park's riders come from:
// the characters in the Open Source Avatars registry that are free for anything (CC0), 1,274 of them. roster/roster.json has
// their names and where each one's file is; a file is fetched when somebody's cast as it, from Skoot's copies first and else
// from its own home (Arweave or IPFS), and this browser holds on to the last few. A character goes by the same key here as in
// Skoot: osa:<set>:<number>. No DOM: the page, Back office and the tests import it.
export const SETS = {
  "100avatars-r1": { group: "100avatars", name: "100Avatars, round 1" }, "100avatars-r2": { group: "100avatars", name: "100Avatars, round 2" }, "100avatars-r3": { group: "100avatars", name: "100Avatars, round 3" },
  "NeonGlitch86-collection": { group: "neonglitch86" }, toxsam: { group: "toxsam" }, "halloween-rising": { group: "halloween" }, "xmas-chibis": { group: "xmas" }, "grifters-squaddies": { group: "squaddies" },
};
export const GROUPS = [
  { id: "100avatars", name: "100Avatars", by: "Polygonal Mind" }, { id: "neonglitch86", name: "NeonGlitch86", by: "NeonGlitch86" }, { id: "toxsam", name: "ToxSam", by: "ToxSam" },
  { id: "halloween", name: "Halloween Rising", by: "Polygonal Mind" }, { id: "xmas", name: "Xmas Chibis", by: "Polygonal Mind" }, { id: "squaddies", name: "Grifters Squaddies", by: "ToxSam", big: "about 14 MB each" },
];
const TYPES = ["Shady", "Gouge", "Wretch", "Flimflam"], BUILDS = ["Standard Issue", "Lanky Giant", "Streaker", "Chubster", "Pint Sizer"], FIXED = { TInsel: "Tinsel", "Fox Cold": "Fox" };
const COPIES = "https://cdn.skootr.quest/riders/osa/", HOMES = { ar: ["https://arweave.net/"], ipfs: ["https://ipfs.filebase.io/ipfs/", "https://gw.ipfs-lens.dev/ipfs/", "https://ipfs.orbitor.dev/ipfs/"] };
const spaced = (s) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/\s+/g, " ").trim(), pad = (n) => String(n).padStart(3, "0");

/** is this the key of someone on the list? (a link's too: check before using it) */
export const isKey = (k) => typeof k === "string" && /^osa:[A-Za-z0-9-]{1,40}:\d{1,4}$/.test(k) && Object.hasOwn(SETS, k.split(":")[1]);

/** roster.json, read: [{ key, name, note, group, set, no, n, url, hay }], in its order. n: which picture is theirs */
export function read(d) {
  const all = [];
  for (const set of d.order) {
    const c = d.c[set], S = SETS[set]; if (!c || !S) continue; const G = GROUPS.find((g) => g.id === S.group), names = c.names ? c.names.split("|") : null, toks = c.tok ? c.tok.split(",") : null, num = c.num ? c.num.split(",") : null, urls = String(c.url || "").split("|"), types = c.types ? c.types.split("|") : null, type = c.type && types ? c.type.split(",") : null;
    for (let i = 0; i < (names || toks || []).length; i++) {
      let name = names ? spaced(names[i]) : `Squaddie ${toks[i]}`, note = "", no = 0;
      if (num) { no = +num[i]; note = "#" + pad(no); } else if (toks) { no = +toks[i]; note = [TYPES[+c.type[i]], BUILDS[+c.size[i]]].filter(Boolean).join(", "); } else if (type) { const t = types[+type[i]]; note = FIXED[t] || t; } else if (set === "halloween-rising") { const [who, look = ""] = names[i].split(":"); name = who.trim(); note = look.trim(); }
      all.push({ key: `osa:${set}:${i}`, name, note, no, group: S.group, set, n: all.length, url: (c.pre || "") + (urls[i] || ""), hay: [name, names ? names[i] : "", note, S.name || "", G.name, G.by].join(" ").toLowerCase() });
    }
  }
  return all;
}
/** the ones whose name, kind, set or maker has every word of q; a number is a number (#37 is 37, not 370) */
export function find(all, q) {
  const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return all;
  return all.filter((x) => words.every((w) => { const n = /^#?(\d+)$/.exec(w); return n ? x.no === +n[1] : x.hay.includes(w); }));
}
/** where someone's file is, the best place first */
export function placesOf(x) {
  const [kind, id] = [x.url.slice(0, x.url.indexOf(":")), x.url.slice(x.url.indexOf(":") + 1)], big = !!(GROUPS.find((g) => g.id === x.group) || {}).big;
  return [...(big ? [] : [COPIES + x.set + "/" + x.key.split(":")[2] + ".vrm"]), ...(HOMES[kind] || []).map((h) => h + id)];
}

let list = null;
/** the list itself, fetched once. base: the folder it's in */
export const load = (base = new URL("./roster/", import.meta.url).href) => (list = list || fetch(base + "roster.json").then((r) => { if (!r.ok) throw new Error(`the list didn't load (${r.status}).`); return r.json(); }).then(read).catch((e) => { list = null; throw e; }));

// ---------- a file: from this browser, or from wherever it is ----------
const KEEP = 24, SHELF = "havre-bodies", at = (key) => "https://bodies.invalid/" + key.slice(4).replace(":", "/"), going = new Map();
const shelf = () => (globalThis.caches ? caches.open(SHELF) : Promise.reject(new Error("no shelf")));
async function kept(key) { try { const c = await shelf(), r = await c.match(at(key)); if (!r) return null; const b = await r.arrayBuffer(); keep(key, b); return b; } catch { return null; } }
/** the newest last; the oldest make room */
async function keep(key, buf) { try { const c = await shelf(); await c.delete(at(key)); await c.put(at(key), new Response(buf, { headers: { "content-type": "model/gltf-binary" } })); const all = await c.keys(); for (const old of all.slice(0, Math.max(0, all.length - KEEP))) await c.delete(old); } catch { /* fetched again next time, then */ } }
/** gives up when the answer takes 12 seconds, or the rest of it stands still for 20 */
async function bring(url, progress, signal) {
  const off = new AbortController(), stop = () => off.abort(); if (signal) { if (signal.aborted) stop(); signal.addEventListener("abort", stop, { once: true }); } let t = setTimeout(stop, 12000); const again = () => { clearTimeout(t); t = setTimeout(stop, 20000); };
  try {
    const r = await fetch(url, { signal: off.signal, mode: "cors", credentials: "omit", referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error(String(r.status)); again(); const total = +r.headers.get("content-length") || 0, rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; again(); if (n > 60e6) throw new Error("it's too big."); progress(total ? Math.min(1, n / total) : 0); }
    const b = new Uint8Array(n); let o = 0; for (const p of parts) { b.set(p, o); o += p.length; } if (b[0] !== 0x67 || b[1] !== 0x6c || b[2] !== 0x54 || b[3] !== 0x46) throw new Error("what came isn't a character."); return b.buffer;
  } finally { clearTimeout(t); if (signal) signal.removeEventListener("abort", stop); }
}
/** someone's file, by key. progress(0 to 1). Asked for twice at once, it's still fetched once */
export function get(key, { progress = () => {}, base } = {}) {
  const g = going.get(key); if (g) { g.tell.push(progress); return g.done; } const tell = [progress], say = (p) => { for (const f of tell) f(p); };
  const done = (async () => {
    const had = await kept(key); if (had) return had; const x = (await load(base)).find((y) => y.key === key); if (!x) throw new Error("nobody goes by that any more."); let why = null;
    for (const u of placesOf(x)) { try { const b = await bring(u, say); keep(key, b); return b; } catch (e) { why = e; } } throw new Error(`${x.name} didn't come: ${why && why.name === "AbortError" ? "it took too long." : navigator.onLine === false ? "you're offline." : "try again in a moment."}`);
  })().finally(() => going.delete(key));
  going.set(key, { done, tell }); return done;
}
