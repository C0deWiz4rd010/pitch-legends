# figuren: reports of the run wf_00eb3315-caa, oldest first

## Report 0

LANE A, LAST REPAIR ROUND OF THE FIGURE LIBRARY: finished, ready for the port.

Library sources are committed as 6c89b4a (tools\blender\figure_style.py, figure_hair.py, figure_faces.json). Nothing is pushed and nothing is in src/ yet.
- Runtime draft: tmp\a2\rt
- New build, nine glb: tmp\a3\built
- Sheets: tmp\a3\sheets
- Notes: tmp\a3\NOTES.md

Of the 16 "broken" points, 15 are cured and 1 is mostly cured (15, referee). All 13 problems are worked off, with the remainders named below.

## BROKEN 1-16
1. Light stubble on dark skin: cured, measured. Stubble is at most 0.580 of the skin's brightness on 8 skins x 8 hair colours, also with grey.
2. Grey clumps on cornrows: cured (looked at). Grey is now a soft gradient.
3. White single clump at 40, hard patch above the ear: cured (looked at, ages sheet). Brows and beard grey too; the largest brow step is 0.016 per 2 % of grey (measured).
4. Nicks in the crown, crop with band: cured (looked at). The crown is closed.
5. Torn neck warmer: cured (looked at). It lies over the shirt.
6. Crossed arms cutting through each other: cured (looked at, three bodies).
7. Textured crop from the side: cured (looked at, side and back).
8. Dreads from the side: cured (looked at).
9. Style band with pits and a flat top: cured (looked at).
10. Loose braid end under the ear: cured (looked at).
11. Tight shorts at the bent knee: cured (looked at in the sheets only, not in moving play).
12. Goatee like a ball or egg: cured (looked at). Flat, soft, tied to the lip.
13. Patch on the throat under the beard (nose): cured (looked at).
14. Tape in kit colour: cured, measured. Least colour distance to skin, shirt, shorts and socks is 0.24.
15. Referee collar: mostly cured. The fraying is gone, but at 4x zoom a few single dark pixels remain on collar and cuffs.
16. Dark specks: cured for the squads, measured. 0 specks in 12 squads; the referee is not part of that test.

## PROBLEMS 1-13 (the judge's own numbers; his unnumbered verdict is left out)
1. Stubble: cured, see broken 1.
2. Grey: cured, see broken 2 and 3.
3. Gear that does not fit: cured, see broken 4, 5 and 11.
4. Young men who look old: cured. No bald head before 26 unless stored, boys' and newcomers' heads only in their years, nobody under 21 is dealt a beard.
5. Stored boys with beards: cured. Below 21 they get thin fluff or a short close beard. Skin, hair, hair colour and beard stay as saved.
6. Signature hair: cured. At most one undercut and one spikes per squad, mirrored at random, and only Finley has the hook. No other man has head plus hair of one of the six (0 in new and stored squads).
7. Near twins: cured for new squads, measured. Same beard + skin + hair colour at most 2, long hair at most 2, same head or same posture side by side 0. Old squads see leftovers.
8. Moustache stamp: cured. Worn alone: new short everyday one 67 %, other short one 17 %, full 11 %, waxed 4 %.
9. Ugly combinations: cured. 0 forbidden pairs in 200 squads. The full beard on bull is still slightly wider than the cheeks.
10. Crop: cured. Grooves, flat locks, uneven fringe. Moon has larger eyes, half of them with a second eye shape, and no crop on light skin.
11. Men only: cured. Model has a broader jaw and neck and no long hair or afro without a beard. New this round: no knot of hair on moon or joker without a beard, because it looked like a grandmother.
12. Faces and stances: cured (looked at). Proud and dreamy differ more, heads tilt, and there are ten stances including stride and crossed legs. Chin stance and crossed arms are each at most 2 per row. The six are still a little stronger than chance-dealt men.
13. Tape: cured, see broken 14. Tights directly above over-knee socks were not checked separately in this last pass.

## CHECKS (command, exit code, flagged lines)
- `bash tmp/a2/types.sh`: exit 0, nothing flagged.
- `npx vitest run --config tmp/a2/vitest.config.mjs`, rerun after the last rule: exit 0, 3 files, 15 of 15 tests. Log: tmp/a3/logs/vitest-final.txt. casting.spec.ts holds the new rule tests.
- `node tools/blender/build-figures.mjs tmp/a3/built`: exit 0, 5.03 of 6 MB (2.89 MB gzip). Flagged as "parts with a triangle turned over":
  - far: footballer 5, heads 40, gear 19
  - game: footballer 2, heads 13, gear 9
  - near: footballer 1, heads 19, gear 12
- `bash tmp/a2/all.sh tmp/a3/sheets`: all four browsers ended with 0. Squads, faces8, squadbacks, pitch and outlines were redrawn after the last rule.
- `bash tmp/a2/tests.sh`: exit 0, but this script ALWAYS ends with 0, so only the lines count:
  - Outlines: 2 of 256 runs flagged (last round 3). hawk+ calm medium is a thin slit under the nose, newcomer+ sly medium a slit between moustache and nose. Neither is a hole in the skin.
  - Mouths: 4 of 256 runs flagged, the same four as last round. joker- effort near and medium are cut by the picture edge; newcomer- sly near and horse- joy medium are 4 and 5 px off on a 1,000 px head. Rerun alone, these heads end with exit 1.
- `bash tmp/commit.sh`: exit 0.

## NUMBERS
- Most triangles: near 28,778 of 29,000, medium 10,299 of 10,500, far 3,704 of 3,800.
- Stretch: near 3.75, medium 4.28, far 4.54 (limit 4.6).
- 200 new squads, 4,000 men: least difference in a squad 4.00 (limit 4), 0 pairs below it, 11 to 13 heads per squad, one hairstyle at most twice, 3 to 8 open grins among the first 18.

## ONLY LOOKED AT
All sheets in two rounds, including the two new ones: faces8 (eight unseen squads as portraits) and squadbacks (four squads from behind and from the side).

## NOT CHECKED
The real game, movement in play, frame time and memory with 22 men, real devices.

## LEFTOVERS
- Old saves: 123 of 38,000 pairs (0.32 %) still below the difference limit, 279 without recastSquad; really alike 0.
- 2 of 200 new squads have three men with one head.
- Triangle counts and far stretch are close to their limits, so there is no room for more detail.
- Seen only at close zoom: a small curly rim under a headband, a hard edge of the fade in front of the ear, a tiny dark spot at the beard edge on the boy's head (boys are never dealt beards).
- The outer man is cropped on the right of pitch.png (sheet camera only).

## CORRECTED PORT LIST
1. **Loader and files in one commit.** `python tmp/a2/pack/edit-rt.py .`, then the nine glb from tmp/a3/built (NOT tmp/a2/built, that is the old library) to public/assets/figures. Check ngsw-config and app.config. New since last round: parts `spikes-hook` and `tache-trim` at the END of HEAD_PARTS. New earlier: `trousers`, `trainers`, `collar-polo`. Gone as meshes: `buzz`, `boot-two-tone`.
2. **Runtime** from tmp/a2/rt into src/app/features/match/footballer.
   - New: casting, looks, men, head-fit, head-spots, opening, face-features, face-paint.
   - Merge: figure-shape, modelled-footballer, player-material, helper-bones, figure-assets.
   - Carry over: `armOnly`/`armShare` (long sleeves need the arm bones), `throatWarp`, facePaint with 12 rows (row 11 = neck edge), man.flip/tall/hook, whiskers by age, `tapeColor`.
3. **Saves and dealing.** Head numbers 0-72 and hair 29 'mane'. dealIdentity only for NEW players (this changes the determinism hashes). recastSquad once per squad of an old save. AS_MEN stays and the saved number is unchanged. Creators pass the facts and the referee option.
4. **Stances.** All ten, with `lineUp` and `carry`, wherever men stand in a row.
5. **Users of head measures go through headSpot.** ball-pose FOREHEAD, clips-emotion, clips-touchline, touchline MOUTH, body-ground, greeting-pose, skin-marks, footballer-portrait framing, breath in three-pitch.renderer, acquirePrint.
6. **Tests.** Port casting.spec.ts, figures.spec.ts and specks.spec.ts from tmp/a2. stubbleTone, shavedTone and browOf are exported for them. Point them to the shipped glb.
7. **Afterwards.** Measure frame time and memory with 22 men and look in the running game, especially tights and long sleeves in a sprint.

## Report 1

LANE A, PORT OF THE NEW MEN: the new men are in the game on desktop and in phone emulation. All my work is committed, nothing is pushed.
Two things stand in the way of a full sign-off:
- The unmodified unit suite could not run, because `src/app/keeper-duel.spec.ts` (engine lane) does not compile.
- Frame rate on a real graphics card and on a real phone was not measured.

## Commits (branch feature/4.0-training)
- c8056df: packed figure files; each screen loads only the detail it needs
- 54fbcd4: thirteen comic heads, each man cast by who he is
- e47b4f0: a face of his own for every new man; old squads get theirs once
- 48f1110: hands, headers, bottles and hugs measured by each man's own head; phones get the new men
- c18feb3: ten ways of standing in the line before kick-off
- a9d13ac: every face in the menus drawn from the player's own figure, through the one component `app-player-portrait`
- f8d5c86: studio and officials (see "Found and fixed")
- ffd62fd: German log section "A2" in docs/IMPLEMENTATION_4_0_LOG.md

## Numbers
Drawn on the processor, so these are counts, memory and CPU time, not frame rates.

| | before | now | limit |
|---|---|---|---|
| Figure files | not measured | 5.03 MB | 6 MB |
| Geometry of 22 men plus part library | 49.2 MB | 57.4 MB (+17 %) | +33 % |
| Draw calls, full match | 84 (by day) | 88 (night, rain) | 250 |
| Draw calls, everybody at the finest level | 124 | 134 | 250 |
| Triangles per man, middle level | 9,434 | 10,062 | none set |
| Pose update of 22 men per frame, 3 alternating runs, best round of each | 0.45 to 0.54 ms | 0.46 to 0.57 ms | none set |
| **Building 22 men once before kick-off, middle level** | 0.13 to 0.39 s | **1.0 to 2.8 s** | none set |

- The build time is the one clear cost. The loading screen gets a frame after every 24 ms of work, but the wait is longer.
- Phone emulation (844x390, touch): 66 draw calls, about 138,000 triangles.

## Checks
| Command | Exit | Result |
|---|---|---|
| `npx tsc -p tsconfig.app.json --noEmit` | 0 | clean |
| `npx tsc -p tsconfig.spec.json --noEmit` | not 0 | one error: keeper-duel.spec.ts(217,49), engine lane |
| `npx ng build` | 0 | final state, including other lanes' open edits |
| `npx ng test` with `--ts-config tmp/a3/tsconfig.spec.json --exclude src/app/keeper-duel.spec.ts` | 1 | 1940 of 1942 pass |
| `npm run motion:check` | 0 | 29.6 µs per figure, 18.1 pops per 1000 poses (17.5 before); run before the studio commit |
| `ball:check`, `version:check` | 0 | run before the studio commit |
| `styles:check`, `i18n:check`, `kit:check` | 0 | |
| `npm run format:check` | 1 | flags only `src/app/core/football/shootout.ts` (engine, not mine) |

- **The two unit failures:** `engine-golden.spec.ts` (golden hashes) and `keeper-v4.spec.ts` ("keeps the ball for a moment after a catch"). The engine lane had uncommitted changes in those areas. I did not touch the engine or renew any hash.
- **Browser tests (chromium only):**
  - First group of nine files: 20 of 20, exit 0.
  - Second group of nine files: 47 of 50, exit 1. One failure was mine: the test expected png, portraits are webp now. It is fixed.
  - The other two (`career-people:91`, `story:81`) failed with three workers and passed alone. I read that as load, not proven.
  - `player-studio` after the last fix: 4 of 4, exit 0.

## Looked at in the running game
- **Match:** walk-on by day and at night in rain, full 11 a side, cage at night, replay view, celebration, slide, corner, throw-in, keeper dive with gloves, substitution with hug, coach and bench, phone match.
- **Menus:** squad, player file, transfers, tactics, Legends album, studio.
- **Seen only on my own sheets, outside the game:** header contact, referee close-ups, scars. In the game's cross scene nobody headed the ball.
- **Drinking:** bottle, hand and mouth fit, but my script handed him the bottle. In the staged throw-in nobody drank by himself, because only an idle man does.
- **Not looked at:** faces in academy, training, league, newspaper and story mode. They use the same component or showed no faces in a fresh career.

## Found and fixed in the last step
- The studio showed the old figure on machines without a graphics card, while the portrait beside it showed the new one.
- "Headband" could be chosen with hair that cannot take it, and nothing happened. It is now disabled with a reason. I stepped through every list: every look option changes the figure or portrait, apart from keeper gloves on an outfield player.
- The close-up button covered the headline.
- Referees and coaches could wear nose strips and eye paint.

## Decisions
- The painted title men stay. They are the same men as in the game, so nothing has to be switched; instructions are in FUER-DEN-TITEL.md.
- The drawn licence photo of the manager stays; he is not a player.
- Menus always show the new faces, even if "Klassisch" is chosen for the match.
- A match drawn without a graphics card keeps the classic figures. Phones never load the finest level.
- The switch "Neu/Klassisch" already existed in the settings; nothing was added.

## Open
- Frame rate on a real graphics card and a real phone.
- The longer build time before kick-off.
- Run the unmodified `npx ng test` once the engine lane is done.
- Story mode: the character in `src/app/data/story-mode/people.ts:68` has a quiff and a headband; the band is not drawn. That lane should change the hair or drop the band.

## Files
- Pictures: tmp\a3\port\ (day, day2, day3, night-rain, full-night, cage, replay, people, menus, sheets)
- Good first look:
  - tmp\a3\port\day\intro-6.4.jpg
  - tmp\a3\port\day\substitution-185-game.jpg
  - tmp\a3\port\people\match-phone.jpg
  - tmp\a3\port\sheets\officials.jpg
- Notes: tmp\a3\NOTES.md
- Title: tmp\a3\FUER-DEN-TITEL.md

My server on port 4351 is stopped.
