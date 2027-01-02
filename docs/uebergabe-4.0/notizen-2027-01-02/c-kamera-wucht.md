# C2, part "cage"

Done: two rules, cage only, both sides alike.
1. tactical-intent.ts: in the own half the second man never goes for the ball or a pass, he stands between ball and goal (not on level easy, which does not read the game).
2. reception.ts: nobody cuts out a pass that is already past him; he has to run after it (all levels).

Cause: since C1 more changes of possession (regains 69 -> 81 a match). About half the regains of the steered side lie within 12 m of the other goal, many with nobody goal side; boards keep the ball there. Goals start there and fall from 0-4 m.

Measured (goals own : theirs, +- standard error)
| | before | after |
|---|---|---|
| solo:check, 100 matches, run / far | 4.85 / 5.31 | 3.90+-0.23 / 4.38+-0.23 |
| usual seeds, 400 / 300 matches, run / far | 4.76 / 5.07 | 3.79 / 4.20 |
| fresh seeds, 300 matches, run / far | 4.36 / 5.21 | 3.68 / 4.19 |
| patient, usual / fresh seeds | 2.93:1.65 / 3.07:1.84 | 2.73:1.49 / 2.52:1.44 |
| computer v computer, 300: goals, passes, fouls a side | 2.56, 65 %, 1.6 | 2.34, 69.5 %, 1.3 |

Tried and dropped: clearing long (low pass: fewer goals but poorer passing; lob to the freest or foremost man), the back men dropping goal side too (far 3.7-4.1, but computer v computer 1.9-2.0 goals), one rebound hunter, cushioned touch for everybody (more goals), slower loser of a tackle.

For C3: the keeper cannot take the ball off a carrier's feet. 1.5-1.7 goals a match are walked in, shots fall from 0-4 m with him about 1 m out. He should come out, smother and spread. Saved balls and balls off the end board come straight back to the shooter.

Open: margin of far under 4.5 is small in one run of 100; hard and easy cage not measured for run/far with 100; the computer still passes about 90 times a match before its own goal.
Tools: tmp/c2/cage (build.mjs, trace.ts, var.sh, qa.ts, cands.txt, near.txt).

# C2, part "camera"

Commits 91f37d6 (feet), 671a2bb (camera), docs after it. Numbers and open points: docs/IMPLEMENTATION_4_0_LOG.md, "C2. Kamera".

- broadcast-camera.ts is pure: aimCamera(scene, options) is the picture a scene asks for, BroadcastCamera follows it. camera-scene.ts fills the scene from a match. Pose = {x, z, height}; x along the attack, height = metres seen at the focus.
- A new thing that has to be seen: add a wish in aimCamera (may widen up to 1.3, a finish 1.35-1.75). It must not go into `hold`, that is man and ball.
- clear = what score, panels, map and thumb buttons leave free. A new panel at the edge belongs in there (updateCamera).
- Do not let config.camera.zoom choose the view again: the preset does, zoom is the step of the player.
- LANDING_SKID: for a limp it stays at 2 cm, presentation-pose-v3b sits right at its limit (4 of 8 other figures were over it before already).
- e2e beside other lanes: start tmp/c2/camera/server.sh (no file watching) and run with PLAYWRIGHT_PORT=4321 PLAYWRIGHT_SOFTWARE_GL=1. With the watching server pages reload in the middle of a test.
- Tools in tmp/c2/camera: probe.ts (numbers; before.mjs is the old camera, do not rebuild), shots.mjs + sheet.mjs (pictures), ui.mjs + settings.mjs (real routes), alone.mjs / alone-checks.mjs (my files or HEAD without what other lanes have open).
- Sheets: pc1-pc7, ph1, ph2, up1, zoom, final1, final2. pc2-pc5 and ph1 are from older states.

# C2, part "impact"

Numbers and open points: docs/IMPLEMENTATION_4_0_LOG.md, "C2. Wucht und Ton".

- impact.ts: kinds and steps (STEPS, m/s), impactStop, missCloseness. No engine file imports it, so it cannot move a golden hash.
- impact-watch.ts: before(match) / after(match) round arcade.step gives hits[] and nearMiss. A new kind of hit goes in there, then STEPS, SHAKE, STOP, THUDS, haptics, AMOUNT in turf-spray.
- impact-time.ts: HitStop (cooldown 1.5 s, range 12 m). match.page.ts feelBodies() sends a hit to camera, turf, ears and hands. stoodStill keeps the input buffer from ageing during a stop.
- crowd-level.ts plans the gain on the audio clock, crowd-mood.ts is the pressure of the match.
- Shoulder thresholds were 5.5/8 first: 29 stops a match for somebody who always runs alone. Now 7/9.
- Dust stays behind the hit, never on the ball. A shoulder raises none: it hung in the air between the two.
- Tools in tmp/c2/impact: measure.mjs (stops), sounds.mjs (loudness), films.sh + film.mjs (strips), alone.mjs, alone-checks.mjs, server.sh (port 4322, not watching).
- Next: keeper duel of lane E as a hit kind, somebody has to listen to it on real speakers.
- Done and committed after the pause of 02.01.: 64f4854 (code), a3f2acd (log), 3acf174 (e2e of free training). e2e 39 of 39.
- pinned-checks.mjs <mine|plain> <check...> reads every source file from one commit. Use it instead of alone-checks.mjs: that one once mixed an engine file lane E opened in the middle of the run and showed red checks that were not real. pinspec/ does the same for specs without TestBed.
- data-match-state is published once a second. An e2e test must not look for something shorter than that.

# C2, part "acceptance"

Commits: the fix of cage replay, half, replay keys and drill start; the two test fixes after it; docs last. Numbers: docs/IMPLEMENTATION_4_0_LOG.md, "C2. Käfig und Abnahme".

- PressGate.hold(i) blocks one button until it is released, close() all that are held. After a replay only hold(0): close() swallowed sprint and zoom held at that moment.
- match.half tells the half, never match.phase (replay, stoppage and pause overwrite it). matchView().half has it.
- Tools in tmp/c2/accept: pin.mjs <command> runs anything of node on one commit (PIN, MINE) and stays right while other lanes commit; server.sh [stop] (port 4331); matches/lessons/modes/interrupt.mjs <device> <de|en> ...; run.sh <parallel> <jobfile>; sheet.mjs; final.sh (all checks, log in checks/final.log).
- window.ng is missing in production builds: an e2e test reads data-match-state instead.
- For lane A: e2e/player-builder.spec.ts waits for 'Gesichtsform' and for data:image/png, portraits are WebP since a9d13ac.

# C2, part "three reviews"

Commits: dbb3539 (engine), 92e957e (kits), af66c92 and c6e2cc1 (pad), 246c17d (camera), 6702743 (settings), cc12d5c (match page). Numbers: log, "C2. Nacharbeit nach drei Prüfungen"; list: U1_BEFUNDE.md.

- replay-camera.ts asks for the goal (`end`), never for the half the ball is in. triggerGoal(goalEnd(frames)) tells the renderer: the ball on the screen lags behind when ticks run without drawing.
- uncover() moves the picture, coveredCorners() says where things lie. A new thing in a corner goes into coveredCorners().
- aimLead and WIDER / FOR_A_PASS decide how many passes are seen. camera-match.spec.ts holds the limits; probe: `node tmp/c2/fix/cam/build.mjs new`, then `node new.mjs options|cover|replays|taker N [json]`; `motion.ts` is the older probe (matches, lessons) on the same fake renderer, build-ref.mjs with REF and ENTRY.
- GamepadMenuService: 400 ms quiet after play stops, only on the same path. `[data-stay]` holds a page that B must not leave.
- Tools in tmp/c2/fix: ut.sh, check.sh, e2e.sh (HEAD plus mine.txt), server.sh [stop] (port 4335), web/ and webp/ (scripts of the reviewers on that port).
- Open: cause of the cage lead (C4), name tag over another man, cover rule in the cage not measured again, nobody has felt the faster camera on a real graphics card.
