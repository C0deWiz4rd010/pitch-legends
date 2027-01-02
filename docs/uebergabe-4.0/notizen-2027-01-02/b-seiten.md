# B3 step 0: last faults of title, founding and overview
Done: commits 841656a (manager, beard, crest), 45aef81 (ball), 21a6277 (armband, message, club name, calm mode rule).
- Build: `node tmp/b2/title/build.mjs production tmp/b3/dist`. Browser tests: `bash tmp/b3/t.sh <log> <file ...> [-g ...]` (port 4341). Any script with the game served: `bash tmp/b3/with.sh node <script>` (starts and stops the server itself). Helpers: `tmp/b3/lib.mjs`.
- Calm mode: transitions take 0 s now everywhere, no longer 1 ms. Nobody in src listens to transitionend. Animations still take 1 ms.
- Armband: `wear()` says whether it moved, `settle()` repeats until three frames are quiet.
- Old test run against the old build: 3 of 4 armband tests red (844x390 in calm mode at the start, 190 px off).
- Ball: `written()` in title-layout.ts lists the boxes, `wallsBeside()` in title-juggle.ts turns them into limits.
- Manager: `generateManager(..., look)`; `NewGameOptions.managerLook` is the number of rolls.
- Pictures: new-*.png, men2.png.
## After the pause, 02.01., 10:40
- Nothing was left open in this step; no code changed. Fresh build and everything measured again: title, free-training, centre-back 28 of 28 (e2e-2.log), seven more files 30 of 30 (e2e-3.log), unit tests of the title 168 of 168, sameworld 40 worlds, 0 differ.
- Whole unit run: 3 of 1915 red, balance-v5, engine-golden, passing-finishing (lane E has engine files open). Port 4341 is free.
- Next in M3: the next pages after tmp/m2/PLAN.md; the rooms step has its own notes in RAEUME.md.

# B3 rooms: the first four
Done: commit 1e64fae (pegs, tactics, cafe, shed with their feet, app-room with `-flat`, `-upright`, `-foot`). Everything about it in RAEUME.md. Rest of the rooms: another agent, plan there.

# B3 steps 6 and 7: market and training (agent "market")
- Inventory with ticks: tmp/b3/market.md. Pictures: tmp/b3/market/final. Pictures again: `bash tmp/b3/market/b2.sh <out> "name|route|save|WxH|flags|steps" ...` (waits while other lanes' files do not compile). Browser tests: `bash tmp/b3/market/t.sh <log> <file ...>`, port 4344.
- tmp/b3/market/stage.py puts only own lines of a shared sheet into the index.
- Controller: pad.mjs walks from the filters through the list and back. reach.mjs counts too few on the market because the list grows while it runs.
- `shared/drill-name.ts` (squad agent) was not committed yet, so training.page.ts keeps the German drill names itself (`GERMAN_DRILLS`). Once that file is in, the page can take it.

# B3 steps 4 and 5: modes and tactics (agent "play")
- Inventory with ticks: tmp/b3/play.md. Pictures: tmp/b3/play/{m2,m3,m4,t3,t4}. Again: `bash tmp/b3/play/bl.sh <out> 'name|save|route|WxH|flags' ...`; browser tests `bash tmp/b3/play/t.sh <log> <file ...>`, port 4343, on the build in tmp/b3/play/dist. left-match needs a development build (it reads window.ng).
- Doors: build_menu_corridor.py runs build_menu_places.py up to `furnish()`; `places=<file>` takes another copy of it. Packed by tools/menu-kit/pack-corridor.mjs. Raw renders removed after packing, the final pictures of the render stay in tmp/b3/play/f1.
- Lit doors only through `doorsOf()` in features/modes/doors.ts.
- Title: `titleLayout()` no longer takes `career`; the note "Neu hier?" hangs in the ticket place, so phones keep that row free with and without a career.
- Tactics: chalk.ts draws, movement.ts asks the engine, shape.ts changes the eleven, magnet-drag.ts pushes, words.ts explains.
- Controller: an element with data-held gets the arrows first (gamepad-menu.service.ts).
- Next: German role names belong into data/roles.ts once lane E is done; then words.ts can read them.

# B3 rooms: the other twelve
Done: desk, booth, workshop, fence, trophies, trophies-far, cage, pitch, pitch-evening, tailor, boots, boiler and the cardboard ground in five levels. Names in `Place`, `/kit` shows all. Zones, jokes, sizes, how to use the cardboard ground: RAEUME.md.
- Checks: `peaks.sh public/assets/menu/rooms .webp`, build, `game.mjs tmp/b3/rooms/dist tmp/b3/rooms/g2 <rooms>` (all exit 0). Pictures of /kit in every room: tmp/b3/rooms/g2.
- `app-room` sets the dark writing for `fence` by itself.
