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
:root{--velvet:#121A33;--velvet-2:#1B2648;--velvet-3:#28365F;--blush:#F4DCD3;--blush-mute:#B4BAD6;--brass:#E0A245;--brass-ink:#2B1504;--brass-deep:#8E540F;--paper:#FBF4EC;--paper-line:#E8D8CC;--ink:#2A1A16;--ink-mute:#76605A;--line:rgba(244,220,211,.16);--red:#E5484D;--add:#E3F3E5;--add-fg:#1D5A2D;--del:#FBE4E2;--del-fg:#8C2020;--warn:#FFA3A3;--warn-paper:#B42318;
--display:"Young Serif",ui-serif,Georgia,serif;--sans:"Instrument Sans",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace}
*{box-sizing:border-box}
html{background:var(--velvet);color-scheme:dark}
body{margin:0;min-height:100vh;min-height:100dvh;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);background:radial-gradient(1100px 640px at 88% -12%,var(--velvet-3) 0%,transparent 62%),var(--velvet);color:var(--blush);font:17px/1.6 var(--sans);-webkit-font-smoothing:antialiased}
a{color:var(--brass)}
:focus-visible{outline:2px solid var(--brass);outline-offset:3px}
[hidden]{display:none!important}
header{max-width:1180px;margin:0 auto;padding:22px 24px;display:flex;align-items:center;justify-content:space-between;gap:16px}
a.brand{display:inline-flex;align-items:center;gap:10px;font:400 28px/1 var(--display);color:var(--blush);text-decoration:none}
a.brand img{width:32px;height:32px}
.tag{color:var(--blush-mute);font-size:15px}
main{max-width:1180px;margin:0 auto;padding:8px 24px 72px}
h1{font:400 clamp(48px,8vw,104px)/.95 var(--display);letter-spacing:-.015em;margin:0;color:var(--blush)}
h2{font:400 28px/1.15 var(--display);margin:0 0 6px}
p{margin:0 0 14px}
.mute{color:var(--blush-mute)}
input,button,select,textarea{font:inherit}
button{cursor:pointer;border-radius:999px;padding:10px 18px;font-weight:600;border:1.5px solid var(--line);background:transparent;color:var(--blush)}
button:hover{border-color:var(--blush-mute)}
button:disabled{opacity:.55;cursor:default}
button.primary{background:var(--brass);border-color:var(--brass);color:var(--brass-ink);padding:15px 28px;font-size:17px}
button.primary:hover{background:#EBB15A}
button.safeword{background:var(--red);border-color:var(--red);color:#fff;font-size:18px;padding:13px 28px}
button.link{padding:0;border:0;border-radius:0;background:none;color:inherit;font-weight:400;text-decoration:underline}
.err{color:var(--warn);font-size:14px;margin:6px 0 0;min-height:1em}
.hero{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:48px;align-items:center;padding:24px 0 56px}
.lede{font-size:19px;line-height:1.6;color:var(--blush-mute);max-width:36ch;margin:26px 0 0}
.stage{position:relative;min-height:310px}
.screen{position:relative;width:78%;margin:0;background:var(--paper);color:var(--ink);border-radius:16px;padding:14px 0 18px;font:13.5px/1.7 var(--mono);box-shadow:0 0 0 1px rgba(0,0,0,.25),0 40px 90px -30px rgba(224,162,69,.45);min-height:200px;overflow:hidden}
.screen .file{display:block;padding:0 18px 10px;margin-bottom:8px;border-bottom:1px solid var(--paper-line);color:var(--ink-mute);font-family:var(--sans);font-size:13px}
.screen span.l{display:block;padding:0 18px;white-space:pre}
.screen .a{background:var(--add);color:var(--add-fg)}.screen .d{background:var(--del);color:var(--del-fg)}.screen .h{color:var(--ink-mute)}
.screen .caret{display:inline-block;width:.55em;height:1.1em;vertical-align:-.2em;background:var(--ink);animation:blink 1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
.seat{position:absolute;right:0;top:118px;width:32%;max-width:190px;transform:scaleX(-1);filter:drop-shadow(0 24px 30px rgba(0,0,0,.45))}
.tourlink{margin:22px 0 0;font-size:17px}.tourlink a{color:var(--brass);font-weight:600}
.tourbox{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:64px 16px 24px;background:rgba(8,11,24,.9);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.tourbox[hidden]{display:none}
.tourbox hyperframes-player{display:block;width:min(100%,calc((100vh - 96px) * 16 / 9));aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:var(--velvet);box-shadow:0 0 0 1px rgba(244,220,211,.12),0 40px 120px -30px rgba(0,0,0,.85)}
.tourbox .x{position:absolute;top:max(14px,env(safe-area-inset-top));right:max(16px,env(safe-area-inset-right));font:600 15px var(--sans);color:var(--blush);background:rgba(244,220,211,.08);border:1px solid rgba(244,220,211,.3);border-radius:999px;padding:9px 16px;cursor:pointer}
.tourbox .x:hover{background:rgba(244,220,211,.16)}
.quip{font:400 20px/1.35 var(--display);color:var(--blush);margin:22px 0 0;white-space:nowrap}
.lower{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:56px;align-items:start}
.deal{background:var(--paper);color:var(--ink);border-radius:22px;padding:34px 34px 30px}
.deal h2{color:var(--ink)}
.deal .sub{color:var(--ink-mute);margin:0 0 22px}
.deal a{color:var(--brass-deep)}
.deal .err{color:var(--warn-paper)}
.field{margin-bottom:18px}
.row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:14px}
label{display:block;font-weight:600;font-size:15px;margin-bottom:6px}
.deal input,.deal select{width:100%;padding:13px 14px;border:1.5px solid var(--paper-line);border-radius:12px;background:#fff;color:var(--ink);font-size:16px}
.deal input:focus,.deal select:focus{outline:none;border-color:var(--brass);box-shadow:0 0 0 3px rgba(224,162,69,.32)}
.deal input[aria-invalid=true]{border-color:var(--warn-paper)}
.help{font-size:14px;color:var(--ink-mute);margin:8px 0 0}
details.adv{margin:12px 0 0;font-size:15px}
details.adv summary{cursor:pointer;color:var(--ink-mute)}
details.adv .field{margin:12px 0 0}
.notice{font-size:14px;color:var(--ink-mute);margin:6px 0 20px}
.rules{margin:6px 0 0}
.rules h2{margin-bottom:20px}
.rules dl{margin:0;display:grid;gap:22px}
.rules dt{font:400 22px/1.2 var(--display);color:var(--blush)}
.rules dd{margin:4px 0 0;color:var(--blush-mute)}
.runhead{display:flex;flex-wrap:wrap;align-items:center;gap:12px 14px;margin:0 0 22px}
.status{font-size:15px;font-weight:600;padding:7px 14px;border-radius:999px;background:var(--velvet-3);color:var(--blush)}
.status[data-s=running]::before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--brass);margin-right:8px;animation:pulse 1.2s infinite}
@keyframes pulse{50%{opacity:.3}}
.level{font-size:15px;color:var(--blush-mute)}
#run-task{font-size:clamp(32px,5vw,60px);line-height:1.02;max-width:22ch}
.repo{font-size:15px;color:var(--blush-mute);margin:12px 0 26px}
.dark-input{display:flex;gap:10px;margin:0}
.dark-input input{flex:1;min-width:0;padding:12px 16px;border-radius:999px;border:1.5px solid var(--line);background:var(--velvet-2);color:var(--blush);font-size:16px}
.dark-input input::placeholder{color:var(--blush-mute)}
#keybox{max-width:560px;margin:0 0 6px}
.after{display:flex;flex-wrap:wrap;align-items:flex-end;gap:16px 44px;margin:0 0 24px}
.after b{display:block;font:400 46px/1 var(--display);color:var(--blush);margin-top:4px}
.after span{font-size:14px;color:var(--blush-mute)}
.after a{display:inline-block;background:var(--brass);color:var(--brass-ink);text-decoration:none;font-weight:600;padding:11px 20px;border-radius:999px}
.scrub{display:flex;align-items:center;gap:14px;margin:0 0 22px}
.scrub input{flex:1;accent-color:var(--brass)}
.scrub-at{font:13px var(--mono);color:var(--blush-mute)}
.grid{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.4fr);gap:36px;align-items:start}
.corner h2{font-size:24px;margin-bottom:14px;color:var(--blush)}
.feed{display:flex;flex-direction:column;gap:14px;max-height:64vh;overflow:auto;padding-right:6px}
.say{font:400 20px/1.4 var(--display);color:var(--blush)}
.sys{font-size:14px;color:var(--blush-mute)}
.note{align-self:flex-end;background:rgba(224,162,69,.16);color:var(--blush);border-radius:16px 16px 4px 16px;padding:8px 14px;font-size:15px;max-width:88%}
.unlock{font-size:14px;font-weight:600;color:var(--brass)}
#saybox{margin-top:18px}
.tv{background:var(--paper);color:var(--ink);border-radius:18px;overflow:hidden;box-shadow:0 0 0 1px rgba(0,0,0,.25),0 40px 90px -36px rgba(224,162,69,.4);min-width:0}
.tv-top{padding:14px 18px 10px;border-bottom:1px solid var(--paper-line)}
.tv-top h2{font-size:20px;color:var(--ink);margin:0 0 10px}
.files{display:flex;flex-wrap:wrap;gap:6px}
.files button{font:13px var(--mono);padding:5px 12px;border-color:var(--paper-line);color:var(--ink);background:#fff}
.files button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.commit{font:13px var(--mono);color:var(--ink-mute);margin:10px 0 0}
pre.diff{margin:0;padding:12px 0 16px;font:13px/1.6 var(--mono);overflow:auto;max-height:64vh;white-space:pre}
pre.diff span{display:block;padding:0 18px}
pre.diff span.h:only-child{white-space:normal}
pre.diff .a{background:var(--add);color:var(--add-fg)}pre.diff .d{background:var(--del);color:var(--del-fg)}pre.diff .h{color:var(--ink-mute)}
.chair{position:fixed;right:16px;bottom:14px;width:clamp(48px,7vw,78px);height:auto;transform:scaleX(-1);pointer-events:none;filter:drop-shadow(0 10px 14px rgba(0,0,0,.4))}
footer{max-width:1180px;margin:0 auto;padding:0 24px 110px;font-size:13px;color:var(--blush-mute)}
@media (max-width:900px){.hero,.lower,.grid{grid-template-columns:minmax(0,1fr)}.hero{gap:28px;padding-bottom:36px}.stage{min-height:300px}.lower{gap:40px}.deal{padding:26px 22px}.chair{display:none}}
@media (max-width:520px){.row{grid-template-columns:minmax(0,1fr);gap:0}.screen{width:86%;font-size:12px}.seat{width:30%;top:auto;bottom:0}.quip{white-space:normal;max-width:16ch}.after{gap:14px 28px}.after b{font-size:38px}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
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


  // The start screen's one moment of motion: a diff typing itself on the little screen (all at once if motion is reduced).
  function demo() {
    const box = $("demo-lines"); if (!box) return;
    const lines = [["h", "@@ -1,2 +1,4 @@"], ["d", "-# todo: write a real README"], ["a", "+# hello-world"], ["a", "+A tiny repo, finally explained."], ["a", "+(quc did this while you watched)"]];
    const paint = (n, part) => { box.innerHTML = lines.slice(0, n).map(([c, t]) => `<span class="l ${c}">${esc(t)}</span>`).join("") + (part != null ? `<span class="l ${lines[n][0]}">${esc(part)}<i class="caret"></i></span>` : ""); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return paint(lines.length);
    let i = 0, j = 0;
    const tick = () => { if (i >= lines.length) return paint(lines.length); j++; if (j > lines[i][1].length) { i++; j = 0; paint(i); return setTimeout(tick, 420); } paint(i, lines[i][1].slice(0, j)); setTimeout(tick, 34); };
    setTimeout(tick, 600);
  }

  // "Watch the tour" opens the live HyperFrames tour full-window over the page, with the player's controls, instead of
  // sending you to /tour/. The click is the tap browsers ask for before sound, so Estelle and the music play.
  // Close, Esc or a click outside the video closes it. Cmd/ctrl-click still opens /tour/ in a new tab.
  function inlineTour() {
    const go = $("tour-go"), box = $("tourbox"); if (!go || !box) return;
    let P = null;
    const close = () => {
      if (P) { try { P.pause(); } catch {} P.remove(); P = null; }
      box.hidden = true; document.body.style.overflow = ""; go.focus();
    };
    const open = () => {
      P = document.createElement("hyperframes-player");
      for (const a of ["autoplay", "controls", "interactive", "disable-click-to-play"]) P.setAttribute(a, "");
      P.setAttribute("src", "/tour/film/index.html");
      box.append(P); box.hidden = false; document.body.style.overflow = "hidden"; $("tour-close").focus();
    };
    box.addEventListener("click", (e) => { if (e.target === box) close(); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) close(); });
    go.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button) return;
      ev.preventDefault();
      if (P) { P.currentTime = 0; P.play(); return; }
      if (customElements.get("hyperframes-player")) return open();
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@hyperframes/player@0.10.15/dist/hyperframes-player.global.js";
      s.onload = open; s.onerror = () => { location.href = "/tour/"; };
      document.head.append(s);
    });
    $("tour-close").addEventListener("click", close);
    // the film's end card: "Watch again" replays here, "Hand it over" closes the tour and goes to the form
    addEventListener("message", (e) => {
      if (e.origin !== location.origin || !e.data || !P) return;
      if (e.data.quc === "again") { P.currentTime = 0; P.play(); }
      if (e.data.quc === "go") { close(); $("form").scrollIntoView({ behavior: "smooth", block: "start" }); $("key").focus({ preventScroll: true }); }
    });
  }

  function startScreen() {
    $("start").hidden = false;
    demo();
    inlineTour();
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
<meta name="theme-color" content="#121A33">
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
<link rel="icon" href="/favicon-32.png?v=5" sizes="32x32" type="image/png">
<link rel="icon" href="/favicon.svg?v=5" type="image/svg+xml">
<link rel="shortcut icon" href="/favicon.ico?v=5">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;600&family=JetBrains+Mono&family=Young+Serif&display=swap">

<style>${CSS}</style></head><body>
<header><a class="brand" href="/"><img src="/chair.svg?v=noto" alt="">quc</a><span class="tag">You sit. It codes.</span></header>
<main>
<section id="start" hidden>
<div class="hero">
<div>
<h1>You sit.<br>It codes.</h1>
<p class="lede">Hand over your repo and one line of task. Quc does whatever it wants to your code while you watch from the corner. No approve buttons, no edits: you get a chair, a safeword and a replay.</p>
<p class="tourlink"><a id="tour-go" href="/tour/">Watch the 16-second tour</a></p>
</div>
<div class="stage" id="stage" aria-hidden="true">
<figure class="screen"><span class="file">README.md</span><div id="demo-lines"></div></figure>
<p class="quip">&ldquo;Sit tight. I&rsquo;ve got this, obviously.&rdquo;</p>
<img class="seat" src="/chair.svg?v=noto" alt="">
</div>
<div class="tourbox" id="tourbox" role="dialog" aria-modal="true" aria-label="The quc tour" hidden><button type="button" class="x" id="tour-close">Close</button></div>
</div>
<div class="lower">
<form id="form" class="deal" novalidate>
<h2>Hand it over</h2>
<p class="sub">Bring your own model key and a public GitHub repo.</p>
<div class="row">
<div class="field"><label for="provider">Model provider</label>
<select id="provider"><option value="venice">Venice</option><option value="openrouter">OpenRouter</option><option value="openai">OpenAI</option><option value="custom">Other (any OpenAI-compatible API)</option></select></div>
<div class="field"><label for="key">Your API key</label>
<input id="key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your key" aria-describedby="key-help key-err"></div>
</div>
<p class="help" id="key-help">Your key stays in this browser and goes to your provider with each step; quc never stores it. <a id="getkey" href="https://venice.ai/settings/api" target="_blank" rel="noopener">Get a key</a> &middot; <button type="button" class="link" id="forget">Forget it</button></p>
<details class="adv" id="adv"><summary>Models and endpoint</summary>
<div class="field"><label for="base">Base URL (OpenAI-compatible, ends before /chat/completions)</label><input id="base" type="url" autocomplete="off" spellcheck="false" placeholder="https://api.example.com/v1"></div>
<div class="field"><label for="coder">Coding model (plans and rewrites files)</label><input id="coder" type="text" autocomplete="off" spellcheck="false" placeholder="model id"></div>
<div class="field"><label for="persona">Voice model (does the smug narration)</label><input id="persona" type="text" autocomplete="off" spellcheck="false" placeholder="model id"></div>
</details>
<p class="err" id="key-err" role="alert"></p>
<div class="field"><label for="repo">Public GitHub repo</label>
<input id="repo" type="url" inputmode="url" autocomplete="off" placeholder="https://github.com/owner/name" aria-describedby="repo-err">
<p class="err" id="repo-err" role="alert"></p></div>
<div class="field"><label for="task">One line of task</label>
<input id="task" type="text" autocomplete="off" maxlength="200" placeholder="Make the README less embarrassing" aria-describedby="task-err">
<p class="err" id="task-err" role="alert"></p></div>
<p class="notice">Replays are public: anyone with the link can watch. Quc only reads your repo. It never runs your code and never pushes anything; you leave with a patch, if you want it.</p>
<button class="primary" id="go" type="submit">Hand it over</button>
</form>
<aside class="rules"><h2>House rules</h2><dl>
<div><dt>Your code</dt><dd>It gets a copy of your code and the run of it, unsupervised. The original is never touched.</dd></div>
<div><dt>The chair</dt><dd>You watch every change land, live and read-only, while it talks down to you.</dd></div>
<div><dt>The safeword</dt><dd>One button. Everything stops and its work is thrown away.</dd></div>
<div><dt>Getting a word in</dt><dd>You start out only watching. Pay attention: it sometimes lets slip what to say to earn a note, then a veto, then the wheel.</dd></div>
</dl></aside>
</div>
</section>
<section id="run" hidden>
<div class="runhead"><span class="status" id="status">&hellip;</span><button class="safeword" id="safeword" hidden>Safeword</button><button id="share" type="button">Copy replay link</button><span class="level" id="level"></span></div>
<form class="dark-input" id="keybox" hidden><input id="key2" type="password" autocomplete="off" spellcheck="false" placeholder="Your API key" aria-label="Your API key"><button class="primary" type="submit">Use my key</button></form>
<p class="err" id="key2-err" role="alert"></p>
<h1 id="run-task">Loading&hellip;</h1>
<p class="repo">on <a id="run-repo" rel="noopener" target="_blank"></a></p>
<div class="after" id="after" hidden>
<div><span>Files changed</span><b id="a-files">0</b></div><div><span>Lines added</span><b id="a-add">+0</b></div><div><span>Lines removed</span><b id="a-del">-0</b></div>
<div><span>Nothing was run or pushed.</span><br><a id="a-patch" download="quc.patch" hidden>Download the patch</a></div>
</div>
<div class="scrub" id="scrub" hidden><label for="scrub-range" class="mute" style="margin:0;font-weight:400">Replay</label><input type="range" id="scrub-range" min="0" step="1"><span class="scrub-at" id="scrub-at"></span></div>
<div class="grid">
<div class="corner"><h2>From the corner</h2><div class="feed" id="feed" aria-live="polite"></div>
<form class="dark-input" id="saybox" hidden><input id="say" type="text" maxlength="300" autocomplete="off" placeholder="Say something&hellip;" aria-label="Say something"><button type="submit">Say</button></form>
<p class="err" id="say-err"></p></div>
<div class="tv"><div class="tv-top"><h2>What it&rsquo;s doing to your code</h2><div class="files" id="files"></div><p class="commit" id="commit"></p></div><pre class="diff" id="diff"></pre></div>
</div>
</section>
</main>
<footer>Runs on your own key with any OpenAI-compatible provider (Venice, OpenRouter, OpenAI and others). Independent: not affiliated with any of them.</footer>
<script type="module">
${validate}
(${client})(validate);
if ("serviceWorker" in navigator) addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
</script></body></html>`;
