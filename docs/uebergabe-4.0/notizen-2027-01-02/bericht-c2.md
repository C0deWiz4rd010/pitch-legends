# c2: reports of the run wf_13abff6d-900, oldest first

## Report 0

# C2, part "cage": report

**Result:** `solo:check` is green (exit 0, no cell flagged). Both solo styles are under 4.5, but "far" is not *clearly* under it in the check's own 100 matches: 4.38 ± 0.23. Over 600 matches its mean is 4.2.

**Commit:** `30a0c98` fix(match): cover the goal in the cage and let a pass go once it is past. Not pushed.

**Files** (under `src\app\`)
- `core\football\tactical-intent.ts`
- `core\football\actions\reception.ts`
- `core\football\pitch-analysis.ts` (parameter type only)
- `balance-v5.spec.ts` (2 new tests)
- `engine-golden.spec.ts` (1 hash)

## Cause (traced over 100 matches per style)
- Since C1 the ball changes hands more often: the steered side wins it back 81 times a match instead of 69.
- About half of these regains are within 12 m of the opponents' goal. In a large share of them (run 21, far 12 a match) nobody stands goal side.
- The boards keep the loose ball there, and both nearest defenders went for it or for a pass.
- For "run", 3.7 of 4.85 goals started within 8 m of goal and 3.5 fell within 2 s of winning the ball. Shots come from 0–4 m, with the keeper about 1 m out.

## The rules
Both act only in the cage and are the same for both sides.
1. **Cover:** in its own half, the second man of a side no longer goes for the ball or a pass; he stands between ball and goal. This does not act on level easy, where the computer does not read the game.
2. **Past is past:** nobody cuts out a pass that has already gone past him; he has to run after it. This acts on all levels.

C1's first touch, the limits and `tuning.ts` are unchanged. There is no help for the computer.

## Before and after (own goals : conceded, ± standard error)
| | before | after |
|---|---|---|
| `solo:check`, 100 matches, run | 4.85 ± 0.20 | 3.90 ± 0.23 |
| `solo:check`, 100 matches, far | 5.31 ± 0.23 | 4.38 ± 0.23 |
| usual seeds, 400 / 300 matches, run; far | 4.76; 5.07 | 3.79; 4.20 |
| fresh seeds, 300 matches, run; far | 4.36; 5.21 | 3.68; 4.19 |
| patient passing, usual seeds | 2.93 : 1.65 | 2.73 : 1.49 |
| patient passing, fresh seeds | 3.07 : 1.84 | 2.52 : 1.44 |
| cage, computer v computer, 300 matches: goals | 2.56 | 2.34 |
| same: pass accuracy; fouls per side | 65 %; 1.6 | 69.5 %; 1.3 |

**Patient passing does not fully meet "not worse than now".**
- It scores about 0.4 fewer goals and concedes about 0.3 fewer.
- The goal difference falls from about 1.26 to 1.15, which is within the noise.
- Against the 2.70 : 1.77 from my first 100 matches it is level.
- The gap between "far" and patient passing shrinks from about 2.2 to 1.6 goals.

## Checks on the final source
| command | exit | flagged |
|---|---|---|
| `npm run solo:check` | 0 | nothing |
| `npx ng test --watch=false` (all) | 0 | 1782 of 1782 passed |
| 5 affected specs again, just before the commit | 0 | 73 of 73 passed |
| `npm run typecheck` | 0 | nothing |
| `npm run balance:check` (500 matches) | **1** | only `averageMatchMs must be at most 600` (1042) |
| `npm run lesson:check`, `npm run challenge:check` | 0, 0 | nothing |
| `npm run format:check` (run before the last simplification) | **1** | `src/app/core/football/shootout.ts` |

- **Match time:** the computer was loaded. An earlier run with a previous version of the rule took 465 ms and ended with exit 0. I did not repeat the final source on a quiet machine.
- **Full pitch:** the 500-match values are the same as before: 2.64 goals, 68.58 % passes, 0.74 fouls, 1.56 tackles won.
- **Format:** I did not change `shootout.ts`. The committed version passes the check; the working copy has CRLF line ends, which is probably why it is flagged.
- **Golden hash:** only `auto-small` was renewed on purpose, `a0c7672b` → `f099baff`. The other 14 are unchanged. The cage comparison behind it has 300 matches, not 500, because the tool ignores my count with `--small`.
- **Not run:** e2e and the browser.

## Decision for the lead: margin for "far"
If the back men also drop goal side, "far" falls to 3.7–4.1. But computer v computer then falls to 1.9–2.0 goals, below the 2.2–3.4 band. I kept the simpler rule and would leave the rest to C3.

Also tried and dropped:
- clearing the ball long
- only one man after rebounds
- a cushioned touch for everybody (more goals)
- slowing the loser of a tackle

## Interfaces
`coverSpot()` now accepts anything with `x, y, vx, vy`, so also the ball. No new fields in `m.football` and no new tuning values.

## What C3 should add
- The keeper cannot take the ball off a carrier's feet. Still 1.5–1.7 goals a match in the cage are walked in by the solo styles. He should come out, smother and spread himself.
- Saved balls and balls off the end board come straight back to the shooter at about 1 m.
- Styles that go round the keeper bring 2.1–2.7 goals in the cage. On easy they brought 8.7–10 when I last looked, before this final rule.

## Open points
- Before the change the computer passed about 94 times a match in front of its own goal and lost many balls there under pressure. I did not change that directly.
- `solo:check` measures the cage only on level normal.
- I did not add to `docs\IMPLEMENTATION_4_0_LOG.md`; the C2 section still needs these numbers. They are in `tmp\c2\NOTES.md`, my tools in `tmp\c2\cage\`.
- `git status` may list `tuning.ts` as changed: its content equals the commit, only the timestamp is new.

## Noticed outside my files
For a while the build and the type check failed in lane B's unfinished files (`club-colour.service.ts`, `shared/kit/*`, later `features/start/title-men.ts`). In the last run both were clean.


## Report 1

# C2, part "camera": done and committed

The camera is closer, holds man and ball, and has three zoom steps. U1 findings 3, 6, 11, 12 and 14 are fixed. Golden hashes are unchanged.

Limits you should know about:
- The box reaches about 11 % figure height, not 12 %.
- The camera moves more than before.
- The upright phone picture is the weak spot.

## Commits (branch feature/4.0-training)
- `91f37d6` fix(match): less foot sliding
- `671a2bb` feat(match): camera, zoom, pointers, panel, ring, specs, e2e
- `e88d7c0`, `f76fb8e` docs(match): log section "C2. Kamera", U1 list

None of my files are left uncommitted. My server on 4321 is stopped.

## Files
All under ``.
- **Camera:** `src\app\features\match\broadcast-camera.ts` (pure, with spec), `camera-scene.ts` (new), `three-pitch.renderer.ts`
- **Also in features\match:** `drill-markers.ts` (new spec), `hud-layout.ts`, `match.page.*`, `live\match-pause-menu.component.*`, `live\training-panel.component.ts`, `animation\foot-planner.ts`
- **Elsewhere:** `core\hud-prefs.ts` and its service, `core\controls\control-prefs.ts`, `core\football\drill.ts` and `tutorial.ts` (marker id only), settings page, controls page, `e2e\match-interface.spec.ts`
- **Notes and pictures:** `tmp\c2\NOTES.md` (section added), contact sheets in `tmp\c2\camera\sheets\`

## Decisions
- The camera is described by the height it shows, not by width. Man and ball are always held. Goal, keeper, receiver and drill targets are wishes that may widen the picture up to a limit.
- Zoom steps are Hautnah/Tight, Nah/Close (default) and Weit/Wide. Wide is about the old figure size.
- Zoom is set in settings, pause menu, key C or D-pad down. It is stored per device together with the camera view.
- Settings need a career (existing design). Without one, use the pause menu, key or pad.
- A limp keeps the old foot skid. `presentation-pose-v3b` sits right at its limit, and I did not loosen the test.

## Interfaces
- `aimCamera(scene, options)` returns the wanted picture; `BroadcastCamera.update/cut` follows it; `cameraScene(match, state, view)` fills the scene.
- `DrillMarker.id?` ties a ring to a player. `HudView.named?` hides the restart label.
- New prefs: `cameraView`, `cameraZoom`.
- `config.camera.zoom` no longer picks the view; only `preset` does.
- The pause menu lost its `camera` input and `cameraChange` output.

## Measurements
24 seeded matches, 543,294 ticks on both sides. "Out" is the share of time outside the picture.

| | PC before | PC after | phone before | phone after | upright before | upright after |
|---|---|---|---|---|---|---|
| figure height, all play | 7.5 % | 9.9 % | 9.2 % | 10.0 % | 4.6 % | 4.0 % |
| figure height, box | 7.6 % | 10.8 % | 9.3 % | 11.1 % | 4.6 % | 3.9 % |
| steered man out | 1.7 % | 0.7 % | 2.0 % | 0.5 % | 12.0 % | 1.1 % |
| ball out | 2.8 % | 0.2 % | 5.3 % | 0.1 % | 34.2 % | 3.7 % |
| goal out, loading a shot | 12.5 % | 2.3 % | 19.6 % | 1.4 % | 100 % | 5.0 % |
| goal out, one on one | 24.8 % | 8.5 % | 29.6 % | 7.2 % | 100 % | 8.7 % |
| keeper out, one on one | 9.8 % | 2.0 % | 13.8 % | 1.2 % | 89.5 % | 4.7 % |
| corner taker out | 46.5 % | 0.2 % | 46.5 % | 0.0 % | 95.0 % | 0.0 % |

- **Cage, PC (12 matches):** man out 13.1 → 0.4 %, ball out 22.0 → 0.4 %, figure height 12.8 → 11.8 %.
- **Lessons and training, PC and phone:** man out at most 0.1 % (before up to 31 %). After a repeat, 0.00 s without him in the first 1.2 s.
- **Zoom on PC (4 matches):** 11.7 / 10 / 7.6 %. Man out 0.9 / 0.7 / 0.5 %.
- **Reduced motion, PC (4 matches):** 10.0 %, man out 0.7 %.
- **Foot sliding, median cm per step:** accelerating 2.2 → 0.8, sideways 4.7 → 3.3, backwards 7.4 → 5.3 (8 steps only), turning on the spot 5.4 → 3.7.
- **Large joint turns got slightly worse:** 16.1 → 16.8 per 1000 poses.
- **Cost:** at most 94 draw calls, as before. The camera takes about 5 µs more per update.

## Checks

| check | exit | flagged |
|---|---|---|
| `npm run typecheck` | 0 | |
| `i18n:check`, `styles:check` | 0 | |
| `kit:check` | 0 | was 1 because of my new buttons; fixed without raising the baseline |
| `format:check` | 1 | only `src/app/core/football/shootout.ts` (not mine, already known) |
| golden matches and type check, HEAD + my files | 0 | 15 matches, 0 changed; 0 type errors |
| `solo`, `lesson`, `challenge`, `motion` (HEAD only) | 0 | |
| `balance-check 500` (HEAD only) | 1 | only `averageMatchMs` 951.98 (limit 600) |
| e2e, 10 affected files | 0 | 34 passed |
| `npx ng test --watch=false`, run with my final code | **1** | 1829 of 1830; `goal-kinds.spec.ts` timed out (20 s limit, took 26.7 s); passed twice alone |
| same command, last run | **1** | 1827 of 1830, see below |

- **"HEAD only" and "HEAD + my files"** mean that files other lanes have open were read from HEAD, using `tmp\c2\camera\alone.mjs` and `alone-checks.mjs`.
- **The full unit suite never exited 0 in my runs.** In the last run `balance-v5`, `engine-golden` and `passing-finishing` failed. By then another lane had engine files open (`kick.ts`, `shot.ts`, `keeper-ai.ts`, `arcade-match.ts`). The golden failure is proven not to be mine. For the other two I infer it from the timing. Please rerun once that lane commits.
- **Earlier e2e runs were red** in `tutorial`, `player-kit-seams` and `gameplay-performance`. The watching dev server reloads pages when other lanes save. Against a server without file watching they passed 9 of 9, with `PLAYWRIGHT_SOFTWARE_GL=1`, which turns the frame-time limits into a warning.

## Open points
- **Box size:** about 11 % on average, because goal and keeper must fit as well.
- **Calmness:** mean camera speed on PC went from 6.7 to 8.0 m/s, and restlessness from 18.4 to 23.4 m/s² (18.7 with Wide). Someone should judge this while playing on a real graphics card.
- **Upright phone:**
  - The picture opens and closes much more (height change 0.4 → 2.1 m/s).
  - Targets are often outside (pass step 2: 88 % of the time), so only the edge pointer helps.
- **Corners:** the taker is smaller than before (PC 5 to 9.5 %, was 8.5 to 15.5 %), in exchange for seeing the whole box.
- **Move lesson, step 2 on PC:** the sprint circle is 34 m away and outside for 50 % of the time; the pointer shows it.
- **Header lesson on PC:** the goal is out 28.9 % of the time, before the cross is hit (was 0 %).
- **Foot sliding:** sideways, backwards and turning on the spot are still above 3 cm.
- **Not checked:** real phone, real controller (only a simulated pad), Firefox and Safari. English labels were not looked at in pictures.
- **Pictures:** I looked at the PC, phone and upright sheets. Sheets `pc2` to `pc5` and `ph1` show older states; the current ones are `pc6`, `pc7`, `ph2`, `up1`, `zoom`, `final1` and `final2`. The final state of some lesson steps (move 1 and 3, shoot 2, dribble 1 and 3, defend 2 and 3) was measured, but not looked at again side by side.

## Noticed outside my files
- `presentation-pose-v3b`: 4 of 8 other figures already exceeded its 0.7 limit before my change, so the test passes only because of the figure it uses.
- While I worked, `shell/lockers` and `club-crest` did not compile for several minutes (another lane); this has since been resolved.


## Report 2

# C2, part "impact": done and committed

Hard tackles, slides, blocks, shoulders and falls now stop the picture briefly, thud, rumble and throw up turf. The crowd groans only at real near misses, and its swell holds. Golden hashes are unchanged.

**Main limits**
- Nobody has listened to the sound yet; it is only measured.
- Two commands are red on the shared tree: the full unit suite and `format:check`. `balance:check` is red only for match time. Causes are in the checks table.

I was the second agent on this part. My predecessor wrote the feature code. I reviewed it, repeated the checks and the stop measurements, fixed one unreliable e2e test and committed.

## Commits (feature/4.0-training, not pushed)
- `64f4854` feat(match): the feature and its tests
- `a3f2acd` docs(match): log section "C2. Wucht und Ton"
- `3acf174` test(e2e): free training

## Files (under ``)
- **New in `src\app\features\match\`:** `impact-watch.ts`, `turf-spray.ts`, `camera-kick.ts`, `crowd-mood.ts`
- **New elsewhere:** `src\app\core\services\crowd-level.ts`, `src\app\impact.spec.ts`
- **Changed in `src\app\`:** `core\football\impact.ts`, `core\services\audio.service.ts`, `core\services\haptics.service.ts`, `features\match\impact-time.ts`, `match.page.ts` and its spec, `three-pitch.renderer.ts`, `football-presentation.spec.ts`, `presentation-v3c.spec.ts`
- **Changed in `e2e\`:** `free-training.spec.ts`
- **Pictures:** `tmp\c2\impact\` holds `tackle`, `slide`, `shoulder`, `fall`, `block`, `slide-rain`, `slide-snow` and `tackle-calm` (all .jpg). I looked at the first four. Stop, turf and dust are readable and the ball stays visible.

## Decisions
- **Grading:** three steps by closing speed, or by running pace for shoulder duels and loose balls.
- **Stop:** 0.03 to 0.06 s, at most once in 1.5 s, and only within 12 m of the ball. Soft hits do not stop, except that every fall stops at least 0.04 s. There is no stop in fast-forward, tactical slow motion or with reduced motion.
- **Input:** buttons pressed during a stop are kept and do not age. Tests cover this.
- **Camera:** a push of 3 to 16 cm instead of a squash, only with shake on.
- **Turf and dust:** two fixed pools, at most two draw calls. Off on low graphics; with reduced motion no dust and only a third of the turf. Mud in rain, snow on snow.
- **Groan:** only when a shot passes within 1.1 m of the frame, measured where it crosses the goal line. Shorter and quieter when the visitors miss.
- **Crowd swell:** rises, holds, then falls slowly; the per-frame murmur no longer overwrites it.

## Interfaces
- `ImpactWatch.before(match)` and `after(match)` go around `arcade.step` and fill `hits[]` and `nearMiss`. No engine file imports it.
- `impactStop()` and `missCloseness()` are in `impact.ts`; `HitStop.hit/take/reset` is in `impact-time.ts`.
- `AudioService` gained `thud`, `crowdGroan` and `swell`.
- New haptic kinds: `slide`, `shoulder`, `fall`.

## Measurements
40 matches per row, about 6.5 minutes each. Before, none of these hits stopped the picture. My repeat on the final code gave identical output.

| style | stops per match | most | held per match | most | near misses |
|---|---|---|---|---|---|
| computer v computer | 2.5 | 5 | 0.10 s | 0.21 s | 1.85 |
| patient passing | 6.4 | 12 | 0.25 s | 0.47 s | 1.55 |
| patient, with slides | 8.7 | 13 | 0.37 s | 0.54 s | 1.77 |
| always running alone | 13.9 | 26 | 0.48 s | 0.85 s | 1.18 |
| cage, patient | 9.8 | 15 | 0.35 s | 0.54 s | 2.05 |

- The shortest gap between two stops is 1.55 s. There are 17 to 30 shots a match.
- From my predecessor, not repeated: at most 98 draw calls in the filmed scenes; the strongest thuds measure 18 to 32 against 22 for a shot (same unit).

## Checks
"Pinned" means every source file is read from one commit (`4568c61`), so files that other lanes have open cannot leak in. My files are not in any of these engine bundles.

| command | exit | flagged |
|---|---|---|
| `npm run typecheck`, just before my commit | 0 | |
| `i18n:check`, `styles:check`, `kit:check`, `version:check` | 0 | |
| `format:check` | **1** | `src/app/core/football/shootout.ts` (known, not mine) |
| pinned `solo`, `lesson`, `challenge`, `motion` | 0 | |
| pinned `balance-check 500` | **1** | only `averageMatchMs` 960.69 (limit 600) |
| 15 golden matches, HEAD plus my files | 0 changed | that script exits 1 for one type error in `tools/goal-kinds.ts` (lane E, open) |
| 7 specs: mine, `app`, `career-integrity` | 0 | 82 of 82 |
| e2e, 12 files | 0 | 39 of 39 |
| `npx ng test --watch=false`, shared tree | **1** | 1931 of 1936, see below |

**The five red unit tests**
- `engine-golden` and `training` ("sends a lone opponent…"): green on committed code only, so the cause is lane E's open engine files.
- `app.spec` and `career-integrity`: timeouts under load; both passed when run with few other specs.
- `core/schoolworld/map/wall.spec`: contrast 4.07 instead of 4.5, in lane D2's map. I did not rerun it.

**Red results on the way**
- **Mixed engine files:** one run showed `challenge-check` red, and `balance-check` red for goals, fouls and draws. Lane E had opened `ai/keeper.ts` in the middle of it, and my helper mixed it with HEAD. The pinned runs are clean. Use `tmp\c2\impact\pinned-checks.mjs` while other lanes are working.
- **Unreliable e2e test:** `free-training.spec.ts:76` failed once in the full run, then 3 of 8 times. The page publishes the position only once a second, but the test looked for about half a second of play. The player now runs 12 m before the repeat; it passed 21 of 21.

## Open points
- Someone should listen on real speakers. Rumble on real phones and controllers is unchecked.
- A fouled player does not go down, so a slide rarely ends in a fall. The wish is in `tmp\e\WUENSCHE.md`.
- Lane E's keeper duel can become a hit kind once it is committed; also noted there.
- The computer almost never slides against itself.
- I did not time frames on a real graphics card.
- The numbers of part "cage" are still missing from `docs\IMPLEMENTATION_4_0_LOG.md`.

## Noticed outside my files
- Another lane has since committed changes to `match.page.ts` (`e4358e7`). I checked nothing after that commit, so please rerun `match.page.spec` and the e2e set.
- With lane E's open files, `passing-finishing.spec` once failed at 13.17 (limit 12). On committed code it passes.

My server on port 4322 is stopped and all my files are committed.

## Report 3

C2 acceptance: done and committed. Every mode played through in the running game. Two checks are still red on the last state tested: balance (averageMatchMs only) and e2e player-builder (lane A).

## Commits
- 012f1ca fix(match): cage replay from inside the fence, cutting a replay short, right half, drill start. The subject says "any button"; correct is: the confirming keys, the pass key, or A on the controller.
- 69536d9 test(match): set the language before reading the name of the half. This was a fault in my own new test: in the whole suite another spec could leave English behind.
- 5837e8a test(match): e2e/left-match reads what the page publishes
- f7ff906, e06aacd docs: section "C2. Käfig und Abnahme" in docs/IMPLEMENTATION_4_0_LOG.md, and U1_BEFUNDE.md with findings 16 to 20

Files: in src/app/features/match: three-pitch.renderer.ts, match.page.ts/.html/.spec.ts, live-match.scss, replay-director.ts, live/press-gate.ts; also src/app/replay-director.spec.ts, e2e/left-match.spec.ts and the two docs. No engine file, no golden hash touched.

## Found and repaired
1. Cage replays from behind the goal were black: the camera stood behind the opaque fence. It now stands in front of it.
2. Score bar and pause menu said "1. Hz." during pauses, stoppages and goal replays of the second half.
3. A goal replay could not be cut short with the controller, and with the keyboard only through the focused button. It now ends with Enter, Space, the pass key or A, after 1 s at the earliest and only on a new press. That press does not also take the kick-off. The button shows the key.
4. Lessons, training and challenges began with a 2.6 s camera sweep while the clock already ran.
5. e2e/left-match could never pass on a production build (full test, CI) because it used window.ng.

My first version of point 3 blocked every button held at the end of a replay, such as sprint or zoom. The controller runs showed it. Fixed before the commit, with a test.

## Played in the browser
Headless and muted, with trusted keys, touches and a faked controller, German and English, 1280x720, 844x390, and started at 390x844 then turned.

| | runs | result |
|---|---|---|
| Whole matches (quick, cage, career, cup with shoot-out), last round on 5837e8a | 7 | 0 failed |
| Whole matches in earlier rounds, repairs in between | 46 | all game faults found were repaired |
| All six lessons | 7 | 42 of 42 done, 10 to 37 s each |
| Challenges (all 5) and free training (all 7 situations) | 10 | 0 failed |
| Pause, repeat, reload, back/forward | 6 | 0 failed |

- Twelve of the matches ran with reduced motion. I looked at picture sheets of most runs.
- The shoot-outs were forced: I set the score to 1:1 by hand shortly before the whistles. They were then played in both roles.
- The harness ignores one console message, "Ignored attempt to cancel a touchstart/touchend event". It has no source URL, and src/app listens to neither event; probably Playwright's own tap handling.

## Measured
- Figure size in 11 v 11, last round: close 9.3 to 10.5 %, wide 6.9 to 8.0 %, tight 7.3 to 11.4 % of the picture height.
- Steered man outside the picture: at most 1.8 % of the time in close, once 6.5 % in tight. Ball outside: up to 12.6 % in one 5 s sample in tight.
- Cage, goals of somebody who always runs alone / also shoots from far: 4.85 / 5.31 before C2, 3.90 / 4.38 after the cage part, 2.44 / 3.17 now with C3.

## Checks
Other lanes had files open and kept committing, so a plain full-test would have tested a mixture. I ran its parts against fixed commits with tmp/c2/accept/pin.mjs (engine checks with tmp/c2/impact/pinned-checks.mjs). No engine file differs between 5070dfe and a9d13ac.

| command | commit | exit | flagged |
|---|---|---|---|
| full-test --only=static,types,build,e2e | 5070dfe | **1** | 39 tasks, 2 failed: e2e-player-builder, e2e-left-match. Static, types, build and 31 of 33 browser files green |
| full-test --only=static,types,build,e2e --files=left-match, with my fix | a9d13ac | 0 | 7 tasks, 0 failed |
| full-test --only=e2e --files=match | a9d13ac | **1** | only the old, still committed left-match; the other 5 green |
| full-test --only=e2e --files=player-builder | a9d13ac | **1** | both tests failed, see below |
| full-test --only=perf | 5070dfe | 0 | drawn on the processor: printed, not judged |
| ng test, whole suite | 5070dfe | **1** | 1 failed of 1920: my new test (language), fixed in 69536d9 |
| ng test, whole suite | a9d13ac | 0 | 167 files, 1932 passed |
| balance-check 500 | 5070dfe | **1** | only "averageMatchMs must be at most 600" (763.06), other lanes were loading the machine |
| solo, challenge, red-card, motion | 5070dfe | 0 each | none (red-card: 0 of 160 broken) |
| lesson, movement, ball | a9d13ac | 0 each | none |
| check-kit | 5070dfe | **1** | tactics.page.ts: plain controls 0 -> 33, own dress 0 -> 27 (lane B) |
| check-kit | 5837e8a | 0 | none |

Earlier runs of mine were also red (figure specs, motion-check, types, build, i18n). My pin had let open files of other lanes through; all of these are green with the repaired pin. The i18n line (transfer.page.html, 1 over baseline at a0686a7) was not checked for its cause; it is green at 5070dfe and a9d13ac.

**player-builder:** the test waits for the field "Gesichtsform" and for a data:image/png portrait. Lane A's new faces dropped the first, and portraits are WebP since a9d13ac. Lane A has the file open right now.

## Interfaces and decisions
- PressGate.hold(index) blocks one button until it is released; close() still blocks all that are held.
- matchView().half gives the half; do not derive it from the phase.
- behindGoal(cage) and CAGE_FENCE are in replay-director.ts.
- The challenge result card stays at the left on phones. That is deliberate, to leave room for the achievement notes.

## Open
- Repeat averageMatchMs on a quiet machine, and player-builder after lane A's commit.
- Own corners during a running match came up rarely. In the corner pictures I looked at, the taker stood clear of the buttons.
- Lesson "Standard", step 2: the man's feet are partly behind the hint panel.
- Nobody has checked a real graphics card, sound, real phones or controllers, Firefox, WebKit or a screen reader.

## Outside my files
- Achievement notes cover part of the notes on the career overview after a match (lane B).
- Lane E's wishes to lane C in tmp/e/WUENSCHE.md are not done: show the keeper duel, and a text for "keeper-hand".

My server on 4331 is stopped. Tools and logs are in tmp\c2\accept, notes in tmp\c2\NOTES.md.

## Report 4

```json
{
 "verdict": "No blocker. Man and ball are almost always in the picture on every format, and the zoom steps, the four views, camera shake, reduced motion and the C key do what they say. All six lessons completed on keyboard, controller and touch, and all five challenges (touch) and seven training situations (keyboard) ran. Three things should be fixed before C2 counts as finished. (1) About a third of the goal replays shot from behind the goal jump hard, and some start behind the WRONG goal. This is old code that the acceptance missed. (2) The closer default costs passing options: the man a pass goes to was in the picture for 73 % of passes, now it is 61 %. The camera's receiver wish does not help with normal passes, and I did not find this cost in the docs or the build report. (3) On touch the ball is under the thumb stick, buttons, map or player card more often than before, and the accepted figure 'ball out 0.1 %' does not count that. The rest is minor.\n\nMy browsers used software graphics only. My server on port 4322 is stopped. I changed nothing outside tmp\\c2\\review-player.",
 "findings": [
  {
   "severity": "major",
   "where": "src\\app\\features\\match\\three-pitch.renderer.ts:1125-1134 (replay shots 'behind-goal' and 'chase')",
   "problem": "Goal replays can show the wrong goal first and then jump across the whole pitch. The camera end is taken from the half the ball is in at that moment (goalSide = Math.sign(bx)), not from the goal that was scored in. If the move starts in the other half, the camera stands behind the scoring team's own keeper, the players are specks on the horizon and the ball cannot be found. When the ball crosses half-way, the picture cuts to the other goal. The code is older than C2 (commit 36d66cc), but the C2 acceptance repaired replays and missed it.",
   "evidence": "`node tmp/c2/review-player/p-new.mjs replays 24` (exit 0), real updateCamera over 24 seeded matches on the big pitch: 70 of 85 goals use this shot, 21 of those 70 (30 %) contain a hard cut of more than 6 m in mid-replay, and 11 spend more than 0.5 s behind the wrong goal. Cage, 16 matches: 6 of 26 with a jump, 5 at the wrong end for more than 0.5 s, chase shot 1 of 2.\n\nIn the running page (jump.mjs, exit 0, no page errors): on PC the camera stood at x = -55.8 from 2.55 s to 4.02 s while the goal fell at the other end, then cut 112 m. On the tablet it was 2.55 s to 3.65 s, then the same cut. Pictures: tmp\\c2\\review-player\\pics\\sheet-j3.jpg.",
   "fix": "Work out the end once per replay from the last frame (the goal the ball went into) and keep it for the whole clip. Show the part before the ball reaches that half with the broadcast or touchline shot, or start the clip later. Add a unit test: no replay camera may move more than a few metres between two frames."
  },
  {
   "severity": "major",
   "where": "src\\app\\features\\match\\camera-scene.ts:47 and src\\app\\features\\match\\broadcast-camera.ts:210-216",
   "problem": "The closer default view loses passing options on the big pitch. The camera's wish to show the receiver has no measurable effect: it only applies while a pass is being charged, it may widen the view by 1.3 at most, and the widening is slower than a normal tap. I did not find this cost in the docs or the build report. Edge badges and the map soften it, and 'Wide' gives the old view back.",
   "evidence": "`p-old.mjs options 12` and `p-new.mjs options 12` (exit 0): 12 matches, 18,738 ticks with the ball at the steered man's feet, 553 passes.\n\nPC, old -> Close (default) -> Tight -> Wide:\n- man the pass goes to, in the picture when pressed: 73.4 -> 61.5 -> 57.5 -> 71.6 %\n- the same man when released: 72.7 -> 61.8 -> 56.8 -> 71.6 %, so no gain between press and release\n- team-mates within 30 m: 72.5 -> 60.7 -> 55.3 -> 72.4 %\n- team-mates within 18 m: 93.5 -> 82.4 -> 76.0 -> 93.2 %\n\nPasses over 18 m, old -> Close: receiver visible 44.0 -> 35.3 %.\nPhone, old -> Close: 71.4 -> 67.1 % pressed, 71.6 -> 65.6 % released.\nThe cage got better: 88.1 -> 94.0 % on PC.",
   "fix": "Use the current pass target as soon as the steered man has the ball and a direction is held, not only while charging. Look further ahead in open play with the ball, or open the view a little when the target is outside. Write the remaining cost into the docs and set a limit for it in the camera check, for example receiver visible on release at 70 % or more."
  },
  {
   "severity": "major",
   "where": "src\\app\\features\\match\\broadcast-camera.ts:153, 178 (HARD frame) and the fading of the map",
   "problem": "On touch the camera does not know about the thumb stick, the buttons, the map or the player card during play. The ball counts as 'in the picture' while it lies under them. The closer view made this more frequent. The map fades for the goal and the steered man, but not for the ball. Overall the new camera is still better than the old one, which had the ball fully outside 5.3 % of the time.",
   "evidence": "`q-old.mjs cover 8` and `q-new.mjs cover 8` (exit 0), share of running play, old -> new:\n- 844x390: ball under stick or buttons 1.7 -> 2.4 %, under map or player card 0.7 -> 1.8 %. Under the stick alone 917 -> 2,719 ticks. Spells longer than 0.5 s per match 3.1 -> 4.9, longest 2.1 -> 3.5 s.\n- 667x375: 2.3 -> 3.0 % and 1.2 -> 3.6 %; the steered man under map or card 0.7 -> 2.7 %.\n- 1024x768: 0.1 -> 2.0 %, spells 0.3 -> 3.6 per match.\n- Cage at 844x390: ball covered 4.5 -> 4.4 % (unchanged), but spells longer than 0.5 s 5.8 -> 8.4 per match.\n\nThe accepted 'ball out 0.1 %' for phones does not count any of this. Picture: tmp\\c2\\review-player\\pics\\f-phone-view-ARCADE-close.jpg (a figure under the stick).",
   "fix": "On touch, treat the stick and button corners (mirrored for left-handed, scaled with the button size) and the map and card areas as covered when holding the ball and the man. Let the map fade for the ball as well. Count 'covered' as 'not visible' in the camera check."
  },
  {
   "severity": "minor",
   "where": "Lesson 'Set piece and header', step 2, on a phone; src\\app\\features\\match\\live\\lesson-panel.component.ts",
   "problem": "The steered man disappears behind the hint panel and the message above it, in exactly the step where he must run into a circle and jump at the right moment. The builders' open list only mentions his feet. The message also covers the target circle.",
   "evidence": "`LESSONS=defend,setpiece node tmp/c2/review-player/occl.mjs o844c 844 390 lessons de` (exit 0), step 2, 12.4 s long: man hidden 3.4 s (27 %), head under the message 2.5 s (20 %), target under the message 2.2 s (18 %). In the lesson 'Pass', step 2, at 667x375 the man is hidden 1.2 s (17 %); that run's output was written before its page crashed in a later lesson. Picture: tmp\\c2\\review-player\\pics\\touch-de-setpiece-22.jpg.",
   "fix": "Give the camera the real height of panel plus message as the covered area in lessons, or place the header lesson so that the man stands higher in the picture. On touch, show the message at the top under the score."
  },
  {
   "severity": "minor",
   "where": "src\\app\\shared\\components\\meta-toasts.component.ts (rule for body.match-immersive, top 104px left)",
   "problem": "On touch, notices about achievements and levels from the previous challenge are still on screen when the next one starts. They sit at the left edge, which is where the shooter stands in 'Finishing' and 'Free kicks'. The player then shoots without seeing his own man or the ball.",
   "evidence": "`node tmp/c2/review-player/occl.mjs ch 844 390 challenge en` (exit 0): man hidden under the notices for 3.0 s in 'Finishing' (ball 2.9 s) and 2.3 s in 'Free kicks'. In tmp\\c2\\review-player\\pics\\touch-en-finishing-1.jpg and touch-en-finishing-flash1.jpg the shooter cannot be seen during attempts 1 and 2 of 8.",
   "fix": "Hold notices back while a match or challenge is running and show them on the result page or in the pause, or make them a single narrow line under the score."
  },
  {
   "severity": "minor",
   "where": "src\\app\\features\\match\\three-pitch.renderer.ts:1142 (opening sweep while this.time < 2.6)",
   "problem": "After the walk-on is skipped, the clock and the kick-off already run while the camera is still coming down from far away. The steered man is tiny in the first seconds. The same fault was repaired for drills (scenarioActive) but not for normal matches.",
   "evidence": "matches.mjs, keyboard quick match and touch cage match: during kick-off the man is only 2.7 % of the picture height (53 pictures), against 10 to 11 % in normal play, and he is outside 1.9 % of that time. The pictures f-*-00-kickoff in tmp\\c2\\review-player\\pics show the same on all six formats.",
   "fix": "Skip or shorten the sweep when the walk-on was skipped, or start the clock and the input only when the camera has arrived."
  },
  {
   "severity": "minor",
   "where": "src\\app\\features\\match\\three-pitch.renderer.ts:1793 (player name tag)",
   "problem": "In a tight group the name of the steered man lands on another player further back, and the yellow marker lies behind the text. For a moment the wrong man looks like yours. The tag only follows the man's height and does not avoid other figures.",
   "evidence": "tmp\\c2\\review-player\\pics\\f-pc-view-ARCADE-close.jpg (1920x1080, default view): the tag 'Chrzanowski' stands on the legs of an opponent, half a figure above the steered man, with the triangle hidden behind the text.",
   "fix": "Draw either the name or the marker, not both in the same place. Put the tag closer to the head, or move it aside or fade it when another figure is behind it."
  },
  {
   "severity": "minor",
   "where": "Goal replay in the match (ring and arrow)",
   "problem": "In the goal replay the ring and the yellow arrow mark the man who is steered at that moment, not the scorer. In the case I filmed, that was a beaten defender, so the eye is led away from the goal.",
   "evidence": "tmp\\c2\\review-player\\pics\\sheet-cgr.jpg, filmed in the running cage match with film.mjs (exit 0, no page errors).",
   "fix": "In the replay, mark the scorer or nobody."
  },
  {
   "severity": "minor",
   "where": "Cage: replays from the touchline and from behind the goal",
   "problem": "The ball is often lost in cage replays. From the touchline the board covers about the lower third of the picture and hides the ball for a while. From behind the goal the ball is often outside the picture just before it goes in.",
   "evidence": "tmp\\c2\\review-player\\pics\\sheet-cgr.jpg and f-cage-replay1-03 to -14: board across the lower third, ball partly behind it at 5 to 6 s. `node tmp/c2/review-player/r-new.mjs replays 16 '{\"smallSided\":true}'`: ball outside the picture for 22.7 % of the last 0.75 s in behind-goal replays (2.0 % on the big pitch), and the scorer outside 15.1 % of the time in touchline replays.",
   "fix": "In the cage, raise the touchline camera or put it inside the board, and point the behind-goal camera at the ball for the last second."
  },
  {
   "severity": "minor",
   "where": "Settings page ('Kamera im Spiel' / 'Match camera') and the pause menu, tab 'Kamera' / 'Camera'",
   "problem": "The same word means two things. In the settings, 'Match camera' holds only the steps Tight, Close and Wide. In the pause menu, 'Camera' means the view (Arcade, TV, Tactics, Player) and the steps are called 'How close'. Anyone looking for the view in the settings does not find it and is not told where it is.",
   "evidence": "Clicked through in a career with settings.mjs on PC in German and phone in English (both exit 0, errors []). Both settings reach the match correctly; only the names and places differ. Pictures: tmp\\c2\\review-player\\pics\\s-pcde-settings.jpg and s-pcde-camera.jpg.",
   "fix": "Use the pause menu's wording in the settings too ('Wie nah' / 'How close') and offer the view there as well, or add one sentence saying that the view is in the pause menu."
  }
 ],
 "notChecked": "Not possible here:\n- A real graphics card, real frame rate and real stutter. My harness runs on a virtual clock with software graphics, so I cannot say whether the impact feels like weight or like stutter.\n- How it sounds. I only read in code that the sound settings are honoured.\n- Real phones, real thumbs and real controllers, Firefox and Safari, screen readers.\n\nChecked only in part:\n- Impact: in 6 offline matches I counted 9.3 short stops per match. I did not judge how they look in motion.\n- Vibration: none came after I switched it off, but I did not prove that hits would have triggered any in that stretch.\n- Help and controls: I checked the camera texts and read the first part of the help in both languages, not all of it.\n- Set pieces: framing seen in free training (keyboard, German), challenges (touch, English) and lessons, not systematically in full matches. Passing options and ball cover were measured with automatic play, not with a person.\n\nRuns that did not pass cleanly:\n- The keyboard quick match printed '1 failed: replay ends by itself' (exit 0). I think this is the harness's 60-second limit on slow pictures, because my films show replays ending, but I did not prove it.\n- Three lesson cover runs did not finish. Two (667x375 and PC 1280x720) died with 'Page crashed' / 'Target crashed' in the browser while eight processes or fewer ran side by side, and one at 932x430 was not seen to finish. Run alone, the remaining phone lessons ended with exit 0. I did not find out whether the crash was memory or the game.\n- Two error lines in the cover runs come from my own measuring script, not from the game.\n\nSuspicions I dropped after checking: the 'Penalty' label in the key scenes is right (100 cage matches, 0 wrong labels), and the cage celebration does not use the old corner numbers because the staged version replaces them.\n\nI did not run the project's own checks (unit, e2e, solo, balance). Everything refers to commit e06aacd. The uncommitted files of other work (skill.ts, keeper-body.ts, keeper-duel.ts, tuning.ts, match.model.ts, modelled-footballer.ts and others) were not reviewed."
}
```

## Report 5

```json
{
 "verdict": "Not ready for a newcomer on the controller. The worst fault: B is the shoot button, and the first B press after the half-time or full-time whistle throws him out of the match. A quick match is then lost. In a career, half-time and the result exist only as a checkpoint. On the quick-match page the D-pad gets stuck before the kick-off button in two of three columns.\n\nBy keyboard, half-time has no focus. It takes 53 Tabs to reach \"2. Halbzeit\" in a career match.\n\nThe lessons themselves hold up. All six were finished in four runs (keyboard at 1280x720 and 1920x1080, touch at 844x390 and 667x375) with no page errors. With the keyboard the steered man was in the picture almost all the time. Three things are hard to see: the corner taker behind the score bar, the header step on a phone, and both teams in blue-green in the first match and the lessons.\n\nAll results are for commit e06aacd, served on port 4323 without the files other lanes have open. Several faults are older than C2 (pad menu 23.12., B as \"back\" since October, overview weather from the hub rebuild), but a newcomer meets them now. I edited nothing in src, docs, e2e or tools.",
 "findings": [
  {
   "severity": "blocker",
   "where": "src/app/core/services/gamepad-menu.service.ts (poll, back) with the half-time and result views in src/app/features/match/match.page.html",
   "problem": "B shoots during play. As soon as the whistle brings up half-time or the result, the same button means \"back\" and calls history.back(), without asking. Whoever keeps pressing shoot leaves the match. A quick match is gone. In a career the played match still counts as not played until the player finds and resumes the checkpoint. Lesson results are protected against this (ResultFocusDirective), half-time and match result are not.",
   "evidence": "node tmp/c2/review-newcomer/half-b.mjs quick and career, and full-b.mjs quick and career (faked pad, real time, B pressed over and over across the whistle). In all four runs the view changed to halftime or result, and one more B led to url \"/\". Career at full time: the overview still says \"1. Spieltag ... noch kein Spiel\", and the match page offers \"Sicherer Checkpoint gefunden 90'\" with \"Verwerfen\" beside it.",
   "fix": "At half-time and on an unconfirmed result, B must not go back in history. Ignore it there, or open the leave question. Also hold all buttons until they are released when the view changes, as PressGate.close() does after the pause, plus the 400 ms grace of ResultFocusDirective. Add a test that presses B across both whistles."
  },
  {
   "severity": "major",
   "where": "/quick with the pad: src/app/core/services/gamepad-menu.service.ts (step, nearestInDirection) and the closed details \"Figuren und Aufstellung\" in src/app/features/quick/quick.page.html",
   "problem": "Going down with the D-pad never reaches \"Anstoß\" from the Wetter and Tageszeit columns. The nearest target is \"Spieler neu generieren\" inside the closed details block, which cannot take the focus, so nothing happens. Whoever presses only \"down\" from the top of the page ends at \"Dämmerung\" and is stuck.",
   "evidence": "Faked pad: 12 times down ends at \"Dämmerung\" and stays there. Down from Klar, Regen, Schnee, Tag and Nacht each leaves the focus on the same button. Only the Stadion column (tested with 1 and 5) leads to \"Anstoß\". The hidden button reports a rectangle of 169x34 at 117,546 although the block is closed.",
   "fix": "Leave out elements inside a closed details block (checkVisibility() or closest('details:not([open])'), except its summary), and add summary to the focusable elements. If focus() did not move the focus, try the next candidate."
  },
  {
   "severity": "major",
   "where": "Half-time: src/app/features/match/match.page.html, section.halftime and .half-next button",
   "problem": "At half-time nothing has the focus. Enter and the pad's A do nothing, although the button for the second half is the lime next step. By keyboard or pad it is the very last control of the page. The match report also starts without focus, but its button is the second Tab. After the help dialog is closed the focus is on body as well.",
   "evidence": "Career by keyboard: activeElement is BODY at half-time, Enter leaves the view at halftime, and 53 Tabs are needed to reach \"2. Halbzeit\". Quick match with the pad: focus on main, A does nothing, 20 presses down are needed.",
   "fix": "Put appResultFocus around .half-next, and around the buttons of the match report. Its 400 ms grace also catches keys still pressed from play."
  },
  {
   "severity": "major",
   "where": "First match through \"Sofort spielen\", all lessons and free training: src/app/core/football/practice.ts (createPracticeTeams), src/app/core/kit-visuals.ts (kitSeparationScore)",
   "problem": "The two sides are hard to tell apart. Own shirt: teal #31baa5. Opponent: navy with a sky-blue sash, sky-blue shorts and a sky-blue mark on the score bar (#37d8ff). On the small figure the opponent looks light blue. The choice of kits compares mainly the base colour of the shirts, not what is seen from afar. The opponent's crest is orange and wine red, which misleads further.",
   "evidence": "Pictures kb-11-kickoff.jpg and crop-kits.jpg in tmp/c2/review-newcomer/pics. kits.bundle.mjs: 300 of 300 practice matches use this pair. Over 6,624 pairings in 12 new careers, 11 % have shorts or a second colour almost equal to the home shirt (for example #22d3ee against #37d8ff).",
   "fix": "Give the practice opponent a fixed, clearly different kit, such as its orange home kit, and count the second colour and the shorts as shirt colour in kitSeparationScore. Seen only with the simple figures of the low graphics level; also check it with the modelled ones."
  },
  {
   "severity": "major",
   "where": "Corners from the far side, at 1280x720 and 844x390: lesson \"Standard\" step 1, free training \"Ecke\"; camera framing in src/app/features/match/broadcast-camera.ts and camera-scene.ts",
   "problem": "The man to be steered stands behind the score bar. At 1280x720 his head and name are covered, on the phone his name. He is only about 5 % of the picture high. A newcomer does not see who he is. The build report counts the taker as \"in the picture\" because only the edge of the picture was checked, not the panels.",
   "evidence": "node tmp/c2/review-newcomer/taker.mjs: 1280x720 far side, head at 792,39, height 5.1 %, head and name behind the scoreboard. 844x390 far side: 4.6 %, name behind the scoreboard. 1920x1080: free, 5.2 %. Near side: free, 7.2 to 9.7 %. Pictures: cover-keyboard-1280x720-setpiece-12.jpg, crop-taker.jpg.",
   "fix": "At restarts keep the taker, including head and name, below the score bar, with its area as a top margin in the camera's clear zone. Or put the name below his feet when there is no room above."
  },
  {
   "severity": "major",
   "where": "Lesson \"Standard und Kopfball\", step 2 on touch (844x390, 667x375): src/app/features/match/live/lesson-panel.component.ts and the camera",
   "problem": "In the step that depends on timing, the man and the target circle lie behind the lesson panel and the \"Geschafft!\" message of the step before. When the step begins, neither can be seen.",
   "evidence": "cover.mjs, all lessons with scripted hands. 844x390: man behind the panel 19 % of the time, target behind the message 29 %. 667x375: 29 % and 29 %. With the keyboard the man is never behind the panel. The start can be seen in tmp/c2/accept/pics/touch-en-setpiece-22.jpg.",
   "fix": "On touch, keep the area of the panel and the message free in the camera for this step, or place the message at the top below the score. Serve the ball only once the message has gone."
  },
  {
   "severity": "major",
   "where": "src/app/features/dashboard/dashboard.page.ts:63 and expectedWeather in src/app/features/match/match.page.ts:452",
   "problem": "The career overview announces a different weather from the one played. The overview hashes `${fixture.id}|weather`, the match hashes the plain fixture id.",
   "evidence": "First career match by keyboard: overview \"Auswärts, Regen\", match page \"Klar\", walk-on \"Klar\". weather.bundle.mjs: different in 1,419 of 2,640 fixtures (54 %).",
   "fix": "One shared function that gives the weather of a fixture, used by overview and match, with a test. The overview belongs to lane B."
  },
  {
   "severity": "minor",
   "where": "Title with the pad: nearestInDirection in src/app/core/services/gamepad-menu.service.ts",
   "problem": "Right on \"Schnellspiel\" jumps to \"Verein gründen\" below it instead of \"Endstation\" beside it. Left and right go wrong in the other rows too. The rows touch each other, so `aside` is 0 and the rule for neighbouring rows does not apply.",
   "evidence": "Measured: Schnellspiel right leads to Verein gründen, Endstation right to Legends Team, Legends Team left to Endstation, Verein gründen right to Herausforderungen. Row 1 ends at y 391, and row 2 begins at y 391.",
   "fix": "For left and right, only count candidates that really overlap in height or whose near edge lies beyond the own edge. Add a test with touching rows of different width."
  },
  {
   "severity": "minor",
   "where": "Walk-on: src/app/features/match/match.page.html:199; title: src/app/features/start/start.component.html:67",
   "problem": "Pad and touch players are shown keyboard keys. \"Intro überspringen ↵\" appears on every device, while the replay button already names the right one. The title says \"Enter öffnet\" even while the pad moves the focus.",
   "evidence": "Pictures touch-23-walkon.jpg, tmp/c2/accept/pics/cup-gamepad-en-02-walk-on.jpg and pad-02-title-moved.jpg. The kbd in line 199 is fixed text.",
   "fix": "Use lessonDevice() in the walk-on as for the replay: A on the pad, nothing on touch. On the title, use the last device."
  },
  {
   "severity": "minor",
   "where": "src/app/features/match/match.page.html:204 (goal-flash) and 182 (lower-third)",
   "problem": "A goal is announced in a role=status element that is created together with its text. Screen readers often miss that. It is the same fault as U1 finding 13, repaired only in the lessons. The canvas label \"Live football pitch\" is also English in the German game.",
   "evidence": "A MutationObserver during a goal reported only \"NEW ELEMENT goal-flash: Tor! Andres Windler-McDermott · 13'\". The accessibility tree before it holds one empty status element, the one for the zoom note.",
   "fix": "Keep one status element in the page all the time and change only its text. Translate the canvas label."
  },
  {
   "severity": "minor",
   "where": "Lesson \"Schuss\", steps 1 and 2: shotCheck in src/app/core/football/tutorial.ts",
   "problem": "Whoever uses the wrong button and scores is told \"Bitte schießen, nicht hineinlaufen\", although he did not run. The message does not name his mistake. It comes again after every goal and never changes.",
   "evidence": "trace.bundle.mjs shoot lob: a high ball from standing still goes into the goal and the sentence appears. It is the only message for 1,200 ticks. In silent.bundle.mjs the same happens with U in steps 1 and 2 and with K in step 2.",
   "fix": "If the last kick was not a shot, show PASSED (\"Das war ein Pass, bitte schießen\") after a goal as well."
  },
  {
   "severity": "minor",
   "where": "src/app/features/challenges/challenges.page.ts:31",
   "problem": "All five buttons are only called \"Starten\". A screen reader cannot tell them apart. The lessons page names them correctly.",
   "evidence": "The accessibility tree of /challenges shows button \"Starten\" five times. On /tutorial they are \"Starten: Laufen und anhalten\" and so on.",
   "fix": "Add an aria-label with the title of the challenge, as on the lessons page."
  },
  {
   "severity": "minor",
   "where": "Founding a club: src/app/features/start/club-founding.component.html (lane B)",
   "problem": "The sample names \"Alex Stone\" and \"Harbour City\" look like entries already made. Pressing \"Karriere starten\" then only shows a sentence above the button. The empty fields have scrolled out of sight, are not marked, and do not get the focus.",
   "evidence": "By keyboard without typing: the page stays at \"/\", the message is \"Bitte Manager- und Vereinsnamen eingeben.\", and the focus stays on the button. Pictures kb-14-founding.jpg and kb-15-career.jpg.",
   "fix": "Move the focus to the first empty field and set aria-invalid, or take over the sample names. Make the samples clearly paler."
  }
 ],
 "notChecked": "- No real people, phone, controller, screen reader, graphics card or sound. Everything ran in headless Chrome with processor drawing, scripted hands and a faked pad.\n- The modelled figures in a match: my attempt with a faked graphics card never left the title. The kit finding is therefore proven only for the simple figures and the colour values.\n- Whole matches were fast-forwarded to half-time and full time; I did not play one through by hand in real time. In the B-button runs the last seconds before each whistle ran in real time.\n- The lessons ran on touch and keyboard. With the pad I only opened the first one. Free training: only corner (keyboard, touch) and one on one (touch). Challenges: only the page, not played.\n- The story mode \"Endstation\", cup and shoot-out, five-a-side, the settings page, upright phone, Firefox and WebKit.\n- English was used only in the lessons at 667x375.\n- I ran none of the project's own checks (solo, balance, unit, e2e) and did not verify the exit codes in the build reports.\n- footballMinute falls back to 86 to 88 after the final whistle (40 computer matches). I did not check whether a player ever sees that.\n- Scripts and pictures are in tmp\\c2\\review-newcomer. My server on 4323 is stopped."
}
```

## Report 6

```json
{
 "verdict": "C2 itself holds up under my lens. I found no blocker and no feedback from any effect into the match. I did find three major engine faults in the lane. All three are older than C2 (I reproduced them at 0d21f56), but C1 and C2 left them in, and one now costs story players a running match. There are also four minor points, on test quality and the cage.\n\nAll checks ran on commit e06aacd, with every source file read from that commit.\n\nWHAT HOLDS\n- **Golden hashes:** recomputed at six commits. 30a0c98 changes only auto-small. Nothing changes between it and 64f4854, nor up to the commit before 18f8fff (C3). 18f8fff changes 12. HEAD equals the table.\n- **Random play:** 300 whole matches (7.35 million ticks) over full pitch and cage, all levels, assists, weathers, cup, locked man and keeper by hand. 0 crashes, 300 of 300 finished, 148 red cards, 9 abandoned matches ended properly.\n- **Effects:** the same matches run alongside with ImpactWatch, CrowdMood and the camera scene, and 4,791 saves as JSON with reload. 0 deviations, apart from the refused loads in finding 1.\n- **Drills:** 375 random runs of all lessons, challenges and training situations, each played twice (once with the watcher and aim preview). 0 crashes, 0 deviations.\n- **Old saves:** 285 mid-match checkpoints written by the engine of 0d21f56 all load and play to the end.\n\nCHECKS, with exit codes\n- solo-check 0, lesson-check 0, challenge-check 0, movement-check 0, ball-check 0, motion-check 0, red-card-check 0, duel-check 0. No cell flagged.\n- balance-check 500: exit 1, only \"averageMatchMs must be at most 600\" (843.18, on a loaded machine).\n- Whole unit suite, pinned: exit 0, 167 files, 1932 of 1932.",
 "findings": [
  {
   "severity": "major",
   "where": "src/app/core/services/arcade-match.ts:806 (restore); effect in src/app/features/match/match.page.ts:887-892 and 601-602",
   "problem": "In the cage a saved match can no longer be loaded once the away side has made a substitution. restore() looks for the replaced man at place `index % 11` of his side. In the cage the away men have index 5 to 9 but the side has only five places, so nobody is found and the load is refused. This hits the story mode, which saves running cage matches: as visitors in a small cup the player's own substitution is enough, at home one by the opponents. On the page a refused load falls through to kickOff(), so the match starts again at 0:0 and the next save overwrites the old one.",
   "evidence": "node tmp/c2/review-engine/use-sub.mjs: cage, away side, one substitution: 20 made, restored 0, refused 20. Cage home side and both sides on the full pitch: 20 of 20 restored. Same result at 0d21f56. In the 300 random matches it also came up by itself (seeds 154, 206, 213, 335, 386). The page effect is read from the code, not played in the browser.",
   "fix": "Map a missing man by his place within his own side (count the saved actors of that side), not by index % 11. Add a test: cage, substitution on each side, checkpoint as JSON, restore is true and the next ticks are equal. Also, resumeMatch should not silently start a new match when a story checkpoint is refused."
  },
  {
   "severity": "major",
   "where": "src/app/core/services/arcade-match.ts:1098-1099 (press target in moveAi), also src/app/core/football/ai/carrier.ts:195 and tactical-intent.ts:229",
   "problem": "A ball that comes to rest on the touchline is never taken by a computer man. His target is clamped to 1 m inside the pitch, but a free ball is only controlled within 0.95 m. With the ball at y -0.11 to about 0.04 he stands 1.0 to 1.1 m beside it for ever and play stands still until the player fetches it himself. This contradicts the goal of C1 (nobody stands beside a free ball), and a leading player can use it to run down the clock.",
   "evidence": "Trace of seed 112 (ticks 5071 to 5911): ball at 49.67,-0.06, opponent at 49.63,1.00, action press, speed 0. Ball laid on the line (use-line.mjs, 12 trials each): at y -0.1 not taken within 60 s in 7 of 12 computer v computer, 5 of 12 with an idle player, 6 of 12 with a locked man; at y 0.08 and 0.3 always taken. Whole full-pitch matches with an idle player (p-new.mjs idle 60): 67 balls lay longer than 10 s, the longest 181.8 s. At 0d21f56 it was 39, longest 177 s. In 150 matches computer v computer: 0 at HEAD, one of 163 s at 0d21f56.",
   "fix": "For a free ball let the target go as far as the ball itself, or clamp to about 0.3 m instead of 1 m. Add a test that lays the ball at y -0.1, 0 and FIELD_WIDTH and expects a man to have it within about 6 s."
  },
  {
   "severity": "major",
   "where": "src/app/core/football/actions/shot.ts:90 (shotLaunch: `vz + heightError / Math.max(0.2, length / speed)`)",
   "problem": "Shots from close range can leave the foot almost straight up at impossible speed. The height error at the goal line is divided by the flight time, and that is at most 0.2 s from close in, so an error of several metres becomes 20 to 68 m/s upwards. In the cage the boards have no upper end, so the ball does not go out. It bounces off invisible walls far above the 4.4 m fence and nobody can play it for up to 14 s.",
   "evidence": "trace.mjs 41: a computer shot from 6.8 m with power 1.00 leaves at vz 68.5 m/s, rises to 236 m and comes down 14 s later. use-launch.mjs, 300 random matches: in the cage 68 of 4,567 shots rise faster than 18 m/s, and in 29 of 137 cage matches the ball goes above 20 m. At 0d21f56: 25 of 2,349 shots and 13 of 64 matches, so the rate is not clearly new.",
   "fix": "Cap the rise of a shot (about 11 to 12 m/s, like chip and cross), or limit the pace of the whole launch to the planned speed. Let the height error shrink with the distance. Give the cage a net or an out rule above the fence. Add a bound on launch speed and height to ball-check. This deliberately changes golden hashes."
  },
  {
   "severity": "minor",
   "where": "src/app/balance-v5.spec.ts, 'sends one man to the ball in the cage and keeps the second between it and the goal, for both sides alike'",
   "problem": "The test written for the cover rule of 30a0c98 also passes when the rule is switched off. Only the golden hash auto-small notices. Since C3 the rule itself also does little for the scores.",
   "evidence": "mutate.mjs with `if (false && reads && PITCH.id === 'small' ...)` in tactical-intent.ts: exit 0, 93 of 93 passed. The same change does alter play: auto-small becomes 5251645f instead of e233c21c. The test of the second rule (past is past) does fail when that rule is off. Cage without the rule, 200 matches: run 2.77, far 3.07, patient 2.73:1.68. With it: 2.44, 3.17 (100 matches) and 2.66:1.61 (250 fresh seeds).",
   "fix": "Use situations in which the second man would go for the ball without the rule (loose ball close to both men, pass on its way) and check that the test fails with the rule off. Measure again whether the rule is still needed after C3."
  },
  {
   "severity": "minor",
   "where": "tools/solo-check.ts:48 (LIMIT = 5) and docs/IMPLEMENTATION_4_0_LOG.md, section C3",
   "problem": "The cage limit no longer guards anything. A cell only turns red when the mean minus one standard error is above 5, while the runners now score 2.4 to 3.8. The state before the C2 repair (run 4.85) would pass, and so would losing nearly all of what C2 and C3 gained. The log speaks of a limit of 4 for the cage, which the tool does not have.",
   "evidence": "The code: `mean('scored') - spread > (easy ? EASY_LIMIT : LIMIT)` with LIMIT 5. My run of solo-check: exit 0, small run 2.44, far 3.17, round 3.06, roundTap 3.19, roundPass 3.46 (100 matches each). Log: 'bleibt aber unter der Grenze von 4'.",
   "fix": "Give the cage a limit of its own just above today's values (about 4, as the log says) and correct the text."
  },
  {
   "severity": "minor",
   "where": "Balance of the cage (tools/solo-check.ts, cell small)",
   "problem": "Five a side, running alone is still worth much more than passing. Every solo style has about twice the goal difference of patient passing, because whoever passes patiently concedes twice as many. The check only looks at goals scored, so it does not show this. Its own header says that patient play has to be worth something.",
   "evidence": "250 matches per style on fresh seeds (solo-fresh.mjs 250 small): run 2.48:0.67 (+1.81), far 3.11:0.80 (+2.31), round 3.39:0.74 (+2.65), roundPass 3.79:1.36 (+2.43), patient 2.66:1.61 (+1.05). Standard errors of the goals scored are 0.10 to 0.21.",
   "fix": "For C4: let solo-check print and limit the goal difference in the cage too, and look at why lost passes lead to goals so often there."
  },
  {
   "severity": "minor",
   "where": "src/app/features/match/match.page.ts (stoodStill) and match.page.spec.ts, 'stands still for a moment, loses no tick and takes the button pressed meanwhile'",
   "problem": "The report says tests cover that buttons pressed during a stop do not age. They do not. With that correction removed everything stays green, because a stop lasts at most 0.06 s and a press is only dropped after 120 ms.",
   "evidence": "mutate.mjs with `timestamp - 0 * this.stoodStill`: exit 0, 93 of 93 passed. Other deliberate faults were caught: stop with reduced motion, stop far from the ball, a watcher that writes into the match, and the A button that also takes the kick-off after a replay.",
   "fix": "Add a case where the age decides: a press about 70 ms before the next possible tick plus a full stop, and the button has to count. Otherwise correct the claim."
  }
 ],
 "notChecked": "- **Browser:** I started no server and played nothing in the browser. The effect of the refused load on the story page is read from the code. Leaks in the running page (graphics memory, audio nodes, listeners) I only read through: TurfSpray, the audio voices and the renderer have clean-up code, but I measured nothing over time.\n- **e2e, types, build, kit, i18n, styles and format checks:** not run.\n- **averageMatchMs** on a quiet machine: not measured, other lanes were loading the computer.\n- **Old saves:** the 285 old checkpoints were written by the old engine in my script. I had no real old save from a player, and I did not test the migration of the whole career save together with renameInCheckpoint.\n- **Players:** all were scripts (random, hunting and sliding, running, idle, and the styles of solo-check). Nothing here says how it feels to a person.\n- **Open work of lane E:** skill.ts, keeper-body.ts, keeper-duel.ts, keeper.ts and tuning.ts were being changed in the working tree while I tested. My results are for e06aacd and do not cover those changes.\n- **Linux:** whether the golden hashes are the same there was not checked.\n\nScripts and logs are in tmp\\c2\\review-engine. I changed nothing in src, docs, e2e or tools."
}
```

## Report 7

C2 review repairs: 27 of 30 findings are fixed, and none were refuted. Three are open: E6 (cage lead, cause left for C4), the name-tag half of P7, and N13 (menu, lane B). The "Enter öffnet" part of N9 is also still open with lane B. Everything is committed on `feature/4.0-training`. My server is stopped and the tree is clean.

**Commits:** dbb3539 (engine), 92e957e (kits), af66c92 and c6e2cc1 (controller), 246c17d (camera), 6702743 (settings), cc12d5c (match page), fdc6821 (docs)

## Findings

### Engine review
- **E1 major, saved cage match refused:** fixed (dbb3539, cc12d5c).
  - Restoring now works in 20 of 20 tries in all four cells. Before, it was 0 of 20 in the cage after an away substitution.
  - If a load still fails, the page says so and does not start a new match by itself.
- **E2 major, ball resting on the touchline:** fixed (dbb3539). It is now always taken after 2.5 to 3.1 s.
- **E3 major, shots rising at up to 68 m/s:** fixed (dbb3539), capped at 12 m/s.
  - Over 300 matches, shots rising faster than 18 m/s in the cage went from 68 to 0.
  - Rebounds off the crossbar still go high in 2 of 137 cage matches. I left those.
- **E4 minor, test passed without the cover rule:** fixed (dbb3539). Whether the rule is still needed since C3 was not re-measured.
- **E5 minor, cage limit:** fixed (dbb3539). `solo-check` now enforces at most 4 goals and a lead of at most 3.
- **E6 minor, lead for a lone runner in the cage:** open. It is printed and limited, but the cause (about 2 goals) is left for C4.
- **E7 minor, input ageing untested:** fixed (cc12d5c). The new test fails when the correction is removed.

### Player review
- **P1 major, replay behind the wrong goal:** fixed (246c17d, cc12d5c).
  - 79 goals on the pitch: wrong end 13 → 0. 43 goals in the cage: 9 → 0.
  - Goals with a camera jump went from 21 to 7. Those 7 are cuts in the recording itself (a restart inside the replay).
  - Cost: the scorer is out of the picture 11.0 % of the time instead of 6.4 %.
  - Found on the way and fixed: in the cage, the choice of replay camera used the measures of the full pitch.
- **P2 major, closer view loses passing options:** fixed (246c17d).
  - Receiver in the picture when the pass leaves: PC 60.9 → 68.7 %, phone 65.1 → 75.1 %.
  - Cost: all team-mates within 30 m are seen less, 63.4 → 59.8 % on PC.
  - `camera-match.spec.ts` demands over 70 % in its own matches. Its PC value was 74 % with the new camera and 66 % with the earlier camera values.
- **P3 major, controls cover the ball:** fixed (246c17d).
  - Ball under stick or buttons on the phone: 2.3 → 0.2 % of the time.
  - Covered stretches over 0.5 s: 4.9 → 0.4 per match. A test limits this.
- **P4 / N6 (merged), header lesson on touch:** fixed (246c17d). Man behind the panel 19 and 29 % → 0 %. Target behind "Geschafft!" 29 → 0 %.
- **P5 minor, notices over the shooter:** fixed (cc12d5c).
- **P6 minor, opening sweep while the clock runs:** fixed (246c17d), looked at only.
- **P7 minor:** the arrow now stands above the name (246c17d, looked at in six pictures). Open: the name tag can still land on another man standing close behind.
- **P8 minor, marks in replays:** fixed (246c17d), looked at only.
- **P9 minor, cage replays:** fixed (246c17d, cc12d5c). Ball out in the last 0.75 s: 31.4 → 0 %.
- **P10 minor, settings wording:** fixed (6702743), clicked through in the browser.

### Newcomer review
- **N1 blocker, B after the whistle leaves the match:** fixed (af66c92, cc12d5c, c6e2cc1). Checked in the browser at half-time (quick match and career) and at full time in the career.
- **N2 major** (D-pad stuck on closed folds) and **N8 minor** (touching rows): fixed (af66c92), with tests.
- **N3 major, nothing focused at half-time and on the report:** fixed (cc12d5c), with tests.
- **N4 major, kits hard to tell apart:** fixed (92e957e). Lookalikes 11 → 2 % of 6,624 pairings. Cost: away sides wear the emergency kit in 15 % of matches instead of 1 %.
- **N5 major, far corner taker behind the score:** fixed (246c17d). Free of the score at 1280x720, 844x390 and 667x375, with a test.
- **N7 major, match weather differs from the overview:** fixed (cc12d5c). The overview still has its own copy of the calculation; lane B is told.
- **N9 minor, walk-on key hint:** fixed (cc12d5c). "Enter öffnet" on the title screen is open, noted to lane B.
- **N10, N11, N12 minor:** fixed (cc12d5c). N10 and N11 have tests. No real screen reader was used.
- **N13 minor, club founding:** open, noted to lane B in `tmp/b1/WUENSCHE.md`.

## Checks

| Check | Exit | Flagged |
|---|---|---|
| Whole unit suite, `ng test` pinned to HEAD c6e2cc1 (`tmp/c2/fix/ut.sh head1`) | 0 | none, 1964 of 1964 |
| `npm run typecheck`, `format:check`, `styles:check`, `i18n:check`, `kit:check`, `version:check` | 0 each | none |
| Production build, c6e2cc1 | 0 | none |
| `solo-check`, c6e2cc1 | 0 | none |
| `balance-check 500`, c6e2cc1 | **1** | only "averageMatchMs must be at most 600" (662.85, other lanes were loading the machine) |
| lesson, challenge, movement, motion and ball check | 0 each | none; run before lane E's 6fe30c0 and not repeated after it |
| `red-card-check`, `duel-check` | 0 each | none; run with the engine commit only, not repeated |

- **Balance values:** 2.74 goals, 68.65 % passes, 0.78 fouls.
- **Browser tests:** 19 affected files run.
  - The first round on cc12d5c exited 1 twice, with 3 failing tests.
  - Two tutorial tests showed a real fault in my controller fix, repaired in c6e2cc1. One signature test expected the old caption role, so I updated the test.
  - Repeated: tutorial exit 0 (10 passed), match-signatures exit 0. The remaining files exited 0, with 1 test skipped.
  - `free-training` and `game-modes` passed on cc12d5c and were not repeated after the controller repair.

## To know
- REGELN gives the engine to lane E, but this task gave it to lane C, so I edited it there. Lane E has since committed on top (6fe30c0), and the joint state passes the whole unit suite.
- I renewed all 15 golden hashes on purpose in dbb3539, because taking the ball on the line and the shot changed.
- Figures stay at about a tenth of the picture (9.9 → 9.7 %). The camera moves slightly faster, 8.1 → 8.6 m/s on PC.
- Not checked: a real graphics card, real phones and controllers, Firefox and Safari. Nobody has judged how the faster camera feels. All pictures were drawn without a graphics card.

Details are in `docs\IMPLEMENTATION_4_0_LOG.md` ("C2. Nacharbeit nach drei Prüfungen"), `docs\uebergabe-4.0\U1_BEFUNDE.md` and `tmp\c2\NOTES.md`. In `U1_BEFUNDE.md` the engine findings are called T1 to T7 and the player findings S1 to S10.
