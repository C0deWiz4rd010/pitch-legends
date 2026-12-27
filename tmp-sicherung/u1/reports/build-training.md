U1 part 3 "training" is finished: points 4 and 5 with tests, and point 7 for the whole step. Nothing is committed. Branch is still `feature/4.0-training`, `src/app/game/` and the version are untouched, and my servers are stopped.

## Checks, final state
- **Unit:** 128 files, 1451 tests green, full suite run twice. Golden hashes are unchanged.
- **Static:** typecheck, styles:check, i18n:check and format:check (`--end-of-line auto`) are green.
- **Browser:** production build and 28 e2e files are green, none unstable, rerun after the last code change. `gameplay-performance` also passed, but ran before the last small fixes. Its frame pacing is only printed, because drawing runs on the processor.
- **Not run:** the balance, solo, movement and ball check tools. I did not touch the engine.

## What exists now
- **Free training** at `/free-training`:
  - Seven situations, 1 to 10 own outfield players and 0 to 10 opponents. Cross and corner need at least 2 own.
  - Level, keeper yes or no, and automatic repeat or on request.
  - Settings are remembered, with separate numbers for each situation. The page draws the line-up from the same setup function as the match.
- **Repeat:** Backspace, D-pad up (unless bound), the button in the panel, and the pause menu. The match and canvas stay the same. A goal places the next try at once.
- **Entry points:**
  - Two tiles on the modes page and a tab under "Modi".
  - A "Tutorial" link at the top of the start page; the main menu entries are unchanged.
  - A handbook link, hidden during a match.
  - A card before the first career match that offers the tutorial once and leads back to the match.

## Decisions
- An unfinished try is placed again exactly as it was. A finished one moves to the next side or spot.
- In open play, losing the ball does not end the try.
- A restart for a side with no player on the pitch always starts a new try. Otherwise the match would wait forever.
- The opponents' keeper has a fixed strength per level (45 / 58 / 74), and the own striker has shooting 90. The practice teams' own keepers are 79 to 82.

## Bugs found and fixed
- **Small-pitch leftovers:** after a five-a-side match, exercises could use that pitch's dimensions.
  - The training preview would have been drawn wrong.
  - Part 2's `tutorial.spec` failed 21 tests in one of my full runs, depending on file order. I reproduced this on purpose with the old constants, and the same four lessons failed.
  - `tutorial.ts` and `training.ts` now always use `FULL_PITCH`.
- **"Sofort spielen"** after an exercise brought that exercise back instead of a match.
- **Scroll position:** a new page opened as far down as the previous one had been scrolled.

## Measurements
Goals per try in percent, scripted players "sensible / good", 238 to 400 tries per cell. There was no free training before, so there is no earlier value.

| Situation | easy | normal | hard |
|---|---|---|---|
| Finishing, 1 against the keeper | 64 / 86 | 30 / 65 | 12 / 26 |
| Free kick, wall of two | 20 / 24 | 14 / 16 | 10 / 15 |
| Penalty | 81 / 84 | 77 / 81 | 75 / 81 |

With random input over 168 settings of 90 s each, the longest stoppage was 5.6 s.

## Pictures
They are in `C:\Meine Projekte\pitch-legends\tmp\u1\shots`: start page, tutorial, free training, modes, handbook, offer card, one lesson, and training in play and paused, at all three sizes in German and English. I looked at about 25 of them, not all. Upright phones show "Gerät drehen" in play, as everywhere.

After looking, I moved the start button above the drawing on sideways phones and the description below the situations on upright phones.

## Files (below `C:\Meine Projekte\pitch-legends\`)
- **New:**
  - `src/app/core/football/training.ts`
  - `src/app/features/free-training/` (page and `training-board.component.ts`)
  - `src/app/features/match/live/training-panel.component.ts` and `repeat-button.component.ts` (the lesson panel uses the button too)
  - `src/app/features/match/tutorial-offer.component.ts`
  - `src/app/training.spec.ts`, `e2e/free-training.spec.ts`
  - `tools/scenario-checks.ts` (helpers moved out of `scenario.spec.ts`)
- **Changed:**
  - Match: `match.page.{ts,html,spec.ts}`, `match-pause-menu.component.{ts,html}`, `lesson-panel.component.ts`
  - Core: `tutorial.ts`, `drill.ts`, `exhibition.service.ts`, `control-prefs.ts`
  - Shell and pages: `app.ts`, `app.routes.ts`, `app-navigation.ts`, `styles.scss`, `icons.ts`, `modes.page.ts`, `tutorial.page.ts`, `start.component.html`, `control-handbook.component.{ts,html,scss}`
  - Tests: `scenario.spec.ts`
- **Docs:** section "Freies Training und Einstiege" under U1 in `docs/IMPLEMENTATION_4_0_LOG.md`, and points 1 and 2 of U in `docs/PITCH_LEGENDS_4_0_RESTPLAN.md`.

## Interfaces for the next part
- **Training:** `SITUATIONS`, `trainingSetup(settings, round)`, `trainingRequest(settings, seed)` and `TrainingController`. Set-piece routines (U3) can be tried through the `corner` and `freeKick` situations.
- **Request and HUD:** `ExhibitionRequest.training`, `DrillHud.training`.
- **Controls:** `REPEAT_BUTTON` in `control-prefs.ts`.
- **Storage keys:** `pitch-legends:free-training:v1`, `pitch-legends:tutorial-offer:v1`.
- **Rule for new exercises:** take pitch dimensions from `FULL_PITCH`, not from the live `FIELD_LENGTH` and `FIELD_WIDTH`.

## Open points
- The level hardly matters for penalties and only a little for free kicks.
- At corner, free kick and penalty the name shows twice until the kick, on the rule sign and in the panel below it.
- Open play, one on one, cross and corner were tested for getting stuck, not for difficulty.
- `README.md` does not mention the tutorial or free training yet.
- Not checked: real people, a real controller, a real phone, real frame times.
