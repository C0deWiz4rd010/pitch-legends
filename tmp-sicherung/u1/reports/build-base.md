STEP U1, PART 1 of 3 (base: points 1, 2, 8 and their tests) is complete. Nothing is committed; the branch is still feature/4.0-training. My server on port 4291 is stopped. Notes are in C:\Meine Projekte\pitch-legends\tmp\u1\NOTES.md.

## What exists now
**Point 1**
- **Gamepad:** the match, the substitution screen, the menu and the controls page all use `connectedGamepad()`. It takes the connected pad in any slot and prefers one with the standard layout. Haptics is unchanged; it already took the first pad with a motor.
- **startAnimation:** it resets `startingRenderer` and `graphicsLoading` in `finally`. That alone was not enough, because the effect does not run again. `startWaitingMatch()` therefore starts the graphics for the match that took the other one's place.

**Point 2**
- **Clean setup:** `setupScenario` moved to `scenario.ts` and clears everything you listed, plus cards, stamina, focus/ultimate and the safety snapshot. Score, statistics, clock, substitutions made and the dice carry on.
- **Restarts:** corner, throwIn and goalKick are typed, and the ball is put on the legal spot.
- **No match flow in a scenario:** no half-time, full time, added time or automatic substitutions. The score has no effect on behaviour (`match.lead(side)` is 0).
- **DrillController:** the challenges implement it. Only a `ChallengeController` stores medals and records.

**Point 8**
- **Strength is fixed instead of choosing seeds:** over 300 seeds no practice keeper was below 80. Shooter/keeper are now 82/56 in finishing and 92/50 in free kicks.
- **Free-kick wall cut from 4 to 2 men (my decision, beyond the task text):** 60 to 70 % of the shots hit the wall, a keeper of 50 alone did not help, and no ball goes over the wall from there.
- **Texts:** finishing and free kicks now say in German and English what to do.
- **Difficulty:** challenges always run on 'normal'; before, they used the career's difficulty.
- **Records:** seeds, medal thresholds and record storage are unchanged, so stored records stay valid.

## Measurements
200 scripted people per level, difficulty normal. Each cell is the mean, then the share with at least bronze / silver / gold in %.

| Challenge | Level | Before | After |
|---|---|---|---|
| slalom (s) | blind | 10.0; 100/100/100 | same |
| | sensible | 15.1; 100/100/0 | same |
| | good | 9.4; 100/100/100 | same |
| passing | blind | 7.1; 81/11/0 | 7.1; 86/8/0 |
| | sensible | 17.8; 100/100/88 | 17.6; 100/100/85 |
| | good | 22.0; 100/100/99 | 22.3; 100/100/99 |
| finishing | blind | 0.00; 0/0/0 | 0.37; 1/0/0 |
| | sensible | 0.08; 0/0/0 | 2.90; 61/12/1 |
| | good | 0.23; 0/0/0 | 4.83; 98/56/12 |
| free kicks | blind | 0.00; 0/0/0 | 0.17; 14/3/0 |
| | sensible | 0.01; 2/0/0 | 1.01; 68/28/6 |
| | good | 0.20; 20/0/0 | 1.28; 73/43/13 |
| penalty | blind | 2.73; 66/13/0 | 2.75; 66/14/0 |
| | sensible | 3.31; 77/44/13 | same |
| | good | 3.41; 85/44/14 | 3.42; 86/44/14 |

- Slalom, passing and penalty are as hard as before, apart from small shifts in passing.
- With 40 other match seeds (400 people per level), finishing and free kicks stay in the same range: sensible bronze 58 % and 67 %, good gold 8 % and 5 %.

## Checks
- **Golden hashes:** unchanged; engine-golden.spec.ts was not touched.
- **Unit tests:** the full run passed (124 files, 1357 tests). After it I only changed package.json, a comment in a tool and the docs; the four most relevant spec files passed again at the end.
- **Static checks:** typecheck, styles:check, i18n:check and format:check all pass.
- **Tools:** ball:check and movement:check exit with 0. scene-capture ran for corner, save and one-two; I read its report but did not look at the pictures.
- **e2e:** game-modes and gameplay-movement pass (3 tests). The gamepad test now lists its pad in slot 1.
- **Point 7, my part:** `scenario.spec.ts` (17 tests) covers ten minutes without half-time, all restarts for both sides, 100 repeats without leftovers, and same seed and inputs giving the same hash.
- **Challenges page:** measured at 844x390 and 390x844 in German and English, and at 1280x800 in English: no sideways overflow, no card text under 13 px. I looked at pictures only at 1280x800 and 844x390, in German, before the last rewording of the free-kick text.

## Interfaces for parts 2 and 3
- **`DrillController`** (`drill.ts`): `done`, `start()`, `afterStep()`, optional `repeat()`, `hud(): DrillHud`, `markers(): DrillMarker[]`.
- **`match.page.ts`:**
  - `private drill: DrillController | null` is created in `kickOff()`; today only from `exhibition.challengeId`. The signal is `drillHud`.
  - **You must extend `finishChallenge()`.** For a drill that is not a challenge it returns without doing anything, and the loop has already stopped, so the page would stand still once `done` is true.
  - **`repeat()` is declared, but nothing calls it yet.** Calling `setupScenario` again is enough for an instant repeat; the renderer need not be rebuilt.
- **HUD template:** it shows "Versuch / Tore" when `attempts > 1`, otherwise seconds. Lessons need their own texts.
- **`ExhibitionRequest.difficulty`** (optional) overrides the player's setting, for example 'easy' for lessons.
- **`setupScenario(m, setup)`** takes `restart.phase` 'penalty' | 'freeKick' | 'corner' | 'throwIn' | 'goalKick'. Players not listed are off the pitch.
- **`fixStrength(team, slot, attribute, value)`** in `practice.ts` sets the exact effective value and removes traits, talents and equipment.
- **`tools/challenge-players.ts`** has the scripted people and can be imported from specs. `npm run challenge:check -- [people] [ids] [difficulty]` prints the table.

## Open points
- **Slalom:** gold for sprinting straight through the middle, which counts as the right side of every cone. Passing gives sensible play gold in most cases. Both were so before and stay so that records remain comparable.
- **Passing:** one team-mate starts offside, and a pass to him ends the attempt. Also as before.
- **Free kicks:** the five spots differ in difficulty. Sensible play scores 5 to 9 % from spots 2 and 3, and 35 % from spots 1 and 5.
- **HUD overlap:** the drill HUD covers the "Freistoß" / "Elfmeter" label, as both sit under the score. The placement is old, but worth fixing when you rework the HUD.
- **Not checked:** a real controller, real people on the three levels, real frame times, WebKit and Firefox.

## Files (all under C:\Meine Projekte\pitch-legends)
**New**
- src/app/core/football/scenario.ts
- src/app/core/football/drill.ts
- src/app/core/controls/connected-gamepad.ts and connected-gamepad.spec.ts
- src/app/scenario.spec.ts
- tools/challenge-players.ts
- tools/challenge-check.ts

**Changed**
- src/app/core/services/: arcade-match.ts, exhibition.service.ts, gamepad-menu.service.ts
- src/app/core/football/: challenges.ts, practice.ts, ai/carrier.ts, rules/restarts.ts
- src/app/features/match/: match.page.ts, match.page.html, match.page.spec.ts
- src/app/features/challenges/challenges.page.ts
- src/app/features/controls/controls.page.ts
- src/app/game-modes.spec.ts
- e2e/gameplay-movement.spec.ts
- package.json (script `challenge:check` only, version untouched)
- docs/IMPLEMENTATION_4_0_LOG.md: new section "U1" with the subsection "Grundlage"; add yours below it
- docs/PITCH_LEGENDS_4_0_RESTPLAN.md: the open point about the medals is replaced by the one about slalom and passing