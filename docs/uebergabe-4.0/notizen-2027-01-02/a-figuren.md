# A3, last repair round of the library (source of the draft stays in tmp/a2, tools/blender)
- before/ = state before this round. work/edit1..9.py are applied edits (do not run again). Second agent goes on from there (after the pause of 02.01.).
- work/edit10.py and inline edits (02.01., second agent): goatee is painted like skin (soft), everyday moustache reaches round the corners, crop with comb grooves behind, pressWarp leaves the crown alone (no nicks), beard paint stops at the neck (facePaint[11]).
- edit11/12 + inline (figure-shape.ts): long sleeves bend only what hangs on the arm (armOnly/armShare), so the flank no longer folds over in the armpit (that was the pixel speck); throatWarp: no bib of beard on the throat of the short chin. head-fit: under a band hair stays pressed.
- edit13: casting.spec.ts has the rules of this round (stubble, groups, title, rows, waxed moustache, tape): 10 of 10.
- Full build goes to tmp/a3/built (log tmp/a3/logs/build.log).
- Last rule: no knot of hair on moon/joker without a beard (uglyOf). Casting, squads, backs and outlines redrawn after it.
- Done: commit 6c89b4a (figure_style, figure_hair, figure_faces). Final sheets tmp/a3/sheets, all opened twice. vitest 15 of 15 (logs/vitest-final.txt, exit 0). tests.sh: outlines 2 of 256 runs flagged (hawk+ calm medium, newcomer+ sly medium: slit between moustache and nose), mouths 4 of 256 (joker- effort near/medium: cut by the picture edge; newcomer- sly near, horse- joy medium: 4 and 5 px). tests.sh itself always ends with 0, read the lines.
- crop.mjs cuts a piece out of a sheet. Port takes the nine glb from tmp/a3/built and the code from tmp/a2/rt.
- Left: lone dark pixels on the referee's collar and cuffs at 4x; 123 of 38,000 pairs of old squads under 4; frame time and memory in the game not measured.

# A3, port into the game (lane A)
- Commits: c8056df loader, 54fbcd4 runtime, e47b4f0 dealing and recasting, 48f1110 head measures and phones, c18feb3 stances, a9d13ac portraits. After that: studio shows the true man under software GL, no strips or eye paint on officials, log section A2 (source: tmp/a3/a2-log.md).
- Looked at in the game (port/): day, day2, day3 (throw-in, drinking), night-rain, full-night, cage, replay, people (player file, phone match), menus (squad, tactics, transfer, studio).
- port/scene.mjs: GROUND='{"weather":"rain","atmosphere":"night","small":true}', REPLAY=1, FOCUS=3, scene "intro" = walk-on. A drink only starts for a man whose action is idle; the scene hands the bottle over by force.
- format:check fails on core/football/shootout.ts (d271f82, engine), not ours.
- Title: painted men stay, see FUER-DEN-TITEL.md. Coach licence drawing stays.
- Commits at the end: f8d5c86 studio and officials, ffd62fd log. Unit suite without keeper-duel.spec.ts (type error of the engine lane): 1940 of 1942, the two failures are in open engine work (golden hashes, keeper-v4). Config for that: tmp/a3/tsconfig.spec.json.
- Open: story character with quiff and headband (data/story-mode/people.ts:68) is drawn without the band. Real GPU and real phone not measured. Building 22 men takes 1.0 to 2.8 s instead of 0.13 to 0.39 s.
