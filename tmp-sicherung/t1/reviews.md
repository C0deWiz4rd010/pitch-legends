# T1: Funde der beiden Pruefer (25.12.2026)

Reparatur wurde um 01:49 abgebrochen; Zwischenfassungen in tmp/t1-repair (settled-f7.ts ist die letzte gemessene).
Fortsetzen: Workflow tmp/gameplay-step.js, resumeFromRunId wf_8c4b6414-b56, dieselben args; Bau und Pruefungen kommen aus dem Speicher.

## a9afa89c6aaf16b5d
No blocker. The engine change is correct, deterministic in its tests, cheap and free of leaks. It clearly fixes the man who stands or shields in the open field: no staged spell there lasted longer than 8 s. One major problem remains at the pitch edge. There the first man sent runs on the spot next to a shielding carrier, which is visible in the pictures, and in the corner the shielding man now keeps the ball longer than with the old engine. Three minor points concern a test that cannot fail, small-pitch results missing from the log, and a wrong comment in solo-check.

- **major** src/app/core/football/ai/settled.ts: closeDown() and onPitch() (clamp 0.3); src/app/core/services/arcade-match.ts:1086-1087 (players clamped to 0.8)
  - Problem: At the touchline and in the corner the first man sent runs on the spot beside a shielding carrier. His target can lie outside the area players can reach: onPitch allows 0.3 m from the line, movement stops at 0.8 m. In the corner his way round is also blocked by the carrier and the edge. He keeps running speed without getting anywhere, so the legs run while the body stays put. In the corner the shielding man also keeps the ball longer than before the change.
  - Beleg: tmp/review-tech/motion.ts, 40 seeds per place, normal, old engine against new.
Corner, shielding: mean 5.5 s, longest 13 s before; mean 13.6 s, longest 32 s now. While within 3 m, the first man runs on the spot 89 % of the time (speed above 0.8 m/s, less than 40 % of it covered), average speed 3.18 m/s.
Touchline, shielding: 4.6 / 15 s before, 7.0 / 24 s now, 70 % on the spot.
Goal line, shielding: 38 % on the spot. Midfield: 1 %.
Second staging (tmp/review-tech/line.ts, 24 seeds), corner shielding: median 5.1 s, longest 9.8 s before; 8.2 s and 16.9 s now.
Pictures: tmp/review-tech/corner.jpg, ticks 380 to 408, the opponent behind the carrier cycles his legs in almost the same place.
The old engine's short times come largely from fouls on the shielding man, so the old behaviour is not a model to go back to.
  - Vorschlag: Keep every target of closeDown inside the 0.8 m that players can reach. When the place in front of the ball or the next step of the circle is off the pitch, give the first man a reachable place beside the ball and let him stand there. That alone is not enough: three trial variants from the interrupted review made shielding at the edge last longer. Clamp at 0.8 only: touchline mean 35.9 s, corner 52.8 s. Clamp plus normal readiness from behind near the line: 18.6 and 32.4 s. Standing beside him: 50.6 and 53.9 s. So he also needs a way to reach the ball from that place, for example the second man closing the other side or a tackle allowed from beside. Measure with motion.ts and add a staged corner and touchline case to settled-carrier.spec.ts.

- **minor** src/app/settled-carrier.spec.ts:98-106 ('is not kicked from behind while he shields it')
  - Problem: The test cannot detect the loss of the rule it is named after. Its limit of 4 fouls is above what happens with backCaution switched off.
  - Beleg: tmp/review-tech/fouls.ts repeats the set-up of the test (8 seeds, high pressing, 8 s of shielding). Fouls: 0 as it is, 2 with backCaution set back to behindCaution, 1 when nobody is ever sent. All pass the limit of 4. Over 40 seeds the difference is clear: 3 against 11 against 20.
  - Vorschlag: Use about 40 seeds with a limit near 6, or compare within the test against the same run with T.settled.backCaution set to T.tackle.behindCaution.

- **minor** docs/IMPLEMENTATION_4_0_LOG.md, section 'T (erster Teil)', results table and 'Offen'
  - Problem: The log does not say that standing or circling on the small pitch still lasts very long in single cases. The listed longest spells and the open points only speak of normal, hard and easy on the full pitch, although the small cell was repaired in this step and measured.
  - Beleg: tmp/t1/final-solo.txt, 12 matches per cell, small pitch, longest spell: stand 47.8 s, circle 57.9 s, shield 28.8 s (baseline 168.1 / 171.3 / 69.7 s). Mean 1.89 / 1.86 / 3.25 s. The mean of shielding on the small pitch rose from 1.86 to 3.25 s. In tmp/review-tech/s2.txt eight of the nine standing spells over 12 s are at the edge of the small pitch or in its corners. solo:check has no limit there, so it stays green.
  - Vorschlag: Add the small-pitch row (before and after) and name the long single spells under 'Offen'. The fix at the pitch edge should help here too; measure again afterwards.

- **minor** tools/solo-check.ts, comment above tooLong ('There is no room to hide in the cage')
  - Problem: The reason given for leaving the small pitch out of the limit is contradicted by the tool's own output.
  - Beleg: The same tool reports a man standing still for 47.8 s and one circling for 57.9 s in the small cell (tmp/t1/final-solo.txt, repeated in tmp/review-play/solo.txt).
  - Vorschlag: Give the small pitch its own limit after the edge fix, or state that it is only measured and has no limit yet.

Nicht geprueft: - No pictures of the old engine for a direct before and after comparison, and no new captures by me; I looked at those of the interrupted review.
- The complete unit suite, E2E, solo:check, balance:check and the balance options (--difficulty, --small, --gap, --styles) were not run again by me; for these I read the code or existing results.
- That the default balance run prints the same as the old tool on the same engine was not compared by me.
- Loading of the 36 old checkpoints was not repeated; only the unit test for a missing settled field ran.
- The tightened receiver tolerance was not run against the old engine, so I cannot say whether that test would have failed before.
- Draw calls and frame time were not measured, because no drawing code changed.
- Play by hand, a real phone, a gamepad, Firefox and WebKit.
- No server was started by me; port 4241 is free.

## a483f67d5b3beeae5
Good step, no blocker. In midfield the standing-carrier rule does what was asked, and balance, saves and determinism are intact. One major gap remains: a man who stands or shields at the touchline or in a corner still keeps the ball far too long. There, 2 to 11 % of spells last over 12 s, and the longest was 96 s. The tool never measures this and the log understates it. Three minor points: wide circles bypass the rule, solo baselines are missing from the log, and balance-check accepts wrong option values.

- **major** src/app/core/football/ai/settled.ts closeDown() (round step and onPitch clamp); tools/solo-check.ts STYLES/STANDING; docs/IMPLEMENTATION_4_0_LOG.md, 'Offen' in section T
  - Problem: Whoever walks to the touchline or a corner and then stands or shields there still holds the ball far beyond the 12 s target. This is an obvious way for a player to waste time. The solo-check styles 'stand' and 'shield' stay where the ball was won, so the gate (at most 1 % over 12 s, none over 30 s) never sees it. The log says single spells last 13 to 26 s, up to 35 s in larger samples, and that over 99 % end within 12 s. That is not true at the line. Shielding there on normal even has more long spells than before the change.
  - Beleg: tmp/review-play/spells-new.ts, 24 matches per cell, new engine (s-now.txt, new-nh.txt), old engine in old-normal.txt and old-hard.txt. Share of spells over 12 s / longest:
- normal, shield at touchline: 6.1 % / 33 s (old 3.8 % / 53 s)
- normal, stand at touchline: 3.6 % / 96 s (old 19.7 % / 162 s)
- normal, attacking corner: 4.5 % / 46 s (old 2.4 % / 140 s)
- normal, own corner: 11.0 % / 44 s (old 7.0 % / 180 s)
- hard, shield at touchline: 5.3 % / 54 s
- hard, stand at touchline: 2.3 % / 70 s
- hard, attacking corner: 1.9 % / 26 s
- hard, own corner: 9.9 % / 61 s
In the same harness 'stand' and 'shield' on the spot are at 0.1 to 0.3 %. Means stay below 8 s everywhere.
Trace of the time beyond 8 s (trace2.txt, normal, 12 matches): two men are sent 90 to 98 % of the time, but the first one is on the ball side (cosine above 0.6) in only 7 to 16 % of ticks. In 48 to 55 % of ticks his next step on the circle points off the pitch, where moveActor stops him at 0.8 m.
  - Vorschlag: Add 'walk to the line, then stand/shield' and a corner style to solo-check with the same gate, and correct the log text. In closeDown, handle the case where the way round or the spot before the ball lies outside the pitch. Two variants were tried in tmp/review-play/build2.mjs:
- Turning round whenever only the next step is off the pitch: much worse (normal shield at the touchline: mean 4.6 to 22.8 s). Do not do this.
- Checking the whole arc and taking the other way if only that one is free: a small gain for shielding at the line (over 12 s: normal 6.1 to 4.2 %, hard 5.3 to 2.4 %), nothing in the own corner.
So a rule is also needed for a ball that lies between the man and the line, for example accepting a place beside him along the line instead of ballSide 0.6. That part is untested.

- **minor** src/app/core/football/ai/settled.ts noteSettled() with T.settled.room = 12; header comment of settled.ts and tuning.ts ('runs round in the same place'); tools/solo-check.ts style 'circle'
  - Problem: The clock restarts as soon as the carrier is 12 m from where he got the ball. A circle wider than that restarts it again and again, so nobody is ever sent. The rule only catches the narrow circle that solo-check runs (tick/45). At sprint pace a slightly wider circle works as well as before. The requested average below 8 s is met, but comment and log read as if running round were solved.
  - Beleg: Sprint circle tick/70, 24 matches. Normal: old 4.7 % over 12 s, longest 111 s; new 5.8 %, longest 171 s. Hard: new 2.4 %, longest 66 s. Jogging circle tick/90, normal: mean 7.0 s, 12.9 % over 12 s, longest 152 s (old mean 33.8 s). Trace beyond 8 s for tick/70: nobody sent in 99 % of the ticks, clock restarted 41 times a minute.
  - Vorschlag: Either measure net progress over a longer window (for example do not restart the clock when he is back near an earlier place), or state the limit in the comment and log and leave it for part 2. Add a wider circle to solo-check so that it is visible.

- **minor** docs/IMPLEMENTATION_4_0_LOG.md, section T, baselines
  - Problem: The task asks for the baselines of ALL new measurements in the log, because part 2 needs them. The solo baselines are incomplete. The first valid small-pitch solo figures are not there at all, although the log says all earlier ones were wrong. Also missing are run, far and patient on every level, stand and shield on hard with low or high pressing, and gegenpress. For easy, hard, class gap and small pitch the balance table leaves out possession, pass length, thirds, wide attacks, crosses and ball wins. The full figures exist only in tmp/t1, which .gitignore excludes.
  - Beleg: tmp/t1/base-solo.txt has, for example: small run 5.33 goals, small stand longest 168 s, small shield 4.17 goals, easy run 9.08, easy far 5.17, easy shield 5.08 goals. None of these are in the log section; 'Kleinfeld' appears there only in the balance rows and in the sentence about the tool fix. `git check-ignore` reports `.gitignore:5:/tmp`.
  - Vorschlag: Add one compact table to the log with the solo baselines per cell and style (goals, mean, longest, share over 12 s) and the missing balance rows. The numbers are already in tmp/t1/base-*.txt.

- **minor** tools/balance-check.ts, option parsing (option(), playSides, sidesMain)
  - Problem: Wrong option values are accepted silently and give plausible figures under the wrong name. `--gap 0` measures a gap of 20, and unknown difficulties or styles just run. In part 2, where these numbers are the yardstick, a typo would go unnoticed.
  - Beleg: Ran the bundled tool: `5 --difficulty medium` and `5 --styles foo` both print a normal result table (2.2 | 0.8 goals) with exit and header as usual. `5 --gap 0` prints 4.2 | 0.8 goals under the header '--gap 0', because of `Number(option('gap')) || 20`.
  - Vorschlag: Check difficulty and styles against the known lists and stop with a message. For gap use the default only when no value is given, not when it is 0.

Nicht geprueft: - How it feels by hand, in the browser, on a phone or with a gamepad. I started no server and no browser.
- The full unit run, typecheck and E2E. I only read the builder's output (1258 unit tests and 15 E2E tests passed, 1 skipped).
- Reliable time per tick on a quiet machine.
- The marker count 34 to 2 from the log. I did not repeat it.
- That the new tool on the old engine reproduces the 2.94 goals exactly. I only read in the diff that seeds and default path are unchanged.
- The builder's figures on the cause per pressing level (shares of tackles blocked, won and fouled).
- Easy level, rain, snow and small pitch for the touchline and corner styles.
- Whether two men sent after 2.5 s (1.8 s on hard) annoys a human who builds up patiently. Only the scripted 'patient' player was measured, and he is not affected.
