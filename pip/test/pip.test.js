import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STARTER, normalize, parse, print, layout, ring, dice, graph, encodeShare, decodeShare, readWeights, choose, think, parentsOf,
  dfsOrder, nextName, demoReply, LIMITS, isEmoji, called, withSight,
} from "../public/pip.js";

test("the starter is a valid pip with one shared pip", () => {
  const t = normalize(STARTER);
  assert.equal(print(t), "🦄(🎨(💭, 🦉), 🧭(🦉, 🔭))");
  assert.deepEqual(parentsOf(t)["🦉"].sort(), ["🎨", "🧭"]);
});

test("the notation from the idea round-trips, sharing c", () => {
  const t = parse("pip_a(pip_b(pip_c, pip_d), pip_e(pip_c, pip_f))");
  assert.equal(t.root, "pip_a");
  assert.deepEqual(Object.keys(t.pips), ["pip_a", "pip_b", "pip_c", "pip_d", "pip_e", "pip_f"]);
  assert.deepEqual(t.pips.pip_e.kids, ["pip_c", "pip_f"]);
  assert.equal(print(t), "pip_a(pip_b(pip_c, pip_d), pip_e(pip_c, pip_f))");
  assert.equal(new Set(Object.values(t.pips).map((p) => p.color)).size, 6, "every new pip gets its own colour");
});

test("a shared pip with insides is written out once", () => {
  const t = parse("a(b(x(y, z)), c(x))");
  assert.deepEqual(t.pips.x.kids, ["y", "z"]);
  assert.deepEqual(t.pips.c.kids, ["x"]);
  assert.equal(print(t), "a(b(x(y, z)), c(x))");
  assert.equal(print(parse("a(c(x(y, z)), b(x(y,z)))")), "a(c(x(y, z)), b(x))");
});

test("settings carry over by name when the notation changes", () => {
  const old = normalize(STARTER);
  const t = parse("🦄(🧭(🔭, 🦉), 💭)", old);
  assert.equal(t.pips["🦉"].persona, old.pips["🦉"].persona);
  assert.equal(t.pips["🦉"].color, old.pips["🦉"].color);
  assert.deepEqual(t.pips["🧭"].kids, ["🔭", "🦉"]);
  assert.equal(t.pips["🎨"], undefined, "pips the line drops are gone");
});

test("bad notation says what's wrong", () => {
  assert.throws(() => parse(""), /Write a pip/);
  assert.throws(() => parse("a(b"), /never closed/);
  assert.throws(() => parse("a(b))"), /One pip on the outside/);
  assert.throws(() => parse("a, b"), /One pip on the outside/);
  assert.throws(() => parse("a()"), /empty/);
  assert.throws(() => parse("a(b(a))"), /ends up inside itself/);
  assert.throws(() => parse("a(b(c), d(b(e)))"), /two different insides/);
  assert.throws(() => parse("a(b, b)"), /same pip inside twice/);
  assert.throws(() => parse("a(b;c)"), /doesn't know/);
  assert.throws(() => parse("a(b c)"), /Expected "," or "\)"/);
  assert.throws(() => parse("a(b(c(d(e(f(g(h)))))))"), /deep/);
  assert.throws(() => parse(`a(${"bcdefghij".split("").join(",")})`), /more than 8 pips inside/);
});

test("normalize refuses cycles, clamps settings, drops unreachable pips", () => {
  assert.throws(() => normalize({ root: "a", pips: { a: { kids: ["b"] }, b: { kids: ["a"] } } }), /inside itself/);
  assert.throws(() => normalize({ root: "a", pips: { a: { kids: ["ghost"] } } }), /no such pip/);
  assert.throws(() => normalize({ root: "a b", pips: { "a b": {} } }), /root/);
  const t = normalize({ root: "a", pips: { a: { kids: ["b"], k: 99, merge: "nope", color: "red" }, b: { persona: "x".repeat(900), model: "bad model!" }, lost: {} } });
  assert.equal(t.pips.a.k, LIMITS.kids);
  assert.equal(t.pips.a.merge, "blend");
  assert.match(t.pips.a.color, /^#[0-9a-f]{6}$/);
  assert.equal(t.pips.b.persona.length, LIMITS.persona);
  assert.equal(t.pips.b.model, "");
  assert.equal(t.pips.lost, undefined);
});

test("layout puts every place a pip appears inside its parent", () => {
  const t = normalize(STARTER);
  const nodes = layout(t);
  assert.equal(nodes.length, 7, "critic appears twice");
  assert.equal(nodes.filter((n) => n.name === "🦉").length, 2);
  for (const n of nodes) {
    if (!n.parent) continue;
    const p = nodes.find((q) => n.key.startsWith(q.key + "/") && q.depth === n.depth - 1);
    assert.ok(Math.hypot(n.x - p.x, n.y - p.y) + n.r <= p.r + 1e-9, `${n.key} sits inside ${p.key}`);
  }
  for (const k of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const c = dice(k);
    assert.equal(c.length, k);
    for (let i = 0; i < k; i++) {
      assert.ok(Math.hypot(c[i].x, c[i].y) + c[i].r <= 1 + 1e-9, `${k}: pip ${i} stays inside the dot`);
      for (let j = i + 1; j < k; j++)
        assert.ok(Math.hypot(c[i].x - c[j].x, c[i].y - c[j].y) >= c[i].r + c[j].r - 1e-9, `${k}: siblings don't overlap`);
    }
  }
  assert.ok(dice(2)[0].x < dice(2)[1].x && dice(2)[0].y < dice(2)[1].y, "two sit on the diagonal, read left to right");
  assert.deepEqual(dice(5)[2], { x: 0, y: 0, r: dice(5)[0].r }, "five has one in the middle, like a die");
  assert.equal(layout(t, "🧭").length, 3, "diving into a pip lays out just that pip");
});

test("pips can be emoji, the way people write them", () => {
  const t = parse("🦄(🦾, 💡, 👀)");
  assert.deepEqual(Object.keys(t.pips), ["🦄", "🦾", "💡", "👀"]);
  assert.equal(print(parse("🫧(👩‍💻(🇯🇵, 🛠️), 🧑🏽‍🚀(🛠️))")), "🫧(👩‍💻(🇯🇵, 🛠️), 🧑🏽‍🚀(🛠️))", "ZWJ, flags, skin tones and variation selectors");
  assert.equal(print(parse("pip(🦾, b)")), "pip(🦾, b)", "words and emoji mix");
  assert.ok(isEmoji("🦄") && isEmoji("👩‍💻") && !isEmoji("pip") && !isEmoji("🦄🦄"));
  assert.equal(called("🦄"), "pip 🦄");
  assert.equal(called("critic"), "critic");
});

test("share links round-trip and refuse junk", () => {
  const t = parse("pip(b(c, d), e(c, f))");
  t.pips.c.persona = "ünïcödé ✨ persona";
  t.pips.b.merge = "pick";
  t.pips.e.k = 1;
  const back = decodeShare(encodeShare(t));
  assert.deepEqual(back, normalize(t));
  assert.equal(decodeShare("not base64!!"), null);
  assert.equal(decodeShare(""), null);
  assert.equal(decodeShare(btoa('{"v":1,"r":"a","p":{"a":{"i":["a"]}}}').replace(/=+$/, "")), null, "cycles don't come in through links");
});

test("gate weights are read leniently", () => {
  const kids = ["muse", "sage"];
  assert.deepEqual(readWeights('```json\n{"muse": 0.9, "sage": 0.1}\n```', kids), { muse: 0.9, sage: 0.1 });
  assert.deepEqual(readWeights('<think>hmm {"x":1}</think>{"MUSE": 3, "sage": 1}', kids), { muse: 0.75, sage: 0.25 });
  assert.deepEqual(readWeights("no idea", kids), { muse: 0.5, sage: 0.5 });
  assert.deepEqual(readWeights('{"muse":0,"sage":0}', kids), { muse: 0.5, sage: 0.5 });
  assert.deepEqual(choose({ a: 0.5, b: 0.3, c: 0.2 }, ["a", "b", "c"], 2), ["a", "b"]);
  assert.deepEqual(choose({ a: 0.2, b: 0.3, c: 0.5 }, ["a", "b", "c"], 2), ["b", "c"], "kept in written order");
  assert.deepEqual(choose({ a: 0.98, b: 0.02 }, ["a", "b"], 2), ["a"], "a near-zero pip stays quiet");
});

// A fake model: voices say their name, gates prefer the first kid, blends join the drafts.
function fakeCall(log, opts = {}) {
  return async ({ kind, name, system, onToken }) => {
    log.push(`${kind}:${name}`);
    if (opts.fail === name) throw new Error("boom");
    if (kind === "gate") return { text: opts.gate ? opts.gate(name) : "{}", usage: { prompt_tokens: 10, completion_tokens: 5 } };
    if (kind === "voice") { onToken && onToken(name); return { text: name, usage: { prompt_tokens: 10, completion_tokens: 2, cost: 0.001 } }; }
    const drafts = [...system.matchAll(/^\[(\S+) · (\d+)%\]\n(.*)$/gm)].map((m) => m[3]);
    return { text: `${name}[${drafts.join("+")}]`, usage: { prompt_tokens: 20, completion_tokens: 4 } };
  };
}

test("one turn: every pip speaks, the shared one only once", async () => {
  const log = [];
  const events = [];
  const t = parse("pip(b(c, d), e(c, f))");
  const out = await think(t, [{ role: "user", content: "hi" }], { call: fakeCall(log), onEvent: (e) => events.push(e.type + ":" + e.name) });
  assert.equal(out.text, "pip[b[c+d]+e[c+f]]");
  assert.equal(log.filter((l) => l === "voice:c").length, 1, "c thinks once");
  assert.ok(events.includes("reuse:c"), "the second parent reuses c's draft");
  assert.equal(log.filter((l) => l.startsWith("gate")).length, 0, "k covers every kid, so no router call");
  assert.equal(out.usage.calls, 6, "three blends, three voices");
  assert.equal(out.usage.prompt, 3 * 10 + 3 * 20);
  assert.ok(Math.abs(out.usage.cost - 0.003) < 1e-9);
  assert.deepEqual(out.trace.order, ["pip", "b", "c", "d", "e", "f"]);
});

test("one turn: the router picks the top k, and pick passes a draft up untouched", async () => {
  const log = [];
  const t = parse("pip(b(c, d), e(c, f))");
  t.pips.pip.k = 1;
  t.pips.b.merge = "pick";
  t.pips.b.k = 1;
  const gate = (name) => (name === "pip" ? '{"b": 0.7, "e": 0.3}' : '{"c": 0.2, "d": 0.8}');
  const out = await think(normalize(t), [{ role: "user", content: "hi" }], { call: fakeCall(log, { gate }) });
  assert.equal(out.text, "d", "pip chose b alone, b chose d alone and passed it up");
  assert.deepEqual(log, ["gate:pip", "gate:b", "voice:d"]);
  assert.deepEqual(out.trace.items.pip.chosen, ["b"]);
  assert.equal(out.trace.items.b.picked, "d");
});

test("one turn: a failing pip is left out, a failing whole is an error", async () => {
  const t = parse("pip(a, b)");
  const out = await think(t, [{ role: "user", content: "hi" }], { call: fakeCall([], { fail: "a" }) });
  assert.equal(out.text, "b", "one draft left, so it goes up as it is");
  assert.equal(out.trace.items.a.error, "boom");
  await assert.rejects(think(parse("solo"), [{ role: "user", content: "hi" }], { call: fakeCall([], { fail: "solo" }) }), /boom/);
});

test("one turn can be stopped", async () => {
  const ctl = new AbortController();
  ctl.abort();
  await assert.rejects(think(parse("a(b, c)"), [{ role: "user", content: "x" }], { call: fakeCall([]), signal: ctl.signal }), /stopped/);
});

test("demo mode answers without a key", async () => {
  const t = normalize(STARTER);
  t.pips["🦄"].k = 1;
  const call = async (o) => ({ text: demoReply(o, t) });
  const out = await think(t, [{ role: "user", content: "rust or zig?" }], { call });
  assert.match(out.text, /\(demo\)/);
  assert.equal(dfsOrder(t)[0], "🦄");
  assert.equal(nextName(t), "🦊");
});

test("senses: eyes look once and everyone who can't see gets their words", async () => {
  const t = parse("🦄(👀, 🦾, 💡)");
  const caps = (n) => (n === "👀" ? { sees: true } : {});
  const seenBy = {};
  const call = async ({ kind, name, messages }) => {
    const last = messages.at(-1);
    seenBy[`${kind}:${name}`] = { images: (last.images || []).length, text: last.content };
    if (kind === "look") return { text: "a red bicycle", usage: { prompt_tokens: 100, completion_tokens: 5, cost: 0.002 } };
    return { text: `${kind}-${name}`, usage: { prompt_tokens: 1, completion_tokens: 1 } };
  };
  const events = [];
  const out = await think(t, [{ role: "user", content: "what is this?", images: ["data:image/png;base64,AAAA"] }], { call, caps, onEvent: (e) => events.push(e.type + ":" + e.name) });
  assert.equal(seenBy["look:👀"].images, 1, "the eye gets the picture to look at");
  assert.equal(seenBy["voice:👀"].images, 1, "and again when it speaks");
  assert.equal(seenBy["voice:🦾"].images, 0, "🦾 can't see");
  assert.match(seenBy["voice:🦾"].text, /What the image shows, as 👀 saw it: a red bicycle/);
  assert.match(seenBy["blend:🦄"].text, /red bicycle/, "the root model can't see either, so it reads the description");
  assert.deepEqual(out.seen, [{ name: "👀", text: "a red bicycle" }]);
  assert.ok(events.includes("look:👀"));
  assert.equal(out.usage.byCall[0][2], "look");
  assert.ok(Math.abs(out.usage.cost - 0.002) < 1e-9);
});

test("senses: no eyes means the pips are told a picture came", () => {
  assert.match(withSight("hi", [], 2), /attached 2 images, but no pip here can see/);
  assert.equal(withSight("hi", [], 0), "hi");
});

test("senses: a pip with an image model makes a picture, and the blend talks around it", async () => {
  const t = parse("🦄(🎨, 💡)");
  const caps = (n) => (n === "🎨" ? { makes: "image" } : {});
  const log = [];
  const call = async ({ kind, name, model, system }) => {
    log.push(`${kind}:${name}:${model || "default"}`);
    if (kind === "prompt") return { text: '"a fox in a teacup"' };
    if (kind === "blend") return { text: system.includes("[🎨 made an image: a fox in a teacup]") ? "here's your fox" : "??" };
    return { text: "idea" };
  };
  const paint = async ({ name, prompt }) => ({ src: "data:image/webp;base64,BBBB", usage: { cost: 0.01 } });
  t.pips["🎨"].model = "flux-dev";
  const out = await think(normalize(t), [{ role: "user", content: "draw me a fox" }], { call, paint, caps });
  assert.equal(out.text, "here's your fox");
  assert.deepEqual(out.images, [{ name: "🎨", src: "data:image/webp;base64,BBBB", prompt: "a fox in a teacup" }]);
  assert.ok(log.includes("prompt:🎨:default"), "the prompt is written by the default text model, not the image model");
  assert.ok(out.usage.byCall.some((c) => c[2] === "image" && c[1] === "flux-dev" && c[5] === 0.01));
});

test("senses: a lone image pip answers with its picture", async () => {
  const t = parse("🎨");
  const out = await think(t, [{ role: "user", content: "a moon" }], {
    call: async () => ({ text: "a big soft moon" }), paint: async () => ({ src: "data:x" }), caps: () => ({ makes: "image" }) });
  assert.equal(out.text, "a big soft moon");
  assert.equal(out.images.length, 1);
});

test("senses: video and music pips say they can't run yet", async () => {
  const t = parse("🦄(🎬, 💡)");
  const caps = (n) => (n === "🎬" ? { makes: "video" } : {});
  const out = await think(t, [{ role: "user", content: "x" }], { call: async ({ kind }) => ({ text: kind }), caps, paint: async () => ({}) });
  assert.match(out.trace.items["🎬"].error, /video model; pip can only make images so far/);
  assert.equal(out.text, "voice", "the other pip still answers");
});

test("web search is passed only to pips that have it switched on and a model that can", async () => {
  const t = parse("🦄(🌐, 💡)");
  t.pips["🌐"].web = true; t.pips["💡"].web = true;
  const webs = {};
  await think(normalize(t), [{ role: "user", content: "news?" }], {
    call: async ({ kind, name, web }) => { webs[`${kind}:${name}`] = web; return { text: "ok" }; },
    caps: (n) => (n === "🌐" ? { web: true } : {}) });
  assert.equal(webs["voice:🌐"], true);
  assert.equal(webs["voice:💡"], false, "💡's model can't search");
  const back = decodeShare(encodeShare(normalize(t)));
  assert.equal(back.pips["🌐"].web, true, "share links keep the switch");
});

test("every template is a valid pip", async () => {
  const { TEMPLATES } = await import("../public/pip.js");
  for (const [id, t] of Object.entries(TEMPLATES)) {
    const n = normalize(t.tree);
    assert.ok(Object.keys(n.pips).length >= 3, id);
    for (const name of Object.keys(t.wants || {})) assert.ok(n.pips[name], `${id} wants ${name}`);
  }
  assert.equal(print(normalize(TEMPLATES.org.tree)), "👑(💰, 🛠️, 📣, ⚖️)");
});

test("a pip is a dot; an emoji pip can wear its emoji instead, and share links keep that", async () => {
  const { showsEmoji } = await import("../public/pip.js");
  const t = structuredClone(STARTER);
  t.pips["🎨"].emoji = true;
  const n = normalize(t);
  assert.equal(showsEmoji(n, "🎨"), true);
  assert.equal(showsEmoji(n, "🦄"), false, "dots unless asked");
  const back = decodeShare(encodeShare(n));
  assert.equal(back.pips["🎨"].emoji, true);
  assert.equal(back.pips["🧭"].emoji, false);
  const word = normalize({ root: "pip", pips: { pip: { emoji: true, kids: [] } } });
  assert.equal(word.pips.pip.emoji, false, "a word has no emoji to wear");
  assert.equal(showsEmoji(word, "pip"), false);
});

test("the die face: pips sit on the face, the ones inside them hang on lines, a shared pip is drawn once", () => {
  for (const text of [print(normalize(STARTER)), "pip(a(b(c(d, e), f), g), h(i, c))", "pip(a, b, c, d, e, f, g, h)", "ceo(cfo(acct, tax), cto(be, fe, ops), cmo(seo, ads), law)"]) {
    const t = parse(text);
    const { nodes, edges } = graph(t);
    const face = nodes[0];
    assert.equal(face.name, t.root);
    assert.equal(new Set(nodes.map((n) => n.name)).size, nodes.length, `${text}: every pip once`);
    for (const n of nodes.slice(1)) {
      assert.ok(Math.hypot(n.x, n.y) + n.r <= face.r + 1e-9, `${text}: ${n.name} stays on the face`);
      for (const m of nodes.slice(1)) if (m !== n) assert.ok(Math.hypot(n.x - m.x, n.y - m.y) >= n.r + m.r - 1e-6, `${text}: ${n.name} and ${m.name} don't overlap`);
    }
    for (const e of edges) assert.ok(t.pips[e.from].kids.includes(e.to), `${text}: ${e.from}→${e.to} is a real nesting`);
  }
  const g = graph(normalize(STARTER));
  assert.deepEqual(g.nodes.find((n) => n.name === "🦉").parents, ["🎨", "🧭"], "the critic hangs off both halves");
  assert.equal(g.edges.length, 4);
  assert.deepEqual(graph(normalize(STARTER), "🦄", { depth: 1 }).nodes.map((n) => n.name), ["🦄", "🎨", "🧭"], "depth 1: just the face's own pips");
  const flat = graph(parse("pip(a, b, c, d, e)"));
  assert.equal(flat.edges.length, 0);
  assert.ok(Math.abs(flat.nodes[3].x) < 1e-9 && Math.abs(flat.nodes[3].y) < 1e-9, "five has one in the middle, like a die");
});
