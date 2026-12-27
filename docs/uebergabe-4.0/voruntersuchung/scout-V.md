# V. Kamera und Licht (camera, shadows, light, grading, replay)

V is render-only: nothing in core reads config.camera, so golden hashes and balance stay untouched. Much already exists: four presets, long-ball widening, shot framing, 12 colour grades, rim light by time of day, one picked replay angle. Missing: a zoom control (config.camera.zoom works but is always 1), saved camera choice, tighter framing in the box, contact shadows at the feet, weather-dependent sun and sky, depth of field, cuts. By calculation, arcade shows players at about 7.3 % of picture height at 16:9; 10 % needs a 28 m wide view instead of 38.4 m. Main trap: shotFraming caps widening at 1.3x, so a closer camera loses the goal beyond about 23 m. Nothing was run; node_modules is missing in this copy.

## V1a. Closer arcade camera (players at least 10 % of picture height)
- exists: CAMERA_PRESETS in three-pitch.renderer.ts:52-58: arcade pitch 30, fov 40, width 0.8; tv 25/32/1.1; tactic 60/46/1.55; player 36/44/0.52. Base width 48 m (34 m in replay, x0.62 in the cage) at lines 1064-1067. Distance is computed at 1146. Calculated, not measured: arcade 38.4 m wide = 21.6 m high at 16:9, a 1.82 m player is about 7.3 % (66 px at 900 px). The player preset (25 m) is already about 10.5 %.
- missing: Arcade is below 10 %. The share also falls on wider screens, because width is fixed and height is width/aspect (about 9 % at 2.17:1 even with a 28 m view... lower still with today's width).
- change: Set arcade.width to about 0.58 (27.8 m). Extract a pure helper, e.g. figureShare(width, aspect, pitch), so a test can assert at least 0.10 at 16:9, and decide explicitly whether very wide phones get a narrower width. Keep player (0.52) below arcade.
- reuse: CAMERA_PRESETS, presetFor (1208), the distance formula at 1146, projected pixel height at 758-760 for a real measurement.
- risk: Render-only, no hash or balance effect. Passing overview shrinks from +/-19 m to +/-14 m; badges at the edge (MATE_ARROW_RANGE, receiverRing, 1905-1921) become the main aid. LOD uses CSS height, not device pixels (760): at 10 % the switch to the near model (175 px) is only reached from about 1750 CSS px canvas height, so normal screens stay on the 9k-triangle figure. Closer figures expose the open sideways foot sliding (4.6 cm).
- verify: presentation-v2.spec.ts:31-35 and presentation-v3c.spec.ts:101-105 (preset order), modelled-footballer.spec.ts:222-225 (LOD). tools/scene-capture.mjs for pictures, frame time, draw calls. e2e/player-kit-seams.spec.ts and sprite-renderer.spec.ts use the camera buttons.

## V1b. Zoom as a setting, and remembering the camera
- exists: MatchCameraSettings has preset?, zoom, lookAhead, shake, reducedMotion (match.model.ts:143-147). The renderer already honours zoom, clamped 0.6 to 1.4 (line 1067). UI: pause menu > Kamera offers Arcade, TV, Taktik, Spieler (match-pause-menu.component.ts:83-88, html:32-38). Settings page only has 'Kamerawackeln' (settings.page.html:113).
- missing: No UI for zoom: match.page.ts:726 hard-codes zoom 1 and setCamera (1313-1319) resets it to 1. The preset is not stored per device: a new match starts without preset (arcade). After resumeMatch (753-780) the restored config may be tv while the signal cameraView (232) still shows ARCADE; likewise the signal can show TV while a new match in the same page runs arcade.
- change: Add cameraPreset and cameraZoom (e.g. 0.7 to 1.3, step 0.05) to HudPrefs with sanitizing. Use them at 726, in resumeMatch and in setCamera; derive cameraView from the prefs. Put a range control under the camera choices in the pause menu, and preset plus zoom on the settings page. Always write preset explicitly.
- reuse: sanitizeHudPrefs / HudPrefsService.update (hud-prefs.ts:43, hud-prefs.service.ts), the size slider with minus/plus in hud-settings.component.ts:15-24, i18n.pick.
- risk: presetFor (1208-1213) derives tv or tactic from zoom < 0.92 / < 0.72 when preset is absent, so a slider without preset would silently switch cameras. Checkpoints store config: keep fields optional, version stays 2, device prefs override on resume. 'Anzeige zuruecksetzen' would also reset the camera unless excluded like keeperByHand (hud-prefs.service.ts:19). hud-prefs is in the initial bundle (500 kB warning, 1 MB error), the cost is negligible.
- verify: core/hud-prefs.spec.ts (sanitizing, defaults; extend), e2e/match-interface.spec.ts, e2e/sprite-renderer.spec.ts:44-52 (exactly one aria-pressed in the Kamera group: keep the slider outside that role=group), styles:check, i18n:check.

## V2a. Calm following and long balls
- exists: advanceBroadcastCamera (broadcast-camera.ts:4-12): dead zone 3.2 x 2.1 m, blend 1.8/s, pan cap 20 m/s, width easing 0.85/s both ways. For balls in the air the target moves 35 % towards flightLanding() and widens to at most 74 m (renderer 1068-1079).
- missing: Dead zone and pan cap are absolute metres, so they feel coarser at 28 m width. Zooming out and in run at the same speed. Fast flat balls (ball.z <= 1.2) do not widen the view at all.
- change: Scale the dead zone with min(1, width/38). Use separate rates: out up to about 0.9/s, in about 0.5/s. Add a widening term for fast loose ground balls, and raise the pan cap only while the ball would leave the frame.
- reuse: advanceBroadcastCamera, match.flightLanding() (cached per tick, no RNG), existing targetWidth logic at 1067-1078.
- risk: The existing test limits zoom-out: from 48 to 80 m less than 0.5 m per tick and below 68 m after 1 s, i.e. a rate of at most about 0.94/s. Faster needs a deliberate spec change. Tactic and tv use the same function. reducedMotion must keep the smaller shares (1060, 1073).
- verify: football-control-feel.spec.ts:37-49. Add cases for a 28 m start width and a 29 m/s ball staying in frame. Scenes lob-target, cross, keeper-punt.

## V2b. Tighter framing in the penalty area, readable pass ring and shot cone
- exists: Only set pieces (1080-1088: 32 m, penalty 25 m) and kick-off are framed specially. While a shot is charged within 33 m, shotFraming (broadcast-camera.ts:15-22, called at 1111-1113) moves and widens the picture until the goal is in it. Pass ring, run-on stripe and cone are world-size meshes (1595-1637).
- missing: No tighter framing in open play near the goal. shotFraming caps widening at base.width x 1.3. With 38.4 m that covers a shot from 33 m; with 28 m only to about 22.7 m (36.4 x 0.68 - 2), beyond that the goal or the ball leaves the frame. By the same arithmetic the player camera (25 m) already has this problem today.
- change: First replace the relative cap by max(base x 1.3, about 49 m x scale). Then multiply targetWidth by about 0.88 with a smoothstep as the ball enters the last 20 m, but not for tactic, not while a ball is in the air and not while a shot is loading. While a pass is charged, widen just enough to include the receiver, up to a limit; beyond it the edge badge stays.
- reuse: shotFraming, shotView easing (1112), this.receiver / match.passPreview() (reads only), CONE_FADE_FROM (105), smoothstep.
- risk: Box zoom and shot framing can pump against each other: apply the box factor to the target width before easing, the shot framing after it as now. passPreview calls choosePass while charging, so reuse last frame's this.receiver instead of calling it twice. Do not write to match state.
- verify: football-control-feel.spec.ts:50-62 (allows up to 38 x 1.3 = 49.4 m; add base.width 28 and 25). Scenes cone-set, cone-hurried, cone-balanced, pass-target, save, corner, keeper-penalty. readability-v4.spec.ts for the marks.

## V3a. Softer shadows
- exists: One DirectionalLight shadow map 2048 px, PCFShadowMap, 72 x 60 m box snapped to texels, bias -0.0004, normalBias 0.065 (374-387, 1199-1203). Only when the match starts on 'high' (startedHigh, 362); integrated GPUs and phones start on 'balanced' and have no shadow map.
- missing: shadow.radius is never set (default 1), and strength does not depend on weather: rain and snow cast the same shadow as clear sun.
- change: Set sun.shadow.radius and sun.shadow.intensity per atmosphere and weather in buildStadium (crisp for clear day, softer for evening, much weaker in rain, storm and snow). With the closer camera shrink the box with viewWidth in a few fixed steps, or keep it and only soften.
- reuse: buildStadium light block (1389-1400), setQuality (902-908) which already toggles sun.shadow.intensity.
- risk: setQuality writes intensity 1 or 0, so it must use a stored base value or the weather setting is lost on a quality change. Do not switch map type mid-match: it recompiles every material (comment at 903). Texel snapping uses the constant 72/2048 in three places (1130, 1200, box at 384). No extra draw calls. Whether radius affects PCFShadowMap in three 0.185.1 must be checked in node_modules after install; it does in 0.176 (sibling project).
- verify: scene-capture.mjs (frame time on high, last value 8.4 ms), performance-v3.spec.ts, e2e/gameplay-performance.spec.ts, pictures for day, evening, night.

## V3b. Contact shadows at the feet
- exists: One InstancedMesh of hard-edged 12-segment circles (0.46 m) under the body centre, opacity 0.14 on high, 0.30 below (389-393, 786-790, 934). Plus four faint mast ellipses per player at night (791-804) and ball blob (1673).
- missing: Nothing at the feet; the blob does not react to jumps or lifted feet, and its edge is hard.
- change: Add a separate instanced quad mesh, 2 instances per active player, with a soft radial texture, placed under leftFoot and rightFoot; fade by foot height through scale or instance colour. Soften the body blob with the same texture. On balanced the feet shadows carry the look, so draw them there too; skip on low and software.
- reuse: model.joints.leftFoot/rightFoot world matrices (poseFootballer already calls updateMatrixWorld, pose-footballer.ts:232-234), softDot (createSoftDot, 2251), matrixDummy pattern.
- risk: The blob's geometry and material are shared with the touchline (1315, touchline.ts:135): changing them also changes the bench, which is fine if the texture works there. One more draw call. Not every pose path updates world matrices, so check the lying, diving and classic figures, or feet shadows lag by a frame. Keep heights below the rings (0.02 to 0.034 m) to avoid flicker.
- verify: scene-capture close-ups cut, slide, aerial, fall-*, keeper-dive; touchline.spec.ts; drawCalls in tmp/scenes report (limit 250, last total view 132); e2e/three-playground.spec.ts:30-31.

## V3c. Rim light per time of day
- exists: Already there: this.rim back light with intensity 1.0 night, 0.9 evening, 0.6 day and warm colour in the evening (1395-1398), plus a shader rim on every footballer: setFootballerRim 0.3 night, 0.26 evening, 0.16 day (1400, player-material.ts:98-103, 167-170).
- missing: No weather influence. The direction is fixed at (25, 22, -45) for all grounds (380).
- change: Only tune: move the values into one pure table lightFor(atmosphere, weather) that also returns sun, fill, environment, shadow and rim values. Slightly lower the rim in rain and snow. Check it together with the skin rim planned in O2 so the two do not add up.
- reuse: setFootballerRim, gradeFor as the model for a tested pure table.
- risk: RIM is a module-global uniform: portraits, menu stage and player lab share it. Lightning in a storm multiplies fillBase and rimBase (1746-1750), so set those bases from the table. customProgramCacheKey 'footballer-cloth-v3' must change if the shader text changes.
- verify: New unit test beside presentation-v3c.spec.ts:85-99, scene-capture close-ups against grass by day and night, tools/pilot-viewer.mjs.

## V4. Colour mood for day, evening, floodlight, rain, snow
- exists: Largely done: GradeShader and gradeFor cover 3 atmospheres x 4 weathers (72-92, 961-971); SKY table (96-100); fog and background by weather (1383-1387); environment map per atmosphere (1350-1372); wet and snowy grass with puddles (pitch-surface.ts); light cones by weather (ground.ts:185-188); rain, splashes, snow, lightning (1716-1750).
- missing: Weather does not touch the light: sun intensity and colour, fill, environment map and the visible sky dome are the same in rain as in clear sun (1388-1401); only fog and grade change. The low profile and software rendering get no grade at all (957, 932-938).
- change: Extend the light table from V3c: overcast sky colours (greyer zenith and horizon), weaker sun, stronger fill, lower environment sun lamp for rain, storm and snow. Then re-tune gradeFor lightly instead of adding a LUT pass.
- reuse: gradeFor, applySkyEnvironment, createSkyDome, SKY, beamOpacity.
- risk: Atmosphere comes from the club's saved stadium theme; do not add a time-of-day field to saves. Night also drives a gameplay condition (arcade-match.ts:2238), so never reinterpret atmosphere. Readability of white marks on snow. Grade changes must stay inside the tested limits (tint 0.8 to 1.2, contrast 0.9 to 1.2, saturation above 0.5, storm below rain).
- verify: presentation-v3c.spec.ts:85-99, pitch-surface-v4.spec.ts, stadium-v4.spec.ts. scene-capture has no atmosphere or weather switch today: add env options so all 12 combinations can be photographed. Quick match offers atmosphere (quick.page.html:53-55) for manual checks.

## V5a. Replay with three cuts
- exists: pickReplayShot chooses one of broadcast, behind-goal, touchline, chase (replay-director.ts:13-35); cameras at renderer 1165-1182. Playback: 360 frames at 0.65x, last 90 at 0.3x, about 12 s, after hit-stop and 2.4 s celebration (replay-playback.ts, match.page.ts:862-891). Skip button exists.
- missing: One angle for the whole replay, no cuts, no second look at the finish.
- change: Add a pure replaySequence(frames, scorerId, length, width) returning three segments {from, to, shot, rate}, e.g. build-up in broadcast or chase, then the picked angle, then the finish again from another angle. The plan's 'drei Schnittfolgen' can also mean three sequence variants: offer long-range, header/volley and solo run as variants of the same function, which covers both readings. The page calls setReplayShot when the segment changes. Keep total length at or below today's 12 s.
- reuse: pickReplayShot (keep as chooser of the main angle), setReplayShot (649), replayPlayback, interpolateThreeReplay, flashLit.
- risk: At a cut the lens eases when the fov differs by less than 9 degrees (1194) and the broadcast camera eases from its old place, so a cut flag must snap both and clear trailPoints. Repeating the finish jumps ticks back: simDt becomes 0 (704-708), but foot planner, pose blending, net and slide traces must be checked. reducedMotion keeps a single angle at constant speed. The shot must be chosen from frozenReplay, never from RNG; replay frames are not in checkpoints.
- verify: replay-director.spec.ts:19-46, presentation-v2.spec.ts:20-29 (fixes exact replayPlayback values: leave it unchanged, build the sequence beside it), phase0-fluidity.spec.ts. scene-capture has no replay scene: add one.

## V5b. Replay depth of field
- exists: EffectComposer with RenderPass, bloom (high only), grade, OutputPass; 4 or 2 MSAA samples (932-953). Celebration close-up via celebrationShot, without blur.
- missing: No depth of field and no depth texture on the composer target (940).
- change: Write one small ShaderPass after RenderPass that reads a depth texture and blurs by distance from a focus point (the ball, or the scorer in the celebration). Enable it only during replay or celebration on high; add it when the composer is built and toggle enabled, as setPostPasses does.
- reuse: configureComposer/setPostPasses (932-958), GradeShader pattern, heroShot look point as focus.
- risk: Do not use BokehPass: from memory it renders the scene a second time for depth, roughly doubling draw calls (check after install). A depth texture on the multisampled target must be tested in Chrome, Firefox and WebKit, and the composer clones its target, so both need depth. Transparent rings, nets and particles write no depth and blur with the background. Warm the pass up in prepare(), or the first goal stalls while compiling. The HUD canvas lies on top and stays sharp. The renderer is lazy-loaded, so the initial bundle budget is not affected.
- verify: scene-capture replay scene for frame time and draw calls, celebration scene, e2e/three-playground.spec.ts, e2e/gameplay-performance.spec.ts (no long tasks above 80 ms). Check high, balanced and low plus reducedMotion by eye.

## Recommended order inside V
- exists: All sub-items share three-pitch.renderer.ts (about 2,400 lines) and buildStadium/updateCamera.
- missing: There is no baseline picture set for light and weather, and no replay scene in tools/scene-capture.mjs.
- change: 1. Extend scene-capture (atmosphere, weather, replay) and take 'before' pictures. 2. V2b shotFraming cap, then V1a and V1b, V2a. 3. V3 and V4 through one light table. 4. V5a, then V5b last, as it is the easiest to drop. Put new pure code in broadcast-camera.ts, replay-director.ts and a new match-light.ts instead of the renderer.
- reuse: Existing pure modules and their specs.
- risk: Step O also changes skin rim and LOD, so do O before final light tuning. W1 (grass blades only nearby) depends on the final camera distance.
- verify: engine-golden.spec.ts must pass unchanged as proof that V is render-only. Then unit, e2e, ng build, styles:check, i18n:check, format:check.

## Key files
C:\Meine Projekte\pitch-legends\src\app\features\match\three-pitch.renderer.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\broadcast-camera.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\replay-director.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\replay-playback.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\match.page.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\live\match-pause-menu.component.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\live\match-pause-menu.component.html
C:\Meine Projekte\pitch-legends\src\app\core\hud-prefs.ts
C:\Meine Projekte\pitch-legends\src\app\core\services\hud-prefs.service.ts
C:\Meine Projekte\pitch-legends\src\app\shared\components\hud-settings.component.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\player-material.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\player-traces.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\stadium\ground.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\pitch-surface.ts
C:\Meine Projekte\pitch-legends\src\app\models\match.model.ts
C:\Meine Projekte\pitch-legends\src\app\football-control-feel.spec.ts
C:\Meine Projekte\pitch-legends\src\app\presentation-v2.spec.ts
C:\Meine Projekte\pitch-legends\src\app\presentation-v3c.spec.ts
C:\Meine Projekte\pitch-legends\src\app\replay-director.spec.ts
C:\Meine Projekte\pitch-legends\tools\scene-capture.mjs

## Blockers
node_modules is missing in C:\Meine Projekte\pitch-legends, so nothing can be built, tested or photographed until the dependencies are installed from the lockfile (a download; three is pinned to 0.185.1). The three.js statements about shadow radius and BokehPass must be checked then.
The handoff prompt says to work only in %USERPROFILE%\PitchLegends-Sicherung, but that folder does not exist on this machine. The user named C:\Meine Projekte\pitch-legends, so that path rule is outdated here.
The helper files the handoff mentions (tmp/gameplay-step.js, tmp/fulltest.sh, tmp/anim-api.md) are not here: the tmp folder does not exist. The handoff names a fallback test sequence.
The 30 FPS check of the new camera and light on a phone needs a real device and the user's help. No asset download is needed for V itself.

## Commits
feat(match): bring the arcade camera closer, add a zoom setting and remember the chosen view
feat(match): soften shadows, ground the feet and let the weather change the light
feat(match): cut goal replays between three angles with depth of field