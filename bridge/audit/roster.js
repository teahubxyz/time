// stage/roster.js: everyone who can be cast, beyond the seven who live here. It's the list Skoot Park's riders come from:
// the characters in the Open Source Avatars registry that are free for anything (CC0), 1,274 of them. roster/roster.json has
// their names, what they look like and where each one's file is; a file is fetched when somebody's cast as it, from Skoot's
// copies first and else from its own home (Arweave, IPFS or GitHub), and this browser holds on to the last few. A character
// goes by the same key here as in Skoot: osa:<set>:<number>. No DOM: the page, Back office and the tests import it.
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

/** drawn with their back to everyone */
export const TURNED = new Set(["osa:NeonGlitch86-collection:11"]);
/** is this the key of someone on the list? (a link's too: check before using it) */
export const isKey = (k) => typeof k === "string" && /^osa:[A-Za-z0-9-]{1,40}:\d{1,4}$/.test(k) && Object.hasOwn(SETS, k.split(":")[1]);

/** roster.json, read: [{ key, name, note, like, group, set, no, url, hay }], in its order. like: what they look like, in a few words */
export function read(d) {
  const all = [];
  for (const set of d.order) {
    const c = d.c[set], S = SETS[set]; if (!c || !S) continue; const G = GROUPS.find((g) => g.id === S.group), names = c.names ? c.names.split("|") : null, toks = c.tok ? c.tok.split(",") : null, num = c.num ? c.num.split(",") : null, urls = String(c.url || "").split("|"), types = c.types ? c.types.split("|") : null, type = c.type && types ? c.type.split(",") : null, looks = c.like ? c.like.split("|") : null;
    for (let i = 0; i < (names || toks || []).length; i++) {
      let name = names ? spaced(names[i]) : `Squaddie ${toks[i]}`, note = "", no = 0;
      if (num) { no = +num[i]; note = "#" + pad(no); } else if (toks) { no = +toks[i]; note = [TYPES[+c.type[i]], BUILDS[+c.size[i]]].filter(Boolean).join(", "); } else if (type) { const t = types[+type[i]]; note = FIXED[t] || t; } else if (set === "halloween-rising") { const [who, look = ""] = names[i].split(":"); name = who.trim(); note = look.trim(); }
      const like = [looks ? looks[i] : "", (c.kinds || {})[type ? note : name] || "", c.all || ""].filter(Boolean).join(" ");
      all.push({ key: `osa:${set}:${i}`, name, note, like, no, group: S.group, set, url: (c.pre || "") + (urls[i] || ""), hay: [name, names ? names[i] : "", note, like, S.name || "", G.name, G.by].join(" ").toLowerCase() });
    }
  }
  return all;
}
/** the ones who have every word of q in their name, their looks, their kind, their set or its maker; the names first. A number is a number (#37 is 37, not 370) */
export function find(all, q) {
  const words = String(q || "").toLowerCase().split(/[\s,]+/).filter(Boolean); if (!words.length) return all;
  const at = (x, w) => { const n = /^#?(\d+)$/.exec(w); if (n) return x.no === +n[1] ? 3 : 0; const name = x.name.toLowerCase().split(/[ -]/), all = x.hay.split(/[ ,-]+/); let s = 0; for (const v of w.length > 3 && w.endsWith("s") ? [w, w.slice(0, -1)] : [w]) s = Math.max(s, name.some((y) => y.startsWith(v)) ? 3 : all.includes(v) ? 2 : all.some((y) => y.startsWith(v)) ? 1 : 0); return s; };
  return all.map((x) => [x, words.map((w) => at(x, w))]).filter(([, s]) => s.every(Boolean)).map(([x, s]) => [x, s.reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]).map(([x]) => x);
}
// what someone can be that somebody on the list looks like
const PARTS = new Set(("pirate witch wizard vampire robot android alien knight king queen princess skeleton ghost spirit zombie cat dog fox rabbit bunny bear frog shark tiger wolf werewolf mermaid fairy pixie angel devil demon clown jester ninja samurai astronaut cosmonaut mummy gnome elf santa " +
  "snowman dragon dinosaur goblin troll cyclops ogre yeti deer reindeer penguin turtle cow unicorn squirrel mouse raccoon possum bat bee moth snake goat sheep ram snail slug octopus squid axolotl genie punk hacker sailor captain mafia gangster businessman boss grandma grandpa teacher mathematics nurse thief " +
  "burglar reporter cowboy farmer wrestler warrior sorcerer magician superhero villain monster slime flower mushroom scarecrow golem frankenstein mariachi priest judge postman soldier diver chess").split(" "));
/** the ones who look like who this is: what they're called, their tagline, and what the first of their persona says they are. [] when nothing says */
export function suits(all, card, most = 6) {
  const words = (t) => String(t || "").toLowerCase().split(/[^\p{L}]+/u).map((w) => (PARTS.has(w) ? w : w.endsWith("s") && PARTS.has(w.slice(0, -1)) ? w.slice(0, -1) : "")).filter(Boolean), c = card || {}, on = new Map(), add = (t, k) => { for (const w of new Set(words(t))) on.set(w, (on.get(w) || 0) + k); };
  add(c.name, 3); add(c.tagline, 3); add(String(c.persona || "").split(/(?<=[.!?])\s|\n/)[0], 2); let seed = 7; for (const ch of String(c.name || "")) seed = (seed * 33 + ch.codePointAt(0)) >>> 0;
  const dice = (x) => { let h = seed; for (const ch of x.key) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return (h >>> 0) / 4294967296; }, name = String(c.name || "").toLowerCase();
  return all.filter((x) => x.group !== "squaddies").map((x) => { const has = new Set(x.hay.split(/[ ,]+/)); let s = x.name.toLowerCase() === name ? 9 : 0; for (const [w, k] of on) if (has.has(w)) s += k; return [x, s]; }).filter(([, s]) => s >= 2).sort((a, b) => b[1] - a[1] || dice(b[0]) - dice(a[0])).slice(0, most).map(([x]) => x);
}
/** where someone's file is, the best place first */
export function placesOf(x) {
  const [kind, id] = [x.url.slice(0, x.url.indexOf(":")), x.url.slice(x.url.indexOf(":") + 1)], big = !!(GROUPS.find((g) => g.id === x.group) || {}).big;
  return [...(big ? [] : [COPIES + x.set + "/" + x.key.split(":")[2] + ".vrm"]), ...(kind === "https" ? [x.url] : (HOMES[kind] || []).map((h) => h + id))];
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
/** someone's file, by key. progress(0 to 1); light(bytes) → what to keep of it (lighten.js). Asked for twice at once, it's still fetched once */
export function get(key, { progress = () => {}, light = (b) => b, base } = {}) {
  const g = going.get(key); if (g) { g.tell.push(progress); return g.done; } const tell = [progress], say = (p) => { for (const f of tell) f(p); };
  const done = (async () => {
    const had = await kept(key); if (had) return had; const x = (await load(base)).find((y) => y.key === key); if (!x) throw new Error("nobody goes by that any more."); let why = null;
    for (const u of placesOf(x)) { try { const b = await light(await bring(u, say)); keep(key, b); return b; } catch (e) { why = e; } } throw new Error(`${x.name} didn't come: ${why && why.name === "AbortError" ? "it took too long." : navigator.onLine === false ? "you're offline." : "try again in a moment."}`);
  })().finally(() => going.delete(key));
  going.set(key, { done, tell }); return done;
}
