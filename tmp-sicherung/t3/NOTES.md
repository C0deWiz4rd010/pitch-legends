# T3: state after the interruption of 25.12.2026, 18:35 (commit "wip(match): team styles, strengths and flank memory, unfinished")
DONE IN CODE (compiles): ai/style.ts (StyleProfile, style names), ai/strengths.ts, ai/flank.ts, model field football.flankHeat, tuning blocks style/star/flank,
use in pass.ts, attack.ts, carrier.ts, tactical-intent.ts, arcade-match.ts (noteFlank).
BASELINES (unchanged engine 274304c): before-styles.txt, before-gap.txt, before-easy.txt, before-hard.txt, before-default2.txt, abl-head.txt (each tactics setting alone).
TOOL: node tmp/t3/lab.mjs <matches> <variants.json> [tuning.path=value ...] [seed=n] [both]; bundle after changes with
npx esbuild tmp/t3/lab.ts --bundle --platform=node --format=esm --outfile=tmp/t3/lab.mjs --log-level=error. lab-head.mjs is the unchanged engine. styles.json, g/p/w3/cl.json hold variants.
MEASURED SO FAR (240 matches, normal, against balanced): gegenpress 1.61 to 1.77 points, 3.0 goals (reached); possession about 1.1 points, 72 % ball, 15 m passes (reached);
wing: width wide alone 1.0 to 1.1 points, with winger roles 0.8 to 1.0 points, 38 % wide attacks, 3 to 4 crosses (strength of the second one still a little low);
last edit: farPost 5, wingEarly 0.3. The sweep of counter and low block (cl.json: lineFloor, blockShorter, outlet, breakPerMetre, breakTicks, breakThrough) had just started, nothing read.
LEFT: counter and low block above about 0.9 points; stars and flank memory measured alone; tools/balance-styles.ts (wing, gates); opponent report texts; manager philosophy;
unit tests; hashes; final measurements; log.
Remove tuning values that turned out to bring nothing.
RESUMED 25.12. evening by second builder: reading done, first run in run-a.txt
ROUND 2 (tuning done): run-a.txt styles (160 each): possession 1.16 pts, gegenpress 1.61, counter 1.09, low-block 0.92, wing 0.87; run-wing*.txt, run-lb.txt sweeps. Chosen: wingHold 0.25, wingCross 4, wingEarly 0.15, farPost 9
(wide only 1.2, with winger roles 0.98 points); counter and low block unchanged. DECISION: TACTIC_PRESETS get the same values as the philosophies (old presets: gegenpress 2.27, counter 0.65, low-block 0.62 points).
NEXT: tmp/t3/flank-lab.ts (one-sided attacker), star on/off, then tool, texts, philosophy, tests, hashes, final runs, log.
FLANK measured (run-flank.txt, 400 staged one-sided matches): new rule (+0.28 per stage, centre x0.86, half-life 15 min, notices normal .68 hard .58, full .95). Far share of goals off/on/permanent full lean: 8.8 / 8.8 / 7.5 % normal; 7.5 / 7.2 / 6.7 % hard. No measurable effect on goals conceded either; AI attackers rarely trigger it (lean 0.01-0.03 of ticks).
UI/philosophies/translations edited via ed1.mjs; next: opponentStyle computed, unit tests spec team-styles.spec.ts, tool gates
Spec src/app/team-styles.spec.ts written, being fixed
Spec passes (23). duelLane 5. NEXT: balance-check styles gates + wing-play, then final runs (after-*.txt), hashes, perf pairs, log
Tried a break for the low block without counter-attack: worse (0.86/0.87 vs 0.98), reverted. Wing with w roles 1.01, roles alone 0.90 (weak role, not the style). after-styles-a.txt = final engine styles table. Rebuild bal-now, then star on/off, gap, easy, hard, solo, hashes, perf
after-gap/easy/hard/solo/default-b/styles-a done; perf 18 paired runs: +2.6 % (12 runs), old bundle via tmp/t3/bundle-old.mjs. NEXT: old checkpoints, star on/off, goldens, full unit run, log
DONE: 24 old checkpoints load and replay (cp.ts), star off/on in run output (goals 2.77/2.78, pass 68.6/67.7), goldens renewed, full unit run 1305 green, typecheck/styles/i18n/format green. LEFT: look at opponent report in browser (DE/EN, phone), log section, report.
Opponent report looked at (tmp/t3/shots). after-styles.txt gates pass. Low block pooled 0.84 points (3 x 240): trying 2 pressers near the own area for low pressing (blockPress).
blockHigher 3 added (960 matches: low block 0.89 -> 1.01 points); redo styles table, goldens, default run, checkpoints
Final: styles 480, default, goldens, 1305 unit green. Running e2e, then log + report
ALL DONE 25.12. ~21:00: log section written; only report left
REVIEW ROUND (third builder, 25.12. night). Plan: lean after marking/lane cover; flank memory = moving share per attack (one count per attack, weight .25, half-life 30 min, notices hard .45 normal .58, full .8); caption kind 'notice' in lower-third.ts;
early only for crosses; cage excluded from hold/floor in tactical-intent.ts; hints checked with lab runs (tmp/t3/hints-*.txt); offside trap only named in log. Then specs, hashes, final runs, log.
Flank memory settled: weight .22 middle .5 minutes 60 notices .53/.45 full .8 over .58; r-h-8-*.txt (one-sided told 8 of 32 normal, 16 hard; alternating 1 / 7), r-lean.txt (full lean DEF 2.4-2.7 m incl. pressers). Running run-far.txt (far side), then run-wing-r.txt
Far side done (run-far.txt: far share off/on/permanent normal 8.2/8.3/10.4 %, hard 8.3/7.3/10.0 %), wing 1.02 pts 2.19 goals (run-wing-r.txt), specs team-styles + lower-third green. Running hint matrix hx-*.json -> run-hints.txt, then caption picture (tmp/t3/pw), hints, goldens, final runs, log
Caption looked at (shots/notice-pc.png, notice-phone.png). Matrix in run-hints.txt; candidates confirmed with 960 each in run-hints2.txt (hy.json)
run-hints2.txt: ok = narrow v low-block/wing, fast v gegenpress; nothing: direct v possession, short/pressHigh v counter. run-hints3.txt checks narrow/fast v possession, narrow/noCounter/attacking v counter
Hints written and measured (run-hints3.txt). LEFT: final runs f-*.txt, unit full, checkpoints, perf pairs, e2e match files, log
narrow+fast v possession 2.04 (run-hints4). final runs started: f-*.txt
f-*.txt done; solo small/far TOO GOOD with 12 matches (6.00): 200 matches head 4.91 far / 5.31 run, now 5.39 / 5.24, before review 5.38 / 5.00 -> not from this round; checking star off / duel scale
500 matches: head 5.17±.10, now 5.20±.10 -> chance, limit 5 lies below the true value already on develop; tool left alone, name it in log. NEXT unit full, checkpoints, perf, e2e, log
unit 1312 green, 24 checkpoints ok, perf +2.4 % (12 pairs). NEXT e2e + report pictures, log
ALL DONE (review round): log restored after a wrong cut and rewritten, only the report is left
