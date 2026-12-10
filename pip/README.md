# pip

A pip full of pips: a mixture of experts you can see, colour, nest and share. Live at https://pip.moe/ (and
https://pip.yolopreneur.lol/). Named after matcha's ChatGPT dot, Pip; "moe" is both the cute kind and the
mixture-of-experts kind.

One Cloudflare Worker, no dependencies. `npm start` serves it on :8788 (demo mode until you paste a key), `npm test` runs the
tests, `npm run build` embeds `public/` in `src/assets.js` (the tests fail when it's stale), `npm run deploy` deploys (needs
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`) and waits for `/api/health`.

## What a pip is

- A **voice** is a pip with nothing inside: one model, one persona.
- A **mix** is a pip with pips inside. For each message a router (one small model call) scores the pips inside, the best
  **k** speak, and the mix either **blends** their drafts in its own voice or **passes the best one up** untouched. When k
  covers every pip inside, there is no router call and they all speak.
- Mixes nest: `🦄(🎨(💭, 🦉), 🧭(🦉, 🔭))`. A pip's name is an emoji or a word, and names are ids, so a name written twice is
  **one pip shared by two parents** (🦉 above). It's a graph without cycles, not a tree, and a shared pip thinks once per
  turn; both parents get its draft. The root is your pip ("pip 🦄"); templates start you off with two halves, an org
  (👑 CEO with 💰 CFO, 🛠️ CTO, 📣 CMO and ⚖️ counsel), or senses.
- Each pip has its own colour, persona and (optionally) its own model, so one pip can mix models from one provider.

## Senses: multimodal pips

A pip's model decides what it can do, read from the provider's model list (Venice's `GET /models?type=all` says the most:
`type`, `model_spec.capabilities`, `privacy`, `uncensored`, `pricing`):

- **Sees** (a vision model, 👁️): when a message carries pictures, every pip that sees looks first and writes what it sees; that
  description goes, in place of the picture, to every pip that can't. A favourite text-only model answers about the picture
  without ever seeing it. Earlier pictures travel as what was seen.
- **Makes pictures** (an image model, 🎨): when the router picks it, the default text model writes a prompt, Venice's
  `/image/generate` (or `/images/generations` elsewhere) makes the picture, and it comes back under the reply while the
  braid writes the words around it. Video and music models show up in the picker but sit out for now.
- **Searches the web** (🌐): a switch on any pip whose model supports it (Venice `enable_web_search: "auto"`).
- The model picker shows each model's type, senses, reasoning, tools, tags (**uncensored**, **abliterated**, **heretic**),
  **privacy** (🔒 private: Venice runs it and keeps nothing; 🎭 anonymized: passed on to its maker without who you are),
  price and context.

The shape line in the studio is that notation: edit it and the dot rebuilds, keeping each pip's settings by name. The engine
is `public/pip.js` (pure, tested in `test/pip.test.js`): `normalize`, `parse`/`print`, `layout`, `encodeShare`/`decodeShare`,
and `think(tree, history, {call, onEvent})`, which runs one turn and reports every start, router decision, token and draft so the
page can light the pips up.

## Bring your own key

Venice (default), OpenRouter, OpenAI, or any OpenAI-compatible base URL. The key, base URL and default model live in the
visitor's browser (localStorage) and go with each model request as `x-llm-key` / `x-llm-base`. The Worker's `/api/chat` and
`/api/models` check their shape (https, a public hostname), pass a cleaned request straight to the provider, stream the answer
back, and never store or log the key. With no key, pip runs in demo mode: the router and the pips run for real on placeholder
words, so you can watch the mixture work. Every surface says: *Independent. Not affiliated with Venice, OpenRouter or OpenAI.*

## The page

Havre's December 2026 look (black and white, a calm messenger, an accent you can pick) on openduet's layout: your pip in the
sidebar (the dot, its chips, the shape line, an inspector for the selected pip) with your chats behind a tab, the chat beside
it. On a phone it's one view at a time with Chat / Pip / Chats tabs at the bottom. The colour on screen is your pips; Settings
can let the root pip's colour lead the buttons and your bubbles instead.

While pip thinks, the pips on every picture of it act it out: thinking pips bob and look around, chosen ones swell by their
weight, skipped ones grey out, finished ones hop. Each reply shows which pips spoke (with the router's weights) and opens
to every draft, each with what it cost.

A pip is a dot, and the shape is shown two ways (both layouts are pure, in pip.js). `rows()` is the list in the sidebar:
one row per place a pip appears, indented on rails under the pip it sits inside, with room for what it is, how many it
picks and, during a turn, the router's weight. Tap a row to edit it, drag one onto another to nest it, fold a branch
away. `glyph()` is the picture: a small tree in the manner of a game tree or a Dynkin diagram, every pip one dot drawn
once, a line to each pip it sits inside, the lines taking the weights while pip thinks. The glyph is the back of the
flip-card avatars (the dot is the front), the landing page's drawings and the link preview. `pip.moe/` is the landing
page and the chat lives at `/chat`.

An emoji-named pip can wear its emoji instead (the emoji row in the inspector): bare [Noto emoji](https://github.com/googlefonts/noto-emoji)
(Apache 2.0), still at rest and [animated](https://googlefonts.github.io/noto-emoji-animation/) (CC BY 4.0) while it works.
The Worker serves them from `/emoji/<code points>.png|webp` so the page stays same-origin and works offline once seen.

## What things cost

Every call is counted (pip, model, kind, tokens, cost): the provider's own cost when it sends one (OpenRouter), otherwise the
model's listed price (Venice's `pricing`), marked ≈. Replies carry their cost, the header the chat's, the key pill today's,
and the **Usage** tab all of it: this chat, today, overall, and by model, by pip and by chat. Settings can hide costs
everywhere except the Usage page.

Keyboard: arrows move between pips on the dot, Enter looks inside a mix, Backspace or Esc comes back out, `/` jumps to the
message box.

## Standard issue

Installable and offline (manifest, icons, a service worker written per revision that never touches `/api/`), link previews
(`og.html` -> `og.png`), share links (`?p=` carries the whole pip, validated on the way in; never keys or chats), an update pill
when a new revision is live, and a hard refresh in Settings. `node art.mjs` draws `icon.svg`, `icon-maskable.svg`,
`favicon.svg` and `og.html` from the same layout as the page; render the PNGs on hb-5 with
`node .agents/skills/standard-issue/render.mjs pip/public`, then `npm run build`.

## Pipeline

`.github/workflows/pip.yml` tests and deploys on pushes to `pip/**` on main; `ci.yml` runs `npm test --prefix pip` on PRs.
pip.moe joins once Porkbun's Cloudflare connector has made its zone active: the next deploy clears Porkbun's parking records,
attaches the domain and moves `HOME` (canonical links) to it.
