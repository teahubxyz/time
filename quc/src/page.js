// The one page: start screen at /, the chair (live run, or the replay with its scrubber) at /run/:id.
// The browser code lives in real functions below and is inlined with toString(), so there is nothing to escape and no build.
import { validate } from "./validate.js";

// The chair: Noto Emoji U+1FA91 (c) Google, Apache License 2.0.
export const CHAIR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="A chair"><g>
	<path style="fill:#9E5737;" d="M68.35,83.58l0.54,15.79c0.01,1.19,0.79,1.98,2.61,1.98c1.82,0,2.62-0.8,2.62-1.97l0.59-17.03
		L68.35,83.58z"/>
	<polygon style="fill:#9E5737;" points="73.76,23.16 67.4,23.16 67.34,50.72 73.8,49.6 	"/>
	<path style="fill:#F0AA6B;" d="M70.3,5.23c-0.96,0.14-38.72,5.7-38.72,5.7c-1.55,0.3-2.81,1.71-2.82,3.52l0.02,0.78l4.19,4.94
		c0,0,11.95,9.65,12.84,9.48S77.32,7.36,77.32,7.36c-0.58-0.7-1.17-1.02-3.69-1.67C72.44,5.38,71.26,5.09,70.3,5.23z"/>
	<path style="fill:#9E5737;" d="M33.24,37.41l-0.43-20.57c0.01-1.79-0.5-2.54-1.53-3.07c-1.12-0.63-2.51,0.18-2.5,1.47l0.08,19.89
		c0,0.61-0.08,2.28,1.18,2.69l2.58,0.74v18.55l6.36-1.24V37.41H33.24z"/>
	<path style="fill:#9E5737;" d="M60.03,77.09v-6.05c-2.42,0.3-3.58-0.08-3.58-0.08L30.08,58.45v3.32c0,1.45,0,2.38,2.12,3.41
		l0.34,0.17l1.33,42.93c0.01,1.19,0.91,1.98,2.72,1.98c1.82,0,2.71-0.8,2.71-1.97l1.04-30.83l14.4,7.11l-0.36-7.74
		C56.14,77.69,58.09,77.34,60.03,77.09z"/>
	<path style="fill:#BA793E;" d="M100.83,64.13l-41.93,8.09c-0.93,0.21-1.6,1.04-1.6,1.99v0.96c0,1.04,0.77,1.86,1.74,2.01
		c-1.64,0.05-3.34-0.27-4.82-1.01l1.48,45.85c0.01,1.19,0.86,1.98,2.67,1.98c1.82,0,2.69-0.8,2.69-1.97l1.25-36.93l30.12-5.8
		l1.06,33.82c0.01,1.19,0.89,1.98,2.7,1.98c1.82,0,2.66-0.8,2.66-1.97l1.51-43.73c0,0,0.01,0,0.01,0l0.74-0.14
		c1.22-0.23,2.1-1.3,2.1-2.54v-3.87L100.83,64.13z"/>
	<path style="fill:#F0AA6B;" d="M102.07,64.01l-41.83,8.01c-1.9,0.36-3.87,0.1-5.61-0.77L30.81,59.43
		c-1.12-0.56-0.92-2.39,0.73-2.63l42.09-7.16c1.67-0.32,3.43-0.36,4.96,0.39l23.84,11.33C103.64,61.96,103.4,63.75,102.07,64.01z"/>
	<path style="fill:#BA793E;" d="M75.18,7.27l-40.36,5.99c-1.75,0.42-2,1.81-2,2.79l0.08,21.06c0,1.28,1.26,1.67,2.52,1.43
		l40.54-6.51c0.96-0.19,1.71-1.34,1.72-2.83L77.6,8.14C77.59,6.86,76.4,7.1,75.18,7.27z"/>
	<polygon style="fill:#9E5737;" points="62.3,76.68 92.17,70.96 92.27,73.8 64.84,79.05 64.1,84.75 62.43,85.08 	"/>
	<path style="fill:#77381F;" d="M54.22,76.16L32.5,65.31c0,0,2.59,2.46,5,6.03c2.14,3.18,2.84,6.12,2.84,6.12l1.4,0.69v-5.38
		L54.29,79L54.22,76.16z"/>
	<path style="fill:#77381F;" d="M68.38,83.93l0.19,5.73c0,0,0.97-1.76,2.57-2.98c1.55-1.19,3.48-1.46,3.48-1.46l0.09-2.51
		L68.38,83.93z"/>
</g></svg>`;

const CSS = `
:root{--bg:#f7f5f0;--fg:#1b1a17;--mute:#6d6b64;--line:#e2dfd6;--card:#fffdf8;--accent:#7a3cff;--accent-fg:#fff;--add:#e3f6e8;--add-fg:#14532d;--del:#fbe7e7;--del-fg:#7f1d1d;--warn:#b42318;--serif:ui-serif,Georgia,"Times New Roman",serif;--sans:system-ui,-apple-system,"Segoe UI",sans-serif;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
@media (prefers-color-scheme:dark){:root{--bg:#141312;--fg:#ecebe6;--mute:#9a988f;--line:#2b2a27;--card:#1b1a18;--accent:#a98bff;--accent-fg:#141312;--add:#12301d;--add-fg:#b6f0c6;--del:#3a1616;--del-fg:#ffc2c2;--warn:#ff8a80}}
*{box-sizing:border-box}
body{margin:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);min-height:100vh;min-height:100dvh;background:var(--bg);color:var(--fg);font:16px/1.55 var(--sans)}
a{color:var(--accent)}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-bottom:1px solid var(--line);max-width:1200px;margin:0 auto}
header a.brand{font:600 22px var(--serif);color:var(--fg);text-decoration:none}
main{max-width:1200px;margin:0 auto;padding:24px 16px 72px}
h1{font:600 clamp(30px,6vw,52px)/1.08 var(--serif);margin:0 0 12px;letter-spacing:-.01em}
h2{font:600 20px var(--serif);margin:0 0 8px}
p{margin:0 0 14px}.mute{color:var(--mute)}
[hidden]{display:none!important}
form{max-width:560px;margin-top:20px}
label{display:block;font-weight:600;margin-bottom:4px}
input,button,textarea{font:inherit;color:var(--fg)}
input[type=text],input[type=url],input[type=password],select{width:100%;padding:11px 12px;border:1px solid var(--line);border-radius:8px;background:var(--card)}
input[aria-invalid=true]{border-color:var(--warn)}
button{padding:10px 16px;border-radius:8px;border:1px solid var(--line);background:var(--card);cursor:pointer;font-weight:600}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-fg)}
button.safeword{background:#c62828;border-color:#c62828;color:#fff;font-size:17px;padding:12px 20px}
button:disabled{opacity:.5;cursor:default}
button.link{padding:0;border:0;background:none;color:var(--accent);font-weight:400;text-decoration:underline}
.help{font-size:14px;margin:4px 0 0}
.chair{position:fixed;right:14px;bottom:14px;width:clamp(52px,8vw,84px);height:auto;pointer-events:none}
.brand img{width:26px;height:26px;vertical-align:-4px;margin-right:6px}
details.adv{margin:8px 0 0;font-size:14px}details.adv summary{cursor:pointer;color:var(--mute)}details.adv .field{margin:10px 0 0}
footer{max-width:1200px;margin:0 auto;padding:0 16px 110px;font-size:13px}
.field{margin-bottom:16px}.err{color:var(--warn);font-size:14px;margin:4px 0 0;min-height:1em}
.notice{padding:10px 12px;border-left:3px solid var(--accent);background:var(--card);font-size:14px}
.rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:28px 0;max-width:900px}
.rules div{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px}
.rules b{display:block;font-family:var(--serif);font-size:18px;margin-bottom:4px}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-bottom:16px}
.status{font-size:14px;padding:4px 10px;border-radius:99px;background:var(--card);border:1px solid var(--line)}
.status[data-s=running]::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:#2a9d4a;margin-right:6px;animation:pulse 1.2s infinite}
@keyframes pulse{50%{opacity:.25}}
.grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:16px}
@media (max-width:820px){.grid{grid-template-columns:minmax(0,1fr)}}
.panel{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0}
.feed{display:flex;flex-direction:column;gap:10px;max-height:62vh;overflow:auto}
.say{border-left:3px solid var(--accent);padding:2px 0 2px 10px;font-family:var(--serif);font-size:17px}
.sys{font-size:13px;color:var(--mute)}
.note{align-self:flex-end;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:6px 10px;font-size:14px;max-width:85%}
.unlock{font-size:13px;font-weight:600;color:var(--accent)}
.files{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.files button{font:12px var(--mono);padding:4px 8px;font-weight:400}
.files button[aria-pressed=true]{border-color:var(--accent);color:var(--accent)}
pre.diff{margin:0;font:12.5px/1.45 var(--mono);overflow:auto;max-height:62vh;white-space:pre}
pre.diff span{display:block;padding:0 8px}
pre.diff .a{background:var(--add);color:var(--add-fg)}pre.diff .d{background:var(--del);color:var(--del-fg)}pre.diff .h{color:var(--mute)}
.commit{font:12px var(--mono);color:var(--mute);margin:0 0 8px}
.saybox{display:flex;gap:8px;margin-top:12px}.saybox input{flex:1}
.scrub{display:flex;align-items:center;gap:10px;margin:0 0 16px}.scrub input{flex:1;accent-color:var(--accent)}
.after{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:0 0 16px}
.after div{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px}
.after b{display:block;font:600 24px var(--serif)}
`;

// ---------- browser code ----------

function client(validate) {
  const $ = (id) => document.getElementById(id);
  // Bring your own key, any OpenAI-compatible provider. Settings stay in this browser only (memory if storage is blocked) and go
  // to quc with each request, which hands them to the provider.
  const PRESETS = {
    venice: { base: "https://api.venice.ai/api/v1", coder: "qwen3-coder-480b-a35b-instruct-turbo", persona: "grok-4-3", keys: "https://venice.ai/settings/api" },
    openrouter: { base: "https://openrouter.ai/api/v1", coder: "qwen/qwen3-coder", persona: "x-ai/grok-4", keys: "https://openrouter.ai/settings/keys" },
    openai: { base: "https://api.openai.com/v1", coder: "gpt-5", persona: "gpt-5-mini", keys: "https://platform.openai.com/api-keys" },
    custom: { base: "", coder: "", persona: "", keys: "" },
  };
  const LLM = "quc_llm";
  let mem = null;
  const getLlm = () => {
    if (mem) return mem;
    let s = null;
    try { s = JSON.parse(localStorage.getItem(LLM) || "null"); } catch {}
    if (!s) { let old = ""; try { old = localStorage.getItem("quc_venice_key") || ""; } catch {} s = { provider: "venice", key: old, ...PRESETS.venice }; }
    if (!PRESETS[s.provider]) s.provider = "custom";
    return (mem = s);
  };
  const setLlm = (s) => { mem = s; try { localStorage.setItem(LLM, JSON.stringify(s)); localStorage.removeItem("quc_venice_key"); } catch {} };
  const getKey = () => getLlm().key;
  const setKey = (k) => setLlm({ ...getLlm(), key: k });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const api = async (path, opts = {}) => {
    const l = getLlm();
    const llmHeaders = l.key ? Object.fromEntries([["x-llm-key", l.key], ["x-llm-base", l.base], ["x-llm-coder", l.coder], ["x-llm-persona", l.persona]].filter(([, v]) => v)) : {};
    const r = await fetch(path, { ...opts, headers: { "content-type": "application/json", ...llmHeaders, ...(opts.headers || {}) } }).catch(() => {
      throw new Error(navigator.onLine === false ? "You're offline. quc needs the network to read a repo and to run." : "Couldn't reach quc. Check your connection and try again.");
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || r.statusText), { status: r.status, body: j });
    return j;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const corner = document.createElement("img"); corner.src = "/chair.svg?v=noto"; corner.alt = ""; corner.className = "chair"; document.body.append(corner);


  const m = location.pathname.match(/^\/run\/([\w-]+)$/);
  if (!m) return startScreen();
  return chair(m[1]);

  function startScreen() {
    $("start").hidden = false;
    const cur = getLlm();
    const fill = (p, keep) => {
      const d = PRESETS[p];
      if (!keep) { $("base").value = d.base; $("coder").value = d.coder; $("persona").value = d.persona; }
      $("getkey").hidden = !d.keys; $("getkey").href = d.keys || "#";
      if (p === "custom") $("adv").open = true;
    };
    $("provider").value = cur.provider; $("key").value = cur.key;
    $("base").value = cur.base || ""; $("coder").value = cur.coder || ""; $("persona").value = cur.persona || "";
    fill(cur.provider, true);
    $("provider").addEventListener("change", () => fill($("provider").value));
    $("forget").addEventListener("click", () => { setKey(""); $("key").value = ""; $("key-err").textContent = "Forgotten. It's gone from this browser."; });
    $("form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const key = $("key").value.trim(), repo = $("repo").value.trim(), task = $("task").value.trim(), errs = validate(repo, task);
      const base = $("base").value.trim(), coder = $("coder").value.trim(), persona = $("persona").value.trim();
      if (!key) errs.key = "quc runs on your own API key. Paste it here.";
      else if (!/^https:\/\/[^\s/]+\.[^\s/]+/.test(base) || !coder || !persona) { errs.key = "Fill in the base URL (https) and both model names under Models and endpoint."; $("adv").open = true; }
      for (const k of ["key", "repo", "task"]) { $(k + "-err").textContent = errs[k] || ""; $(k).setAttribute("aria-invalid", !!errs[k]); }
      if (Object.keys(errs).length) return $(errs.key ? "key" : errs.repo ? "repo" : "task").focus();
      setLlm({ provider: $("provider").value, key, base, coder, persona });
      const b = $("go"); b.disabled = true; b.textContent = "Taking your seat…";
      try {
        const j = await api("/api/runs", { method: "POST", body: JSON.stringify({ repo, task }) });
        location.assign("/run/" + j.id);
      } catch (e) {
        if (e.body?.id) return location.assign("/run/" + e.body.id);
        $(e.body?.code === "key" ? "key-err" : "task-err").textContent = e.message; b.disabled = false; b.textContent = "Hand it over";
      }
    });
  }

  function chair(id) {
    $("run").hidden = false;
    document.title = "quc: run " + id;
    let run = null, owner = false, events = [], at = 0, live = false, pick = null;

    const render = () => {
      if (!run) return;
      const shown = events.slice(0, at);
      $("run-task").textContent = run.task;
      $("run-repo").textContent = run.repo; $("run-repo").href = run.repo;
      const st = run.status === "ended" ? { finished: "Finished", safeworded: "Safeworded", unlocked: "You took the wheel" }[run.outcome] : run.status === "queued" ? "Taking over…" : "Working on your repo";
      $("status").textContent = st; $("status").dataset.s = run.status;
      $("safeword").hidden = !(owner && run.status !== "ended");
      $("saybox").hidden = !(owner && run.status !== "ended");
      $("level").textContent = owner && run.status !== "ended" ? ["Caged. You can only watch.", "Notch 1: you may leave notes.", "Notch 2: name a file path to veto it.", ""][run.level || 0] : "";
      $("feed").innerHTML = shown.filter((e) => e.kind !== "diff" && e.kind !== "commit").map((e) =>
        e.kind === "commentary" ? `<div class="say">${esc(e.data.text)}</div>`
        : e.kind === "note" ? `<div class="note">You: ${esc(e.data.text)}</div>`
        : e.kind === "unlock" ? `<div class="unlock">Unlocked notch ${e.data.level}</div>`
        : `<div class="sys">${esc(e.data.text)}</div>`).join("") || `<div class="sys">Nothing yet. Sit.</div>`;
      $("feed").scrollTop = $("feed").scrollHeight;
      const diffs = shown.filter((e) => e.kind === "diff");
      const latest = {};
      for (const d of diffs) latest[d.data.path] = d;
      const paths = Object.keys(latest);
      const focus = pick && latest[pick] ? latest[pick] : diffs[diffs.length - 1];
      $("files").innerHTML = paths.map((p) => `<button type="button" data-p="${esc(p)}" aria-pressed="${focus && focus.data.path === p}">${esc(p)}${latest[p].data.reverted ? " (vetoed)" : ""}</button>`).join("");
      const commit = focus && shown.find((e) => e.kind === "commit" && e.seq === focus.seq + 1);
      $("commit").textContent = commit ? "commit: " + commit.data.message : focus?.data.reverted ? "reverted on your veto" : "";
      $("diff").innerHTML = focus ? focus.data.patch.split("\n").map((l) => `<span class="${l.startsWith("+++") || l.startsWith("---") || l.startsWith("@@") ? "h" : l[0] === "+" ? "a" : l[0] === "-" ? "d" : ""}">${esc(l) || " "}</span>`).join("")
        : `<span class="h">No changes yet. It hasn't touched anything. Yet.</span>`;
      const ended = run.status === "ended";
      $("scrub").hidden = !(ended || !owner) || !events.length;
      $("scrub-range").max = events.length; $("scrub-range").value = at;
      $("scrub-at").textContent = `${at} / ${events.length}`;
      $("after").hidden = !ended;
      if (ended) {
        $("a-files").textContent = run.stats.files; $("a-add").textContent = "+" + run.stats.added; $("a-del").textContent = "-" + run.stats.removed;
        $("a-patch").hidden = run.outcome === "safeworded" || !run.stats.files;
        $("a-patch").href = `/api/runs/${id}/patch`;
      }
    };

    $("files").addEventListener("click", (e) => { const p = e.target.closest("button")?.dataset.p; if (p) { pick = p; render(); } });
    $("scrub-range").addEventListener("input", (e) => { at = Number(e.target.value); live = false; render(); });
    $("share").addEventListener("click", async () => { try { await navigator.clipboard.writeText(location.href); $("share").textContent = "Link copied"; } catch { prompt("Copy the replay link", location.href); } });
    $("safeword").addEventListener("click", async () => {
      $("safeword").disabled = true;
      try { await api(`/api/runs/${id}/safeword`, { method: "POST", body: "{}" }); } finally { await refresh(); }
    });
    // A run needs the owner's key on every step; if this browser doesn't have it (another device, or forgotten), ask for it here.
    const needKey = (msg) => new Promise((done) => {
      $("keybox").hidden = false; $("key2-err").textContent = msg || "";
      $("key2").focus();
      $("keybox").onsubmit = (e) => {
        e.preventDefault();
        const k = $("key2").value.trim(); if (!k) return;
        setKey(k); $("key2").value = ""; $("keybox").hidden = true; $("key2-err").textContent = ""; done();
      };
    });
    $("saybox").addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = $("say").value.trim(); if (!text) return;
      $("say").value = "";
      try { await api(`/api/runs/${id}/say`, { method: "POST", body: JSON.stringify({ text }) }); } catch (err) { $("say-err").textContent = err.message; }
      await refresh();
    });

    async function refresh() {
      const j = await api(`/api/runs/${id}?after=${events.length}`);
      const follow = at === events.length;
      run = j.run; owner = j.owner;
      events = events.concat(j.events.filter((e) => e.seq > events.length));
      if (follow || live) at = events.length;
      render();
    }

    (async () => {
      try { await refresh(); } catch (e) { $("run-task").textContent = e.status === 404 ? "No such run." : e.message; return; }
      live = true;
      if (run.status !== "ended") {
        (async () => { while (run.status !== "ended") { await sleep(2000); await refresh().catch(() => {}); } })();
        while (owner && run.status !== "ended") {
          if (!getKey()) await needKey("This run uses your own API key, and this browser doesn't have it. Paste it to keep going.");
          try { await api(`/api/runs/${id}/step`, { method: "POST", body: "{}" }); }
          catch (e) { if (e.body?.code === "key") await needKey(e.message); else await sleep(2000); }
          await refresh().catch(() => {});
          await sleep(300);
        }
      } else if (events.length) {
        at = 0; render();
        for (let i = 1; i <= events.length && !document.hidden; i++) { if (at !== i - 1) break; at = i; render(); await sleep(350); }
      }
    })();
  }
}

export const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>quc</title>
<meta name="description" content="Hand quc your repo and one line of task. It does the work. You sit in the chair and watch.">
<link rel="canonical" href="https://quc.lol/">
<meta name="theme-color" content="#f7f5f0" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#141312" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="quc">
<meta property="og:url" content="https://quc.lol/">
<meta property="og:title" content="quc: you sit, it codes">
<meta property="og:description" content="Hand quc your repo and one line of task. It does the work. You sit in the chair and watch.">
<meta property="og:image" content="https://quc.lol/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="quc: Hand over your repo. Take a seat. A diff, and a chair in the corner. quc.lol">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="quc: you sit, it codes">
<meta name="twitter:description" content="Hand quc your repo and one line of task. It does the work. You sit in the chair and watch.">
<meta name="twitter:image" content="https://quc.lol/og.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<style>${CSS}</style></head><body>
<header><a class="brand" href="/"><img src="/chair.svg?v=noto" alt="">quc</a><span class="mute" style="font-size:14px">you sit, it codes</span></header>
<main>
<section id="start" hidden>
<h1>Hand over your repo.<br>Take a seat.</h1>
<p class="mute" style="max-width:620px">quc takes a public GitHub repo and one line of task, then does whatever it wants to your code while you watch from the corner. No approve buttons. No edits. You get a chair, a safeword, and a replay.</p>
<form id="form" novalidate>
<div class="field"><label for="provider">Your model provider</label>
<select id="provider"><option value="venice">Venice</option><option value="openrouter">OpenRouter</option><option value="openai">OpenAI</option><option value="custom">Other (any OpenAI-compatible API)</option></select></div>
<div class="field"><label for="key">Your API key</label>
<input id="key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your key" aria-describedby="key-help key-err">
<p class="mute help" id="key-help">quc runs on your own key. It stays in this browser and goes to your provider with each step; quc never stores it. <a id="getkey" href="https://venice.ai/settings/api" target="_blank" rel="noopener">Get a key</a> &middot; <button type="button" class="link" id="forget">Forget it</button></p>
<details class="adv" id="adv"><summary>Models and endpoint</summary>
<div class="field"><label for="base">Base URL (OpenAI-compatible, ends before /chat/completions)</label><input id="base" type="url" autocomplete="off" spellcheck="false" placeholder="https://api.example.com/v1"></div>
<div class="field"><label for="coder">Coding model (plans and rewrites files)</label><input id="coder" type="text" autocomplete="off" spellcheck="false" placeholder="model id"></div>
<div class="field"><label for="persona">Voice model (does the smug narration)</label><input id="persona" type="text" autocomplete="off" spellcheck="false" placeholder="model id"></div>
</details>
<p class="err" id="key-err" role="alert"></p></div>
<div class="field"><label for="repo">Public GitHub repo</label>
<input id="repo" type="url" inputmode="url" autocomplete="off" placeholder="https://github.com/owner/name" aria-describedby="repo-err">
<p class="err" id="repo-err" role="alert"></p></div>
<div class="field"><label for="task">One line of task</label>
<input id="task" type="text" autocomplete="off" maxlength="200" placeholder="Make the README less embarrassing" aria-describedby="task-err">
<p class="err" id="task-err" role="alert"></p></div>
<p class="notice">Replays are public: anyone with the link can watch. quc only reads your repo. It never runs your code and never pushes anything; you leave with a patch, if you want it.</p>
<button class="primary" id="go" type="submit">Hand it over</button>
</form>
<div class="rules">
<div><b>The cage</b>It works on its own copy, fully unsupervised. Your repo is never touched.</div>
<div><b>The chair</b>You watch every change land, live and read-only, while it talks down to you.</div>
<div><b>The safeword</b>One button. Everything stops and its work is thrown away.</div>
<div><b>The magic words</b>Say the right thing and it lets you speak, veto a file, or take the wheel.</div>
</div>
</section>
<section id="run" hidden>
<div class="bar"><span class="status" id="status">…</span><button class="safeword" id="safeword" hidden>Safeword</button><button id="share" type="button">Copy replay link</button><span class="mute" id="level" style="font-size:14px"></span></div>
<form class="saybox" id="keybox" hidden style="max-width:560px;margin:0 0 4px"><input id="key2" type="password" autocomplete="off" spellcheck="false" placeholder="Your API key" aria-label="Your API key"><button class="primary" type="submit">Use my key</button></form>
<p class="err" id="key2-err" role="alert"></p>
<h1 id="run-task" style="font-size:clamp(24px,4.5vw,38px)">Loading…</h1>
<p class="mute" style="font-size:14px">on <a id="run-repo" rel="noopener" target="_blank"></a></p>
<div class="after" id="after" hidden>
<div><span class="mute">Files changed</span><b id="a-files">0</b></div><div><span class="mute">Lines added</span><b id="a-add">+0</b></div><div><span class="mute">Lines removed</span><b id="a-del">-0</b></div>
<div><span class="mute">Nothing was run or pushed.</span><a id="a-patch" download="quc.patch" style="display:block;margin-top:6px;font-weight:600" hidden>Download the patch</a></div>
</div>
<div class="scrub" id="scrub" hidden><label for="scrub-range" class="mute" style="font-size:14px">Replay</label><input type="range" id="scrub-range" min="0" step="1"><span class="mute" id="scrub-at" style="font:13px var(--mono)"></span></div>
<div class="grid">
<div class="panel"><h2>From the corner</h2><div class="feed" id="feed" aria-live="polite"></div>
<form class="saybox" id="saybox" hidden><input id="say" type="text" maxlength="300" autocomplete="off" placeholder="Say something…" aria-label="Say something"><button type="submit">Say</button></form>
<p class="err" id="say-err"></p></div>
<div class="panel"><h2>What it's doing to your code</h2><div class="files" id="files"></div><p class="commit" id="commit"></p><pre class="diff" id="diff"></pre></div>
</div>
</section>
</main>
<footer class="mute">Runs on your own key with any OpenAI-compatible provider (Venice, OpenRouter, OpenAI and others). Independent: not affiliated with any of them.</footer>
<script type="module">
${validate}
(${client})(validate);
if ("serviceWorker" in navigator) addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
</script></body></html>`;
