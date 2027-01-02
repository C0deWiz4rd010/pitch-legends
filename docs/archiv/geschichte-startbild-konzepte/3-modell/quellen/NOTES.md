# Basteltisch (concept "modell"), notes
Deliver: haupt.png, nah.png, handy.png, IDEE.md. Rounds in r1, r2, r3 (r3/haupt|nah|handy.png are the renders without lettering on top).
Run: node tex.mjs, node men.mjs pose, node cut.mjs (after every change of a camera or stance), bash r.sh <out> <cam> scale=1 samples=110, node ui.mjs <cam> <render> <out>.
Round 1, faults: flags over each other, glove over the word, room too loud, empty sand, rival and signs too small.
Round 2, faults: back signs blurred away, sign of the Gymnasium behind flag and hand, tin through the Nordkai sign, shelves still loud, phone cut the keeper.
Round 3: sharper lens, signs moved, shelves darker, own camera and stance per picture, market, containers, parked cars, window to the evening.
Measured: 298 houses, 746 trees, 671 pin people, 114 cars, 174 lamps, 14 boats, about 500,000 faces; 110 samples at 1920x1080 took 202 s.
Still weak: see report. Raw .exr deleted, every one can be rendered again.

## After the judging (rounds r4 and r5)

- Judged state and its sources: `r-judged/` (go back from there).
- Town as data in `plan.py`, paper things with live letters in `desk.py` and `desk.json`, letters by `ui.mjs`.
- One picture in full: `bash final.sh "nah"` from the repo root (takes a queue slot itself). After a new camera or stance first `node men.mjs pose`, then `node cut.mjs`.
- Browser test: `r.sh <out> haupt export=1 desk=1` writes `browser/model.bin`, `model.json` and `ground.png`; then `browser/shot.mjs <out.png> 54 2048 1920 1080` (port 4353, closes its own server); then `ui.mjs haupt <that> probe-browser.png`. The three exported files are deleted after the run.
- Measured: final renders 248 s, 296 s and 151 s at 110 samples. Smallest overlay text 15.5 px (haupt), 18 px (nah), 13.5 CSS px (phone). Browser test 2,083,717 triangles, 26.7 MB, 590 calls a frame, 54 frames in 469 s in software GL.
- Not measured: speed on a real graphics card or phone, memory, contrast of the signs.
- Open: browser version too bright, flicker rim at the lighthouse and floodlights, one 404 in the page not looked into.
