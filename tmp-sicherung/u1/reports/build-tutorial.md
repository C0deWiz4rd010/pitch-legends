# U1, part 2 "tutorial" (points 6 and 3 with their tests): complete, uncommitted on `feature/4.0-training`

All paths are below `C:\Meine Projekte\pitch-legends\`.

## What exists now
- **Six playable lessons at `/tutorial`**: move, pass, shoot, dribble, defend, set piece. Each has 2 or 3 steps with markers on the pitch, one sentence in the player's own key, button or touch names, visible progress and instant repeat. There is no fail state and opponents are always on easy.
- **Progress** is stored under `pitch-legends:tutorial:v1`, apart from the career.
- **One icon component** `app-icon`. The navigation, the start page's back button and the match buttons already use it.

## Files
**New**
- `src/app/shared/icons.ts`, `src/app/shared/components/icon.component.ts` (+spec)
- `src/app/core/controls/action-names.ts` (+spec)
- `src/app/core/football/tutorial.ts`, `src/app/tutorial.spec.ts`
- `src/app/features/match/drill-markers.ts`
- `src/app/features/match/live/lesson-panel.component.ts`, `src/app/features/match/live/lesson-result.component.ts`
- `src/app/features/tutorial/tutorial.page.ts`
- `e2e/tutorial.spec.ts`
- `tools/lesson-players.ts`, `tools/lesson-check.ts`

**Changed**
- In `src/app/`: `app-navigation.ts`, `app.html`, `app.ts`, `app.scss`, `app.routes.ts`
- In `src/app/features/`: `start/start.component.{html,scss,ts}`, `match/match.page.{html,ts,scss,spec.ts}`, `match/live-match.scss`, `match/three-pitch.renderer.ts` (`setMarkers` only), `match/live/match-pause-menu.component.{html,ts}`
- In `src/app/core/`: `football/drill.ts`, `football/scenario.ts`, `football/ai/carrier.ts`, `services/exhibition.service.ts`
- `src/styles.scss` (page margin), `package.json` (script `lesson:check`), `docs/IMPLEMENTATION_4_0_LOG.md` (subsection "### Tutorial" under U1)

## Decisions
- **Repeat** is Backspace, D-pad up (only if the player has not bound button 12) or the button in the panel.
- **Pause menu in every drill**, challenges included: no tactics, substitutions, "Rest simulieren" or "Aufgeben". The way out is the leave link.
- **Challenge display** now sits below the "Freistoß"/"Elfmeter" label. This was an open point from part 1; I removed that line from the log.
- **AI change:** a computer carrier without any active outfield team-mate keeps the ball instead of kicking it to nobody. This cannot happen in normal matches.
- **Through ball** counts when the ball itself rolls into the circle, so it also works with manual switching.
- **"Tutorial" tab** added to the "Modi" area. The modes page itself is untouched.

## Interfaces for part 3
- **Start a lesson from anywhere:** `exhibitions.start(lessonRequest(lesson, { returnUrl, returnLabel }))`, then go to `/play`. "Next lesson" keeps that return address.
- **Progress:** `loadTutorialProgress(store)`, `nextLesson(progress)` (undefined when all are played), `lessonById(id)`, `LESSONS`.
- **New drill in the match page:** add it in `createDrill()` and `finishDrill()` in `match.page.ts`. `repeatDrill()` calls the optional `drill.repeat()`; key and D-pad already work for any drill that has it.
- **`DrillMarker`:** `kind` is `cone`, `zone`, `man` or `goal`, plus `radius` (for `goal` it is half the width).
- **`DrillHud.lesson`** (`LessonHud`) shows the lesson panel; without it the old challenge display appears. `flash.good` makes the message lime.
- **`instructionParts(template, { prefs, device, locale })`** fills `{Press:pass}`, `{hold:sprint}`, `{move}`. `:off` gives the touch name without the ball.
- **`ScenarioSetup.ball`** accepts `z` and `flight: { vx, vy, vz }`.
- **`i18n:check`** counts `@let` in a template as hard-coded text, so avoid it.

## Measurements
60 scripted beginners per lesson and setting, on easy. All 60 finish every lesson in all four settings; doing nothing never scores a single success. Seconds of pure play, median (longest):

| Lesson | calm switching, balanced help | calm, much help | manual switching, balanced | automatic switching, no help |
|---|---|---|---|---|
| move | 22 (23) | 22 (23) | 22 (23) | 22 (23) |
| pass | 15 (18) | 15 (18) | 17 (22) | 18 (23) |
| shoot | 14 (28) | 14 (23) | 14 (28) | 24 (34) |
| dribble | 20 (36) | 20 (36) | 20 (36) | 20 (36) |
| defend | 19 (42) | 19 (42) | 14 (74) | 19 (42) |
| set piece | 11 (29) | 11 (29) | 11 (29) | 27 (71) |

- `challenge:check -- 200` reproduces part 1's table exactly.
- 49 draw calls and 17,056 triangles in the defend lesson at low quality. I did not compare that with an earlier state.

## Tests
- **Unit:** the full run passed (127 files, 1413 tests). Golden hashes are unchanged. After the last small edits I reran only the tutorial, match page and golden specs; they passed.
- **E2E:** all passed: tutorial, game-modes, gameplay-movement, career-navigation, main-menu and platform (its offline test is skipped in this setup). The tutorial test plays the first lesson through by keyboard and by a faked gamepad in slot 1, with repeat, leaving, stored progress and an untouched career.
- **Checks:** `typecheck`, `styles:check`, `i18n:check` and `format:check` pass on the final state. The production build passed without size warnings, but before the last panel fix.
- **Found and fixed on the way:** with touch buttons enlarged to 1.3, the panel covered "Sprint" and "Stellen". It now follows the button size, and an e2e test covers it.

**Pictures** are in `tmp\u1\shots`:
- Taken in German and English at 1280x800, 844x390 and 390x844: the lesson list and the first lesson in play. I looked at most of these, not every one.
- Looked at in one language per size: result card, success and failure messages, pause menu.
- The other lessons were photographed in German only.

## Open points
- **No human has played the lessons.** The scripted beginners do not read, so "one to two minutes" per lesson is an estimate.
- Only the first lesson is played through in the browser; the other five are solved in unit tests only.
- With aiming help off, a keyboard player hits the marked corner only by standing in front of it, because diagonal always means 45 degrees.
- On small screens, the edge badge of a team-mate outside the picture shows faintly through the panel.
- In portrait, the existing "Gerät drehen" notice covers lessons, as in every match.
- Not checked: a real controller, a real phone, real frame times (this browser draws without the graphics card).

My dev server on port 4292 is stopped, and `tmp\u1\NOTES.md` is up to date. Next are free training (point 4) and the entry points (point 5).
