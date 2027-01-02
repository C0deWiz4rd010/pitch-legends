# Found outside the task or outside the own files
- `npm run format:check` flags `src/app/core/football/shootout.ts` (lane E).
- Full unit run, 02.01.: balance-v5.spec.ts (five a side), engine-golden.spec.ts, passing-finishing.spec.ts red while lane E had engine files open. Not proven to be the cause.
- Nationality of a rolled manager belongs to the world seed, not to the rolled name. The founding sheet does not show it, other pages may.
- Changing the world on the founding sheet changes the face of the manager too (shown at once, so it stays true).
- `src/app/data/training-drills.ts` (lane E): "Rest and regain fitness — no XP gained." has a long dash.
- Camp events (lane E): the options do not say what they do to morale or fitness. Left as it was.
- `e2e/career-navigation.spec.ts` "areas lead to their pages" waits for `.command-title h1` of the tactics page; red while that page is being rebuilt (02.01.).

## From steps 4 and 5 (modes, tactics)
- `data/roles.ts` (lane E): names and descriptions of roles exist in English only. German names are in features/tactics/words.ts.
- Engine (lane E): the roles gk, sk, cd, bpd, stopper, cm, bwm, cf have no movement of their own; the page says so.
- `autoFillLineup` in data/generators.ts puts injured men into the eleven. The tactics page hands it only the fit ones; other callers were not checked.
- Repaired on the way: pushing with a finger, swapping by keyboard and controller, undo of single steps, untrue words about set piece takers, the red test "areas lead to their pages".
- No rule for suspensions: cards are only counted. The dressing room therefore shows nobody suspended.
- `features/match/footballer/footballer-portrait.ts` (lane A): figures are drawn at most 256 px high, too small for a man in life size in his locker.
- `data/training-drills.ts`: names only in English. Training page and `shared/drill-name.ts` both hold the German ones; one of the two can go.
- Shell, 390 px and 130 % text: "Team" breaks into "Tea/m" in the top bar (app.html).
- Legends collection (old page): tabs 35 px high and wider than a phone, "Entwicklung" and "Akte" small, names cut off. Belongs to the step for legends.
- Full unit run, 02.01., other lanes in the middle of work: career-longrun (seed 20260809), goal-kinds, modelled-footballer, people-career, training ("lone opponent") red.
- `e2e/story.spec.ts:81` (story agent) is a matter of luck: `until()` reads the stage, then takes the first button. If the page turns to the match slip in between, it presses `story-watch`, the match runs without the player and `story-play` stays locked. Red 3 of 4 runs here, green once on the same build.
- `e2e/left-match.spec.ts:87`: once red in 3 runs on a development build (went on at tick 154 instead of 288 or later). Not explained; may be a checkpoint that was not written in time.
- `e2e/left-match.spec.ts` needs a development build, it reads `window.ng`.
