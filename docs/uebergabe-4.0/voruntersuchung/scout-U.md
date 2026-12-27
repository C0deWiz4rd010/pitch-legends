# U: learning and new modes

Static reading only; no tests, builds or balance runs. Three commits fit: U1+U2, U3, U4. U1/U2 can reuse ChallengeController, setupScenario and the /play exhibition handover almost unchanged; the main gap is that the match clock still reaches half-time during training. U3 currently has takers only: box positions are one fixed table, and there are no runs or previews because the restart path bypasses aiming. Optional tactics fields and unchanged defaults should preserve golden hashes and saves. U4 is the large one: one controlled side, one selected player and one input history are referenced about 197 times in 22 core files. Use an optional second seat in the engine, exhibitions only. For U5, daily challenge and photo mode are cheap; video export should be cut first.

## U0. Shared base: training scenarios (do first, used by U1, U2, U3)
- exists: src/app/core/services/arcade-match.ts:516 setupScenario places listed players by formation index, parks the rest at -20 and optionally starts a restart. ScenarioSetup (line 88) types only penalty and freeKick, but tools/scene-capture.mjs:50 already passes 'corner' at runtime and line 108 'throwIn'. scenarioActive (line 148) only disables the 8 s automatic restart (rules/restarts.ts:70) and the countdown (arcade-match.ts:2030). ChallengeController (core/football/challenges.ts:55) runs on top through start/afterStep/hud/markers/outcome and is called in match.page.ts:734-736, 936, 960, 978-983.
- missing: (1) The clock keeps running in scenarios: step() lines 441-455 call enterHalftime/finish without checking scenarioActive, and the page then leaves the loop (match.page.ts:1012). With halfMinutes 8 that is after 480 s plus stoppage, so endless training would hit a half-time screen. (2) setupScenario leaves state behind: previousInput, actionHeld, football.recoveryUntil, beatenUntil, lastTackle, tackleCooldown, skillCooldown, contact, replayBuffer. scene-capture.mjs:166-170 clears several of these by hand. (3) scenarioActive is never set back to false.
- change: Guard the period block with !this.scenarioActive. Widen restart.phase to corner, throwIn and goalKick. Clear the leftover state inside setupScenario. Extract a small interface (e.g. DrillController: done, start, afterStep, hud, markers) implemented by ChallengeController, a new TutorialController and a new TrainingController; type MatchPage.challenge (match.page.ts:353) with it and keep medal/record handling in finishChallenge only for real challenges.
- reuse: setupScenario, setRestart, resetKeepers, ChallengeController's attempt handling, renderer.setMarkers (three-pitch.renderer.ts:2127), ExhibitionService.start with autoStart and rematch.
- risk: The golden cases (engine-golden.spec.ts:31-43) never call setupScenario, so those hashes should not move. Clearing more state can shift scenario-based specs and tool numbers (goalkeeper, defending-switching, ball-check, movement-check) and challenge difficulty; compare before and after. Markers are one mesh and one material each, about one draw call plus shadow per cone.
- verify: engine-golden.spec.ts unchanged; game-modes.spec.ts (all five challenges end); goalkeeper.spec.ts, defending-switching.spec.ts; npm run ball:check and movement:check. New test: a scenario running 10 simulated minutes never enters halftime.

## U1. Playable tutorial, six short lessons
- exists: Handbook dialog via ControlHelpService (core/services/control-help.service.ts), opened once in a career match (match.page.ts:797). settings.controlLearning.completedActions exists, but the only production call is complete('pass') at match.page.ts:1076, and only outside practice. Context hints exist (live/match-hints.ts) but are switched off whenever a challenge HUD is shown (match.page.ts:385). The plan's claim that only the handbook exists is correct.
- missing: Lessons, step detection, instruction panel, progress storage, an entry point. The challenge HUD (match.page.html:200-206) shows only attempts, seconds, score and flash.
- change: New core/football/tutorial.ts with declarative lessons, each with setup, two or three steps and a pure done(match, before) check. Proposed six: 1 move, sprint, stop on markers; 2 pass and through ball; 3 shoot with charge and placement; 4 dribble, close control and one trick; 5 defend: switch, jockey, tackle; 6 set piece plus header. Detect success from existing state: actor position; passesCompleted; homeScore; actor.action for tricks; football.lastTackle.outcome 'won'; selectedPlayerId change; action 'jockey'; rule.phase. No medal and no fail state: a failed try restarts the lesson. Show the key names of the active device with the existing helpers and keep the hint line visible in lessons. Store progress under pitch-legends:tutorial:v1. Put lessons and training on /challenges (or a tile on /modes); link them from the handbook.
- reuse: createPracticeTeams (core/football/practice.ts), hintsFor/keyLabel/buttonLabel (match-hints.ts, control-prefs.ts), TOUCH_PADS/TOUCH_SWIPES (data/control-bindings.ts), SteadyValue, PersistentStore pattern from loadChallengeRecords/saveChallengeResult, retryChallenge.
- risk: Low for the engine if lessons only observe. Do not write into the career save, because /play must not touch it. AI opponents use the career's difficulty setting (match.page.ts:718), so fix it to easy for lessons. Lessons must work with touch and with autoSwitch 'manual'. A new main-menu entry above 'career' breaks e2e/main-menu.spec.ts:16-19 (it counts arrow presses) and every entry must stay visible at 360x640. On /challenges, e2e/game-modes.spec.ts:60 selects .card by the text 'elfmeter|penalties' and gameplay-movement.spec.ts selects article by 'Dribbel-Parcours', so new cards must not repeat those words or must use another element. Keep the new code in lazy chunks; the initial budget is 500 kB warning, 1 MB error.
- verify: New unit spec modelled on game-modes.spec.ts:57-74 that solves each lesson with scripted MatchCommands and checks that an idle player does not pass. New e2e on the pattern of game-modes.spec.ts. match-hints.spec.ts, control-help-progress.spec.ts, npm run i18n:check and styles:check.

## U2. Free training with adjustable opponents and instant repeat
- exists: Only a full practice match at /play without an exhibition (match.page.ts:155) and the five fixed-seed challenges. retryChallenge (match.page.ts:1427) rebuilds match and renderer, so it is too slow for a repeat button.
- missing: Choice of situation, number and strength of opponents, keeper on or off, ball position, and a repeat that keeps the renderer alive.
- change: TrainingController with settings: situation (open play, one on one, finishing, cross, corner, free kick, penalty), own players 1-10, opponents 0-10, opponent level easy/normal/hard, keeper on/off, automatic repeat on/off. Repeat calls setupScenario again on the running match, after endReplay when phase is goalReplay (as challenges.ts:83-90 does), and resets inputBuffer, keys, fixedAccumulator, previousRenderState and currentRenderState on the page. Suggested keys: Backspace, which is already reserved and cannot be bound (control-prefs.ts:13), and D-pad up (button 12), which has no default binding; also a button in the pause menu and one for touch. Skip the goal celebration in training. Optionally carry settings live through config.difficulty.
- reuse: setupScenario, endReplay, resetInputs (match.page.ts:1638), PressGate.close, ExhibitionRequest (add an optional training field next to challengeId), the settings load/save pattern of quick.page.ts:71-86, practice team generation.
- risk: The controls page accepts any gamepad button when rebinding (controls.page.ts:130), so a user may already have button 12 on an action: let a user binding win. Same seed gives the same first situation, but repeats continue m.rng and are meant to vary; if exact repeats are wanted, restore the rng snapshot, which must be a documented choice. No checkpoints are written for /play (match.page.ts:1635), so no save compatibility issue. teleportEpoch already prevents interpolation across the reset.
- verify: New unit spec: 100 repeats leave finite state, the correct active count and no stale pendingKick or queuedAction; two controllers with the same seed and inputs give the same stateHash. gameplay-performance e2e for frame time. New e2e: press repeat and read data-match-state.

## U3a. Set-piece routines in the engine
- exists: Takers for penalty, free kick and corner (models/tactics.model.ts:85-88, chooseRestartTaker in core/football/set-pieces.ts:8). arrangeRestart (set-pieces.ts:58) puts everyone in place in one jump at elapsed 0; attackers take five fixed BOX_SPOTS (line 31) by strength, defenders stand goal-side, one short outlet (line 112). The delivery goes through cross() to the best runner (rules/restarts.ts:108, actions/pass.ts:34).
- missing: Any routine or run. During the wait only the taker, and for hand-kept penalties the keeper, are updated; the others stand still and get a 1.2 s decision cooldown with their intent at their own spot (set-pieces.ts:46-47). crossLaunch leads the runner by his current velocity, so a standing man gets the ball to feet and head, not into a run.
- change: Optional field Tactics.setPieces?: { corner?, freeKick? } with string ids. Corner: standard, nearPost, farPost, edge, short. Wide free kick: standard, farPost, layOff. Each routine is data: start spots, run targets, the target man and high/driven/short. Missing or 'standard' must take exactly today's path with no extra rng draw. On release set intentX/intentY to the run target and a fitting cooldown, and aim at the arrival point: crossLaunch reads only x, y, vx and vy of the runner, so it can take the run target with zero velocity; pass the chosen man as cross()'s existing 'forced' argument. Pick run targets reachable within the flight time (rough/speed), otherwise the ball arrives first. A stick direction from the human overrides the routine's target. Scale spots by pitch size for five-a-side, or keep routines to the full pitch. Leave AI teams on standard first; giving them routines by style belongs with step T.
- reuse: placeBoxPlayers and its put helper, placeShortOutlet, cross/crossRunner/crossLaunch, isCrossedRestart, rule.runUp as a model for timed run-ups (restarts.ts:135-147), tryHeader.
- risk: Determinism: use m.rng only and no Math.pow or ** (engine-golden.spec.ts:84-89 scans for it). With standard as default the golden hashes stay; any AI use changes them and the balance corridor. Checkpoints already store whole tactics (arcade-match.ts:805) and old saves simply lack the optional field. Existing quirk found: placeBoxPlayers passes side*1.6 into an offset that is multiplied by side again (lines 43 and 53), so the extra defender is always shifted towards +y and is not mirrored between the two corner sides, and he does not cover the near post as commented; fixing it changes hashes, so keep it separate. Too strong a routine makes corners the best attack: cap goals per corner.
- verify: football-rules.spec.ts:24-60, gameplay-balls-v3.spec.ts:142 (corner into the box), match-flow.spec.ts:58-62, goalkeeper.spec.ts:138, engine-golden.spec.ts unchanged, npm run balance:check. balance-check.ts has no set-piece figures today; add corners, shots and goals per corner by routine.

## U3b. Choosing routines on the tactics page and during the match
- exists: Tab 'setpieces' in features/tactics/tactics.page.html:218-234 with four cards (captain, penalty, free kick, corner), each a suggestion and a select. setTactic and mutateWithUndo (tactics.page.ts:286, 384) already give saving and undo. Presets only overwrite their own keys (tactics-analysis.ts:113), so new fields survive a preset change.
- missing: Routine choice, a picture of the runs, and a way to call another routine at the restart. InputFrame.tacticX/tacticY exist but are always 0 and nothing reads them (match.model.ts:207, match.page.ts:1594).
- change: Below the corner and free-kick cards add a radio row with the routines and one small inline SVG of the penalty area with start points and arrows, drawn from the same data the engine uses. In the match show the active routine in the restart hint and let D-pad left/right (tacticX), a key and a touch tap cycle it while the player's own corner or free kick waits; feed it through MatchCommand so that replays of inputs stay deterministic. Placement then has to be run again after a change.
- reuse: setTactic, mutateWithUndo, setPieceLabel pattern, hintsFor cases 'corner' and 'freeKick' (match-hints.ts:125-131), Tactics clone in the undo snapshot.
- risk: tactics.page.scss is 17.2 kB of source; the component style budget warns at 21 kB and fails at 24 kB, so use shared classes. Adding tacticX edges to the engine is safe for golden runs because all commands there carry 0. Re-arranging mid-restart bumps placement: increase teleportEpoch so players are not interpolated across it.
- verify: tactics-v2.spec.ts, save-v7.spec.ts (old save without the field loads), e2e/tactics-workspace.spec.ts, styles:check, i18n:check. New unit test: choice survives save, preset change and checkpoint restore.

## U3c. Preview and markers at set pieces (listed as an open point)
- exists: Pass ring, flight dots and shot cone for open play in core/football/aim-preview.ts. The docs' claim of no preview at goal kicks and no markers at set pieces is confirmed.
- missing: Cause found: aimingActor returns null unless the rule phase is playing or advantage (aim-preview.ts:52). aimPreview and shotCone also require ball.ownerId to be the actor (lines 88 and 108), but during a restart it is null until the kick (restarts.ts:31, 75). passPreview needs football.passTarget, which is only updated in handleActions, and step() returns before that during restarts (arcade-match.ts:376-379).
- change: Add a restart branch for the human's own restart: find the taker with chooseRestartTaker, read rule.phase and actionHeld, and compute the same delivery as updateRestart. To avoid two diverging versions, first extract a pure planRestartKick(m, taker, command) from restarts.ts:83-111 and use it for both kick and preview. Show the target ring, flight dots and landing spot; for direct free kicks the cone.
- reuse: crossRunner, crossLaunch, choosePass, passLaunch, longGoalKick, shotFor/shotPlan/shotLaunch, updateAim and updateReceiverMark in three-pitch.renderer.ts:1531-1612 (meshes exist already, so no new draw objects).
- risk: The preview must not draw from m.rng or write state. Set-piece strikes set m.ambientFlags only for the kick (restarts.ts:81-82, 123), so a cone computed without those flags shows the wrong scatter: pass the flags in rather than setting them on the match. Extracting the plan must keep the order of rng calls (m.rng.bool(0.7) at line 88) or golden hashes change. Keep the assist levels: manual shows little.
- verify: aim-preview.spec.ts and passing-finishing.spec.ts (extend: previewed receiver equals actual receiver at corner, free kick, goal kick; stateHash identical with and without preview calls), engine-golden.spec.ts, scene pictures with tools/scene-capture.mjs corner.

## U4a. Two players: engine model for a second human
- exists: One human only. controlledSide is fixed in the constructor (arcade-match.ts:140, 272), with one selectedPlayerId (181), previousInput (191) and actionHeld (192). isHumanControlled (996) compares with that one id. About 197 references in 22 files under src/app/core, 93 of them in arcade-match.ts and 30 in switching.ts.
- missing: A second seat, with its own side, selected man, input history, charge, and the per-human fields kept in m.football: selectionUntilTick, switchCandidate, switchMarks, switchCycle, manualTick, autoSwitch, secondDefender, secondEffort, queuedAction, passTarget, ignoreRelease, goalCall.
- change: Introduce a HumanSeat holding those fields and an optional second seat. Keep today's public fields as the active seat and add withSeat(seat, fn) that swaps them, so most functions stay as they are. step(dt, first, second?) runs handleSelection, second defender, requestRun, ultimate and handleActions once per seat; actor loops and queries take the seat of the actor. Places needing real edits: duel.ts:133, kick.ts:112, tackle.ts:60/170, dribble.ts:14/43, keeper.ts:157, keeper-body.ts:62-67/218, reception.ts:91/106-108/151, release.ts:41-48, aerial.ts:41, restarts.ts:61-66, arcade-match.ts:392-420, 1565, 1571, 1938, 2030, 2058. Split currentAttackDirection into screen direction (for sticks, set by the camera, i.e. seat 1) and attackDirection(side) (for neutral aim, arcade-match.ts:1167): today they coincide, but player 2 attacks right to left on the shared picture and would otherwise steer mirrored. In co-op exclude the other seat's man in switchOrder, bestControlledActor, automaticChoice and selectReceiver; a pass to the other human's man must not move the passer's selection onto him.
- reuse: switching.ts, handleActions, updateRestart, isHumanControlled, attackDirection(side), the existing neutral second argument EMPTY_MATCH_COMMAND.
- risk: Highest of the step. Without a second seat every branch and rng call must be identical, so all 15 golden hashes must stay. In stateHash and checkpoint add the seat only when present, JSON.stringify drops undefined. Fairness in versus: the home side gets better accuracy, first touch and tackling (homeComposure 0.18 at tuning.ts:20, used in arcade-match.ts:1934, reception.ts:100, tackle.ts:176) and aiLevel gives each side a different level; both need a neutral setting for local versus. Overlap with step T, which edits the same AI and switching files: finish T first. swapping per tick must not allocate noticeably.
- verify: engine-golden.spec.ts unchanged, defending-switching.spec.ts, keeper and duel specs, balance:check and solo:check. New spec: same seed and two scripted inputs give equal hashes; seats never hold the same man; screen-right moves both players to screen-right in both halves; each can tackle, pass and take his own restarts; result roughly even over mirrored matches.

## U4b. Two players: gamepads, menu and haptics
- exists: readInput and the substitution screen read only navigator.getGamepads()[0] (match.page.ts:1535 and 895; the original plan cites the outdated line 1356). One TickInputBuffer (163), one PressGate, one set of bindings. GamepadMenuService uses the first pad that exists (gamepad-menu.service.ts:74), haptics the first pad with a motor (haptics.service.ts:59).
- missing: Assigning pads to seats, second buffer and gate, second player pausing, rumble on the right pad. Existing bug: if the only pad sits in slot 1 or higher, menus work but the match ignores it because slot 0 is null.
- change: Small GamepadSeats service: join by pressing A, seat keeps the pad index, reconnect returns to the same seat. Move the pad half of readInput into a pure function commandFromPad(pad, prefs, gate, buffer, previous) used for both seats; keyboard and touch stay with seat 1. Allow keyboard against gamepad too, which also makes the mode testable with one pad. MENU on either pad pauses: keep previous buttons per pad in GamepadMenuService. gamepadDisconnected pauses only for an assigned pad and names the player. haptics.pulse gets an optional pad index and its busy/rank state per pad. Setup lives on the quick-match page: 'against each other', 'together'; pass it through an optional localPlayers field in ExhibitionRequest.
- reuse: TickInputBuffer, PressGate, radialAxes, aimFromSticks, buttonFor, quickTeam/smallSidedTeam, ExhibitionService.
- risk: Both seats share one binding set at first; say so in the page. Fix the slot-0 bug as its own small commit because it helps single players now. Restrict the mode to exhibitions, which never write checkpoints (match.page.ts:1635); quick matches are not knockout ties, so the shoot-out with its single controlledSide (shootout.ts:91, 168, 203) is not reached. Two real pads, and different browsers' pad ordering, cannot be tested here.
- verify: tick-input.spec.ts, gamepad-menu.service.spec.ts, haptics.service.spec.ts. New e2e with a faked getGamepads returning two pads, using the init script of e2e/gameplay-movement.spec.ts:47-51, plus one with [null, pad]. match-interface and mobile-match-layout e2e for regressions.

## U4c. Two players: picture, HUD, pause
- exists: One selection ring and arrow (three-pitch.renderer.ts:399-402, 821-823, 858), one player card and tag (2091-2099), camera on ball and the selected man (1046-1067), aids for one player (1531-1636). Render state carries one controlledPlayerId (match.model.ts:465).
- missing: Second ring, tag, card and marks; a camera that does not favour player 1; hints, stats and tactics for the second side.
- change: Optional second controlled id in MatchRenderState and MatchSnapshot. Second ring and arrow in a second colour with a different shape, 'P1'/'P2' on tags. With two humans the camera follows the ball mainly and widens so both controlled men stay in view, with a limit. In versus show pass and shot aids per player only as small ground marks; hide the key-hint line. Pause menu: mentality, pressing and width act on controlledTeam only (arcade-match.ts:575-593), so give each side its own column or, as a first version, let the AI handle player 2's substitutions as it does now (arcade-match.ts:1569-1571) and say so in the menu.
- reuse: Existing ring geometry and materials, drawPlayerTag, drawPlayerCard, hud-layout.ts boxes, aimPreview/passPreview/shotCone called inside withSeat.
- risk: About two to six extra draw calls, well under the limit of 250. aimPreview and flightLanding reuse module-level buffers (aim-preview.ts:33-36), so two previews in one frame overwrite each other: draw or copy each result before computing the next. three-render-state.ts:50 copies controlledPlayerId explicitly and must copy the second one. Two full cards may not fit on small screens; the mode can require a desktop-size view.
- verify: hud-layout.spec.ts, match.page.spec.ts, match-hints.spec.ts, scene-capture picture with two seats, gameplay-performance e2e for frame time and draw calls.

## U5a. Optional: daily challenge with fixed seed (cheapest, do first)
- exists: Challenges take a seed for teams and match (challenges.page.ts:66-69), dayKey(date) exists in core/legends/legends-engine.ts:313, hash32 in core/visual-identity.ts. Legends mode has its own daily tasks (legends-engine.ts:327).
- missing: A daily variant. Changing only the seed would hardly change anything visible: shot and free-kick spots are fixed arrays (challenges.ts:107, 111).
- change: Derive challenge type, spots, weather and side from new Rng(hash32(day key)); one card on /challenges with today's best and a streak. Store under a separate key, not in ChallengeRecords, because saveChallengeResult looks the id up in CHALLENGES.
- reuse: ChallengeController with an optional spots argument, medalFor, ExhibitionRequest, meta.record type 'challenge'.
- risk: Low. dayKey uses local time; compute the day outside the engine and pass only the seed in. Medal thresholds were set for the fixed spots, so keep varied spots within similar difficulty. The five normal challenges must keep their fixed seeds and records.
- verify: game-modes.spec.ts plus a test that 30 day keys all finish and that the same day gives the same setup.

## U5b. Optional: tournament mode
- exists: Knockout logic for the career in core/career/cup.ts (createCup, advanceCup, recordCupResult), a four-round draft run in legends-engine.ts:191 onwards, twelve fixed clubs in quick-match.ts:30, knockout flag with extra time and shoot-out in the exhibition request.
- missing: A standalone bracket with its own storage and page.
- change: Eight or sixteen quick clubs, one bracket page, AI ties through MatchEngineService.simulateAsync, own tie through ExhibitionService with onResult. A small bracket function of its own is simpler than createCup, which expects leagues, weeks and career teams.
- reuse: quickClubs/quickTeam, simulateAsync, ExhibitionService.report, CUP_ROUND_LABELS, interactive shoot-out panel.
- risk: onResult lives in memory only: a reload during the match loses the tie, so store the bracket before kick-off. quickTeam ids change with home and away (quick-match.ts:51); map results by club index. Shoot-out supports one human, so no two-player tournament at first. AI ties take about a second or more each on this machine according to the log, so run them in the worker.
- verify: New unit spec (bracket always yields one winner, same seed same bracket), game-modes e2e pattern, shootout.spec.ts.

## U5c. Optional: photo mode
- exists: Pause keeps canvas and renderer alive. canvas.toBlob is already used for portraits (features/match/footballer-portrait.ts:55). HUD is a separate canvas, so the 3D picture is clean.
- missing: Free camera while paused, hidden menu, save button.
- change: Entry in the pause menu; orbit, height, zoom and field of view with mouse, touch and sticks; optional depth of field once step V5 adds it. Render and call toBlob in the same task, because the match renderer is created without preserveDrawingBuffer (three-pitch.renderer.ts:365).
- reuse: renderer.render with previous = current, broadcast-camera.ts, updateCamera early-return pattern used by the intro and touchline shots (three-pitch.renderer.ts:1114-1125).
- risk: Low for the simulation, since nothing steps. Free camera can show stadium backs and low detail levels. Do it after step V so camera code is changed once.
- verify: New e2e: tick unchanged before and after, exported picture not empty; scene-capture for a sample.

## U5d. Optional: replay editor with video export (cut first)
- exists: ReplayRing holds 720 frames, 12 s (replay-ring.ts:8); a goal keeps the last 360 (arcade-match.ts:1546). Interpolation and camera choice exist (interpolateThreeReplay, replay-director.ts).
- missing: Everything for editing and exporting; no use of MediaRecorder or captureStream in src, e2e or tools.
- change: If wanted, limit it to: play the last goal, choose among the existing four shots, export the canvas as a video when MediaRecorder is available.
- reuse: pickReplayShot, renderer replay path, frozenReplay.
- risk: Video format differs by browser, encoding costs frame time, WebKit is already the least reliable test target, and the frame copies cost memory if several goals are kept.
- verify: replay-director.spec.ts and a feature-detected e2e in Chrome only.

## Key files
C:\Meine Projekte\pitch-legends\src\app\core\services\arcade-match.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\challenges.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\set-pieces.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\rules\restarts.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\switching.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\aim-preview.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\actions\pass.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\tick-input.ts
C:\Meine Projekte\pitch-legends\src\app\models\match.model.ts
C:\Meine Projekte\pitch-legends\src\app\models\tactics.model.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\match.page.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\match.page.html
C:\Meine Projekte\pitch-legends\src\app\features\match\three-pitch.renderer.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\live\match-hints.ts
C:\Meine Projekte\pitch-legends\src\app\features\tactics\tactics.page.ts
C:\Meine Projekte\pitch-legends\src\app\features\tactics\tactics.page.html
C:\Meine Projekte\pitch-legends\src\app\features\challenges\challenges.page.ts
C:\Meine Projekte\pitch-legends\src\app\features\quick\quick.page.ts
C:\Meine Projekte\pitch-legends\src\app\core\services\exhibition.service.ts
C:\Meine Projekte\pitch-legends\src\app\core\services\gamepad-menu.service.ts
C:\Meine Projekte\pitch-legends\src\app\core\services\haptics.service.ts
C:\Meine Projekte\pitch-legends\src\app\engine-golden.spec.ts
C:\Meine Projekte\pitch-legends\src\app\game-modes.spec.ts
C:\Meine Projekte\pitch-legends\e2e\gameplay-movement.spec.ts
C:\Meine Projekte\pitch-legends\e2e\main-menu.spec.ts
C:\Meine Projekte\pitch-legends\tools\scene-capture.mjs
C:\Meine Projekte\pitch-legends\tools\balance-check.ts

## Blockers
Nothing in step U needs a download.
Two real gamepads are needed to confirm U4 (join, reconnect, rumble, browser ordering). It can be built and tested with faked pads; report it as not tested on hardware.
Product choices with a workable default: co-op and versus both in the first version (default: yes, quick match only), player 2's substitutions by the AI (default: yes), and whether AI teams use routines (default: not in U; decide with T, because it changes golden hashes and balance).
U4 should follow step T, since both change switching and AI files.
This checkout has no tmp folder, so tmp/gameplay-step.js and tmp/fulltest.sh named in the handoff prompt are missing; use the manual test list in the prompt. The prompt also names another working folder (PitchLegends-Sicherung), while the user asked for C:\Meine Projekte\pitch-legends.

## Commits
fix(match): read the connected gamepad wherever the browser lists it
feat(training): add a playable tutorial and free training with instant repeat
feat(tactics): choose set-piece routines and show where the delivery goes
feat(match): play locally with two people, against each other or together
feat(modes): add a daily challenge (optional)
feat(match): add a photo mode to the pause menu (optional, after step V)