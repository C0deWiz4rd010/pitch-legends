# C4 keep the promises: notes

- Fixed state: commit c5ab541. No copy on the disk (house rule "no second copies"): `bundle.mjs` reads the files out of git into memory and gives them to esbuild. Patches for experiments are applied in memory too.
- `world.ts`: what six new worlds hand out (2880 players) -> logs/world.txt. Bundling and playing work (about 1.9 s per match while the machine renders).

## Part 2: test draft (done)
- `promises.spec.ts`: 479 tests. Strict run (`node tmp/c4/run-spec.mjs strict`) is red for 37 entries; they are the list OPEN. With the list the run is green (EXIT 0), logs/spec-strict via where.txt, logs/spec-baseline.txt.
- A first version reported false failures: an unlocked centre-back path needs `{trained, interceptions}`, tackles and headers are decided at a threshold (now 40 to 120 placements), and the clock went on from one situation to the next (now reset: flags are read every sixth tick, so an old clock shifts everything).
- For the same reason the first large measurement was stopped and started again with a reset clock in bench.ts.
- cat-reflex: stage II, stage III and path A change nothing because x1.4 is already the cap of keeperReaction.
- Actions numbers in logs/actions.json were measured BEFORE the clock reset: repeat.
- Slip: from 02:00 the test draft ran (one process) beside the three measurement workers, i.e. four instead of the allowed three. Not repeated: only reading while the workers run.

## Part 3: measurements (logs/m*, s*, n*, t*, d*)
- m0-2 (782 rows, n=3000, paired): all entries. s0-2 (443 rows, n=2000): actions again, single hooks, pairs, story finds. n0-2: census of 144 natural matches. t0-2: whole-team arms. d0-2: duels with uneven opponents (SPREAD).
- First surprise: passing +20 and passError x0.55 change 0 points of the pass bench (every path changed, no outcome). Checked at team level in t.
- throughLead +2 costs 5.7 points of through balls, curve x1.4 costs 3.2 points of crosses and brings nothing on finesse shots: two traits that harm their owner.
- With 22 equal men the duel jumps by 18 points at physical +6: a shoulder duel between computer players has no dice, it is a threshold. So duels are repeated with values spread by 9 points (queue2).
- second-wind: 0 activations in 221 carriers x matches. cat-reflex changes 1.4 % of the shots. steady-hands awake at 1 % of his balls.
- Team runs (t, 96 matches per arm, one thing for the ten outfield men of one side): all 47 arms share one base, so its luck is in every difference; read logs/team-eval.txt, which compares with the mean of the 34 calm arms. Passing +15 or -15 for the whole side: completed passes +0.6 / -1.3 points (spread 1.1). second-wind: 96 of 96 matches identical. shielding +0.1 on ten men: 93 of 96 identical. staminaDrain x0.4: +18 stamina at the end and no goal, no shot.
- Run d, first try (02:38), was worthless: the uneven values were dealt before the scenario rebuilt the men, so it repeated the even bench. Found because its numbers equalled run m. Repaired (values dealt after the scenario, attribute buffer cleared), proven by spreadcheck: 117 to 120 of 120 situations differ from the even bench, untouched true, same again true. d and c repeated as queue5.sh. queue4 was stopped (my own) and its steps moved into queue5.
- Repeated d and c (queue5) done 02:46, 02:47: the +18 jumps are gone (storm-chaser +3.4, road-warrior +3.2, whistle +3.5). Golden trial of single cures (golden.mjs): passing (guile) moves 15 of 15, duel 3, shield 2, keeper read 0, soft touch 0.
- Cures refuted: soft first touch by a tackle cooldown (receive -0.3 +-0.9 of 84), extra misaim for spin above 5 (bent shots +0.3). Replaced: bent shots aimed better by the curve value (+3.8 of 7 at 1/curve^2, so 1/curve proposed), velvet becomes dribbling +8 under pressure.
- thread-pass woken by "received under pressure": refuted, 0.0 per match.
- Hero moment: first filling gave 0.29 moments per side; now the play of the whole side counts a third, defenders (by position, not by archetype: 29 % of the stars never got their moment otherwise) trigger when the opponent has the ball in his half. 1.76 moments per side, 88 % of the sides 1 or 2, 2 % none (48 matches).
- queue5 stopped after h by me (b would have measured the wrong filling), continued as queue7: e, v, b, f, u.

## Part 4: results of the last runs
- b (300 matches per arm): full 2.57, none 2.39, no signatures +0.04, no traits +0.01, no talents -0.11, no quirks -0.16 (each +-0.12). f (with cures): full 2.71, none 2.56, hero 2.70.
- u, ls, lc: passing +-15 for a whole side with K2, with a faster ball, with five times the scatter: no difference beyond the spread. passfate: 67.4 % reach the aimed man (12.6 m), 16 % go straight to an opponent (27 m).
- Hero moment: k, q, y with a powerless control. Loose trigger: 84 goals without power, 74 to 83 with it, so nothing. Bound to his own scene: his own goals 16 without, 28 and 29 with power. First try of the arm heroU was worthless (the extra push is only built for mythic men), found because its numbers equalled the arm before; repeated with the push as a buff.
- Spec: baseline 479 of 479 EXIT 0; shotPower cut out: 2 red (trait cannon); cure K5 in: trait tandem red because healed.
- Ten random rows (seed 20270102) attacked with attack.mjs: none fell.
- Open: K9b, K11, K12 unmeasured; cures K8 to K12 not in the balance run.
- Engine since the base: three files, eleven lines changed by other lanes up to 83ccb40; nothing of it is measured here.
