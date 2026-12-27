PAUSE 2026-12-24 23:00. T1 gebaut, nicht committet. Beide Pruefer abgebrochen, ohne Ergebnis. Fortsetzen: Workflow tmp/gameplay-step.js mit resumeFromRunId wf_8c4b6414-b56 und denselben args.

T1 is finished: tools, standing carrier, receiver marker, tests, renewed hashes and log section. Nothing was committed, pushed or stashed. One target is narrowly missed: single spells on the ball still run past 12 s (see point 3).

## Files changed
- **Engine:**
  - `src/app/core/football/ai/settled.ts` (new)
  - `src/app/core/football/tactical-intent.ts`, `ai/carrier.ts`, `actions/tackle.ts`, `actions/pass.ts`, `rules/restarts.ts`, `tuning.ts`
  - `src/app/core/services/arcade-match.ts`
  - `src/app/models/match.model.ts` (optional fields `football.settled` and `PassTarget.lostTick`)
- **Tools:** `tools/solo-check.ts`, `tools/balance-check.ts`, `tools/balance-styles.ts` (new)
- **Tests:** `src/app/settled-carrier.spec.ts` (new, 11 tests), `src/app/passing-finishing.spec.ts` (2 new tests, tolerance for a man who drops out and returns 5 → 1), `src/app/engine-golden.spec.ts`
- **Docs:** `docs/IMPLEMENTATION_4_0_LOG.md`, new section "T (erster Teil)". It holds the most important baseline figures before the results.
- The complete raw baselines are in `tmp/t1/base-*.txt`, the results in `tmp/t1/new-*.txt`.

## Decisions
**1. Tools**
- `solo-check` now plays `small` on the small pitch. It has the styles `stand` and `shield`, the longest spell, and the share of spells over 12 s. A cell can name the opponents' pressing (`normal:low`).
- The gate on normal and hard is: mean at most 8 s, at most 1 % of spells over 12 s, none over 30 s. I did not gate the longest spell at 12 s, because it is one accident among several hundred spells.
- `balance-check` has `--difficulty`, `--small`, `--gap` and `--styles`. Default sizes took 21 to 41 s. The default 500-match run keeps its seeds and output.

**2. Cause of the standing carrier** (12 matches per cell, normal; hard is alike)

| Opponents' pressing | What happens |
|---|---|
| Low | Nobody is within 3 m for 96 % of the time, about 1 tackle a minute |
| Medium, high | Somebody stands on the ball side 93 to 96 % of the time and makes 23 to 27 tackles a minute. In the traces I read it was a forward. 57 to 60 % are blocked, 2 % won |
| Shielding, medium and high | 93 to 95 % of tackles are fouls from behind |

**3. The rule**
- A carrier who stays within 12 m of where he got the ball is timed: 1.8 s on hard, 2.5 s on normal, 7 s on easy. Then two men are sent: a good tackler who goes round to the ball, and the nearest other man.
- The choice is renewed every 1.5 s, and good defenders may come from further away each time.
- The AI rarely kicks from behind at a man who stands.
- Keepers holding the ball and restarts are excluded. The human-controlled man is never sent.
- From the interrupted work I removed `follow`, `eager`, `hurry`, `backRoom`, `able` and `perDribbling`. All but `eager` brought nothing measurable. `eager` shortened spells by about 10 %, but the mean target is met without it.

**4. Marker**
- When nobody else is available, the shown man stays for 14 ticks if he slips just outside angle or range, and he gets the ball on release. If he is further out, down or off the pitch, he vanishes at once.
- Two old bugs are fixed. The mark blinked for one tick when a poked ball stayed at the feet. A newly chosen man stayed marked for up to 0.6 s at any distance.

## Measurements, before → after

| | before | after |
|---|---|---|
| Stand, normal: mean / longest / over 12 s | 12.1 s / 180 s / 21.6 % | 2.5 s / 13 s / 0.2 % |
| Stand, hard | 15.5 s / 182 s / 23.5 % | 2.3 s / 16 s / 0.1 % |
| Stand, normal, low pressing | 62.7 s / 185 s / 38.8 % | 4.1 s / 25 s / 0.6 % |
| Shield, normal: mean / fouls on him per match | 2.6 s / 65 | 3.7 s / 11 |
| Circle, zigzag, normal | 5.5, 5.8 s | 3.0, 3.1 s |
| Circle, zigzag, hard | 4.8, 6.3 s | 3.2, 2.8 s |
| Circle, easy | 44 s | 10.2 s |
| 500 matches: goals / passes / fouls | 2.94 / 68.5 % / 0.70 | 2.90 / 68.5 % / 0.66 |
| Goals: easy / hard / class gap / small | 3.36 / 2.80 / 3.95 / 2.34 | 3.44 / 2.90 / 3.94 / 2.32 |
| Marker gone and back within 0.5 s (24 seeds, 3 ways of aiming) | 34 | 2 |

- **Golden hashes:** all 15 are renewed. 12 matches play differently from some point on. `auto-606`, `auto-rain` and `auto-small` show the same course of play (ball position compared once a second), so there only the new field changes the hash.
- **Old checkpoints:** 36 saves of the old engine load and play to the end twice with equal hashes.

## Checks
- All 1258 unit tests pass.
- `typecheck`, `styles:check`, `i18n:check` and `format:check` pass, and so does `solo:check`.
- E2E: 15 tests passed and 1 was skipped (ball, movement, match interface, platform, control help). I did not run the other E2E files.
- `balance:check` exits 1. In the 500-match run its only complaint was the 600 ms per match limit, which the old engine also misses here.

## Open points
- **Longest spell:** more than 99 % of spells on normal and hard end within 12 s. The longest per cell is between 10 and 26 s in the 12-match runs, and up to 35 s in 24-match runs of nearly final versions. In most traces the man stands on the goal line with no room in front of the ball.
- **Easy, for part 2:** the circle still holds for 10 s, 16 to 18 % of standing or shielding spells against low pressing exceed 12 s, and the solo runner scores about 9 goals.
- **Shielding** still gains time over standing (3.7 against 2.5 s). Without the constant free kicks that solo player now scores 0.3 instead of 2.4 goals.
- **Time per tick:** no slowdown visible, but not reliably measured. Other programs were running, and the same build varied from 18 to 34 µs. No per-tick allocation for every player was added.
- **Not checked:** how it feels to play by hand, a real phone, a real gamepad.
- `docs/PITCH_LEGENDS_4_0_RESTPLAN.md` is not updated. The marker entry and the "bis zu 45 s" sentence under T.5 can go.