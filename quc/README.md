# quc

Hand an agent your repo, sit in the chair, watch. Live at https://quc.lol/ (also https://quc.yolopreneur.lol/; spec: teahubxyz/time#220).

One Cloudflare Worker, no dependencies, no build step. `npm start` serves it on :8787 (offline answers unless you paste a key),
`npm test` runs the tests, `npm run deploy` deploys (needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`) and waits for
`/api/health`.

## Bring your own key

quc runs on the visitor's own API key, Havre-style, with any OpenAI-compatible provider: presets for Venice (default),
OpenRouter and OpenAI, or any other base URL with your own model ids. No key of ours is bound. The settings are typed on the
start screen, kept in that browser's localStorage (memory if storage is blocked), and sent with each request as `x-llm-key`,
`x-llm-base`, `x-llm-coder` and `x-llm-persona` (`x-venice-key` still works). Base URLs must be https with a public hostname. The
Worker refuses to start or step a run without one (401, `code: "key"`), hands it straight to Venice, and never stores or logs
it. Steps run from the owner's browser, so a key never has to sit server-side between steps; if the owner opens the run
somewhere without the key, the chair asks for it. Venice's own terms govern what the key is used for. Every surface says:
*Independent. Not affiliated with Venice.*

## How a run works

1. **Start**: your Venice key, a public GitHub URL and one line of task. One run at a time per visitor (a cookie), 5 runs a day each, 300 a
   day in all (`RUNS_PER_DAY`, `RUNS_PER_DAY_ALL`).
2. **Your code**: quc downloads the repo's tarball from GitHub and keeps the readable text files (caps: 15 MB download, 2,000
   files, 40 KB a file, 4 files changed, 10 minutes). Nothing from the repo is executed, and nothing is pushed anywhere.
3. **Steps**: the chair page calls `POST /api/runs/:id/step` again and again; each call does one thing (clone, plan, rewrite
   one file, wrap up), so every request stays short. A coding model (`CODER_MODEL`, default Qwen3 Coder via Venice) plans and
   rewrites whole files; Grok (`PERSONA_MODEL`, default `grok-4-3` via Venice) narrates. Diffs, commits and commentary are
   appended to the run's event log.
4. **The chair**: the page shows the commentary and the diffs, read-only. Only the owner sees the safeword and the box.
5. **Safeword**: ends the run at once and throws the edits away (the replay still shows what happened).
6. **Magic words** (typed in the box, matched loosely; the persona drops hints, so keep them out of marketing copy):
   1. "may I say something": notes. Anything typed after this is passed to the agent as a note.
   2. "not that one": vetoes. Type a file's path and the agent reverts and skips it.
   3. "my repo, my rules": takes the wheel. The run ends as `unlocked` and the patch is yours.
   Anything else gets mocked.
7. **Replay**: the same URL, for anyone: a scrubber over every event, plus the aftermath card and the patch download.

Storage is a KV namespace (`time-quc`): `run:<id>`, `events:<id>`, `work:<id>` (repo text and edits), `active:<visitor>`,
`cap:<day>:*`, `lock:<id>`. KV is eventually consistent and has no compare-and-set; a Durable Object per run is the upgrade
when that matters.

## Standard issue

Installable and offline, with link previews: the icons, the preview card (`og.html` -> `og.png`), the manifest and the
service worker live in `assets/`, and `node assets/build.mjs` embeds them in `src/assets.js`, which the Worker serves
(`npm test` fails if that file is out of date). Re-render the PNGs with the factory's `render.mjs` after changing an SVG or
`og.html`. The service worker never touches `/api/`; offline, the page opens and says the network is needed to run.

## Pipeline

`.github/workflows/quc.yml` deploys on pushes to `quc/**` on main, and `ci.yml` runs `npm test --prefix quc` on PRs.

## Credits

The chair is Noto Emoji U+1FA91 (🪑) by Google, Apache License 2.0 (https://github.com/googlefonts/noto-emoji); source in `assets/noto-chair.svg`.
