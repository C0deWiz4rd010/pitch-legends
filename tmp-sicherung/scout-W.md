# W. Stadium and atmosphere

Read-only code review; nothing was run. Much of W exists: a shader pitch with wear and puddles, an instanced crowd with wave, scarves and mosaic, five stadium levels, photographer cards, and synthesised chants and gasps. The docs under-report this.

Missing:
- near-field blades and wet footprints
- visible crowd reaction to chances, and a crowd on the low profile
- stewards and ball boys
- a career stadium preview
- per-club chants and an announcer

Defects found by reading:
- stands wear while paused, and faster at high refresh rates
- away goals flash the home colours on the LED boards
- the crowd swell for a chance is overwritten within a few frames

The 132 draw calls appear to come from the practice ground (level 3, day, clear), so night at level 5 looks unmeasured. All proposed changes are presentation-only.

## W0. Measuring basis and draw-call headroom (do first)
- exists: diagnostics() counts the whole frame including post passes and shadows (three-pitch.renderer.ts:370, 877, 892-897). e2e/three-playground.spec.ts:30-31 asserts 20 < drawCalls < 250. tools/scene-capture.mjs reports drawCalls and triangles per scene (lines 214-219) and has the scenes 'full' (111) and 'touchline' (107). Log line 456 gives 132 calls in the wide shot.
- missing: Both the e2e test and scene-capture load /play, whose ground is fixed to day and level 3 (core/football/practice.ts:10-11) with clear weather by default (match.page.ts:724). No tool measures night, level 5, rain or snow. scene-capture calls setQuality('high') late (line 130). On an integrated GPU in auto mode the match starts balanced with shadowMap disabled (renderer 357-374), so its count can leave out the shadow pass. Whether that applies to the 132 is unknown.
- change: 1) Give scene-capture optional env values for level, atmosphere and weather, using the route-rewrite trick in tools/menu-backdrop.mjs:8-12, and record a baseline for level 1 day, level 3 day, level 5 night and level 5 storm. 2) Free up calls before adding any: merge the 7 posts per goal (buildGoals, renderer 1503-1516) into one mesh each, which saves 12 calls plus up to 12 in the shadow pass. Turn the lamp glow and flare sprites (ground.ts:337-352) into two instanced draws. They cost 2 per lamp: 16 calls at level 5 night, 4 at levels 1 to 4.
- reuse: mergeGeometries (already imported in renderer and ground.ts), instancedBoxes (ground.ts:77), the rewrite in menu-backdrop.mjs, scene-capture measure().
- risk: No simulation, golden hash or checkpoint impact. Merged posts keep castShadow. Net animation uses goalNets indices, so leave the nets separate. Instanced glows need a billboard vertex shader.
- verify: scene-capture report.json before and after, e2e/three-playground.spec.ts (< 250), e2e/gameplay-performance.spec.ts for frame time.

## W1a. Fix wear stamping (existing defect)
- exists: Wear map 128x84 (pitch-wear.ts:5-6) and scuff map 256x168 (33-34), stamped at renderer 726 and 785, uploaded at most twice a second (848).
- missing: wearStamp is '!replay && ++wearClock % 6 === 0' (renderer 726) and counts drawn frames, not match ticks. The page keeps rendering while paused (match.page.ts:993) and during substitutions (900), so standing players burn dark spots into the pitch. A 144 Hz display wears the turf about 2.4 times faster than 60 Hz. The comment 'ten stamps a second' only holds at 60 fps.
- change: Drive the stamp from match ticks: accumulate liveTicks/traceDt (already computed at 710-712) and stamp every 6 ticks, never when traceDt is 0.
- reuse: traceDt and lastLiveTraceTick (renderer 710-712), stampWear.
- risk: Presentation only. Pitches will look less worn than before on fast displays. The scuff upload uses the same wearClock (850), so keep a frame clock for that throttle.
- verify: presentation-v3c.spec.ts:108-133 covers the pure stamp functions. Add a small pure helper for the tick cadence with its own test; compare a paused match by eye.

## W1b. Grass blades only close up, finer lines
- exists: Two-scale noise in the pitch shader; the fine blade noise already fades out with pixel size (pitch-surface.ts:110-113). Bump map (renderer 2287). Line markings are one merged mesh, 0.12 m wide (2305-2339), with a 0.6 m swept version in snow (1428-1435).
- missing: No blade geometry anywhere. Lines have a flat colour with no grass texture or wear.
- change: Add stadium/grass-blades.ts: one InstancedMesh of roughly 4,000 to 8,000 blade tufts, 2.5 to 4 cm high, wrapped around the camera focus in the vertex shader and faded by distance. Show it only in close shots (intro, celebration, substitution, replay angles, player camera) on high, fewer on balanced, none on low, software or the cage. Take colour from the mowing pattern and thin blades on worn spots, scuffs, puddles, snow and lines. For lines, use 0.10 m and break up the colour with the pitch noise and wear in the marking material.
- reuse: NOISE and SURFACE shader chunks, mowLean/bandWidth, wearTexture and wearMirror, createPitchMarkings(width), the setDetail pattern of PitchSurface, the clothMaterial onBeforeCompile pattern (ground.ts:92).
- risk: One extra draw call and about 8,000 to 16,000 triangles in close shots only. Overdraw on integrated GPUs matters more than the call count. Compile it during prepare() to avoid a stall. The boundary rectangle is inset by 0.06 m (line 2323), so changing the width needs a matching inset to keep the outer edge on the field boundary. Blades must not hide the pass ring, shot cone or ball.
- verify: pitch-surface-v4.spec.ts, scene-capture close pictures (celebration, slide, touchline) and frameMs, gameplay-performance e2e.

## W1c. Footprints in wet grass and snow
- exists: Footsteps feed the coarse wear map; slides feed the scuff map; puddles and snow cover react to both (pitch-surface.ts:114-138). The foot planner knows each planted boot with position and yaw (animation/foot-planner.ts:28-50, footPlan at 96).
- missing: Wear texels are about 0.82 m and scuff texels about 0.41 m, too coarse for a boot print. Rain does not change how steps look.
- change: Add stadium/footprints.ts: a ring buffer of about 1,000 print decals in one InstancedMesh, just above the turf and below the lines. Add one when Foot.planted turns true for a visible player on a live tick, only in rain, storm or snow. Fade by age, darker in snow, slight gloss in rain. Store pitch coordinates and apply the attack-direction mirror when drawing.
- reuse: footPlan(model), traceDt gating from W1a, wearMirror, the InstancedMesh pattern of this.shadow (renderer 390).
- risk: One draw call. Culled players are not posed (renderer 756), so they leave no prints; the wear map still covers them. The planner works in camera space, so the mirror must be undone or prints jump at half time. Actions outside LEG_ACTIONS leave none. Never write back to the match.
- verify: New unit test for the ring buffer and mirroring; motion:check must stay unchanged; scene-capture in rain and snow after W0.

## W2. Crowd: quality levels, scarves, flags, reaction to chances
- exists: One instanced draw for the ground and one for the main stand (crowd.ts:174-223), poses sit/stand/cheer/scarf/card (line 5), wave every 40 s while the home side leads (ground.ts:496-498), chant hop, goal mood per side, pre-match mosaic, phone lights, camera flashes, 8 waving flags (ground.ts:357-389). Seat spacing is 0.66 m on high and 0.95 m otherwise (453).
- missing: GroundFrame (ground.ts:29-43) has no chance input, so the stands only react to goals, leads, kick-off and breaks. Scarves appear only while the home side leads. Low hides the crowd completely (485), so it has two drawn levels, not three. A runtime drop from high to balanced keeps the dense crowd because spacing is fixed at build time. Defect: after an away goal the LED boards flash in the home shirt colour, because goalTexture is drawn once from home.shirt (421-426) and update() ignores goalBy (506-509).
- change: 1) Add a chance signal {side, age, size} to GroundFrame and a uniform: supporters of the attacking side rise, then a new 'gasp' pose (hands on head) for about 1.5 s; the other side claps after a save. Move the detection out of Touchline.observe (touchline.ts:174-175, xG >= 0.11, dropped if a goal follows) into a small shared helper, since Touchline does not exist on low quality. 2) Shuffle seats once and set instanceCount per profile: 100 % high, about 55 % balanced, about 20 % static on low. 3) Show scarves at kick-off and after goals, plus small hand flags as an atlas pose. 4) Draw a second goal texture in away colours and choose it by goalBy.
- reuse: createCrowdAtlas, seatRoll, the ease() helper (ground.ts:480), shotLog, MatchMoods.note (match-moods.ts:85-93) as the pattern for save and post events, contrastText.
- risk: No extra draw calls for poses or counts. stadium-v4.spec.ts:95 expects exactly 5 poses and needs updating. Wave, hop and gasp must stay off with reduced motion (ground.ts:501). Showing a crowd on low adds fill cost on phones, so measure and keep software rendering empty. Read shotLog and events only, never the match RNG.
- verify: stadium-v4.spec.ts (extend for pose count, density share, chance easing), touchline.spec.ts for the moved chance logic, scene-capture 'save' and 'celebration'.

## W3. Stewards, photographers, ball boys
- exists: Bench, coach, substitutes and warm-up are real figures (animation/touchline.ts, seven per bench, coach via createCoachFigure). Photographers already exist as flat standing cards: up to nine spots behind each goal at x = +/-55.3, those within 5 m of the centre skipped (ground.ts:454-458, block 2). The restplan lists them as missing.
- missing: No stewards and no ball boys. Photographers have no camera or kneeling pose. Every crowd card is only 0.96 m high (crowd.ts:116), which suits rows of seats but makes standing staff child-sized. Staff share one dark tint (crowd.ts:193, 202).
- change: Extend the crowd atlas with photographer (kneeling, camera), steward (vest, back to the pitch) and ball boy (crouching, ball) poses, and add a per-instance scale and a role tint. Place stewards behind the far wall at about z = -39.6 outside |x| > 18.2, ball boys at the four corners and along the near side at about z = 36.4. Make them real figures only if close-ups show the cards badly; then two at most.
- reuse: Seat.block 2, the 'fan' attribute, hash32 placement as at ground.ts:455, BENCH_X and BENCH_GAP for the free zones.
- risk: Cards add no draw calls; every real figure adds at least one plus posing (about 31 microseconds per pose in the log). Keep clear of warm-up lanes (z -35.3 to -36.7, |x| 21.5 to 34), the path at z -36.7, the substitution view (Touchline.blocks, 232) and the behind-goal replay camera at x = +/-55.8 (renderer 1174). The low 'touchline' replay camera stands at z = 41.
- verify: stadium-v4.spec.ts for positions outside the pitch and lanes, touchline.spec.ts, scene-capture 'touchline' and 'corner', a behind-goal replay by eye.

## W4. Stadium growth visible from village pitch to arena
- exists: stadiumPlan (stadium-plan.ts:28-37) already gives five clearly different levels: terrace and grass banks, stands, long roof, all roofs, closed two-tier bowl with roof lamps. Style variants shift it. The match uses match.home.facilities.stadium (renderer 1444). Career upgrades work (facilities.service.ts:70-81, cost currentLevel x 120,000) and AI clubs also build (finance.ts:78-97).
- missing: The career page shows only pips and an income text (facilities.page.html:17-49); no picture of the current or next level, and docs/IMPLEMENTATION_2_0_LOG.md:306 already noted the missing preview. Extras between levels are thin: no scoreboard, clubhouse or outer facade. Mast shadows are drawn at the four corner positions even at level 5, which has no masts (renderer 94, 791-804 versus stadium-plan.ts:36).
- change: 1) Add an SVG preview component to the facilities page that draws current and next level from stadiumPlan() and the club's theme (seat colour, stand style, shirt). 2) In createGround add per-level parts to the existing box list: clubhouse and fence at level 1, scoreboard at 2, outer facade at 3, video wall at 4 and 5 (one textured draw reusing textTexture). 3) Take mast shadow origins from the plan's lamps.
- reuse: stadiumPlan and mosaicColor (pure, type-only imports, so no three.js in the career bundle), club-crest and mini-kit components as SVG patterns, box(), textTexture, gateIncome via the existing effect().
- risk: No save change: the level is already stored, so old saves load. Do not touch gateIncome, cost or upkeep, or the ten-season balance moves. Do not tie atmosphere to level: arcade-match.ts:2238 uses night as a talent condition. Boxes add no calls; a video wall adds one. Pre-rendered pictures instead of SVG would sit in the prefetch group of ngsw-config.json. Styles must stay under 21 kB warning / 24 kB error per component and 13 px text.
- verify: stadium-v4.spec.ts:6-29, career-club-development.spec.ts, career-longrun.spec.ts, e2e/club-development.spec.ts:33 (/facilities), styles:check, i18n:check, ng build.

## W5a. Sound: crowd reactions
- exists: AudioService is fully synthesised: looping crowd bed (audio.service.ts:140-149), crowdGasp for saves and woodwork (59-62, 119-120), jeers (64), goal roar (66-73), stereo contacts, separate music, effects and crowd volumes.
- missing: Defect: a good chance calls setCrowdIntensity(.8) (121) and a gasp calls it too (61), but syncMatch rewrites the intensity from ball distance whenever that changes by more than 0.02 (match.page.ts:1054-1056). With a moving ball the swell is overwritten within a few frames. goal() sounds identical for home and away goals because the scoring side is not passed on (108).
- change: Split the bed into base (ball distance) plus a decaying excitement value kept inside the service, so events add to it instead of competing. Raise a murmur as soon as a shot with high xG leaves the foot. Pass event.side to goal(): full roar at home, a small away corner plus groan otherwise, panned to the away end.
- reuse: crowdSwell, updateCrowdGain, output() for panning, the shared chance helper from W2.
- risk: Presentation only; audio may use Math.random. Keep every sound behind level(channel) so mute and volume 0 stay silent. Tests expect fixed oscillator counts for contacts and offside.
- verify: football-presentation.spec.ts:29-74, presentation-v3c.spec.ts:31-70 with their fake audio contexts, save-v7.spec.ts, e2e/match-audio.spec.ts. Real sound was never listened to (restplan line 116); it needs the user's ears.

## W5b. Sound: chants per club
- exists: One fixed clapping pattern while the home side leads, alternating left and right (audio.service.ts:124-133), scheduled on the audio clock by startBeat (211). The visible hop uses a matching fixed 0.6 s period (crowd.ts:110).
- missing: Every club sounds the same; chants never occur at 0:0, before kick-off or from away fans.
- change: Add a pure function chantFor(seed) returning tempo, an 8 to 16 beat clap pattern and a short 4 to 6 note motif, sung with detuned band-passed tones. Vary between two motifs per club, add short calls after kick-off, corners and home chances, and a quieter away chant. Pass the tempo to the crowd shader as a uniform so hopping and clapping match.
- reuse: hash32 with match.home.visuals.seed, startBeat, crowdSwell, tone, setChant (extend its parameters).
- risk: Derive everything from the club seed, so no save field is needed. setChant is called on every syncMatch (match.page.ts:1057), so it must stay idempotent. Many oscillators per beat cost CPU on phones: cap the voices.
- verify: New unit test: same seed gives the same chant, different seeds differ. Existing chant tests: presentation-v3c.spec.ts:51-62, football-presentation.spec.ts:69-73.

## W5c. Stadium announcer and optional samples
- exists: Lower thirds already turn goals, cards, substitutions and injuries into texts in both languages (lower-third.ts:32-71, queued in match.page.ts:1191-1206). No speech code and no audio files exist in the project.
- missing: No announcer at all.
- change: Default without download: a synthesised two-tone gong plus the existing caption for goals and substitutions. Optional, off by default: browser speech with local voices only, reading home goals and substitutions through a pure text function next to lowerThirdFor. A sample pack only if the user approves name, source and size.
- reuse: lowerThirdFor, LowerThirdQueue timing, i18n.pick, AudioService.level for volume.
- risk: Browser speech bypasses the AudioContext, so it must check mute and crowd volume itself, and Chrome's --mute-audio may not cover it. Non-local voices can send player names to an outside service, so filter on localService. Voice quality differs per system. Samples under public/assets would be prefetched by ngsw-config.json unless they get a lazy group like the figures.
- verify: lower-third.spec.ts, a new test that nothing is spoken when muted, e2e/match-audio.spec.ts.

## Key files
C:\Meine Projekte\pitch-legends\src\app\features\match\stadium\ground.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\stadium\crowd.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\stadium\stadium-plan.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\pitch-surface.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\pitch-wear.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\three-pitch.renderer.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\animation\touchline.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\animation\foot-planner.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\animation\match-moods.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\match.page.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\lower-third.ts
C:\Meine Projekte\pitch-legends\src\app\core\services\audio.service.ts
C:\Meine Projekte\pitch-legends\src\app\core\services\facilities.service.ts
C:\Meine Projekte\pitch-legends\src\app\features\facilities\facilities.page.html
C:\Meine Projekte\pitch-legends\src\app\features\facilities\facilities.page.ts
C:\Meine Projekte\pitch-legends\src\app\stadium-v4.spec.ts
C:\Meine Projekte\pitch-legends\src\app\pitch-surface-v4.spec.ts
C:\Meine Projekte\pitch-legends\src\app\presentation-v3c.spec.ts
C:\Meine Projekte\pitch-legends\src\app\football-presentation.spec.ts
C:\Meine Projekte\pitch-legends\tools\scene-capture.mjs
C:\Meine Projekte\pitch-legends\tools\menu-backdrop.mjs
C:\Meine Projekte\pitch-legends\e2e\three-playground.spec.ts

## Blockers
node_modules is missing in C:\Meine Projekte\pitch-legends, so no build, test or scene capture can run until the dependencies are installed (a download).
The git-ignored tmp folder is missing, so the handoff's tmp/fulltest.sh and tmp/gameplay-step.js are not available here; the handoff describes a manual test order as the fallback.
The handoff names a different working folder (%USERPROFILE%\PitchLegends-Sicherung) and says to work only there. The user's request names C:\Meine Projekte\pitch-legends; the coordinator should settle which copy is authoritative before committing.
User decision: a CC0 sample pack needs approval with name, source and size. The synthesised route needs none.
User decision: whether the announcer may use browser speech with local voices, or stays a gong plus caption.
Device check: sound was never listened to, and the low-profile crowd needs a real phone.

## Commits
test(tools): photograph and measure the ground by level, time of day and weather
perf(match): draw goal posts and lamp glows in fewer calls
fix(match): wear the turf by match ticks and flash away goals in their colours
feat(match): show blades up close and footprints on wet grass and snow
feat(match): let the stands react to chances and scale the crowd by profile
feat(match): add stewards, ball boys and proper photographers
feat(career): show the ground of each expansion level
feat(audio): give every club its own chants and let chances swell the crowd
feat(audio): announce goals and substitutions over the stadium speakers