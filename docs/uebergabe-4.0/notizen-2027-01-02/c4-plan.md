# C4: keep the promises, then a hero in every team

Binding worksheet for the builder. Base: commit c5ab541. Since then other lanes changed eleven lines in `reception.ts`, `pitch-analysis.ts` and `tactical-intent.ts` (seen at 83ccb40, all for the small cage), and more lies uncommitted in the tree: run `git diff c5ab541 -- src/app/core src/app/data` first and repeat the test draft before you build. Line numbers may be off by a few. All numbers below come from that commit. The table with every promise, its text, its place, its class and its cure is `tmp/c4/promises.json`, the test draft is `tmp/c4/promises.spec.ts`, notes are in `tmp/c4/NOTES.md`.

Reading the numbers: "-6.6 of 18" means of 100 such situations 18 succeed without the effect and 11 with it. Felt means at least 5 points (2.5 for chances to score), 0.5 m in a three second run, or 5 stamina.

## 1. Where we stand

274 promises (12 actions, 23 traits, 36 quirks, 23 signatures, 23 evolutions, 96 talents, 14 drills, 4 boots, 23 roles, 4 philosophies and 16 more):

| Class | Rows | Who |
|---|---|---|
| works as promised | 69 | the shooting and pace traits, 3 actions with the 7 talents that unlock them, 8 quirks, two pairs of boots, 19 roles, 4 signatures, 9 evolutions, philosophies |
| works, but differently | 25 | path B of 13 situation signatures, visionary and bender (harm their owner), hound, iron-curtain, final-ball, libero, penalty-saver, trivela-pass with 3 talents, the overall number |
| too weak to notice | 138 | 67 talents, 26 quirks, 12 traits, all 14 drills, 9 signatures |
| never reached | 11 | poacher, second-wind, thread-pass, endless-runner, steady-hands, cat-reflex, node 9 of the keepers, weather and derby in calculated matches |
| no code | 28 | 8 actions with 14 talents, trait tandem, 4 roles, evolution of cat-reflex |
| hardly anyone gets there | 3 | ultimate and its key (11 of 2880 men are mythic), stage III |

Roles count as working when matches differ, which says nothing about the size.

The engine is not broken, it is quiet. Three reasons explain most of the table:

1. **Passing does not exist as a skill.** The scatter of a computer pass is 12 cm at 30 m with passing 70 and 8 cm with 90; a defender reaches 80 cm. +20 passing changes 0 of 72 passes. A whole side with +15 or -15 completes the same share of passes (96 matches). All traits, talents, signatures, drills, boots and bonds about passing hang on this one place.
2. **Nobody gets tired.** Outfield men finish with 72 stamina, every consequence starts below 50, 40, 35 or 30. A whole side with a drain of x0.4 ends 18 points fresher and plays the same.
3. **Single duels are thresholds.** `tackleWin`, `shielding` and `firstTouch` are asked in a few rare cases only.

What the layers add to whole matches (300 matches, paired, spread 0.12): full 2.57 goals, without signatures +0.04, without traits +0.01, without talents -0.11, without quirks -0.16, without all of it -0.18. Computer squads of a new career hardly have any talents. **So there is room: 2.57 in a corridor of 2.2 to 3.4.** The 3.09 of the project log was not reproduced; it was another state and other squads.

## 2. Rules for this package

- Human and computer obey the same rules: every cure sits in the engine, none in the input.
- `ACTION_CONTACT_TICKS` and `ACTION_DURATION_TICKS` stay. No `Math.pow`, no `**`. Randomness only from `m.rng`, and no cure may take one number more or less from it than described.
- Old saves and mid-match checkpoints load. New fields are optional.
- New strength replaces old bonuses. Nothing gets a second cap.
- One golden renewal for C4a, one for C4b, each with 500 matches and a reason in the log.

## 3. Commit C4a: the repairs

Work in this order, one local check after each step (`promises.spec.ts`: move it to `src/app/promises.spec.ts` first, unchanged, green with its list `OPEN` of 37 known failures). Each step takes its entries out of `OPEN`; the test turns red if a healed entry stays in the list.

| Step | What | Where | How strong | Price | Measured | Golden hashes moved by it alone |
|---|---|---|---|---|---|---|
| K5 | `linkPartner` is read | `arcade-match.ts` `partnerStrength` (1317): multiply by `m.hook(a, HK.linkPartner, 1)`, clamp to 1 | as in the data | none | the test draft turns from red to green with this one line; size small, because the bond itself is small | expected 0 (no such bond in the cases) |
| K2 | passing becomes a skill ("guile"): the cleaner the pass, the later the defender in the lane sees it | `actions/reception.ts` `interceptionReach`; `actions/pass.ts`: `throughLead` no longer lengthens the lead, a cross is aimed against its extra bend | reach x(1 - 0.9 g), g = (passing - 70)/100 + 1 - passError + 0.1 throughLead, clamp +-0.35. Neutral at passing 70 | a poor passer is read earlier | heals crosses and pass error, not the rest: cross +8.2 of 10 for +20 passing (0.1 before), bender -3.4 to +1.7, visionary -6.6 to +1.0, whole side with passError x0.7 +2.6 (1.0) passes of 68. Short pass 0.0, whole side with passing +-15 no difference | 15 of 15 |
| K3 | the keeper knows at the strike what he is | `ai/keeper-body.ts` `read()`: refresh his flags with `facingShot` and `updateSignatures` before `keeperReaction`; `cat-reflex` from x1.4 to x1.3 in `data/signatures.ts`, so that stage and path have room below the cap | as in the data | none | trait safehands -2.3 to -4.0 of 27, reflexes at best -3.4 to -6.7, cat-reflex 0.0 to -2.1 | 0 of 15 |
| K6a | shielding counts when he is pressed and in the shoulder duel | `actions/tackle.ts` `resolvePressureTackles`: rate x max(0.2, 1 - 2 shielding); `actions/duel.ts`: push + tackleWin - shielding | as in the data | none | bodyguard: keeps the ball +3.2 of 12 (at factor 3: +5.8), +0.18: +8.2. Shoulder duel with uneven men: -5.8 of 35 for the opponent | 2 and 3 of 15 |
| K6b | tackleWin pushes in the shoulder duel | the same line in `duel.ts` | as in the data | none | +0.05: +0.4 to +2.4 of 35, +0.1: +4.7, +0.2: +7.8 | with K6a |
| K6c | bent shots are aimed better by who bends them | `actions/shot.ts` `shotPlan`: sigma x 1/curve when finesse. The cone on the grass follows by itself | curve x1.4 | only bent shots | measured at 1/curve squared: +3.8 of 7, that is too much, so the first power; repeat the bench. Free kicks -0.8 (0.5), not improved | not measured |
| K6d | `velvet` and the boots `control`: first touch becomes dribbling under pressure | `data/traits.ts`, `core/rpg/equipment.ts`; texts | +8 / +3 and +5, `when: Cond.underPressure` | none | +2.7 of 84 touches, +4.9 of 33 tricks for +8 dribbling. **Tried and refuted:** time for the receiver by a tackle cooldown, -0.3 (0.9) | expected several (data) |
| K9a | signatures that never wake | `data/signatures.ts` triggers and texts: `poacher` requires `inOppHalf`; `second-wind` only `late`; `rock-in-surf` only `winning`; `endless-runner` and `steady-hands` always (`any: [0]`); `thread-pass` on `ballWon` | unchanged | none | per carrier and match: poacher 0.2 to 6.0, second-wind 0.0 to 1.0, rock-in-surf awake at 8 to 28 % of his actions, endless-runner and steady-hands 1 to 100 %. **Tried and refuted:** `thread-pass` on "received under pressure", 0.0. `ballWon` wakes `comet` 2.4 times, so expect that | expected several |
| K9b | stamina matters | `arcade-match.ts` 1041 to 1046 and 998, 1893 | drain x1.35 for everybody, pace falls from 65 on instead of 40, by the same slope | all men slower late | NOT measured. Measure first: pressing costs 9 to 10 points already. If goals leave the corridor or late play gets dull, tell the truth in the text instead | 15 of 15 |
| K10 | path B is a choice for situation signatures | `updateSignatures`: on path B he stays awake four seconds after the situation has ended (`runtime.until`, already in the checkpoint) | 4 s, and +10 % as today | 15 % weaker than path A | read from the sheet: today B is path A with less, for all 13 | 0 expected (nobody has stage II in the cases) |
| K8 | calculated matches know weather, derby and knockout | `match-engine.service.ts` `headlessConfig`, called from `season.service.ts` 73 | the function `expectedWeather` of the match page moves to `core/career` and serves both | none | 0 % of the time today | 0 |
| K11 | roles that do nothing | `tactical-intent.ts`: `sk` 4 m further out with the ball of his side (`keeper-ai.ts`), `stopper` steps out at 6 m instead of 4, `bpd` may carry the ball to the halfway line, `bwm` is the first presser; `data/roles.ts` German descriptions, mezzala text "wide", because the code sends him to 7 m from the touchline | one line each | the hole behind him | today identical matches | several |
| K12 | small honest numbers | `data/quirks.ts` situation quirks x1.6 in gift AND price, `data/traits.ts` +6 to +9 for wall, maestro, rock; training: only the drill chosen for this match counts, and it counts double | see left | the price grows with it | by the curve of the attributes: +5 dribbling 2.6 tricks, +8 about 4.5. Sets not measured together | all |
| K1 | actions without code are named honestly | `data/actions.ts` gets `ready: boolean`; `player-detail` and the talent tree print "Kommt mit den Spezialaktionen, bis dahin zählen die Punkte." / "Arrives with the special moves, until then the points count." | trivela-shot, rabona, knuckle-shot, heel-flick, punch-clear, spin-throw, launch-kick, keeper-sweep | none | 20 situations each and 160 rows: not one ball path changed | 0 |
| K7 | texts that say too much | see the list below | text only | | | 0 |

**Stop rule.** After K2, K3, K6 and K9a: 500 matches. Goals above 2.9, or passes outside 65 to 88 %: halve K12 before anything else.

**Balance with the cures K2, K3, K6a, K6b, K6c together (300 matches of real squads):** goals 2.71 (0.10) against 2.57 (0.10) before, without any effects 2.56, passes 68.5 %, fouls 0.78, tackles 1.07, draws 18 % (20 is the lower edge; spread 2.3), home wins 47 %. Goals, passes and fouls are inside the corridor. **Draws are below it (18 against 25 % before, two standard errors apart, so perhaps real): look at them first in the 500 matches.** Tackles are below it before and after (0.93 and 1.07); check whether the project counts them the same way. K8 to K12 are not in it.

**Passing is not finished with K2, say so in the log.** Three levers on the kick were tried over whole sides with passing +-15: the reach of the defender, a faster ball, five times the scatter. None moved completed passes by more than 2 of 68. 68 % of the passes reach the man they are meant for (12.6 m on average), 16 % go straight to an opponent, and those are 27 m long. So the loss is made when the pass is CHOSEN (`bestPassOption` in `ai/carrier.ts`), not when it is hit. C5 should let passing decide the choice: how closed a lane he still dares (`laneWeight`) and how far he sees (`far`). Until then the sheet should say "Flanken und Abwürfe" / "crosses and throws" wherever it promises pass error.

Not in C4, on purpose: the flat points of the talent tree (67 of 96 effect and action nodes are too weak; C5 replaces them by one effect per branch), the special moves themselves (C6), free kicks and corners (C7), stage III at level 15 for all rarities (R5).

### Texts to correct (German and English, both)

- visionary: "Seine Steilpässe sieht die Abwehr zu spät" / "The defence sees his through balls too late"
- bender: "Flanken und Schlenzer mit mehr Drall" / "Crosses and curled shots bend more". Nothing about free kicks.
- leader: three values +2 for himself; no word of leading others until R6 gives it.
- big-game-player and the like: "In K.-o.-Spielen" / "In knockout matches".
- hound, iron-curtain: either "er" instead of "die Mannschaft", or the two nearest men get the same effect. Decision: text now, the team version belongs to the hero moment.
- catapult: it wakes when he wins the ball, not after a save.
- penalty-saver: condition `penalty` instead of `facingShot`, value +8.
- evolution path B: "Path B: an awake signature lasts longer and returns sooner; signatures of a situation stay four seconds after it." The comment in `data/evolutions.ts` about cheaper running describes nothing that exists and goes.
- centre-back stopper: +0.05 instead of x1.05, which today is less than half a point.
- keeper branches, node 9 (shot spread for a goalkeeper): `keeperReach` +0.03 per rank.
- The sheet prints `player.overall`, which knows no talents. Print `staticOverall()` beside it: "78 (im Spiel 81)" / "78 (81 in play)".
- Key help and binding "Ultimate (Mythic)": see C4b.

## 4. Commit C4b: the hero moment

**Rule in one sentence:** each side has one star; good play fills his focus; the key (computer: the situation) wakes both his signatures for ten seconds; then the meter starts again.

| Piece | Decision | Ground |
|---|---|---|
| Who | `team.starId?` (optional, tactics page), otherwise the best outfield starter by overall + 2 x rarity rank. Substituted or sent off: the next one, the focus stays | a keeper only if chosen |
| Cost | 100, ten seconds (600 ticks) | common 9 s, rare 10, epic 11, legendary 12, mythic 13 as the visible worth of rarity (not measured) |
| Filling | own: pass 5, forward pass +7.5, interception 17.5, tackle 22.5, trick 20, shot 17.5, goal 55; the same deed of a team-mate one third; 0.125 per second | 1.23 moments per side and match; none 24 %, one 41 %, two 26 %, three or more 10 % (300 matches). The 24 % are stars whose focus is full and whose scene never comes: after 25 s of waiting the looser rule below applies, with which alone only 2 % got none |
| Strength | both signatures awake with power x1.6, plus `ULTIMATE_EFFECTS` for EVERY star, and his mates look for him (+0.03 in `bestPassOption`) | see measurement |
| What it replaces | his own signatures sleep otherwise. Team-mates keep theirs | total goals stay: 2.58 against 2.57, difference 0.00 (0.10) |
| Mythic | 13 s, rainbow ring, `ULTIMATE_EFFECTS` at x1.5 | keeps a larger version, not measured |
| Computer | **only when he himself is in the scene**: attacker or midfielder on the ball beyond the halfway line; defender (by `positionGroup`, not by archetype) within 8 m of an opponent who has the ball in his half. Looked at every 20 ticks. After 25 s: own side on the ball beyond halfway and he within 18 m; defender: opponent on the ball in his half | by archetype 29 % of the stars never got their moment |
| Human | the same key (KeyF, pad 8, touch). If his side has the ball and he is not steered, the steering jumps to him at once: without the ball the ten seconds pass unseen. Coach mode: the computer rule | follows from the measurement |

**Measured, 300 matches per line, always against a control in which the moment starts and has no power:**

| Trigger and strength | Goals of his side in the moment | of them his own | against |
|---|---|---|---|
| loose trigger, control without power | 84 | 20 | 23 |
| loose, signatures x1.0 / x1.6 | 77 / 74 | 14 / 18 | 29 / 27 |
| loose, x1.6 and `ULTIMATE_EFFECTS` | 78 | 19 | 34 |
| the same and mates look for him | 83 | 19 | 43 |
| **he himself is in the scene**, control without power | 49 | 16 | 35 |
| **he himself is in the scene**, x1.6, all of the above | 59 | 28 | 41 |
| he himself is in the scene, x2.4 | 67 | 29 | 37 |

Read this first: a moment that only wakes numbers does **nothing** that can be seen in goals, because a star touches the ball about seven times in a match and hardly ever in any ten seconds. Bound to his own scene his goals go from 16 to 28 (chance alone explains that about once in twenty). So the trigger matters more than the strength, and the strength stays at x1.6. Goals per match stay at 2.5 to 2.6 in every line.

**Where.** `core/football/hero.ts` (new, pure: star, filling table, trigger rule). `arcade-match.ts`: `mythicSide`, `mythicUser`, `addFocus(side, amount)` become `heroSide`, `heroUser`, `addFocus(actor, deed)`; callers 386 to 389, 1471, 2120, `aerial.ts` 265, `reception.ts` 151 and 158, `keeper.ts` 60; `aiUltimate`, `triggerUltimate`, `updateSignatures` (star asleep outside his moment), `fireSignature` (skips the star). `ultimateUntil`, `ultimateUser` and `focus` keep their names in the checkpoint, so old ones load; an old checkpoint of a side without a star simply starts at its focus. `match.model.ts` nothing new.

**Seen and heard.** Figure: a rim light in the colour of his rarity. Ring: the aura that exists (`auraRarity`, threshold `AURA_FROM`) for the star always, pulsing while it lasts. Crowd: `CrowdMood.home` or `.away` at least 0.6 for ten seconds (`stadium/ground.ts` 501), one cheer. Caption: `lower-third.ts` kind "signature" with priority, nickname, signature, what it does in six words. Player card: the focus bar for every star (`three-pitch.renderer.ts` `drawPlayerCard` 2027, `focus-meter.component.ts`). New drawing goes to a small module `hero-glow.ts`, not into the renderer. With reduced motion no pulse. Texts: "Heldenmoment" / "Hero moment" in `control-bindings.ts` 39, 63, 170.

### Which signatures already feel different, which are only numbers

| Signature | Today | For the moment |
|---|---|---|
| burst-lane, comet | felt: 0.6 to 1.5 m, 2.3 to 4.3 m | only the picture |
| cold-blood, poacher | felt: +6 to +16 of 27 | the cone on the grass closes visibly |
| total-mid | felt in the box: +2.9 to +5.3 | ball recovered to shot without delay |
| libero | he is faster, but nothing makes him come out | sweeps up to the centre circle while it lasts |
| thread-pass, final-ball, tempo-setter, build-up, steady-hands, catapult | numbers; after K2 crosses +6 to +8 of 6, through balls +1 | **idea needed.** Proposal: the nearest defender in the lane does not count at all for his passes, the lane lights up |
| calm-carrier, magic-foot | +1 to +5 of 33 | opponents forget his trick: the memory of a repeated trick is off, pressure does not count for his touch |
| hound, hoover | under 2 of 35 | the two nearest men press with him |
| iron-curtain, rock-in-surf | 1.0 to 7.6 of 35 | the back line moves 3 m together and does not open |
| second-wind, endless-runner | nothing (never tired) | all men within 25 m get 15 stamina; only with K9b |
| reflexes, cat-reflex, clearance-king | -2 to -7 of 27 after K3 | he always starts in time: `unset` is 0 while it lasts |

The proposals of the last column are ideas, none is measured. Build them after the moment itself works, one by one, each with its bench.

## 5. Order, files, commits

1. `promises.spec.ts` to `src/app` with its list `OPEN` (no hash).
2. C4a. Files: `core/football/actions/{reception,pass,shot,tackle,duel}.ts`, `ai/keeper-body.ts`, `keeper-ai.ts`, `tactical-intent.ts`, `core/services/{arcade-match,match-engine.service,season.service}.ts`, `data/{actions,traits,quirks,signatures,evolutions,roles,talents}.ts`, `core/rpg/{equipment,centre-back-development}.ts`, `shared/components/player-detail*`, `features/match/match.page.ts` (only `expectedWeather`).
3. C4b. Files as named above, tactics page for the choice of the star.

Other specs that compare states or hashes and must be run: aim-preview, goal-kinds, goalkeeper, passing-finishing, readability-v4, scenario, settled-carrier, tackle-timing, training, tutorial, defending-switching and the football and gameplay specs. Renew only `engine-golden.spec.ts`, and only if each of the others is green or its reason is understood.

## 6. Acceptance

- `promises.spec.ts` green with `OPEN` reduced to: the eight actions of C6 and the 14 talent nodes that unlock them.
- 500 matches: goals 2.2 to 3.4, passes 65 to 88 %, fouls 0.55 to 0.9 (today 0.90, at the edge), tackles won 1.2 to 2.2 (**today 0.93 with real squads, below the corridor before any change**), draws 20 to 32 %, home wins 42 to 52 %. Spread at 500 matches 0.07 goals.
- Moments per side 1 to 2 in at least 80 % of the cases, none in at most 5 %.
- A played match with a common star: key, caption, ring, crowd; the same for the opponent.

## 7. The test draft

`promises.spec.ts` has 479 tests over the data itself: every trait, quirk, drill, boot, centre-back path, the bond, every single effect, every talent beyond its points, every action, every signature with stages and paths, philosophies, manager tactics and roles. It plays a fitting situation with and without the thing and compares the state. Something new in the data is tested without a line of code. It proves that something changes, **not** that it is felt; that is what the table is for. Checked three ways on the commit: as it is 479 of 479 green with the list, red at 37 places without it; with the hook `shotPower` cut out of `shot.ts` exactly the two tests of the trait cannon turn red; with the one-line cure K5 `trait tandem` turns red because it no longer belongs in the list. It did not notice that the `shotPower` of the boots was cut, because they have a price as well, and the price alone changes the match.

## 8. Ten rows attacked by a second way

Drawn with a fixed seed from the 274 rows. None fell; two reasons had to be sharpened.

| Row | Second way | Result |
|---|---|---|
| evolution rock-in-surf: B is no choice | values read from the finished sheet instead of the play | B defending 29.06 and physical 62.59, A 29.75 and 63.63, same duration. The same picture for all 13 situation signatures. Holds |
| role iw works | 48 whole matches, distance of the wide men from the middle line while their side has the ball | w 23.1 m, iw 16.5 m. Holds. New: iw and `if` stand equally wide (16.5 and 16.5), the two roles differ only in depth |
| trait engine too weak | ten men with it, 96 matches | +1.6 stamina of 75 late, goals +0.12 (0.11), shots -0.4 (0.4). Holds |
| bond too weak | the full bond between all men of a side, 48 matches | passes 69.9 to 71.5 % with a spread of 1.4 each. Holds for one pair; for a whole side a small gain is not excluded |
| talent creator-7 and playmaker-8 (rabona) no code | search through the commit | the word stands in `data/actions.ts` and `data/talents.ts` only. Holds |
| talent runner-3 too weak | formula of the top speed | +2 pace = at most 0.35 m in 3 s, measured 0.30. Holds, reason corrected |
| quirk veteran-calm too weak | ten men with pass error x0.7, four times as much | passes -0.3 (1.1). Holds |
| talent box-to-box-5 too weak | spread of the shot from `shotPlan` | 1.058 to 0.995 m at the goal line, 6 %. Fits +0.9 (0.3) of 27 between +1 (0.6) and +3 (1.6). Holds |
| training rondo too weak | passing +15 for ten men | passes -1.3 (1.1). Holds |

What did fall during the work: my first duel bench (equal men jump at a threshold: storm-chaser +18 became +3.4 with uneven men), its first repair (it changed nothing, found because the numbers were identical), three cures (soft touch, extra error of the keeper at bent shots, thread-pass under pressure), and the hope that the hero moment would show in goals by its strength alone (section 4).

## 9. Not checked

- No project test, build or golden renewal was run on the real tree; the cures were patches in memory on c5ab541. The patches are in `tmp/c4/make-cures.mjs`.
- K9b, K11, K12, K5, the seconds by rarity and the ideas for the moment are designs without a measurement.
- Nothing was looked at in the browser. Places of pictures, captions and crowd are read from the code.
- Career effects (experience, injuries, growth, manager, staff) were read and partly tested as values, not simulated over seasons.
- All squads were computer against computer on level normal. How a human feels it is open, above all K2, because a human aims his passes himself.
