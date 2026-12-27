# T4 notes (builder 1), branch feature/4.0-ki-torwart, started 25.12.2026
Base: engine = develop fbd990a. Old bundles: bal-old.mjs, solo-old.mjs, lab-old.mjs. Baselines in before-*.txt.
Labs (bundle: npx esbuild tmp/t4/X.ts --bundle --platform=node --format=esm --outfile=tmp/t4/X.mjs --log-level=error; edits via ed.mjs, no python here):
 shot-lab (staged shots, keeper depth), pen-lab (penalties per target, stay share), challenge-lab.
1 KEEPER DEPTH done in code: keeper-ai.ts oneOnOneDepth(), tuning keeper.meetFrom 14/waitFrom 17/strollPace 3/runPace 5.5/waitDepth 2.5. shooter 75 v keeper 75, 1000 each: full-bar 18 m 8.9->13.6 %, 20 m 4.7->9.6 %; runner 10/13 m unchanged 44.6/19.8 %, AI through from 20 m unchanged 30 %.
  real squad (73/67 v 78): 3.1->7.2, 1.4->5.4 %.
2 PENALTIES: keeper.penaltyStay 0.33 in match (keeperGuessesPenalty) and shoot-out (aiKeeperDive). 1000 each tap: middle 70.2->60.1, corner .8 57.8->63.5; shoot-out 40000: middle 86.1->78.8, corner 72.4->75.7. Challenge check still open.
 challenge-lab: penalty seed 70115 stays (tapping without aim 1-2 goals of 5, gold only with aim). finishing/freekick medals are out of reach before AND after (keeper of those seeds rated 94/90; best script 1 of 8, 1 of 5): decide at the end whether to pick kinder seeds.
 bundle-old.mjs <lab.ts> <out>: bundles against develop. Baselines before-*.txt done (default 2.85, small 2.38 (600), gap 3.08:0.52, on target 9.2, saves 6.34).
NEXT: 3 small pitch
3 in progress (labs: lab.mjs small=1, cage.sh "<tuning>" = AI matches + solo rows, solo-lab via mk-solo-lab.mjs). Temporary block tuning.cage. Findings: waiting for better shots alone LOWERS goals (39->16 shots, 2.4->1.7); one presser instead of two = 2.6 goals but solo 7+;
 keeper meets a lone man further out in the cage (share .6, least 1.1) = solo far 5.3->4.4, AI unchanged; sprint threshold scaled with pitch (14 m -> 6.1) = 2.53 goals. Combining now.
 shotXg now sees a small goal like a full one from further away (factor 7.32/goalWidth, full pitch exactly 1): cage 36->22 shots, xG 7.5->3.2 (goals 2.5). Pass corridor 2.2 -> 1.1 in the cage: 2.73 goals, 65.7 % passes (cage.waits .02, waitsFirstTime -.03, room 2.4, far 6.1, plan .44).
3 DONE in code (tuning.cage {waits .02, firstTime -.03, corridor 1.1, meet .6, meetLeast 1.1}; sprint/one-two/through/planShot distances x scale; xg with goal width): 2.89 goals (720), 22 shots, 65.4 % passes, solo run 3.52, far 4.18 (100). Tests/log still to do.
NEXT: 6 (trap, narrow) with lab.mjs 480 tmp/t4/settings.json
6 trap: old line 8 m behind the ball = 2.2-2.3 points (opponents 3.8 shots). Smarter attackers (wait onside, through balls) did not help. Now tuning.trap: back line steps up only `step` of the way and only while the carrier is pressed; defenders stand .6 s (appeal) when ball goes to a man on the line. step .35 -> 1.54, .5 -> 1.6 (480, base 1.37). Calibrating step ~.25-.3
6 trap step .3 = 1.49 (480), offsides 2.0 (base 1.3). narrow: only the block is what helps (opponents' shots 10.7->9.5); wing answer of the AI did not help; tuning.narrow {ball .72, block .9} ~1.48.
5 easesOff 3 (protecting): gap 3.11->2.96 : .53, wins by 4+ 29->25 % (480), points 2.76 same. Stays, fair.
4 no change: on target 9.2, saves 6.3 (before H 9.7/7.1), 42 % of shots on target.
NEXT: solo-check matches for small, unit tests, goldens, texts, after-runs, log
settings2.txt (480, seed 300000): base 1.43, trap 1.53, narrow 1.50, high 1.48, gegen 1.41 -> goal met. Unit spec balance-v5.spec.ts (13 ok). solo-check: 100 matches for small run/far. Running: b-styles.txt, answers.txt (hints for tactic-labels STYLE_HINTS). balance-qa five-a-side passing .6467 < .65: try cage.corridor 1.3
b-styles.txt ok (all limits), answers.txt: narrow is no longer the best answer everywhere -> new STYLE_HINTS; checking combos in answers2.txt (480, seed 500000), trap with low press/deep line in trapmix.txt, cage corridor in cage-c.txt
cage.corridor -> 1.2 (1.1: 2.89 goals 65.4 %, 1.3: 2.53, 66.2 %). trap useless with low pressing (1.10 v 1.15), deep +.11 -> warning text in tactics-analysis changed. Old checkpoints 24/24 (repeat at end: node tmp/t4/cp-new.mjs load tmp/t4/checkpoints after bundling tmp/t3/cp.ts).
Texts: STYLE_HINTS (gegenpress high+fast 1.09->1.29, counter not wide 1.70/1.46, low-block high+narrow 1.89->2.05, wing narrow+fast 1.71->1.92, possession narrow+fast 1.71->1.89), challenge text, trap warning. Goldens: 12 of 15 renewed. After-runs running -> tmp/t4/after-*.txt (before.sh after bal-new.mjs sol-new.mjs).
TODO: solo full, typecheck, styles:check, i18n:check, format:check, full unit run, e2e platform (penalty), checkpoints reload, perf, log section, Restplan rows, handback
AFTER runs done (after-*.txt): default 2.83 / 67.5 % / .63 / on target 9.21 saves 6.37; small 2.61, 20.7 shots, 65.9 %; gap 2.91:.50; easy .79:2.13; hard 1.54:1.13; styles ok; solo all ok. Checkpoints 24/24. Left: full unit run, e2e platform, perf, log, Restplan
ALL DONE incl. log + Restplan; only the hand-back is left.

FIX ROUND (after review): carrier.ts withoutOffside() added (no appeal at goal kick/throw-in/corner). lab-fix.ts = lab.ts + draws. Measuring trap.step .25/.2 -> tmp/t4/fix-trap*.txt; then tests (balance-qa 12 matches, balance-v5 more rules), goldens, log.
fix tests written: balance-v5 20 tests, every mutation in tmp/t4/mut.config.mjs caught; balance-qa 12 matches. Waiting for fix-trap*.txt
trap.step -> .25 (1920 seed 1200000: 1.44 v even 1.36; .2: 1.46; base in fix-base.txt). lab-fix2/bal-fix/sol-fix bundled with final engine. Running fix-trap-b.txt (seed 5000000, 1920 both), fix-mix.txt, fix-after-*
fix-trap-b: 1.46 v 1.35 (even 1.37) -> step .25 = +.10. static checks ok, goldens unchanged. Then: fix-mix, fix-after-* (diff to after-*), full unit run, log text
fix-mix: low+trap 1.12 v low .99 -> warning text "bringt nichts" doubtful, measuring fix-low.txt (1920, seed 9000000) after fix-after-*
fix-after = after-* (identical; no side there plays the trap). fix-low.txt: 1.04 v 1.04 -> text stays. Left: full unit run, checkpoints, log
log updated; ALL DONE, only the hand-back is left
