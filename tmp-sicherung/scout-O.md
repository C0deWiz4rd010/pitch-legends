# O: materials and detail levels

Nothing in Step O strictly needs Blender. The 4th level, skin/fabric/leather detail, skin rim, thigh tape, scars and tattoos can all be done in TypeScript and the shader. Only a separately sculpted female base, or a hand-tuned 4th level, needs Blender. GLBs total 5,563,236 bytes; re-encoding attributes could free about 2.2 MB (calculated, not tried). Two detail-switch defects are confirmed in code: it uses CSS pixels, not device pixels, and players on the pitch use foreshortened height while the touchline does not. The missing name/number is not reproduced. The likeliest gap is acquirePrint returning null silently, with no fallback on modelled figures. No simulation file is touched, so match hashes stay valid. node_modules is absent, so nothing was built or tested.

## O0. Baseline and model budget (do first)
- exists: Nine GLBs in public/assets/figures, 5,563,236 bytes, no images, no compression extension, exported by Blender 4.5.51. Free: 436,764 bytes against 6,000,000 or 728,220 against 6 MiB, so the docs' '0.4 MB left' is right for decimal MB. Heads-near alone is 2.22 MB. All attributes except JOINTS_0 are float32: POSITION, NORMAL, WEIGHTS_0 VEC4, _SLOT, _SHADE, _PART. Doc correction: 'smallest level has 2,919' is the figure from before the gear split. The file footballer-far.glb now has 1,573 triangles (body without shirt, shorts, socks and hair); the dressed cap of 3,800 is enforced in src/app/modelled-footballer.spec.ts:46.
- missing: No automated check of the 6 MB limit was found in the specs, e2e or tools. No compact encoding.
- change: Optional node tool (e.g. tools/pack-figures.mjs) that rewrites the GLBs: weights to normalized uint8 (renormalise to a sum of 255), normals to normalized int8, slot/shade/part packed into bytes. Calculated over 81,628 vertices this saves 2,242,644 bytes, giving about 3.32 MB. Leave POSITION as float32: parseFigureAssets reads raw attribute values and ignores node transforms. Add a file-size assertion to modelled-footballer.spec.ts. Only needed if new geometry is shipped as files.
- reuse: parseFigureAssets and its values() helper (figure-assets.ts:49-76) already reads through getComponent, which de-normalises. If slot/shade/part are packed into one attribute, the reader must be changed too.
- risk: Weight rounding could break the weight check; quantised normals may band slightly. RAM and GPU use do not fall, because values() expands to Float32Array. A later Blender export would overwrite the packed files unless packing is a documented last step.
- verify: modelled-footballer.spec.ts (budget, checkWeights, stretch below 4.6), helper-bones.spec.ts, node tools/pilot-viewer.mjs --gallery.

## O1. Shared textures for skin, cloth and leather
- exists: No surface textures. createFootballerMaterial (player-material.ts:176-195) is a MeshStandardMaterial with vertex colours, a procedural weave (lines 151-153), noise for stains and one sampler, the print atlas. The GLBs have no UVs (export_texcoords=False, build_footballer.py:1380), but the varying vBind carries the rest-pose position for every fragment. Surface kinds are only Other, Fabric, Skin (player-material.ts:7); boots, hair and eyes are all Other.
- missing: Pore, knit and leather detail, and a leather surface kind.
- change: CODE ONLY. Generate one small tiling RGBA texture at start (deterministic hash, mipmaps, repeat): R pores, G knit, B leather grain. Sample it by vBind with a dominant-axis or triplanar projection, scale roughness and a small normal perturbation, and fade with the existing weaveFade so it vanishes at game distance. Add Surface.Leather = 3 and set it for Slot.Boot (and Slot.Glove if wanted) in kitCoordinates (modelled-footballer.ts:37-50). isSkin is step(1.5, vKitA.w) at player-material.ts:133, so leather would count as skin: it needs an upper bound. Bump customProgramCacheKey from footballer-cloth-v3.
- reuse: traceNoise, weaveFade, vBind; the DataTexture pattern in three-pitch.renderer.ts:197-201; kitCoordinates.
- risk: No extra draw call and no model bytes; one more sampler and more fragment work. Phones use the classic figure with this same material, so gate the detail with a define fixed when the material is created, not by live quality (a change would recompile mid-match). setQuality comments say recompiles cost about a third of a second. Compact/software material must stay unchanged.
- verify: player-polish-v4.spec.ts:31-37 and modelled-footballer.spec.ts:187-205, 230-251 (surface kinds); e2e/gameplay-performance.spec.ts; tools/scene-capture.mjs before/after (frameMs, drawCalls); pilot-viewer --shots detail.

## O2. Skin shader with soft edge light
- exists: One Fresnel rim (power 3) for all surfaces in FRAGMENT_RIM (player-material.ts:167-170), coloured per atmosphere at three-pitch.renderer.ts:1400 (strength 0.16 day, 0.26 sunset, 0.30 night). Skin differs only in roughness, which falls to 0.3 with sweat or wetness (lines 162-166). Cheek and nose redness and warm creases are vertex colours (modelled-footballer.ts:106-122).
- missing: No skin-specific light response: the shadow edge on skin is the same hard Lambert edge as on cloth.
- change: CODE ONLY. In the final-light chunk add, for isSkin only, a warm, low-power grazing term multiplied by diffuseColor, and reduce the cool generic rim on skin a little. For a truly soft light/shadow edge, wrap the direct diffuse for skin in the lighting chunk; do that only if the simple term is not enough. Keep the terms for stains, soaking, sweat and bib in their current order. Same program version bump as O1, so ship both in one commit.
- reuse: RIM and setFootballerRim, isSkin, playerTrace, FRAGMENT_RIM.
- risk: Over-bright dark skin and glow at night: scale by diffuseColor. Bloom threshold is 2.2 on the high profile. Overriding a three lighting chunk is fragile on three upgrades. Portraits and menu stage never call setFootballerRim, so they use the module default or the last match's value, and will change too.
- verify: tools/scene-capture.mjs and pilot-viewer --shots/--gallery close for day, sunset and night across all skin tones; e2e/player-studio.spec.ts and portrait-lifecycle.spec.ts. Appearance itself is judged by eye.

## O3. Fourth level, up to 900 triangles
- exists: Three levels: LEVELS/SUFFIX in figure-assets.ts:26-27, type FootballerDetail in three-player.factory.ts:56, selection in player-traces.ts:23-31. Dressed far figure: body 1,573 + shirt part 750-826 + socks part 338-392 + hair 88-501 + small parts. The script gives every volume at least 60 triangles (build_footballer.py:1258), so a new LEVEL there would also need fewer parts, not just a lower ratio. Calculated from CAMERA_PRESETS at 1600x900: the tactic camera shows figures 24-45 CSS px tall by distance (24-26 px at the far line, zoom 0.6: 19).
- missing: A level at or below 900. The body file alone is already above it, so parts must be merged or dropped.
- change: NO BLENDER NEEDED. Prefer deriving it in code from the far assets inside parseFigureAssets: simplify each part and slot separately with three's SimplifyModifier, then copy skinIndex, skinWeight, slot and shade back by exact position. From my knowledge of three, that modifier drops custom and skinning attributes and collapses onto existing vertices; confirm in the installed 0.185.1 source. Drop cuffs, shorts stripe, sock bands, eyes, laces, ankle tape and glove straps. Starting split: head 150, hair 90, arms 130, shirt 200, shorts 100, legs and socks 130, boots and soles 90. If load time or quality is poor, run the same routine in a node tool and ship files (roughly 150 KB, estimate). Touch points: LEVELS, SUFFIX, the levels/parts records, figureDetail, prepare() warm-up list (three-pitch.renderer.ts:586), the far flag in playerColors, buildSkin of the classic factory (map the new level to 'far'), tools/motion-check.ts and pilot-viewer.
- reuse: splitParts, composeFigure, gearPartsOf, headPartsOf, HEAD/GEAR_PARTS, the dynamic import pattern used for GLTFLoader (keeps the initial bundle budget of 1 MB untouched), checkWeights and checkPose.
- risk: Low gain: phones and software rendering never use modelled figures (graphics-capabilities.ts:29-31), so only PC views with small figures benefit. Each level is built and uploaded per player in prepare(), so loading and GPU memory grow. SimplifyModifier ignores symmetry and shading seams. Large shirt triangles would worsen the print smear (see O7) unless that is fixed first. Draw calls unchanged.
- verify: Extend modelled-footballer.spec.ts:43-73 (budget 900, weights, height, feet on turf) and 101-113 (stretch); pilot-viewer --gallery only=far; scene-capture with the tactic preset.

## O4. Detail switch by real screen pixels, no visible jump
- exists: Pitch: three-pitch.renderer.ts:758-762 projects feet and head and multiplies by this.height * 0.5, i.e. CSS pixels. Touchline: animation/touchline.ts:562-564 uses true size by distance, also CSS pixels (this.height passed at renderer:871; interface comment at touchline.ts:65 says so), times 0.6. Hysteresis exists: near 175/150, far 38/44 (player-traces.ts:25-28). Neither path uses this.pixelRatio, although line 1713 already passes height * pixelRatio elsewhere.
- missing: Two confirmed defects. (1) Pixel ratio (up to 1.75, times renderScale) is ignored, so a 100 CSS px figure drawn with 175 device pixels stays at the middle level, and a reduced render scale still gets too much detail. (2) The pitch path measures projected height, which shrinks from above: with the tactic camera a figure really 40 CSS px tall measures 20, so it drops to 'far' early, and pitch and touchline disagree. No scene tool or e2e test sets a device scale factor.
- change: Add one helper in player-traces.ts for true figure size in device pixels: height / distance / (2 tan(fov/2)) * viewportHeight * pixelRatio. Use it in both places and keep the thresholds in device pixels. Results at ratio 1 stay close for flat cameras; retune the far threshold for the tactic camera. Add a short minimum dwell (about 0.3 s) against flicker. Keep print, colours and proportions identical across levels; a cross-fade would cost extra draws and is not advised at first.
- reuse: figureDetail and its hysteresis; the formula at touchline.ts:562; pixelRatioFor (renderer:918-925).
- risk: On high-density screens more players use the near model (cap 29,000 triangles, each also drawn into the shadow map). The docs measured 9.8 ms against 8.4 ms with all 22 near at 1600x900, but not at high density. Step V moves the camera closer and makes this stronger, so recheck there. Adaptive quality changes pixelRatio and can therefore switch levels.
- verify: figureDetail thresholds in modelled-footballer.spec.ts:221-225 and player-polish-v4.spec.ts:59-67 (update on purpose if values change); add a unit test for the helper; add a device-scale option to tools/scene-capture.mjs (viewport fixed at line 117) and capture ratio 1 and 2.

## O5a. Thigh tape
- exists: PlayerStyle.thighTape is already rolled (core/player-style.ts:24, 57; 2 of 14 players) and named in the studio as 'Kinesio-Tape' (line 80). The classic figure draws it as a box (player-body.ts:238).
- missing: The modelled figure ignores it, so the studio promises something that is not shown there.
- change: CODE ONLY. For Slot.Skin at the front of the thigh, about y 0.55-0.66 and |x| below 0.2, write local leg coordinates into the unused x/y/z of kitA and draw the strip in the shader using style.accent. Colouring vertices alone would give ragged edges: the game level has only about 400 triangles for both legs. Skip it with underShorts, over-knee socks and trousers.
- reuse: kitCoordinates, playerColors, thighTape and accent; the wrist tape rule at modelled-footballer.ts:103 as the model for side handling.
- risk: The pattern line tests vKitA.z > 0.5 for every surface (player-material.ts:135) and must become fabric-only before skin uses kitA.z. No new random roll is needed, so existing looks do not change. Hidden by the shorts in many poses.
- verify: Extend modelled-footballer.spec.ts; player-figure.spec.ts and player-polish-v4.spec.ts must stay green; pilot-viewer --gallery only=kit.

## O5b. Scars and tattoos
- exists: Nothing in the look model, the figures or the Blender script. detailSeed exists per face (models/visual.model.ts:111) and already drives lips, ears and nose bridge.
- missing: Traits, artwork and mask coordinates.
- change: CODE ONLY. Paint a few original motifs with canvas Path2D into a small mask atlas. Give arm skin a local patch (height along the arm, front/back offset) in kitA.xy and the motif id in kitA.z, then darken skin in the shader. Scars: short lines on brow, cheek or knee, only in the near level. Derive both from new named hash rolls such as roll('ink') in createPlayerStyle, so no other trait moves and nothing is saved. Hide under long sleeves, base layers and tape.
- reuse: kitCoordinates; the arm-axis formula in buildWarp (figure-shape.ts:117); acquirePrint as a pattern for canvas painting; sleeveColor to know when arms are covered.
- risk: Mirrored or stretched motifs at the elbow; a second sampler unless placed in the O1 texture. A studio field would mean extending PlayerLook version 1 and resolvePlayerLook with a fallback for old saves; avoid that at first. Whether existing players suddenly get tattoos is a taste decision.
- verify: player-appearance.spec.ts, player-figure.spec.ts, pilot-viewer --gallery only=squad,close, e2e/player-studio.spec.ts.

## O5c. Female body base
- exists: No gender field anywhere in src/app (searched). data/world-generator.ts:43 calls faker.person.firstName() without a sex, so generated squads may already mix male and female first names. The body, arms and shirts are formulas in build_footballer.py; buildWarp (figure-shape.ts:102-125) bends one mesh into four builds in code.
- missing: The base itself and any rule for who gets it.
- change: A sculpted base NEEDS BLENDER plus variants of body, both shirts and shorts at every level, and does not fit in 0.4 MB unless O0 is done first. A lighter version is CODE ONLY: a fifth warp (narrower shoulders and waist, wider hips, softer jaw) applied to body, kit and hair together, at zero model bytes. Recommend measuring the warp in the studio, and otherwise deferring the item.
- reuse: BUILDS, buildWarp, faceWarp, applyWarps, proportions.
- risk: Needs a rule or a new optional identity field, which touches saves (must default when absent). Warping shoulders without moving the arm bones risks tearing; the project limit for stretch is 4.6.
- verify: modelled-footballer.spec.ts:101-113 and 167-185, helper-bones.spec.ts, 'Alle 128 Gelenke prüfen' in the player studio.

## O6. Corrective shapes for shoulder, hip and knee (left over from J)
- exists: 33 bones with derived helper bones (footballer/helper-bones.ts:51-94), four weights per vertex. The log reports a largest stretch of 4.5 against the limit of 4.6. No morph targets are read by parseFigureAssets.
- missing: Corrective shapes, and evidence that they are needed.
- change: Look first: capture close-ups of raised arms, slide, bicycle kick and deep knee bend. If a fault shows, fix it in code by adjusting the helper bones or a small pose-driven offset in the vertex shader. Blender is only needed to change the authored weights (weigh_* functions). Do nothing if no fault is visible.
- reuse: poseHelperBones, checkPose in animation/rig-check.ts.
- risk: The stretch limit has almost no headroom. Morph targets would add memory for every player, because each has his own geometry.
- verify: modelled-footballer.spec.ts:101-113, helper-bones.spec.ts, npm run motion:check, node tools/pose-film.mjs, pilot-viewer --shots joints.

## O7. Name and number missing once on a shirt
- exists: The print is a cell in a shared 8x8 atlas (player-material.ts:29-96). The classic figure draws geometric digits when it has no print (three-player.factory.ts:252-261).
- missing: Cause unproven; I did not reproduce it. Findings in code: (a) acquirePrint returns null without any warning when no cell or no canvas context is available (line 61), and the modelled figure then silently has no name, number or crest (modelled-footballer.ts:181, 199). It fits the symptom, but a normal match needs at most 52 of 64 cells (two squads of 26), so cells would have to leak first; I found no confirmed leak. (b) Coach and referee have no print by design (modelled-footballer.ts:249-261); the coach wears a club-tinted top in the substitution scene, so mistaken identity is possible. (c) In the far level, 7 shirt triangles per shirt style mix printed and unprinted corners inside the back-print height band, because the print is limited to |x| < 0.16 at line 199. That can smear edges, not remove everything. (d) A bib covers the print on purpose (shader line 149), but release() clears it and the shirt would change colour, so this is unlikely.
- change: Warn once when a cell cannot be acquired, with counts of used cells, and expose used cells in diagnostics. Make release() idempotent (today a second call could free a cell that someone else now owns). Remove the |x| < 0.16 limit so every shirt vertex carries the cell: the shader already limits the print by shirt coordinates, and this also prepares the 4th level. Record it as 'hardened, cause not proven'.
- reuse: acquirePrint, printSlots, constant(), PitchRenderDiagnostics.
- risk: Very small. After removing the limit, check that sleeves stay clean on wide builds; the back print spans |u| up to 0.625 and the chest crest u 0.31-0.54.
- verify: New unit test: 64 cells acquired, the 65th warns, double release is harmless. jsdom may offer no 2D canvas, so stub the context. Add an e2e or scene-capture check that every outfield model has printUv >= 0 on the shirt; e2e/player-kit-seams.spec.ts for looks.

## O8. GPU memory and loading per player (supports O3 and O4)
- exists: Every player owns a full geometry per level, all built in prepare() for both squads (three-pitch.renderer.ts:573-616). faceMotion is always zero for modelled figures, and kitB and the print cell repeat one value at every vertex (modelled-footballer.ts:194-199).
- missing: No memory figure in the docs. My estimate: about 1.4 MB per near figure, so roughly 70 MB for 52 players in the near level alone.
- change: Optional: turn kitB and the print cell into per-material uniforms for modelled figures, and drop faceMotion there. Alternatively build the near level of bench players only when it is needed. Only do this if the 4th level noticeably slows loading.
- reuse: The per-player uniforms in createFootballerMaterial (traces, bib) show the pattern.
- risk: Classic and modelled figures share one program today; different attributes could split it into two. Building the near level late costs about 17 ms per figure according to the log, a visible hitch.
- verify: player-polish-v4.spec.ts:31 expects kitA, kitB and printUv on the classic figure; e2e/gameplay-performance.spec.ts; diagnostics().geometries.

## Key files
C:\Meine Projekte\pitch-legends\src\app\features\match\player-material.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\player-traces.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\footballer\figure-assets.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\footballer\figure-shape.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\footballer\modelled-footballer.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\footballer\helper-bones.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\three-player.factory.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\three-pitch.renderer.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\animation\touchline.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\animation\touchline-figure.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\graphics-capabilities.ts
C:\Meine Projekte\pitch-legends\src\app\core\player-style.ts
C:\Meine Projekte\pitch-legends\src\app\modelled-footballer.spec.ts
C:\Meine Projekte\pitch-legends\src\app\player-polish-v4.spec.ts
C:\Meine Projekte\pitch-legends\tools\blender\build_footballer.py
C:\Meine Projekte\pitch-legends\tools\pilot-viewer.mjs
C:\Meine Projekte\pitch-legends\tools\scene-capture.mjs
C:\Meine Projekte\pitch-legends\public\assets\figures

## Blockers
node_modules is missing, so no build, test, capture or SimplifyModifier check is possible until dependencies are installed (npm ci). That is a download from the npm registry and needs the user's approval.
tmp/ is missing, including tmp/fulltest.sh, tmp/gameplay-step.js and tmp/anim-api.md named in the handoff prompt. tools/pilot-viewer.mjs writes to tmp/pilot without creating it, so create that folder first. The prompt describes a fallback order for the full test.
The handoff prompt says to work only in %USERPROFILE%\PitchLegends-Sicherung and that Blender 4.5 is installed. That folder was not found, the project is at C:\Meine Projekte\pitch-legends, and Blender was not found. The user should know the prompt is out of date.
User decision: female body base. Options are a code-only body warp (no model bytes, less distinct), a Blender build (install needed, plus the re-encoding from O0), or deferring it. A rule for who gets it is also needed.
User decision, optional: should existing players get tattoos and scars automatically from their seed, or only through the studio?
The switch at high pixel density can be emulated in Chrome, but frame time at that density needs a real high-density screen.

## Commits
fix(match): warn when a shirt print has no cell, make its release safe, print across the whole shirt
fix(match): choose the figure detail by true size in device pixels, on the pitch and beside it
feat(match): skin, cloth and leather detail from one generated texture, soft edge light on skin
feat(match): show thigh tape on the modelled figures
feat(match): scars and tattoos drawn as masks in the shader
feat(match): a fourth figure level below 900 triangles for the tactic camera
build(figures): pack the figure files and test the 6 MB budget (only if new geometry is shipped)
docs: log step O with measurements and update the rest plan