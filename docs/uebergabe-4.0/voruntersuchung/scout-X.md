# Remaining step X: menus

Read-only code review; nothing was built or run. All nine docs claims about step X hold. Extra findings: the service worker preloads the unused 238 KB stadium-night.jpg for every user. The switch action is edge-triggered, so its slow-swipe bug can be fixed purely in the gesture class. Lineup drag uses HTML5 drag events only, so there is no touch path, and phones hide the bench while the pitch shows. The canvas HUD layout ignores notch, button scale, lift, left-handed mode and the full grid. Media queries use 27 different width values. Transfer compare is only a chip strip with OVR and POT. No sub-item needs to touch the simulation, golden hashes or checkpoints. Suggested order: quick fixes, HUD layout, drag, compare, icons, crests, managers, figures, breakpoints.

## 1. Unicode glyphs versus SVG icons
- exists: 204 glyph characters in 36 template or component files (src/app/game excluded). The largest groups are arrow right 40, single angle quote 23, multiplication sign 20 (partly a real 'times', e.g. match.page.html:226), check mark 17, arrow left 13, star 12, arrow up 9. Emoji appear as medals and trophies in challenges.page.ts:26-30, league.page.html:126 and 160, season-review.page.html:15 and 19, match.page.html:282, and as keyboard/gamepad/hand in modes.page.ts:18. More glyphs come from TypeScript: dashboard.page.ts:86-150 (icon strings), core/rpg/form.ts:43 (formSymbol), rarity-gem.component.ts:122-124, shootout-panel.component.ts:387-389, data/translations.ts:329-330 and 562-563. Inline 24x24 stroke SVGs already exist: app.html:16 with paths in app-navigation.ts:6-16, squad.page.html:29, start.component.html:8, match.page.html:213-221.
- missing: There is no shared icon component. Each SVG is written inline.
- change: Add src/app/shared/components/icon.component.ts (app-icon, input name, 24x24 viewBox, currentColor stroke, aria-hidden) with one path table. Replace glyphs by role: close, back, chevron, check, star, up/down trend, medal, trophy, warning, search, swap, menu. Keep typographic cases as text: 'x to y' value arrows, the times sign, key-cap labels (control-prefs.ts:129 and 135, start.component.html:165, control-handbook.component.ts:55 and 91). Change dashboard alert.icon from a character to an icon name.
- reuse: Path strings and stroke style from app-navigation.ts:6-16; the search path from squad.page.html:29; the back path from start.component.html:8.
- risk: No simulation or save effect. rpg-v3.spec.ts:57 asserts that formSymbol returns the triangle, so leave that function or add a separate trend-to-icon mapping. Buttons whose only text is a glyph need their aria-label kept. The icon component is referenced from app.html, so its path table lands in the initial bundle (budget: 500 kB warning, 1 MB error); keep it small. MATCH_EVENT texts in translations.ts are plain strings and cannot hold SVG; drop the glyph there instead.
- verify: rpg-v3.spec.ts; e2e career-navigation, main-menu, match-interface, transfer-market, tactics-workspace; npm run i18n:check and styles:check. Repeat the code point count as an acceptance figure.

## 2a. Manager pixel portraits
- exists: manager-portrait.component.ts:11-31 draws a 48x56 SVG with crispEdges and pixelated rendering, 4 head shapes and 6 hair shapes. Used in dashboard.page.html:71, league.page.html:49 and 98, match.page.html:53 and 55, office.page.html:13, settings.page.html:11, start.component.html:143. A 3D coach figure already exists: createCoachFigure in modelled-footballer.ts:255-261, used only on the touchline (three-pitch.renderer.ts:1314).
- missing: No rendered manager portrait. The touchline coach is generated from the string 'coach-<teamId>' and does not use ManagerProfile.visuals, so he does not match the menu portrait. createCoachFigure overrides hair style with one of four values (line 258) and always wears a dark tracksuit. Suit, coat and glasses have no figure equivalent that I found.
- change: Recommended: render managers through the existing portrait pipeline. Add PortraitService.manager(profile) and a small mapper from ManagerVisualIdentity to PlayerVisualIdentity; both share seed, skinTone, headShape, hairStyle, hairColor and facialHair with compatible ranges (visual-identity.ts:86-128). Give createCoachFigure an option to keep the real hair and outfit colour, and pass the manager's look to the touchline too. Cheaper fallback: redraw the SVG with smooth curves and keep it as the no-WebGL image. Decide on glasses after looking at the goggles part.
- reuse: footballerPortrait (footballer-portrait.ts:14) for renderer, queue and release; PortraitService cache, abort and fallback (portrait.service.ts:46-86); createCoachFigure; the loading placeholder in player-portrait.component.ts:14-16.
- risk: Drawing only, no simulation effect. Old saves without visuals are filled in save.service.ts:292. Portraits run one after another on a single GPU context, and releaseGraphics must finish before a match starts (match.page.ts:822). The start page rolls managers quickly, so requests must be aborted. The touchline figure count and draw calls stay the same.
- verify: modelled-footballer.spec.ts:233 (coach figure); e2e living-world.spec.ts:37 (expects app-manager-portrait to be visible); visual-identity.spec.ts; screenshots of dashboard, office and pre-match.

## 2b. Pixel symbols in club crests
- exists: club-crest-graphics.ts:5-29 holds 23 emblems as 5x7 bit grids; crestGlyphPixels (line 42) turns them into 2x2 squares. Two consumers: club-crest.component.ts:30-34 (SVG) and drawClubCrest (line 51), which prints the crest on shirts via player-material.ts:68-73.
- missing: No vector emblems. The two drawings also differ: the canvas version has no inner line for 'double' and no rivets for 'riveted', and puts initials at y 30 instead of 32.
- change: Replace the bit grids with one SVG path string per emblem in the same area (about x 11-21, y 8-22 of the 32x36 box): crestEmblemPath(emblem). Use it as a path element in the component and as new Path2D(...) in drawClubCrest. Remove shape-rendering=crispEdges (line 11) and image-rendering: pixelated (line 40). Align the initials position and borders at the same time. mini-kit.component.ts:9 and 29 has the same pixel setting and can lose it in this commit.
- reuse: crestPath (line 31) already serves both consumers as a path string; the Path2D guard in player-material.ts:68.
- risk: CrestEmblem names, crestSignature (visual-identity.ts:173) and saved crest data must stay unchanged; then old saves and the uniqueness logic keep working. On shirts the crest is scaled by 0.8 on the print atlas, so an emblem is only about 8 px wide; shapes must stay simple. No extra draw calls or textures.
- verify: visual-identity.spec.ts:25-27 (unique crests); e2e presentation.spec.ts:87 (club studio) and player-kit-seams.spec.ts; node tools/scene-capture.mjs for shirts. No spec covers the emblem drawing today: add one that checks every CREST_EMBLEMS entry has a path.

## 3a. Shared building blocks
- exists: Global .btn, .card, .chip, .rating, .segmented and .tabs styles in styles.scss:67-142. Shared behaviour: ModalDirective (shared/modal.directive.ts), ConfirmDialogComponent, StatBarComponent. Counts in templates: 345 lines with a button element against 121 lines with the .btn class; 10 role=tablist places; 2 tables; 6 native dialog elements (legends 276, training 199, transfer 222 and 263, confirm-dialog, control-handbook) and 6 role=dialog containers (dashboard 190, legends 262, pause menu, player-detail 3 and 79, shootout-panel 38).
- missing: No tab component: arrow-key handling exists in player-detail (moveTab) and the pause menu, while transfer.page.html:18-23 and tactics.page.html:31 and 122 are plain buttons, and tactics 122 has no tab role at all. No bar component is used across pages; separate bar or track classes exist in office, meta, legends, dashboard, squad, player-detail and training-panel. No tooltip: about 30 title attributes, which touch and keyboard users cannot see. legends.page.html:262 is a dialog without appModal, so it has no focus trap.
- change: Do not wrap everything. Add three pieces: a tabs directive (roles, arrow keys, roving tabindex), one app-bar extending StatBar, and a small tooltip directive for squad and player sheet. Put appModal on legends 262. Convert page by page, starting with transfer, tactics and squad.
- reuse: moveTab/openTab in player-detail.component.ts as the source for the tabs directive; ModalDirective; stat-bar.component.ts:10.
- risk: E2E tests select by CSS class (.market-tabs, .inspector-tabs button, .deal-dialog[open], .tabs), so keep the class names. Style budget per component is 21 kB warning and 24 kB error; transfer.page.scss is the largest source at 21,496 bytes, so moving styles to shared pieces helps. The initial bundle grows only by what app.html imports.
- verify: e2e transfer-market, tactics-workspace, squad-development, presentation, legends-progression, match-interface; npm run styles:check; ng build for the budgets.

## 3b. Breakpoints (counted)
- exists: 98 @media and @container rules in src without src/app/game. Width media queries use 27 different pixel values: 340, 430, 470, 480, 500, 520, 560, 600, 620, 640, 720, 760, 820, 850, 860, 900, 960, 980, 1020, 1021, 1099, 1100, 1101, 1180, 1190, 1240, 1320. Most frequent: 520 and 900 (9 each), 620 (5), 760 (4). Heights use 360, 430, 460, 480, 500, 520, 679 and 680. Eight container rules use 290, 330, 340, 460, 500, 560, 620 and 820.
- missing: No shared constants or mixins; _mixins.scss has no breakpoint helper. The original plan counted about 20 values, now it is 27.
- change: Add a mixin with four widths to _mixins.scss. Proposal from the frequencies: 520 (phone), 760 (large phone), 1020 (fixed, because the sidebar collapses there, app.scss:100) and 1180 (small desktop). Map 340-500 to 520 where the layout allows, 560-820 to 760, 850-1020 to 1020, 1099-1320 to 1180. Leave height queries, pointer queries and container queries alone, and keep the 340 rule in _accessibility.scss:61 as a documented exception for large text.
- reuse: _mixins.scss, already loaded via @use.
- risk: TextScaleService rewrites media queries in px at runtime (text-scale.service.ts:6-8 and 57-59); the mixin must therefore output px, not rem or em. Moving 900 to 1020 changes layouts on tablets for league, legends, meta, office, finances and transfer. The tactics and training pages pair 1100 min with 1099 max and a height of 680 (tactics.page.scss:173-189), so change both sides together.
- verify: text-scale.service.spec.ts; e2e tactics-workspace.spec.ts:18-35 (four viewports), transfer-market.spec.ts:39, career-navigation. The log's manual check covered 18 pages at 1440 and 390 px and five pages at 1280, 1110, 1024, 844 and 768 px: repeat that. Extend tools/check-styles.mjs to reject other width values.

## 4. 3D figures in squad and player sheet
- exists: The player sheet already shows two rendered stills: app-player-portrait at 106 px and app-player-paper-doll at 98 px (player-detail.component.html:8-9). Both come from the match factory (footballer-portrait.ts:43) as a 256 px image. The squad list uses [thumbnail]=true (squad.page.html:87), which is a 2D canvas drawing and not a 3D figure (portrait.service.ts:31-33 and 100). A live, animated figure exists only in the main menu (start/menu-stage.ts) and in player-lab.page.ts.
- missing: No live or large figure in the sheet, and no 3D picture in the squad list.
- change: Player sheet: replace the paper doll by one live stage, reusing MenuStage, with drag to turn and a still image for reduced motion or software graphics. Move MenuStage to a shared folder and keep it lazily imported. Squad: request rendered portraits only for rows in view (IntersectionObserver) and keep the thumbnail as the placeholder, or show one large figure for the selected player. Do not create one WebGL canvas per row.
- reuse: MenuStage.show/play/dispose (menu-stage.ts:77-119), including frame limiting, hidden-tab pause and context release; PortraitService.portrait and figure with AbortSignal; createMatchFootballer.
- risk: Every live stage is an extra WebGL context and must be disposed when the sheet closes and before a match. PortraitService.releaseGraphics does not know about MenuStage. Portraits are rendered one at a time, so a full squad takes noticeable time on the first visit; the cache is limited to 256 entries or 16 MB. Figure files are loaded lazily (ngsw-config.json), so the first opening waits for them. three.js must stay out of the initial bundle.
- verify: e2e presentation.spec.ts:116-118 (expects .player-visuals img to load, so keep an img or update the test), player-studio.spec.ts:78-93, squad-development, main-menu; ng build for the initial bundle size.

## 5a. Lineup by drag and drop
- exists: Slot-to-slot swap, bench-to-slot and shape editing through HTML5 drag events (tactics.page.html:88-95 and 150; tactics.page.ts:203-249). Keyboard moves in shape mode (line 251), undo through mutateWithUndo (line 384), position limits in moveSlot (line 355).
- missing: No touch path: the code uses only dragstart, dragover and drop, with no pointer events, and touch browsers generally do not start those from a finger. On screens up to 820 px the pitch and the bench are never visible together (tactics.page.scss:199-201), so bench-to-pitch dragging is impossible there. Bench buttons are disabled until a slot is selected (tactics.page.html:150), although the caption says 'drag or click'; a disabled button probably cannot be dragged, please confirm in the browser. There is no drop highlight.
- change: Replace HTML5 dragging with one pointer-event controller: start after about 8 px of travel (long press for the scrolling bench list), capture the pointer, move a ghost, find the target with elementFromPoint and a data-slot-id, highlight it, and drop. Set touch-action: none on slots only, because the pitch is at least 720 px wide and scrolls on phones (scss:202-203). Add a horizontal bench strip below the pitch for small screens. Remove the disabled state and keep click-to-assign.
- reuse: assignPlayer (line 376), moveSlot (355), mutateWithUndo (384) and the swap code in dropOnSlot (227-236); the pointer-capture pattern in touch-controls.component.ts:86-118.
- risk: Changes only the saved lineup through existing mutators, so save format and determinism are unaffected. A click must still select after a drag that did not move. Scrolling of pitch and bench can suffer on touch.
- verify: e2e tactics-workspace.spec.ts:49 (dragTo between slots; Playwright's mouse moves should also drive pointer events) and centre-back-development.spec.ts:53-54 (bench assignment). Add a touch case with hasTouch at 390x844.

## 5b. Compare in the transfer market
- exists: A compare button in the dossier (transfer.page.html:136) and a strip with up to three players showing position, name, OVR and POT (lines 55-63; transfer.page.ts:150 and 201-207). The dossier compares only the overall value with the best own player of the same group (html:121-126, ts:159-163). The squad page has a full two-player comparison with radar and table (squad.page.html:57-82, squad.page.ts:71-76).
- missing: No attribute comparison in the market and none against one's own player beyond OVR. The radar's compare input is used only on the squad page. The strip has no way to remove a single player, its clear button (line 61) has no aria-label, and compareIds is not kept in UI_MEMORY like the other filters.
- change: Extract the squad table and radar into a shared app-player-compare that takes two or three columns of ranges. In the market, compare target against bestPeer by default, and against other targets from the strip. Show ranges, not exact values, for players who are not fully scouted; add asking price and wage rows.
- reuse: target.scouting.radar and scouting.attributes (scouting-view.ts:51-56), rangeLabel and rangeCentre, bestPeer, RadarChartComponent.compare, compareRows from squad.page.ts:73.
- risk: Reading player.attributes directly would leak hidden values; only the scouting view may be used for targets. The radar draws two shapes at most. transfer.page.scss is close to the style budget, so put new styles into the shared component.
- verify: e2e transfer-market.spec.ts (dossier actions and no horizontal overflow at 1440, 1024 and 390) and squad-development; add a unit spec that an unscouted target yields ranges only.

## 6. Canvas display: camera cut-out and moved touch buttons
- exists: hudLayout and reservedAreas (hud-layout.ts:117-186) place map, card, restart label and caption around fixed areas: navigation 98x52, stick 140x130, and a right-hand button arc without scale (lines 59-63 and 125-133). The DOM parts already use env(safe-area-inset-*): mobile-match.scss:6-21, live-match.scss:7, match-score.component.ts:46; index.html:9 sets viewport-fit=cover.
- missing: HudView and HudViewOptions know nothing about insets, touch.scale (0.8-1.5), touch.lift (0-120, limited to 27dvh in CSS), leftHanded, or the full button grid (gestures: false). On touch the card starts at x 10 and the map ends 10 px from the edge, so both can lie under a cut-out. With left-handed controls stick and arc areas are on the wrong sides. Example: at 390 px height, scale 1.3 and lift 24 the stick needs about 151 px, but 130 are reserved.
- change: Add insets and the TouchLayout to the layout input. Compute the areas in one pure function that mirrors the CSS (stick clamp, --u formula, lift limit, mirroring, grid size), and use left and right insets as the horizontal margin. Read the insets through --safe-left and similar CSS variables set from env(), so tests can override them. Pass them from applyHud (match.page.ts:571-574) and captionStyle (1214-1220), and refresh on resize and orientation change.
- reuse: reservedAreas, nearestFree and claim; setHud already resets the cached layout (three-pitch.renderer.ts:2146-2150); layoutHud (1789) feeds badge and tag obstacles; controlPrefs.prefs().touch.
- risk: Drawing only. With large buttons on a small phone there may be no free place; nearestFree then returns the wanted place and overlaps, so allow the map to shrink further or hide. match.page.ts reads coarsePointer once (line 1696) while the renderer follows changes. No draw calls, since the HUD is a 2D canvas.
- verify: hud-layout.spec.ts: extend VIEWS with insets, leftHanded, lift 120, scale 1.5 and the full grid. e2e platform.spec.ts:128-151 (left-handed, scale 1.3, lift 24) and mobile-match-layout.spec.ts. A real phone with a cut-out is still needed.

## 8. Unused asset stadium-night.jpg
- exists: public/assets/pixel/stadium-night.jpg, 237,684 bytes. The name appears only in docs, not in src, e2e or tools. The menu uses public/assets/menu/stadium.webp (25,134 bytes).
- missing: Nothing depends on it. It still costs every installed client a download, because ngsw-config.json prefetches /assets/** except figures.
- change: Delete the file and the then empty pixel folder; update the notes in the log and restplan.
- reuse: None needed.
- risk: None found. The file stays available in git history.
- verify: Search for 'stadium-night' again, ng build, e2e main-menu.spec.ts and platform.spec.ts.

## Open point: slow swipe on the switch button
- exists: TouchGesture in core/controls/touch-gestures.ts. Without the ball the button waits 120 ms at rest or 260 ms once the finger has moved more than 8 px (lines 21-24 and 82). A swipe needs 24 px (line 16). When the time is up, settle() presses the button (119-122 and 135-138).
- missing: A finger that rests longer than 120 ms, or has moved 8 to 24 px after 260 ms, counts as a tap and switches to somebody else. This matches the reported 2 of 9 cases.
- change: The simulation reacts only to the press edge (core/football/switching.ts:217), so holding the button has no meaning. For the pointing case, decide when the finger lifts: deadline() returns null, end() picks a direction above roughly 14 px of travel and otherwise sends a tap. If a long hold should still act, use a cap of about 400 ms, and at the cap treat travel above 8 px as a direction.
- reuse: points, takePick and direction in the same class; the component's arm() already handles a null deadline (touch-controls.component.ts:168-175).
- risk: A tap now acts on release instead of after 120 ms at the latest, which delays long presses a little; normal taps already act on release. A lower distance can turn a wobbly tap into a direction. Input only: no change to simulation, hashes or balance.
- verify: touch-gestures.spec.ts:87-106 encodes the 120 ms rule and must be updated; add cases for 150, 300 and 500 ms rests and 12 to 20 px of travel. touch-controls.component.spec.ts:51-62 must stay green. Real-phone feel remains untested.

## Open point: hint bar wrapping
- exists: match-hints.component.ts:11 scales only the font with --hud-scale (0.8 to 1.4), while max-width stays 560 px and flex-wrap is on. HINTS_AREA is 560x40 with bottom 16 (hud-layout.ts:55); reservedAreas scales only its height (lines 119-122). The renderer repeats the same numbers for the badges (three-pitch.renderer.ts:1898 and 1913).
- missing: The width does not grow with the scale. By my calculation two lines at scale 1.4 need about 72 px, while 56 are reserved, so the bar covers badges above it. match-hints.spec.ts checks the number of entries, not their width; long rebound keys such as R-SHIFT are not covered.
- change: Add one function hintsArea(view, scale) with width min(560 * max(1, scale), view width minus margins) and use it in reservedAreas and in both renderer places. Set the component's max-width to the same formula and use nowrap. If the entries still do not fit, drop the last ones, which are already the least useful.
- reuse: HINTS_AREA, reservedAreas, hintsFor (entries are ordered by usefulness, line 82).
- risk: At 1024 px and scale 1.4 the wider area pushes card or map upwards; at 1440 px they keep their corners by my calculation, which the corner test in hud-layout.spec.ts:35-42 requires. Nothing changes at scale 1.
- verify: hud-layout.spec.ts (scales 0.8, 1 and 1.4 on five views); match-hints.spec.ts; e2e match-interface.spec.ts: add a check at scale 140 % that the bar has one line.

## Key files
C:\Meine Projekte\pitch-legends\docs\PITCH_LEGENDS_4_0_RESTPLAN.md
C:\Meine Projekte\pitch-legends\src\app\core\club-crest-graphics.ts
C:\Meine Projekte\pitch-legends\src\app\shared\components\club-crest.component.ts
C:\Meine Projekte\pitch-legends\src\app\shared\components\manager-portrait.component.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\footballer\modelled-footballer.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\footballer-portrait.ts
C:\Meine Projekte\pitch-legends\src\app\core\services\portrait.service.ts
C:\Meine Projekte\pitch-legends\src\app\features\start\menu-stage.ts
C:\Meine Projekte\pitch-legends\src\app\features\tactics\tactics.page.ts
C:\Meine Projekte\pitch-legends\src\app\features\tactics\tactics.page.html
C:\Meine Projekte\pitch-legends\src\app\features\tactics\tactics.page.scss
C:\Meine Projekte\pitch-legends\src\app\features\transfer\transfer.page.ts
C:\Meine Projekte\pitch-legends\src\app\features\transfer\transfer.page.html
C:\Meine Projekte\pitch-legends\src\app\core\career\scouting-view.ts
C:\Meine Projekte\pitch-legends\src\app\features\squad\squad.page.html
C:\Meine Projekte\pitch-legends\src\app\shared\components\player-detail.component.html
C:\Meine Projekte\pitch-legends\src\app\features\match\hud-layout.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\hud-layout.spec.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\three-pitch.renderer.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\match.page.ts
C:\Meine Projekte\pitch-legends\src\app\features\match\live\match-hints.component.ts
C:\Meine Projekte\pitch-legends\src\app\core\controls\touch-gestures.ts
C:\Meine Projekte\pitch-legends\src\app\core\controls\touch-gestures.spec.ts
C:\Meine Projekte\pitch-legends\src\app\shared\components\touch-controls.component.scss
C:\Meine Projekte\pitch-legends\src\styles\_mixins.scss
C:\Meine Projekte\pitch-legends\src\app\core\services\text-scale.service.ts
C:\Meine Projekte\pitch-legends\tools\check-styles.mjs
C:\Meine Projekte\pitch-legends\ngsw-config.json
C:\Meine Projekte\pitch-legends\public\assets\pixel\stadium-night.jpg

## Blockers
Condensed font (restplan X7): shipping a font is a download and needs the user's approval with name, source and size. Until then --font-display falls back to other fonts outside Windows (_tokens.scss:60).
A real phone with a camera cut-out is needed to confirm safe areas, moved touch buttons, touch dragging and the feel of the switch swipe. Desktop tests can only simulate these.
The handoff prompt refers to tmp/gameplay-step.js and tmp/fulltest.sh. I found no .js, .sh, .mjs or .md files directly in tmp/ of this copy, so use the fallback test list given in the prompt.
The handoff prompt says to work only in %USERPROFILE%\PitchLegends-Sicherung, but this repository is at C:\Meine Projekte\pitch-legends. The user named this folder in the request; the coordinator should confirm which copy is current before pushing.
Design choice, not blocking: managers as rendered 3D portraits (recommended) or as smooth SVG. Suit, coat and glasses would need extra work in 3D.

## Commits
fix: read slow swipes on the switch button and keep the key hints on one line
chore: remove the unused stadium-night image
fix: keep the match HUD clear of camera cut-outs and moved touch buttons
feat: drag the line-up with mouse and touch
feat: compare transfer targets with own players by scouted attributes
feat: replace unicode glyphs with a shared SVG icon set
feat: draw club emblems as vector shapes in menus and on shirts
feat: render manager portraits from the match figures
feat: show a live 3D figure in the player sheet and rendered portraits in the squad
refactor: share tabs, bars and tooltips and settle on four breakpoints