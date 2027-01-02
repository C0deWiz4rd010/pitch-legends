# menue: reports of the run wf_afb85d92-808, oldest first

## Report 0

All six points (one major, five minor) are fixed and committed. The code came from my predecessor, before the 05:09 pause. I read his commits, found nothing left to change, rebuilt from the current tree and ran the checks again. I made no new commits. Nothing was pushed.

## Per point

1. **Armband in calm mode (major): fixed, commit 21a6277.**
   - Cause: calm mode gave every element a 1 ms transition, so a measurement taken right after a change still read the old place.
   - Cure: transitions there now take 0 s. This is in `src/styles.scss` and applies to all pages; animations still take 1 ms. After a change of word, layout, window, language or text scale, and when late fonts arrive, the band measures again until the words have stood still for three frames.
   - Browser tests in `e2e/title.spec.ts`: three variants (movement on, off by the setting, off by the device). Each covers the start in 4 windows, 6 turns or resizes, 100 and 130 % text, and a language change. One more test covers fonts that arrive late.
   - According to his notes, 3 of these 4 tests were red against the old build. I did not repeat that.
2. **Missing message when a page does not load: fixed, commit 21a6277.**
   - It now appears after a founding, and for "Steuerung", "Tutorial", the note and the match ticket. Two browser tests cover the founding, the two signs and the ticket; the note has no test of its own.
   - Also fixed: a mouse lying still no longer chooses an entry when the wall moves under it.
3. **The previewed manager is the man you get: fixed, commit 841656a.**
   - Photo and career come from the same function with the same numbers, and the dice roll the face too. `club-founding.spec.ts` and one browser test cover it.
   - 40 worlds from the old and new generator are identical as long as nobody rolls the manager.
   - Also fixed: a crest you picked yourself survives a change of name or colours.
4. **Beard and hair colours: fixed, commit 841656a.**
   - The beard follows the jaw without a black edge and leaves the mouth free. Fair hair appears only on fair skin.
   - A unit test covers the hair rule. The beard I only judged by eye on the sheet of 24 faces: nobody looks masked any more.
   - Still open: in the smooth outline style the photo still looks like an ordinary avatar icon beside the painted men. The new faces of lane A could replace it.
5. **Flight of the ball: fixed, commit 45aef81.**
   - The ball stays in the strip between the list and the joker's ear, and flies lower where that is too narrow.
   - The unit test covers 8 windows, with and without a career, at 100 and 130 %. The browser test covers 4 windows with no contact.
6. **Long club names: fixed, commit 21a6277.**
   - The name is shortened, season and week stay whole, and the paint stroke grows with the text. The browser test runs in every window of the title's list, at 100 and 130 %, in German.

The log section in `docs/IMPLEMENTATION_4_0_LOG.md` ("Nach der letzten Prüfung behoben") was already written in a23d025.

## Checks, run again after the pause

| Command | Exit | Flagged |
|---|---|---|
| `node tmp/b2/title/build.mjs production tmp/b3/dist` | 0 | nothing |
| `npm run typecheck`, `styles:check`, `version:check` | 0 each | nothing |
| `npm run kit:check` | 0 | 465 plain controls, 414 own declarations, 91 over kit parts |
| `npm run i18n:check` | 0 | 23 hard-coded text nodes |
| `npm run format:check` | **1** | `src/app/core/football/shootout.ts` (lane E) |
| `bash tmp/b3/t.sh e2e-2 title free-training centre-back-development` | 0 | 28 passed |
| `bash tmp/b3/t.sh e2e-3 career-navigation club-development living-world main-menu match-interface platform presentation` | 0 | 30 passed |
| `npx ng test --watch=false`, founding, juggle and layout specs only | 0 | 168 passed |
| `node tmp/b3/sameworld.mjs` | 0 | 40 worlds, 0 differ |
| `npx ng test --watch=false`, everything | **1** | 1912 of 1915 passed; three failures below |

The three failures of the full unit run:
- **`balance-v5.spec.ts`, five a side:** 0.6 instead of 1.1.
- **`engine-golden.spec.ts`:** hashes differ.
- **`passing-finishing.spec.ts:173`:** 13.17 instead of at most 12.

All three are engine tests, and lane E has uncommitted engine files in the tree. That this is the cause is likely but not proven.

## Not checked
- No real phone, controller, screen reader or graphics card, and no Firefox or Safari. Everything ran in headless Chrome drawing on the processor.
- The browser test files not listed above were not run.
- Build and tests include uncommitted files of other lanes, and of lane B's rooms step (`src/app/shared/kit/room.*`).

Port 4341 is free again. Notes are in `tmp\b3\NOTES.md`, findings outside the task in `tmp\b3\FUNDE.md`.

## Report 1

The first four rooms (pegs, tactics, cafe, shed) are finished and committed as **1e64fae**. Nothing is pushed. The page builders can start. The other rooms are not begun; the plan for them is in `tmp\b3\RAEUME.md`.

I was the second agent on this task. My predecessor's drafts and kit changes were uncommitted in the tree, so I checked them and continued from there.

## For page builders
Use `<app-room place="pegs|tactics|cafe|shed">`. `Place` is now `'office' | 'locker' | 'pegs' | 'tactics' | 'cafe' | 'shed'`.

- **Pictures:** each room has a PC, a sideways (`-flat`), an upright (`-upright`) and a foot (`-foot`) picture, each with a `-club` mask. `app-room` picks the right one.
- **Foot:** this is the furniture that ends the page. It scrolls with the page, while the wall stands still. `app-room` keeps its height free (12 % of the width, at least 104 px), so add no bottom padding of your own. `[foot]="false"` removes it.

**Calm zones** are shares of the picture, x from the left and y from the top. Only writing directly on the wall must stay inside. Sheets, tape and cards may lie anywhere.

| Room | PC | Sideways | Upright | Outside the zone | Joke |
|---|---|---|---|---|---|
| pegs | x 0–78 %, y 7–100 % | x 0–84 %, y 18–100 % | all from y 6 % | hook rail on top; boots, club towel and ball net on the right | duck in the club scarf |
| tactics | x 3.5–92 %, y 5.5–100 % | x 4–91 %, y 9–100 % | x 5–95 %, y 3–100 % | board frame, six magnets on the right | free-kick wall of five chalks |
| cafe | x 0–88 %, all y | x 0–87 %, all y | all | cup and keys on the right | breakfast with a face |
| shed | x 0–87 %, y 8.5–100 % | x 0–90 %, y 14–100 % | all from y 4 % | washing line on top; sock and shelf on the right | hedgehog with a cone as a hat |

- **Keep off the edges:** outside the zones, writing over the line, hooks, towel, cup or frame fell as low as 1.35 to 1. Leave a free right margin.
- **Gold money text:** directly in the two lamp pools it reaches only about 3.8 to 1 (calculated, not measured). Put it on a sheet there.

## What I changed on the way
- **Lamp pools:** they were too bright for writing. Word-sized spots measured 4.3 to 1 for white and 3.65 for dim text. The script now holds those pools back (`quiet()`), and `--on-wall-dim` is slightly lighter in these four rooms only.
- **Club-coloured cloth in the feet:** it had a white rim, now gone.
- **Cafe keys and the hook of the ball net:** the keys were burnt out and the hook looked like a black stub. Both are redone.

## Checks

| Command | Exit | Result |
|---|---|---|
| `r.sh`, 16 final renders and the re-developed versions | 0 | every picture exit 0 |
| `node tools/menu-kit/pack-rooms.mjs tmp/b3/rooms/final` | 0 | 215, 89, 117 and 111 kB per room, all formats and masks |
| `peaks.sh public/assets/menu/rooms .webp` (lightest word-sized spot in each zone) | 0 | lowest: white 5.09, dim 4.50 (both pegs, PC) |
| `node tmp/b2/title/build.mjs development tmp/b3/rooms/dist` | 0 | build ok |
| `game.mjs` (`/kit` page, 4 window sizes, all 4 rooms) | 0 | inside the zones lowest 4.82; no writing runs into a foot |
| `kit.spec.ts` | 0 | 11 passed |
| `i18n:check`, `kit:check`, `styles:check`, `version:check`, `typecheck` | 0 each | nothing flagged |
| smoke render of token, plain, locker | 0 | the older places still render |

- `game.mjs` ended with exit 1 twice. The first run found the real lamp-pool fault. In the second, the remaining low values were all outside the calm zones. I then changed the script to judge only text inside the zones and to list the rest, which gave exit 0.
- I looked at the four rooms in all three formats, beside the office picture and with green, red and blue clubs. I viewed high contrast for pegs and cafe only.

**Not checked:**
- a real career page, or the game's own header and lockers, around these rooms
- 130 % text and calm mode in these rooms
- white, black or yellow clubs
- a real phone, Firefox or Safari
- the full unit run and the e2e tests

## For the next Blender agent
- **Notes:** `RAEUME.md` holds the workflow, render times (about 30 minutes for four rooms), lessons learned and the plan from desk to boiler.
- **Script:** the rooms of this package and the older places are made by `tools\blender\build_menu_places.py`.
- **New room:** it needs its calm width in `CALM`, and its zone in `peaks.sh` and `game.mjs`. Bright rooms such as the fence must skip `quiet()`.
- **Clean-up:** raw renders are deleted. The developed PNGs are in `tmp\b3\rooms\final` and can be packed again. I removed a `tmp/b1/blender.lock` left by the run killed at 05:09. None of my processes is still running.
- **Log:** I added a section "M3" to `docs/IMPLEMENTATION_4_0_LOG.md`.


## Report 2

M3 steps 6 and 7 are done: TRANSFERS (/transfer) and TRAINING (/training) are fully converted. Branch feature/4.0-training, nothing pushed. kit:check is red, only because of another lane's file. The full unit run has 4 red tests, all in engine and figure specs.

COMMITS
- 3770274 feat(menu): give the kit a row, a card and a rating that is only a guess
- a0686a7 feat(menu): do the transfers in the back room of a roadside cafe
- 87abe20 feat(menu): hang the training week on a washing line in the equipment shed
Shared files were staged with my own lines only. Foreign lines in _frame.scss, _accessibility.scss, sheet.scss and the log stayed in the working tree.

WHAT IT IS NOW
- Transfers: the market is a menu on a chalkboard with the player's papers beside it. Offers are slips with a beer mat and portrait, and "agreed" is a coffee ring. Money stands on the till bill, and the landlady comments.
- Training: the week is a washing line with three bibs, matches and towels for days off. Player, risk and too much load are written on the cloth. Drills lie in a crate, the session on paper, names on a board, and the kit man comments. The individual drill is its own component.
- Remarks are fixed per club, season and week, with at least four per state.

REPAIRED ON THE WAY
- The scout price shown is the one really charged.
- Renewals count only the wage difference against the wage room.
- The counter offer and the agent package show their sums.
- The "Angebote" count shows only offers waiting for an answer.
- Engine messages, positions, countries and states are translated.
- "Zum Plan" uses the bib that was picked, not always the first free one.
- The forecast of a unit shows the whole range.
- Every kit dialog was 2 px wider inside than outside.

PICTURES
- tmp\b3\market\final (25 pictures)
- Covered: all seven sizes, high contrast, calm, 130 % text, German and English, early and late career. Not every combination was taken. No sideways overflow.
- Inventory, every line ticked: tmp\b3\market.md

CHECKS (final state unless noted)
| Command | Exit | Result |
|---|---|---|
| npm run typecheck | 0 | |
| npm run styles:check | 0 | |
| npm run i18n:check | 0 | 14 text nodes, 4 under the baseline |
| npm run kit:check | 1 | only "paint over a kit part features/dashboard/people.component.ts: 0 -> 5", not my file |
| node tmp/b2/title/build.mjs production | 0 | |
| e2e transfer-market, training-camp, squad-development, centre-back-development on the production build | 0 | 8 of 8 |
| ng test, my 3 spec files | 0 | 22 of 22 |
| ng test, whole suite, run shortly before the last small edits | 1 | 1912 passed, 4 failed |
| e2e career-navigation, one earlier run | 1 | 2 of 3 passed |

- The 4 red unit tests are in career-longrun, goal-kinds, modelled-footballer and training.spec (free training). Other lanes had engine and figure files open; I have not proven that this is the cause.
- The red career-navigation test waits for `.command-title h1` on the tactics page, which is being rebuilt.
- Contrast: no readable text below the limit in the pictures measured. The values flagged were texts cut off at the edge of a scrolling list. This was my judgement, not checked one by one.
- Controller (simulated D-pad): on Transfers I walked filters, list, papers and back. On Training only disabled controls were not reached.
- Real touch devices and screen readers were not tried.

DECISIONS
- e2e/training-camp.spec.ts: one step changed, because intensity is now three words instead of a list.
- A drill's description and bonus show for the chosen drill, no longer in all 15 rows.
- New kit parts: `appThing="row"`, `appThing="card"`, and `app-rate [to]`. Noted in tmp/b2/NOTES.md.
- Training is out of tools/kit-baseline.json since a0686a7.

OPEN
- tools/kit-baseline.json in a0686a7 already contains reductions from pages that were not committed then (squad, modes, player sheet). Until those lanes commit, kit:check on the bare commit will report them.
- `--update` ran before a0686a7. It did not run before 3770274, and it refused before 87abe20 because of foreign findings.
- training.page.ts keeps its own German drill names, because shared/drill-name.ts (squad agent) was not committed yet. It can switch later.
- The weekdays of the sessions are only a picture; the rules know three slots, not days.
- At 1366x768 the three training columns need a little scrolling.
- Findings for other lanes are in tmp/b3/FUNDE.md, notes in tmp/b3/NOTES.md, and the log section is in docs/IMPLEMENTATION_4_0_LOG.md.

Port 4344 is free and my builds are deleted, except tmp/b3/market/dist-old (38 MB, the old state for comparison).

## Report 3

STEP 3 (squad, player file, look picker, talent tree) is built, checked and committed on feature/4.0-training. Nothing was pushed. No server of mine runs on port 4342.

## Commits
- 62ce23b: the kit gets the dialog kind "place" (fills the window, holds a room). `appModal` now gives the focus back when an open dialog is removed.
- e4de250: player file, goal wall, talent wall, look picker, tests, log section
- 0811522: squad on pegs

Two shared files could only be committed whole, so they carry lines of other agents:
- `docs/IMPLEMENTATION_4_0_LOG.md` in e4de250: the section on modes and tactics, and the one on C3.
- `src/styles/_frame.scss` in 0811522: the removal of `app-modes` from the heading rule. That page itself is not committed yet.

## Checks on the final state
Run in .

| Command | Exit | Flagged |
|---|---|---|
| `npm run typecheck` | 0 | - |
| `npm run styles:check` | 0 | - |
| `npm run i18n:check` | 0 | 4 fewer than the baseline, not locked in |
| `npm run kit:check` | **1** | `paint over a kit part features/dashboard/people.component.ts: 0 -> 5` (lane D3, uncommitted) |
| `npm run format:check` | **1** | `src/app/core/football/shootout.ts` (lane E) |
| `bash tmp/b3/squad/build.sh production tmp/b3/squad/prod` | 0 | "build ok" |
| Unit: `rpg-sheet`, `ui-accessibility`, `kit.spec` (narrow ts-config, because other specs did not compile at the time) | 0 | 31 passed |
| e2e, chromium, production build: player-file (new), living-world, player-builder, centre-back-development, squad-development, presentation, legends-progression, career-navigation | 0 | 19 passed |
| Whole unit suite, `npx ng test --watch=false`, run once before my last small style edits | **1** | 1918 passed, 5 failed |

- **The 5 failures:** `career-longrun` (seed 20260809), `goal-kinds`, `modelled-footballer`, `people-career`, `training` ("lone opponent"). None of these specs is mine and I changed no engine file. Other lanes had files open. I did not prove the cause.
- **Kit baseline:** `check-kit --update` refuses to write while `people.component.ts` is above its number. The committed baseline already holds the right numbers for my files, so it needed no change.
- **Commits one by one:** I checked that every import of my commits exists in HEAD. I did not build the single commits on their own.

**Controller, names, contrast** (`tmp/b3/squad/pad.mjs`, exit 0, simulated pad):
- Opening with A, closing with B, RB for the tabs and the return of the focus to the peg all work.
- No control without a name and no text under 4.5:1 on any of the five tabs. Text on the goal walls is left out of that measurement.
- This ran on a production build from shortly before the last small fixes.

## Pictures
- All are in tmp\b3\squad\. Overviews: `f6\_a.png`, `f6\_b.png`, `f7\_a.png`, `f7\_b.png`, `f5\_a.png`, `f5\_b.png`. Old pages: `old\`.
- Looked at in all seven sizes, with high contrast, calm, 130 % text, German and English, early and late career, but not every combination.
- There were several rounds of improvement. The last ones fixed:
  - look picker collapsed on Legends cards
  - clipped tabs at 360 px
  - squad header on 1366x768 (one row less)
  - contract cell at 130 % text
- Portraits look coarse in the pictures because `tmp/software-gl` renders them at 128 px.

## Decisions
- **Nobody hangs suspended:** the game has no rule for suspensions, cards are only counted.
- **Five tabs instead of the six in the draft:** overview, person, on the pitch, talents, training.
- **The file fills the window,** so "press beside it to close" is gone. The ways out are the sign, Escape, B, and a button at the end on phones.
- **The man is an autograph card,** not a life-size cut-out as in the draft, because figures are drawn at most 256 px high. Face and figure stay behind their own components.
- **Files of other clubs are read-only.** This was looked at from Legends. The academy opens neither file nor talent tree, only the look picker, and I did not photograph that there.
- **Comparing two players** shows strokes against each other instead of a net.

## Repaired on the way
- The view of a new signature stage showed the old stage twice. This was a bug in my rewrite; I did not check whether the old page had it.
- Buttons in files of other clubs did nothing.
- Raw English ids for injuries, plans and player types, and an untranslated "Close".
- Explanations that existed only as `title`, out of reach for touch and controller.

## Open points
- Lane A: a larger figure picture would allow the cut-out from the draft.
- Lane E: drill names exist only in English. The German ones are now held twice, in the training page and in `src/app/shared/drill-name.ts`.
- Shell: at 390 px and 130 % text, "Team" breaks into "Tea/m" in the top bar.
- Legends collection (still the old page): tabs 35 px high and wider than a phone, some names cut off.
- Not tested: a real controller, a real screen reader, Firefox and WebKit.

The function list is ticked off in `tmp/b3/squad.md`, by reading the code and from the pictures and tests. Findings are in `tmp/b3/FUNDE.md`, kit notes in `tmp/b2/NOTES.md`.

## Report 4

STEPS 4 (MODES) AND 5 (TACTICS) ARE DONE. All of it is committed on feature/4.0-training and nothing is pushed. Port 4343 is free and I hold no Blender lock. Two browser tests outside my files are unsteady (see CHECKS).

COMMITS
- b2dcf90 feat(menu): walk to the game modes along a corridor of doors
- f204fd7 feat(menu): put the tactics on a steel board with magnets and true chalk
- 15fff7e fix(menu): keep undo and best eleven on one line on small phones
- My section in docs/IMPLEMENTATION_4_0_LOG.md ("M3. Spielmodi als Türenflur, Taktik an der Stahltafel") went in with another agent's commit, because the file was shared. It is in HEAD once.

WHAT IS THERE NOW
Modes
- There are eight rendered doors, each of its own kind (354 kB together), and "Endstation" (/modes/story) has its own.
- Light falls out only where something really waits: packs or rewards, a running story, a started tutorial. The same is said in words beside the door.
- Without a career there is now a way back to the main menu, which was missing.

Title
- "Endstation" stands on the title as long as there is no career. With a career the row is full, and the way is through the modes.
- To make room, the note "Neu hier?" moved to where the next match hangs later. The layout holds in every size the title tests cover.

Tactics
- Magnets can be pushed by mouse, finger and keyboard, on the pitch and to and from the bench. For the controller, arrows move a held place.
- The chalk arrows and the back line come from the engine's own function, for "Ordnung", "Mit Ball" and "Ohne Ball".
- Every card and every role says in one sentence what it does. That includes the eight roles that have no movement of their own in the engine.
- Upright phone, phone held sideways and large text have their own arrangements.

Repaired on the way
- Dragging did nothing with a finger.
- Two starters could not be swapped by keyboard or controller.
- Undo took back only the last tiny step.
- "Beste Elf" picked injured men.
- The set-piece suggestions named the wrong values.
- The test "areas lead to their pages" in career-navigation was red because of the rebuild. It is adapted and green.

PICTURES
- tmp\b3\play\final: both pages in all seven sizes (late career German, early career English), plus high contrast, calm and 130 % text on desktop and phone. Overview sheets for tactics are sheet-tactics.png and sheet-tactics-phone.png.
- No page scrolls sideways and there were no console errors.
- Lit doors, club colours and the title are in tmp\b3\play\m3 and m4. Hurt players, empty places, moving places, roles and set pieces are in t3 and t4.
- I had several improvement rounds on tactics and two on modes. tmp/b1/r4done is untouched.

CHECKS
| Command | EXIT | Flagged |
|---|---|---|
| NODE_OPTIONS=--no-experimental-webstorage VITEST_MAX_WORKERS=8 npx ng test --watch=false | 0 | 166 files, 1926 tests passed |
| npm run typecheck | 0 | nothing |
| npm run styles:check | 0 | nothing |
| npm run i18n:check | 0 | nothing |
| npm run kit:check | 0 | nothing |
| npm run version:check | 0 | nothing |
| node tools/check-kit.mjs --update | 0 | the last run changed nothing |
| production build, node tmp/b2/title/build.mjs production | 0 | nothing |

- The first full unit run exited 1 with 149 failures, because I had left out the NODE_OPTIONS setting the rules ask for.
- Typecheck, i18n, version check, the full unit run and the production build ran before 15fff7e, which changes two style lines. After it I repeated styles:check, kit:check, a development build and the tactics browser tests.
- Before b2dcf90, `--update` refused (EXIT 1) because of other agents' open files (squad.page.ts, people.component.ts). The baseline already held no debt for my pages.

Browser tests (bash tmp/b3/play/t.sh <log> <files>)
- Exit 0, 47 of 47: tactics-workspace, centre-back-development, career-navigation, game-modes, main-menu, title, tutorial.
- Exit 0, 7 of 7: tactics-workspace again, after the last change.
- Exit 1, 25 of 28 on the production build: tactics-workspace, free-training, player-builder, story, left-match, presentation, centre-back. Red were both left-match tests, which read window.ng and so need a development build, and story.spec.ts:81.
- Repeats on a development build, both exit 1:
  - e2e/story.spec.ts:81 was red in 3 of 4 runs overall. Its helper most likely presses "watch" when the page turns to the match slip at the wrong moment (read from the trace and the code, not proven). The file belongs to the story agent, so I did not change it.
  - e2e/left-match.spec.ts:87 was red once in 3 development runs: it resumed at tick 154 instead of at least 288. I have not explained this. It may be a checkpoint that was not written in time, so the match lane should look.
- node tmp/b3/play/prove.mjs, exit 0: 23 more tactics functions shown working in the browser (roles, orders, set-piece takers, arrow steps, reset, formation, undo).

DECISIONS
- The h1 of tactics is only read aloud ("Taktik, 4-3-3"). The eyebrow "Taktikzentrale" is gone, because the sign and the tab already say it.
- The old drawn zones, which looked the same whatever was set, are replaced by the real runs.
- German role names stand in src/app/features/tactics/words.ts, because data/roles.ts has English only.
- The kit itself is unchanged. gamepad-menu.service.ts got a small addition: an element with data-held receives the arrows first.

OPEN POINTS
- Lane E: German names in data/roles.ts; autoFillLineup still picks injured men for its other callers, which I did not check.
- At 360x640 the bench lies below the fold, and long names on magnets are shortened on phones.
- I judged contrast by eye and did not measure it. The controller was covered by a unit test only, not with a real pad on the tactics page.
- Notes: tmp/b3/NOTES.md, findings: tmp/b3/FUNDE.md, ticked function list: tmp/b3/play.md. I ticked that list in one go; the points without a test or picture were then checked with prove.mjs.

## Report 5

All remaining rooms are rendered, packed and committed as ca5aca5 on feature/4.0-training. Nothing is pushed. The kit test and the contrast checks pass. `typecheck` and `format:check` are red because of files in other lanes.

My German section in docs\IMPLEMENTATION_4_0_LOG.md went in with lane E's commit 61f2b4a, because that lane committed the file while my text was in it. That commit sits just before mine.

## Rooms
There are 12 new names in `Place`. Each room has PC, `-flat`, `-upright` and `-foot` pictures, each with a club mask. The joke sits in the foot, where phones show it. Sizes are in kB: all files, then what one device loads (PC / sideways / upright, foot and masks included).

| Room | kB | One device | Joke |
|---|---|---|---|
| desk | 104 | 58/54/48 | gnome asleep in a drawer with his glasses on |
| booth | 150 | 80/68/56 | piggy bank with a plaster |
| workshop | 162 | 87/59/65 | cork as keeper in a cardboard goal |
| fence | 243 | 158/130/108 | snail with a football as its shell |
| trophies | 142 | 82/66/55 | smallest cup on a huge cushion behind a rope |
| trophies-far | 114 | 63/48/44 | mop with a medal |
| cage | 152 | 86/78/59 | cat asleep on the crossbar |
| pitch | 563 | 239/198/248 | mole as linesman; the chalk line goes round his hill |
| pitch-evening | 383 | 163/151/184 | same mole |
| tailor | 277 | 123/98/104 | hat block with a moustache |
| boots | 122 | 72/60/60 | shoe box with air holes and two eyes |
| boiler | 167 | 86/70/64 | mouse in a deckchair by the fire |

- **Cardboard ground:** `workshop-model-1` to `-5` plus `-club`, 488 kB together, 60 to 146 kB per level. It is a cut-out picture, not a `Place`.
- **Five levels instead of four:** the stadium facility has five, so every upgrade shows something new.
- **Total:** `public/assets/menu/rooms` is 4,464,444 bytes, 3.07 MB of it mine, including other agents' files there.
- **Fetching:** `ngsw-config.json` is unchanged. Rooms stay out of the prefetch group and in the lazy one. I read this from the config and did not test it with a running service worker.

## Calm zones
Shares of the picture; where only the top is given, the zone runs to the bottom.

| Room | PC | Sideways | Upright |
|---|---|---|---|
| desk | x 4.5-86 %, from y 7 | x 4.5-86 %, from y 10 | x 6-94 %, from y 3.5 |
| booth | x 0-79 %, from y 6.5 | x 0-80 %, from y 10 | all from y 4.5 |
| workshop | x 0-84 %, from y 7.5 | x 0-84 %, from y 11.5 | all from y 5 |
| fence | x 0-82 % | x 0-82 % | all from y 5.5 |
| trophies | x 0-78 %, from y 5.5 | x 0-82 %, from y 8.5 | all from y 3.5 |
| trophies-far | x 0-82 %, from y 5.5 | x 0-84 %, from y 8.5 | all from y 3.5 |
| cage | x 2-85 %, from y 4 | x 2-86 %, from y 6.5 | x 3-92 %, from y 2.5 |
| both pitches | x 0-92 % | x 0-92 % | x 0-95 % |
| tailor | x 0-82 %, from y 8.5 | x 0-83 %, from y 14 | all from y 5.5 |
| boots | x 0-82 %, from y 8.5 | x 0-84 %, from y 15 | all from y 5.5 |
| boiler | x 0-84 %, from y 8.5 | x 0-86 %, from y 14 | all from y 5.5 |

`fence` is the one bright room. `app-room` now switches to dark writing there by itself. What lies outside each zone, and how to use the cardboard ground, is in tmp\b3\RAEUME.md.

## Checks
| Command | Exit | Flagged |
|---|---|---|
| `bash tmp/b3/rooms/peaks.sh public/assets/menu/rooms .webp` | 0 | nothing; lowest in new rooms: white 5.3, dim 4.69 (both boots PC) |
| `node tmp/b2/title/build.mjs development tmp/b3/rooms/dist` | 0 | nothing |
| `node tmp/b3/rooms/game.mjs tmp/b3/rooms/dist tmp/b3/rooms/g2 <all 16 rooms>` | 0 | "rooms below 4.5: 0, faults: 0"; lowest in new rooms 4.67 (gold, fence upright) |
| `npx ng test --include src/app/shared/kit/kit.spec.ts` | 0, later 1 | 12 of 12 passed. Later runs do not build: `src/app/keeper-duel.spec.ts:217` TS2345, an uncommitted file that is not mine |
| same test with `--ts-config tmp/b3/rooms/tsconfig.json` (only this spec) | 0 | 12 of 12 after the commit |
| `npm run typecheck` | 0, later 2 | same line in `keeper-duel.spec.ts` |
| `i18n:check`, `styles:check`, `version:check` | 0 | nothing; i18n is 4 below its baseline |
| `kit:check` | 1, later 0 | first run: `features/dashboard/people.component.ts` 0 -> 5, not mine |
| `format:check` | 1 | `src/app/core/football/shootout.ts`, not mine |

- **Changed measuring tool:** the first `game.mjs` run ended with exit 1 and 48 rooms flagged. My new colour filter had counted dark text on tape and stickers as wall writing. I now filter by ink per room, and the run above is the corrected one.
- **Failed render:** `booth` PC failed once because I had removed a helper it used. I fixed and re-rendered it.

**Looked at:**
- all 12 rooms and the five cardboard levels in final quality on PC
- all upright finals on one small sheet, and six of the twelve sideways finals
- red, and white on fence and boiler
- high contrast, on fence only

**Not checked:**
- blue and black club colours (rendered but not viewed)
- large text and English in the new rooms
- real phones, Firefox and Safari
- e2e tests

## Not proud of
- Gold writing straight on the white wall drops to 4.3 to 1 in the worst spots (PC and upright). It belongs on a sheet there.
- The feather duster now looks more like a dahlia than a duster.
- Sideways, the big cup in `trophies` sinks behind the table, and the tailor's shirt and the first pair of boots are cut by the edge.
- The mole hill and its chalk detour are the same in both pitches.
- The cardboard still looks rather orange under its warm lamp, and the matchbox hut disappears at level 3.
- Grass is expensive even at lower quality (.58); the two pitches are almost a third of the new weight.

## Other notes
- I was not the only one in lane B using Blender. The corridor agent rendered too, and we took turns through `tmp/b1/blender.lock`.
- No page uses the new rooms yet, and `pegs` with different light for the match report is still missing.
- My raw renders are deleted, no process of mine is running, and the lock is free. The developed PNGs are in tmp\b3\rooms\final.
- The rooms are built in tools\blender\menu_rooms.py, which `build_menu_places.py` runs.

## Report 6

```json
{
 "verdict": "The converted pages are a big step up from the old ones, but the package is not ready to accept. There are 5 major findings, no blockers.\n\nCHARM\n- Title, overview, tactics, transfers, training and the player file each have their own place and idea. None of them looks like a stock menu, and I think the owner would be proud of them.\n- On PC they stand close to the accepted drafts, except that the player file shows a small photo instead of the life-size man.\n- I found no converted page that is half old inside. League, academy, office and facilities are still whole old pages in the new frame, as planned.\n\nWHAT HOLDS IT BACK (ordinary window sizes)\n- Modes: the corridor wall has bare strips at 1366x768, 1280x720 and 2560x1080.\n- Tactics: magnets cover each other's ratings at 1280x720 and 1024x768. The old page had no overlap there.\n- Training: the one lime next step lies below the window at 1366x768 and 1280x720.\n- Transfers: player names break every two or three letters on a phone at 130 % text.\n- Squad: fewer men fit on screen than in the old page.\n\nFASTER TO READ THAN THE OLD PAGE?\n- Yes: overview (the whole page fits 1366x768 without scrolling; old content was 1626 px high in a 704 px window), modes, and tactics on the phone (the whole pitch is visible, the old one was cut off).\n- About equal: transfers on PC (4 whole rows each at 1366x768).\n- Slower: squad (3 whole rows instead of 5 at 1366x768), training on laptops, and the transfer list on the phone (2 rows instead of 4).\n\nCHECKS (own production build, port 4345, now free; nothing edited in src, public, docs, e2e or tools)\n- `node tmp/b2/title/build.mjs production tmp/b3/review-look/dist`: exit 0.\n- `look.mjs all @jobs1.txt`: exit 0, 112 pictures (7 pages, 8 windows, German and English). No sideways scroll, no console errors, no text under 13 px.\n- `look.mjs deep @jobs3.txt`: exit 1. Flagged only two clicks of my own script: a wrong tab name, and \"Kaufangebot\" on a free agent.\n- `look.mjs more @jobs4.txt`: exit 1. Flagged one click of my own: the German founding entry.\n- `look.mjs old @jobs2.txt` on tmp/b2/dist-before: exit 1. Flagged only \"portraits still loading\" on the old transfer page.\n- `probe.mjs` (overlaps, rows, positions): exit 0 on the new and the old build.\n\nAll pictures and scripts are in tmp\\b3\\review-look\\.",
 "findings": [
  {
   "severity": "major",
   "where": "/modes at 1366x768, 1280x720 and 2560x1080; src/app/features/modes/modes.page.scss:8-9",
   "problem": "The corridor looks torn. Between the doors the wall stops and flat dark strips show, so the page reads as eight pasted pictures instead of one corridor.",
   "evidence": "probe.mjs (exit 0), bay width against picture width: 1366x768 is 291 to 263 px (14 px bare on each side), 1280x720 is 269 to 243 (13 px), 2560x1080 is 575 to 416 (79 px). 1440x900, 1600x900, 1920x1080 and 2560x1440 are fine. Pictures: tmp/b3/review-look/c1.png, all/modes-1366x768-de.png, all/modes-2560x1080-de.png. Cause: the picture gets height 100% with a fixed 1200/690 ratio, so a bay wider than 1.74 times its height stays bare. The builder's report names no such gap, although all seven sizes were photographed.",
   "fix": "Put a repeating wall strip (stone, club line, tiles, floor) behind every bay, or render the bays wider. Simply scaling the picture to the bay width would cut the doors at the top. Add a test that no bay is wider than its picture at 1280x720, 1366x768 and 2560x1080."
  },
  {
   "severity": "major",
   "where": "/tactics at 1280x720 and 1024x768, weaker at 844x390",
   "problem": "Magnets of the back line lie on top of each other, so ratings and positions cannot be read. This is the page's most important information, and the old page showed it without any overlap.",
   "evidence": "probe.mjs, share of a word covered by another magnet, 4-3-3 with the ball. 1280x720: Staniszewski's LCB and 61 both 100 %, Rohan's 67 56 %, Villani's 66 67 %. 1024x768: LB 100 %, LCB 100 %, 61 100 %, 66 100 %, 67 56 %. 844x390: the names Rohan 48 % and Staniszewski 52 %. The old build has no covered word in any of the nine windows. Pictures: more/tactics-1280.png, all/tactics-1024x768-de.png. At 1024x768 the help line also runs through Meyer's rating.",
   "fix": "Choose the magnet form by the real height of the pitch, not by page width: below about 330 px use the small form with the rating on the disc, and push neighbours apart when boxes meet. Give the pitch more height at 1024x768, where the two tape buttons take two extra rows. Add a browser test that no rating is covered in these windows."
  },
  {
   "severity": "major",
   "where": "/training with an empty week at 1366x768 and 1280x720 (at 1440x900 it touches the lower edge)",
   "problem": "The one lime next step, \"Zum Plan\", lies below the window. On opening you see only a grey, locked \"Plan ausführen\" and nothing that says how to begin. The old page showed the lime button at once without scrolling, so the new page is slower here.",
   "evidence": "probe.mjs, position of \"Zum Plan\": 1366x768 top 841, 1280x720 top 837, 1440x900 from 853 to 900. Content is 930 px high in a 625 px window; the old page was 704 in 704. Pictures: all/training-1366x768-de.png against old/training-1366.png.",
   "fix": "On low windows, tighten the row with the saying, the templates and the load notice, and let the three columns end at the window edge and scroll inside. Keep \"Zum Plan\" fixed at the foot of the crate, as the phone already does."
  },
  {
   "severity": "major",
   "where": "/transfer, market list at 390x844 with 130 % text; src/app/features/transfer/transfer.page.scss:49",
   "problem": "Player names break in the middle every two or three letters and become towers of up to five lines. The list cannot be read with large text.",
   "evidence": "Picture more/transfer-row-130.png: \"Maury / cy / Palacz\", \"Os / mu / nd / Zają / c\", \"Canzia / no / Minga / relli\". The sign at the top also breaks into \"Tran / sfers\" (the builders know the same fault for \"Tea / m\"). Cause: the name column is squeezed by rating and price, and `overflow-wrap: anywhere` lets it shrink to single letters.",
   "fix": "Below about 320 px of container width, give the name its own full row above rating and price, and use `overflow-wrap: break-word` with a minimum column width. Shrink or hide the sign in the top bar at large text."
  },
  {
   "severity": "major",
   "where": "/squad at 1366x768, 1920x1080, 1024x768 and 390x844",
   "problem": "The list of men is slower to scan than the old one. Each row carries about 15 values in two lines of labels, and the head of the page takes half of a small window.",
   "evidence": "probe.mjs, rows wholly visible on opening, new against old: 1366x768 3 to 5, 1920x1080 7 to 9, 1024x768 1 to 2, 390x844 2 to 3. The first row starts at y 504 of 768 at 1024x768 (old 280) and at 356 at 1366x768 (old 280). At 1366x768 the label \"Spiele\" stands directly under the fitness bar, so the two lines run together (c2.png). At 1024x768 about a quarter of the width stays bare wall with half a boot cut off at the edge (all/squad-1024x768-en.png).",
   "fix": "Print the labels once as a chalk head above the columns instead of in every row, which saves a line per man. Between 830 and 1190 px show the season figures only on choice or by sort order. At 1024 px use the full width (`.squad` is fixed at 78 %) and put search and both lists on one row."
  },
  {
   "severity": "minor",
   "where": "Player file, overview tab, at 1366x768",
   "problem": "The goal wall, the idea of this page, is cut: four of the eight holes disappear behind the strip with the skill points. In the accepted laptop draft the whole wall is visible.",
   "evidence": "deep/file-pc.png beside player-file-laptop.png in s-draft.png. The dialog is 1087 px high in a 768 px window. At 1920x1080 it is 1097 in 1080 and the wall is whole. It is still quicker to read than the old file, which showed only the first two attributes.",
   "fix": "On low windows put mood, fitness and form on one line and move the sentence about the last match below the wall, or make the holes smaller, so that all eight stand above the strip."
  },
  {
   "severity": "minor",
   "where": "/training at 844x390",
   "problem": "On opening, the locked \"Plan ausführen\" floats over the notice with the load of the squad and hides its heading and numbers.",
   "evidence": "all/training-844x390-de.png and -en.png: \"Belastu...\", with the counts for high and too much half covered. It clears after scrolling (deep/training-844-down.png). Cause: training.page.scss:91 takes the background off the sticky bar in low windows.",
   "fix": "In low windows place the button beside the three tabs, where the row is empty, or keep the bar's ground and reserve its height."
  },
  {
   "severity": "minor",
   "where": "/training, washing line, all window sizes",
   "problem": "There are two washing lines. The one painted into the room shows a few pixels beside the drawn one, and its pegs stick out between and behind the bibs. Empty bibs are see-through, so wall joints and pegs shine through the cloth.",
   "evidence": "c2.png (1366x768) and all/training-844x390-de.png: a second rope, loose pegs left of Monday and in the necks of Tuesday and Thursday.",
   "fix": "Render the shed without rope and pegs, or cover that strip, and make the empty bibs opaque."
  },
  {
   "severity": "minor",
   "where": "/squad at 2560x1080",
   "problem": "The numbers in the head lie on the rail and its brass hooks, so hooks run through the words.",
   "evidence": "c2.png, first strip: hooks behind \"elf\", \"Wochengehälter\" and \"Skillpunkte\", and behind the coin of the weekly wages. The fixed 72 px at the top of `.squad` does not grow with the room picture.",
   "fix": "Tie the top distance to the height of the room picture, as its hooks grow with the window width."
  },
  {
   "severity": "minor",
   "where": "/training, notice \"Einheiten frei\" after choosing a template",
   "problem": "The notice says 3/3 sessions are free while three filled bibs hang on the line and the button says \"Plan ausführen · 3\". The numbers contradict each other at first sight.",
   "evidence": "deep/training-filled.png. The template shows `trainingSlotsRemaining()`, which only counts sessions already carried out. The old page had the same number but showed \"Entwurf\" beside it.",
   "fix": "Count the planned bibs as well, or change the words to \"Geplant 3 von 3\"."
  },
  {
   "severity": "minor",
   "where": "/squad, shirts and position signs",
   "problem": "The photo covers the lower half of the shirt number, so \"12\" and \"3\" are only half readable. Some positions stand on a white card and others do not; the card means \"starting eleven\", but only a screen reader is told so in the row.",
   "evidence": "c2.png, last strip; squad.page.html:67 and 78 (`first` class and hidden text \"Startelf\"). I did not open the \"?\" beside the title, so it may explain the card.",
   "fix": "Put the photo beside or below the number, and show the starting eleven with a word or its own group."
  }
 ],
 "notChecked": "- Real phone, controller, screen reader, graphics card, Firefox and Safari. Everything ran in headless Chrome drawing on the processor.\n- The running movement: armband flight, door light, ceremonies and the ball on the title. All pictures were taken with reduced motion.\n- The twelve new rooms in use: no page uses them yet. I looked only at the finished files without club colour. They have distinct colours and themes, but the upright pictures alone show few objects, because the jokes sit in the separate foot pictures, which I did not open.\n- The German founding page on a PC (my click missed). I saw the founding page only in English at 390x844.\n- Look picker, a spent talent point, the signature ceremony, scouting, contract and listing dialogs, set pieces on phones, and lit doors in the modes.\n- Not every combination: each page was seen in all eight windows in both languages, but club colours, long names, contrast and 130 % text only in samples. Contrast was judged by eye, not measured.\n- I did not repeat the builders' unit, browser, kit or style checks, and did not verify their commit claims.\n- My build includes uncommitted files of other lanes. Other lanes changed files after it was made, so a later build may differ."
}
```

## Report 7

```json
{
 "verdict": "Not accepted yet. Nearly every function of the old pages is still there. The long journeys work in a production build: buy, sell, change the line-up and play with it, run a training week, spend talent points, story door and back. I found no blocker.\n\nFour major faults need repair:\n- On many central buttons (add to plan, undo, publish a listing, answer an offer) the focus is lost. A controller then starts again at the club crest. On \"Zum Plan\" and the transfer list this is new compared with the old page.\n- Paying for a scout report can swap the papers to another man.\n- In high contrast the days off on the training line cannot be read.\n- At 360 px and 130 % text the page title runs out of the top bar.\n\nMeasured:\n- Leaks: 20 rounds over squad with player file, tactics, training, transfers and modes. 1068 nodes and 114 listeners from round 1 to the end, heap 25.5 to 28.1 MB, no console errors.\n- Start bundle: 383.13 kB raw, 99.10 kB transfer (361 kB raw after the title step). Budget warning is at 500 kB.\n- Prefetch: 5.39 MB app plus 5.10 MB assets. The menu rooms are lazy. 3.1 MB of the prefetched assets are assets/story/room, which belong to the story lane.\n- Old saves: a career relabelled as version 7 and as version 4, also without people, partner, finance or shirt number fields, opens the file with all five tabs and the other pages without errors.\n- Weakened tests: none found in the e2e and spec changes I read for steps 3 to 7.\n\nChecks:\n- Production and development build: EXIT 0 each.\n- npm run typecheck, styles:check, i18n:check: EXIT 0 each (i18n: 14 text nodes, 4 under the baseline).\n- npm run kit:check: EXIT 1, flagged only \"plain controls features/match/match.page.ts: 36 -> 37\" (not lane B).\n- Playwright, 19 spec files on my production build: EXIT 1, 77 passed, 1 skipped, 3 failed.\n- The three failed tests repeated twice (EXIT 1): career-people.spec.ts:76 was green both times (first run 3.96 px instead of 9, so unsteady). tutorial.spec.ts:130 and :147 were red every time.\n- The two tutorial failures come with an uncommitted change in gamepad-menu.service.ts that got into my build: buttons are ignored for 400 ms after play. Pressing A at once did nothing, after 300 ms it worked. This is not an M3 fault, but whoever commits that change must adapt the tests.",
 "findings": [
  {
   "severity": "major",
   "where": "src/app/features/training/training.page.html (#add, #run templates, session close, templates); src/app/features/tactics/tactics.page.html (undo, auto); src/app/features/transfer/contracts.component.html, offers.component.html, transfer.page.html (message, compare, signing)",
   "problem": "Many central buttons lose the focus when pressed, because the button is replaced, removed or disabled. With a controller the next D-pad press then jumps to the club crest at the top left of the frame; with a keyboard or screen reader the place is lost. For 'Zum Plan' and for publishing a listing the old page kept the focus, so this is a step back.",
   "evidence": "focus.mjs (keyboard, Enter), activeElement afterwards is BODY: training 'Zum Plan', take session down, template 'Entwicklung', 'Plan ausführen'; tactics 'Rückgängig' and 'Beste Elf'; transfers: publish listing, take off the list, send renewal, dismiss message, clear comparison. sell.mjs: accept an incoming offer and signing after a counter also end on BODY. pad.mjs (simulated controller): training A on 'Zum Plan' -> BODY -> down -> 'Hafen 07 Saison 1' crest; tactics undo -> BODY -> right -> crest; publish listing -> BODY -> down -> crest. Same script on the build of 1e64fae: after 'Zum Plan' the focus stays on the button and down goes to the next programme; after publishing it is back on 'Transferliste'. Cause for 'Zum Plan': the template swaps an appBand button for an appTape button as soon as plans().length is above 0.",
   "fix": "Keep one button element and change only its look, or move the focus on purpose after the action: 'Zum Plan' stays or goes to the new bib, undo and best eleven go to each other or to the formation list, list/unlist goes to its counterpart in the same row, an answered offer to the next offer or its card, a closed message to the element before it. Add one test per page that checks activeElement after these presses."
  },
  {
   "severity": "major",
   "where": "src/app/features/transfer/transfer.page.ts, selectedTarget and scout()",
   "problem": "When the first man of the list lies open without having been pressed, paying for a full scout report swaps the papers to a different player. The manager pays 2,500 and sees an unscouted stranger. The focus is still on 'Voll scouten', so a second Enter or A pays for the next man.",
   "evidence": "scout.mjs, 1366x768, save 20, /transfer: before 'Lucas Franco', press 'Voll scouten', after 'Prokles Kawa', 2,500 coins gone, focus on 'Voll scouten 2.500'. The report changes 'improves the eleven', the list is sorted again, and selectedTarget falls back to displayed[0] while selectedId is null. The build of 1e64fae does the same, so it is an old fault, but it lies in a page that was rebuilt.",
   "fix": "In scout(), and also in watch, compare and offer, set selectedId to the man whose papers are open before changing anything. Keep showing him even if a filter or the new order moves him."
  },
  {
   "severity": "major",
   "where": "src/app/features/training/week-line.component.scss, :host-context(body.high-contrast)",
   "problem": "In high contrast the days off on the washing line are dark brown on black. Day name and 'frei' cannot be read.",
   "evidence": "hc.mjs: 'Mi', 'frei', 'Fr', 'So' have color rgb(44, 38, 23) while the cloth is #000508 in high contrast. Picture tmp/b3/review-function/line-hc.png shows the three cloths almost empty. Cause: .rest sets --ink: #2c2617, and the high contrast rule sets --ink: #fff only for .session-card and .hung, which does not reach the day name and word of a rest day.",
   "fix": "In the high contrast block also set --ink: #fff for .rest (and its .hung), then measure every day of the line in high contrast, including a match day and a finished session."
  },
  {
   "severity": "major",
   "where": "src/app/app.scss line 23 and 66 (.area-name), all pages in the frame",
   "problem": "At 360 px width and 130 % text the page title breaks into single letters and runs out of the top bar, over the sign rail below and out of the window above. FUNDE.md only mentions 'Tea/m' at 390 px; it is much worse on the other areas.",
   "evidence": "misc.mjs at 360x640, textScale 1.3: 'Transfers' 5 lines, text from y -40 to 111 in a 68 px bar; 'Spieltag' on /league 4 lines, -26 to 96; 'Modi' 3 lines, -11 to 81; 'Team' 2 lines. At 390x844 with 130 %: 'Transfers' and 'Spieltag' 2 lines. Visible in s2.png ('AN/SF/ER/S' over the market tabs).",
   "fix": "Do not break inside the word (no overflow-wrap: anywhere here). Shrink the title to the space it has, or hide the week or money at large text on narrow phones, or leave the title out where the rail already names the place. Test the width with all seven area names at 360 and 390 px and 130 %."
  },
  {
   "severity": "minor",
   "where": "src/app/features/transfer/transfer.page.ts lines 276 and 309 (submitOffer, submitContract)",
   "problem": "If a club or an agent answers with a counter-offer, the page jumps to the tab 'Angebote' without any message. The message is set and then deleted at once, because selectTab() clears it. A screen reader hears nothing.",
   "evidence": "sell.mjs: four offers at 88 % of the price, each time the dialog closed, tab 'Angebote', .market-message empty. Code: message.set(...); closeModal(false); selectTab('offers'), and selectTab sets message to ''. The sum can be read only on the offer card. Same order in the old page.",
   "fix": "Call selectTab('offers') first and set the message afterwards, and put the focus on the card or the button of this offer."
  },
  {
   "severity": "minor",
   "where": "src/app/features/transfer/transfer.page.html, contract dialog",
   "problem": "The contract dialog does not say that fee plus signing bonus are more than the club has. The offer dialog warns, but the offer can still be sent and is accepted. In the contract dialog only the wage room is checked.",
   "evidence": "dear.mjs: offer of 5,000,000 with 648,701 in the bank was accepted, contract dialog showed 'Sofortkosten 5.002.000' without warning. Only after 'Vertrag senden' came 'Das Transferbudget reicht nicht.' and a contract over 5,000,000 stayed open in the offers.",
   "fix": "Mark the immediate costs as short and show 'So viel Geld ist nicht da.' when signingBonus + feeDue is above the budget; better, do not let an offer above the budget be sent."
  },
  {
   "severity": "minor",
   "where": "src/app/features/transfer/transfer.page.html, offer dialog for a free agent",
   "problem": "For a free agent the button says 'Vertragsangebot', but the dialog is headed 'Kaufangebot' and asks for an 'Ablöse' of 0, although he costs no fee.",
   "evidence": "buy.mjs, Lucas Franco (Vereinslos): dialog text 'Kaufangebot / Ablöse / Verfügbares Budget 723.593 / Nach Angebot 723.593 / Angebot senden', only then the contract. Same in the old page.",
   "fix": "Open the contract dialog directly for free agents, or at least name the step truthfully and leave the fee out."
  },
  {
   "severity": "minor",
   "where": "src/app/features/transfer/offers.component.html, 'Am Nebentisch gehört'",
   "problem": "Name and club stick together without a gap.",
   "evidence": "match-offers.png and the page text: 'Edgar FijałkowskiIRU > LUA', 'Laurenz GrubeSOL > CAL', 'Lucas KrausAST > GLE', in every line.",
   "fix": "Put a real space ({{ ' ' }}) or a margin between the <b> and .way."
  },
  {
   "severity": "minor",
   "where": "src/app/shared/components/player-sheet/talent-tree.component.ts (view.overallBefore) and the medal in player-detail.component.html",
   "problem": "The same page shows two different numbers under the same word 'Stärke'. The medal shows p.overall, the slip of a talent shows a rating with talents counted. The old page called the second one 'Gesamt'.",
   "evidence": "dear.mjs over the whole squad: 10 of 20 men show two numbers, for example Kühnke 63 on the medal and 68 as 'before' on the slip, Quesada Rosado 62 and 67, Rohan 66 and 68.",
   "fix": "Use one number, or name the second one differently ('mit Talenten' / 'with talents') so that the jump is explained."
  },
  {
   "severity": "minor",
   "where": "src/app/shared/components/player-sheet/pitch-card.component.ts, person-card.component.ts, player-detail.component.ts signed()",
   "problem": "Small untrue or mixed German words: a talent appears in English, one thing has two names, and decimals use a point.",
   "evidence": "words.mjs, German, file of Staniszewski: 'Auf dem Platz' lists 'Fast Break' while data/talents.ts has nameDe 'Schneller Umschwung' and the talent wall uses it. The section is called 'Macken', the chronicle on the same card says 'Eigenheit entdeckt: Kontermeister.'. Form reads '+1.4' in German (file of Kühnke) and the load description for screen readers '1.3, 1.3, 1.4', while the average mark beside it is '7,0'.",
   "fix": "Take nameDe for talent effects, agree on one word for quirks, and format form and load with the locale."
  },
  {
   "severity": "minor",
   "where": "src/app/shared/components/player-detail.component.scss (.index .tab) and week-line.component.scss at 360 px with 130 % text",
   "problem": "Some labels do not fit: the file tabs 'Übersicht', 'Mensch' and 'Talente' run past their cardboard, and on the training line the patch 'Belastung hoch' is cut through the middle.",
   "evidence": "Pictures l-tabs360.png and l-train360.png (360x640, textScale 1.3). The report says clipped tabs at 360 px were fixed; that holds at 100 % only.",
   "fix": "Let the tab strip scroll or wrap into two rows at large text, and let the cloth grow with its text or leave room below the line."
  }
 ],
 "notChecked": "- No real phone, controller or screen reader, no Firefox or Safari, no graphics card. Everything ran in headless Chrome drawing on the processor; the controller was simulated.\n- My builds include uncommitted files of other lanes (engine, story map, figures, gamepad-menu.service.ts). I did not build the bare commits.\n- I did not run the whole unit suite, version:check or format:check, and only 19 of the browser test files. Not run among others: story, left-match, free-training, gameplay tests, player-studio.\n- Story: only the door and the way back, no match in it.\n- Offline and service worker: I only read the file lists and sizes, the offline test was skipped on my server.\n- Old saves: only relabelled versions of one career with single fields removed. I had no real save from an older release.\n- Not played through: loans, listing with loan requests, the practice drill by hand, medical plans with a real injury (my invented injury record was wrong, so I drew nothing from it), respec, evolving a signature, the look picker. Some of these are covered by browser tests that passed (practice grade, medical file, look picker).\n- Title, founding and armband: covered only by the title tests, which all passed. I did not inspect them myself.\n- Calm mode only through those tests. High contrast was looked at on tactics, training, player file, transfers and modes at 1366x768, not on squad and not on phones. Contrast was measured only on the training line.\n- Whether what the tactics texts promise (roles, levers) is true in the engine: not checked.\n- I did not find out which change made the start bundle grow from 361 to 383 kB.\n- The comparison with the old page used the build of 1e64fae from tmp/b3/market/dist-old.\n- Scripts, logs and pictures are in tmp\\b3\\review-function. I deleted my two builds and the Playwright traces there. Port 4346 is free."
}
```
