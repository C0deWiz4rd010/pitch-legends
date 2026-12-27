# T. KI mit erkennbarem Stil (AI with recognisable style)

Read-only analysis; nothing was run, so all effect sizes are estimates. Much of T already exists: five philosophies set tactics for generated clubs, personality colours decisions, difficulty is mostly decision-based. Main gaps: `tactics.passing` barely affects AI passes, there is no wing-play style and no memory of the attacked flank, and stars are driven by personality instead of strengths. Pass error still differs by level (pass.ts:356), which breaks the "decisions only" rule. Measuring is the first job: balance-check only plays normal, mirrored balanced teams, and solo-check's "small" cell really runs on the full pitch. The standing carrier most likely has two causes: low press has no presser beyond 60 m, and tackles repeat deterministically. Penalty, keeper and marker fixes are small. Goldens will change.

## T0. Measuring tools first (balance-check, solo-check)
- exists: tools/balance-check.ts plays 500 mirrored matches of source.teams[0] against its clone (12-14), always difficulty 'normal' and weather 'clear' (29-34). A telemetry block already measures depth, pressGap and spread for four slider variants (65-111) and gates on them (187-189). tools/solo-check.ts plays five simple human styles for normal/hard/small/easy and gates on goals (LIMIT 5) and spell length (KEEP_LIMIT 8 s).
- missing: 1) solo-check 'small' is a real bug: line 32 converts the teams with smallSidedTeam, but the MatchConfig in 33-37 has no smallSided: true. arcade-match.ts:265 then selects FULL_PITCH, so this cell is 5 v 5 on 105 x 68 m and earlier 'small' solo numbers are not cage numbers. 2) balance-check cannot measure easy, hard, cage, unequal squads or styles; the log tables for these came from scripts that are not in tools/. 3) No figures for pass length, lateral share, ball wins by pitch height, possession per style. 4) No standing-still or shield style in solo-check. 5) In a headless 'easy' match only the side that is not controlled is easy: aiLevel (arcade-match.ts:1937-1939) gives the controlled side teammateAi ?? 'normal'.
- change: Fix solo-check with smallSided: small and add styles 'stand' (no input) and 'shield' (jockey held), reporting the longest spell as well as the mean; limit about 8 s. Add balance-check options --difficulty, --mates, --small and --styles. The styles run plays each philosophy against a balanced clone and reports possession, mean pass length, share of attacks per third of the width, wide share, ball-win height, crosses, passes per possession and goals. Sample from public match state in the tool (passAttempts changes, lastPasser, possessionGainedTick, ball position) so the engine and its hashes stay untouched. Record all baselines before changing behaviour.
- reuse: measure()/VARIANTS/runJobs in tools/balance-check.ts, TACTIC_PRESETS and applyTacticPreset (src/app/core/tactics-analysis.ts:45, 113), applyManagerPhilosophy (src/app/data/generators.ts:511), smallSidedTeam, possessionGainedTick.
- risk: None for the simulation if the tools only read. The default 500-match run must keep its seeds and output so it stays comparable (2.94 goals, 68.5 % passing). The 600 ms gate already fails on the laptop.
- verify: npm run balance:check with unchanged default numbers; npm run solo:check; the cage cell must report m.pitch.length 46.

## T1. Team identities
- exists: TacticalPhilosophy has balanced, possession, gegenpress, counter, low-block (game.model.ts:18). applyManagerPhilosophy (generators.ts:511-516) writes them into team.tactics when clubs are generated (321, 384). In the match: pressing sets the number of pressers and block length (tactical-intent.ts:190, 232), the tackle rate (tackle.ts:24-32) and stamina cost (arcade-match.ts:1088). Tempo sets decision speed (arcade-match.ts:1106-1110) and pass bias (carrier.ts:62). Width, line and mentality move the shape (tactical-intent.ts:155-162). counterAttack pushes forwards 8 m up (322) and adds a 25 % chance of a through ball (carrier.ts:80). long-ball affects forwards, long passes and the keeper (tactical-intent.ts:329, carrier.ts:81, keeper.ts:235).
- missing: tactics.passing is almost inert for the AI: bestPassOption (carrier.ts:210-235) never reads it, and its choice is passed as forcedId, so the preferredDistance score in pass.ts:197 is ignored by passPlan. It only matters in the fallback without an option (carrier.ts:94). `patience` in carrier.ts:45 is computed and never used. There is no wing-play style. Counter-attack is not tied to the moment the ball is won, so it is permanent instead of a transition. A possession side has no reset or switch-of-play pattern, a low block has no compact two-line shape beyond line -7 and mentality -7. Philosophy names and presets are duplicated (generators.ts versus TACTIC_PRESETS) with different values.
- change: Derive a small pure StyleProfile per team from team.tactics in a new football/ai/style.ts: passLength, wideBias, directness, transitionTicks, pressHeight, recycle. The neutral profile for balanced settings must be exactly zero. Use it in bestPassOption as a bounded additive term (short: penalty per metre above about 14; direct: bonus for forward gain; wide: bonus for wide receivers in the last third). For counter: for about 240 ticks after winning the ball, forwards and wingers sprint in behind and forward passes get a bonus. For possession: third-man and back-pass options gain value. For low block: fewer pressers above the half-way line, tighter lines, long outlet. For wing play: width 'wide' plus wide runs, overlaps and earlier crosses, recognised from existing tactics so no new saved field is needed. Remove or use `patience`.
- reuse: shapeContext/ShapeContext (carrier.ts:184-207) for time since the ball was won, bestPassOption, actionValue/passCompletion/expectedThreat (xt.ts), assignBoxRuns and overlap block (tactical-intent.ts:115, 308-314), crossRunner, applyTacticPreset.
- risk: All auto goldens can change (golden clubs have generated philosophies). Adding a sixth value to rng.pick in generators.ts:481 would change every generated career world and seed-dependent tests; derive wing play with hash32 or from tactics instead. Balance-check uses balanced clones, so keep that profile neutral to stay in the 2.2-3.4 goal corridor. No checkpoint field needed: tactics are stored in runtime.teamState. Allocate the profile once per side and tick at most.
- verify: New --styles run with gates such as possession style at least 5 points more ball and shorter passes than counter, wing play clearly higher wide share, gegenpress higher ball wins than low block. Existing: football-tactics.spec.ts, team-shape.spec.ts, gameplay-ai-v3.spec.ts, ai-attack.spec.ts, tactics-v2.spec.ts, engine-golden.spec.ts (renew table on purpose).

## T2. Star players use their strengths
- exists: attackStyle (ai/attack.ts:21-31) maps five personalities to shotBias, unselfish, flair and combine. aiTakeOn (84-124) uses dribbling, defending, pace and trickScore, and picks fitting tricks from 72 dribbling. planShot uses the shooting value and an open corner. Roles change off-ball positions (tactical-intent.ts:288-293).
- missing: Style depends on personality only, not on what the player is good at: a 90-pace winger or 88-dribbling star decides like his neighbour with the same personality. aiTakeOn only fires at 1.2-3.4 m from one isolated defender (second at least 4.2 m away), and nothing makes a dribbler look for that duel: the open lane in carrier.ts:29-33 always picks the emptiest spot, i.e. away from the defender. Team-mates do not look for the star. Take-on distances (4.2 m, 7 m behind, 4.5 m) are absolute, so take-ons almost never happen in the cage.
- change: Extend attackStyle with a strength part computed from the player's own attributes relative to his other attributes and the team average (dribbler, runner, playmaker, finisher, target man). It should only shift choices: the dribbler gets a lane option towards an isolated defender and a higher flair factor, the runner gets more runs in behind, the playmaker a lower pass bias and longer range of options, the finisher a slightly lower shot threshold. Add a small bonus for a star receiver in bestPassOption, bounded so that passing stays near 68 %. Scale take-on distances with FIELD_LENGTH / 105.
- reuse: attackStyle, aiTakeOn, trickScore (actions/skill.ts:52), lineOvershoot (tactical-intent.ts:363), betterPlacedTeammate, m.stat.
- risk: More take-ons mean more fouls and lost balls; the learned-trick penalty (tuning.ts trick.learned) limits repetition. aiTakeOn draws from m.rng only once a duel exists, so any change shifts the random stream and all goldens. Cache per player, not per decision, to protect simulation time.
- verify: ai-attack.spec.ts ('lets character colour the decisions', 'takes a lone defender on only with room behind him'); add a spec that a dribbler attempts clearly more take-ons than an equal-overall passer; tools/contact-check.ts for tricks, stumbles and fouls; balance:check.

## T3. Reaction to repeated attacks over the same side
- exists: The defending block already shifts 30 % towards the ball (tactical-intent.ts:224) and neighbours tuck in (237-240). Defenders remember tricks per player in football.tricksSeen (match.model.ts:577, skill.ts:121). Heat maps exist, but they are telemetry with sparse sampling (every 180 ticks in instant mode, arcade-match.ts:1770) and outside the hash, so they must not drive the simulation.
- missing: No memory of where attacks came from, in either direction.
- change: Add an optional football.flankHeat?: Record<Side, number> (-1 to 1, viewed from the attacking direction so it survives half-time). Update it when the ball first enters the last third or at a cross, shot or box entry, with decay over roughly ten football minutes. Defending side uses it only when level is not 'easy' and only above a threshold: 2-4 m extra shift and one more midfielder tucked to that flank, full-back on that side does not overlap. Optional: the attacking AI looks more often for the weaker side. Hard adapts sooner, normal later. Add a commentary line so the player notices it.
- reuse: updatePossessionStats (arcade-match.ts:1786) as the single place per tick, ShapeContext for handing it to tacticalIntent, attackDirection for the mirrored view, optional-field pattern of tricksSeen.
- risk: checkpoint() and restore() clone `football` as a whole (arcade-match.ts:806, 887), so version 2 stays valid; a missing value must mean 0. The field is part of stateHash (922), so goldens change even with no behaviour change: create it lazily. Too strong a shift opens the far side; cap it.
- verify: New spec in team-shape.spec.ts (repeated right-side attacks shift the block, easy does not react, half-time keeps the side) and a save/restore equality test modelled on defending-switching.spec.ts:491; balance:check; engine-golden.

## T4. Difficulty only through decisions
- exists: Mostly met: decision interval (arcade-match.ts:1104-1105), reading the game (tactical-intent.ts:167), containing (jockey.ts:61), exposed-ball tackles (tuning.ts:319), rebounds (shot.ts:120), keeper set position (keeper-body.ts:194), shot threshold (carrier.ts:43). goalkeeper.spec.ts:198 already proves equal hands on easy and hard.
- missing: pass.ts:354-356 scales the execution error of AI passes by level: easy 0.54, normal 0.30, hard 0.24. That is better or worse ability, not a decision, and contradicts the rule and the plan. attack.ts:68 aim noise (0.34/0.20/0.12) is a borderline case: it changes placement, not only the choice of corner.
- change: Use one AI pass-error factor for every level (0.30). Replace the lost easy handicap with decisions: easy weighs lane pressure less, notices free men later and plays more hopeful balls. For shots keep one noise value and let the level decide how often the better corner is recognised. Note that teammateAi also goes through aiLevel, so the same rule then applies to team-mates.
- reuse: aiLevel, bestPassOption, passCompletion, planShot.
- risk: Easy opponents pass more accurately and may get stronger, hard ones slightly weaker; measure easy and hard possession and points per match. auto-easy, auto-hard and the play goldens change; default normal stays untouched by this part if 0.30 is kept.
- verify: New spec next to goalkeeper.spec.ts:198: same seed and pass gives the same error on all levels. gameplay-ai-v3.spec.ts:101 and 144, ai-attack.spec.ts:38-47, solo:check with cells easy,normal,hard.

## T5a. Standing carrier is not attacked for up to 45 s
- exists: The first presser runs at the ball (tactical-intent.ts:214) and is re-aimed every tick (arcade-match.ts:1121-1126). aiContains needs more than 4.5 m/s towards goal, so a standing man is not contained (jockey.ts:67). resolvePressureTackles tries roughly once a second within 1.25 m (tackle.ts:23-34).
- missing: The 45 s value is not explained in the log; from code there are two likely causes (hypotheses, not measured). A) Low pressing: tactical-intent.ts:199 lets nobody press an owner when ballDepth is 60 m or more, so against a low-block team a man in his own half can stand undisturbed as long as he likes. B) Repeating failure: resolveContact has no dice (tackle.ts:140), so a standing carrier with his body between man and ball is held off or missed in the same way every time (172-175, 209-216). The second man covers the outlet instead of coming from the other side (tactical-intent.ts:207-213).
- change: Measure first with the new 'stand' and 'shield' styles for each pressing setting. A) After about 3 s of a nearly stationary carrier (below about 1.5 m/s) let the nearest man of a low-press team step up too; later on easy. B) After about 2 s without progress the second man goes round to the ball side, and the first man moves around the body to the ball instead of running into the back. Use a small optional football.settled?: { id: string; sinceTick: number } or derive the time from possessionGainedTick plus the carrier's speed.
- reuse: The approach-from-the-other-side geometry of moveSecondDefender (jockey.ts:157-161), coverSpot, closedLane/containCarrier, frame.pressers, isGoalSide.
- risk: Shielding must stay worth something, and fouls (now 0.70) must not climb. AI carriers rarely stand still, so AI-only balance should move little, but goldens change. Keepers with the ball in their hands and restarts must be excluded.
- verify: solo:check 'stand' and 'shield' with a maximum spell gate; new spec in defending-switching.spec.ts beside line 334; balance:check for fouls and tackles; keep circle and zigzag below 8 s.

## T5b. Too many goals on easy (3.75; smaller sample after H 3.29)
- exists: An easy side does not track lanes, press on triggers, contain, cover, counter-press or follow the ball between decisions, and decides every 0.3-0.5 s (arcade-match.ts:1104, tactical-intent.ts:167, 220-245). The easy keeper does not set himself on the swing and does not move with the ball between decisions (keeper-body.ts:194, arcade-match.ts:1115).
- missing: Because the controlled side stays 'normal', an easy AI match is normal against easy. The goals very likely come mostly from the stronger side against a defence with no block at all; the split per side is not documented.
- change: First measure goals per side with --difficulty easy, 300 or more matches. If confirmed, give easy the static part of the block (squeeze and block length, no step-up, no lane cover, no counter-press) and let its keeper follow the angle at a slower rhythm. Leave exposed: 1, late decisions and no containing, so easy stays beatable. Target below 3.4 goals.
- reuse: The `reads` block in tactical-intent.ts:220-245 split into 'keeps shape' and 'reads the game'; keeperPlace.
- risk: Easy must not become harder for beginners: solo:check easy should still score more than normal. gameplay-ai-v3.spec.ts:101 and goalkeeper.spec.ts:405 state what easy must not do and have to stay true. auto-easy golden changes. Do this after T4, since both move easy.
- verify: balance-check --difficulty easy; solo:check easy; the two specs above.

## T5c. Too few goals in the cage (1.78)
- exists: SMALL_PITCH 46 x 28 m with a 4 x 2 m goal (match-types.ts:28). Shape, shot range and lane scale. balance-qa.spec.ts:87 records about 86 shots per match in its three-match sample, so shot volume is not the problem: conversion is around 2 %, if those samples are comparable.
- missing: shotXg uses real metres and ignores goal size (xg.ts:14), so nearly every shot inside the 17 m range clears the 0.098 threshold. Keeper reach is absolute: a 75 keeper spans about 1.3 m to each side standing, some 2.6 m of a 4 m goal, before any dive. Shot scatter is in metres too. The AI does not take first-time shots in the cage (aerial.ts:194), and take-on, one-two (space 10 m, gap 5 m) and pass minimum of 4 m are absolute distances. Take-ons and give-and-gos therefore rarely happen.
- change: Aim for fewer, better chances: raise the shot threshold on the small pitch, scale distances of aiTakeOn and wantsOneTwo, and allow first-time shots after a pass there. Only if still too low, reduce the keeper's position depth or side steps on the small pitch; do not shrink his arms. Suggested target about 2.5-4 goals; the corridor for the cage needs a decision because none is documented.
- reuse: PITCH.id === 'small' branches, FIELD_LENGTH / 105 scaling, firstTime settings, wantsOneTwo, planShot.
- risk: Full-pitch factors must stay exactly 1. balance-qa.spec.ts:114-119 limits shots (< 92), passing (> 65 %) and edge time (< 4 %). Only auto-small should change if this is done alone, which is a useful check on the change.
- verify: balance-check --small with at least 300 matches, balance-qa.spec.ts, game-modes.spec.ts, engine-golden (only auto-small differs), corrected solo:check small.

## T6a. Keeper comes out nearly 6 m against a lone shooter
- exists: keeperPositionIntent uses clamp(ballDepth * 0.42, 2.5, 9) when alone (keeper-ai.ts:16, tuning.ts:206), i.e. 7.6-8.4 m at 18-20 m. keeperIsAlone holds up to 26 m from goal (keeper.ts:205-215). He keeps walking there every tick until the kick is scheduled, then stands set (keeper-body.ts:191-197).
- missing: No difference between an attacker running at him and one who stands and charges a shot. The swing is only visible after release of the button; while the human charges, the keeper keeps coming. This matches the reported 6 m and the 1-4 % conversion.
- change: Make depth depend on the attacker's closing speed and distance: full 0.42 for a man who runs at goal or is within about 14 m, tapering to roughly 3.5-4.5 m for a slow or standing shooter beyond 16 m. Do not read the hidden charge bar. Take the owner's speed from m.owner() in keeperPlace and pass it in as an optional argument.
- reuse: keeperPlace, keeperPositionIntent, keeperIsAlone, T.keeper.oneOnOneDepth.
- risk: Human and AI one-on-ones change: goals in the duel are 27-29 % now. Less depth makes the AI chip (keeperOut > 6, attack.ts:72) rarer. solo 'run' and 'far' must stay below 5. keeperIsAlone is shared with switching.ts:127 and 289, so change the depth, not that test.
- verify: goalkeeper.spec.ts, keeper-v4.spec.ts:37-38, ai-attack.spec.ts:58, a new spec for power shots from 18-20 m with and without a run (target about 8-15 %), solo:check, balance:check; watch on target (8.7) and saves (5.7).

## T6b. Penalty: centre 72 %, corner 60 %
- exists: keeperGuessesPenalty (keeper.ts:152-167) stays in the middle for roll < 0.2, otherwise dives left or right with 40 % each; waitsAtPenalty delays a staying keeper by 16 ticks. penaltyAim (restarts.ts:150-156) lets the AI taker go for the middle in one of five. The interactive shoot-out also uses 40/40/20 (shootout.ts:60-69) with its own formula.
- missing: The keeper stays too rarely for the middle to be a risk.
- change: Raise the staying share to about 0.30-0.33 through a T.keeper.penaltyStay value. A rough calculation from the two measured rates puts both targets near 62-64 %; confirm with 500 or more penalties per target. Then decide whether shootout.ts should match; if so change aiKeeperDive the same way. The human stick choice stays untouched.
- reuse: keeperGuessesPenalty, waitsAtPenalty, penaltyComposure, aiKeeperDive.
- risk: A staying keeper draws no launchDive random value, so the random stream shifts after every penalty. The penalty challenge seed 70115 (challenges.ts:25) was picked by hand because the previous one gave gold for tapping; re-check it. gameplay-balls-v3.spec.ts:85 and goalkeeper.spec.ts:383 expect both corners in 12 seeds. shootout.ts is under prettier format:check.
- verify: goalkeeper.spec.ts, gameplay-balls-v3.spec.ts, game-modes.spec.ts:57, e2e/platform.spec.ts:85, a temporary 500-penalty script per target, format:check if shootout.ts changes.

## T7. Receiver marker flickers at the edge of reach
- exists: Good hysteresis between two men: keptTarget, holdStick, keepAngle 0.09, keepRange 3 m, returnTicks 36 (pass.ts:162-168, 270, 315-329). passing-finishing.spec.ts:146 tolerates up to 5 'lost and back' changes in 9,000 ticks and at most 1 jump between men.
- missing: When no candidate is left, updatePassTarget sets passTarget to null (pass.ts:326-328). That deletes the memory, so the same man has to re-enter through the narrower limits and appears as new. The protection against returning only works while a target is running. arcade-match.ts:1240-1247 also clears it as soon as nearBall is false for a tick.
- change: Keep the last man for a short grace of about 10-15 ticks if he is active, not down and within a slightly wider cone and range, unless the stick was turned by more than holdTurn. Store the grace in an optional PassTarget field (for example lostTick). The mark stays honest: passFor already plays to action.targetId even when a fresh look finds nobody (kick.ts:41-44).
- reuse: updatePassTarget, keptTarget, sameDirection, isDown, shownReceiver.
- risk: Only human play is affected, so auto goldens should not change; play-assisted and play-balanced do. A too long grace would promise a man who cannot be reached: the pass would fall short. Optional field, so old checkpoints load.
- verify: passing-finishing.spec.ts:41-170; tighten `lost` from 5 to about 2; pass-target and lob-target scenes in tools/scene-capture.mjs.

## Key files
C:\Meine Projekte\pitch-legends\src\app\core\football\tactical-intent.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\ai\carrier.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\ai\attack.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\ai\keeper.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\ai\keeper-body.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\keeper-ai.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\actions\pass.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\actions\tackle.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\actions\jockey.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\rules\restarts.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\shootout.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\tuning.ts
C:\Meine Projekte\pitch-legends\src\app\core\football\xg.ts
C:\Meine Projekte\pitch-legends\src\app\core\services\arcade-match.ts
C:\Meine Projekte\pitch-legends\src\app\core\tactics-analysis.ts
C:\Meine Projekte\pitch-legends\src\app\data\generators.ts
C:\Meine Projekte\pitch-legends\src\app\models\match.model.ts
C:\Meine Projekte\pitch-legends\tools\balance-check.ts
C:\Meine Projekte\pitch-legends\tools\solo-check.ts
C:\Meine Projekte\pitch-legends\src\app\engine-golden.spec.ts
C:\Meine Projekte\pitch-legends\src\app\balance-qa.spec.ts
C:\Meine Projekte\pitch-legends\src\app\passing-finishing.spec.ts
C:\Meine Projekte\pitch-legends\src\app\goalkeeper.spec.ts

## Blockers
No download or device is needed for T.
Decision (a default can be used): goal corridor for five-a-side. Only the full-pitch corridor 2.2-3.4 is documented; suggested 2.5-4.
Decision (a default can be used): wing play as a new visible philosophy and preset in the menus, or only derived from the existing width and role settings. Derived is safer for existing careers and seeds.
Whether the styles are recognisable while playing needs a person to judge; the tools can only prove the measured differences.

## Commits
test(balance): measure styles, difficulty and the cage; run the small solo check on the small pitch
fix(match): close down a carrier who stands still, keep the receiver mark at the edge of reach
feat(match): give teams a style of their own and let stars play to their strengths
feat(match): let the defence learn which flank is attacked; make difficulty a matter of decisions only
fix(match): keep the keeper home against a standing shooter and in the middle at more penalties; balance easy and five-a-side