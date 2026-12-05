# quc tour

The HyperFrames composition behind the tour film, playing live at https://quc.lol/tour/ in `<hyperframes-player>`
(player and runtime from jsdelivr, pinned to 0.10.15). The source project is `~/work/quc-film` on hb-5 (edit it there or
in the HyperFrames desktop app, then copy `index.html`, `compositions/` and `assets/` into `film/` and add the runtime
`<script>` back to the top of `film/index.html`). The rendered MP4 is teahubxyz/media `films/quc/quc-tour.mp4`.
`node assets/build.mjs` embeds this folder in `src/assets.js` like the rest of standard issue.
