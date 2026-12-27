Static reading only; nothing was run. The maps are mostly sound. The points below need correcting before work starts.

**Confirmed in code**
- **T0:** solo-check "small" omits `smallSided` (tools/solo-check.ts:32-37), so it runs on the full pitch.
- **T4:** pass error differs by AI level (pass.ts:356).
- **T1:** `patience` is unused (carrier.ts:45). `bestPassOption` ignores `tactics.passing`.
- **U0:** the match clock runs in scenarios (arcade-match.ts:441).
- **U3a:** the extra corner defender always shifts to +y (set-pieces.ts:43, 53).
- **U3c:** restarts block the aim preview (aim-preview.ts:52).
- **V2b:** `shotFraming` caps widening at 1.3x (broadcast-camera.ts:19).
- **O4:** figure detail uses CSS pixels and foreshortened height (three-pitch.renderer.ts:758-761).
- **W:** wear counts frames, even while paused (726). Goal boards are always in home colours (ground.ts:421-426). The crowd swell is overwritten (match.page.ts:1054-1056).
- **Z:** node_modules, tmp, Playwright browsers and a git identity are missing; so is Blender in its default folder.

**Wrong, unsupported or incomplete**
1. **V1a is unsafe as written.** `preset.width` also scales the ball-to-player framing (1067) and the set-piece views (1087).
   - At 0.58 and 16:9, the selected man leaves the frame once ball and player are about 39 m apart along the pitch (my calculation). At 0.8 this does not happen.
   - Corner width falls from 25.6 to 18.6 m, penalty from 20 to 14.5 m, and kick-off (1094) from 32 to 23 m. With the camera centre clamped at x=43, a corner ball at x=52.5 sits at the frame edge.
   - Separate the open-play base width from the separation term and the set-piece widths. Clamp the combined effect of zoom and preset.
2. **T5a, cause A (low press) is weak as an explanation of the 45 s.** The practice teams that solo-check uses default to `medium` pressing (tactics.model.ts:94), so the 60 m rule does not apply to them. The log does not say how the 45 s was measured. Reproduce it before fixing. Cause B is also unproven: `resolveContact` has no dice, but attempt timing is random (tackle.ts:30) and positions vary.
3. **T1:** `tactics.passing` matters in more places than the carrier fallback. AI kick-offs, throw-ins and other restart passes without a forced target also reach `preferredDistance` (restarts.ts:111, pass.ts:197).
4. **T1 omission:** the manager philosophy chosen at career start is never applied to the player's own club. `applyManagerPhilosophy` runs only for the other clubs (generators.ts:321, 384). That keeps balance-check's home side balanced, but the choice has no effect on tactics. Decide whether to fix it for new careers only.
5. **Z:** pushing develop too quickly cancels more than the deployment. The concurrency group covers the whole workflow (deploy.yml:22-24), so an earlier commit's quality job is cancelled too. Wait for green before the next push.
6. **Z:** the localStorage failure on Node 26 is still an inference. Test it before building the runner around it.
7. **O7:** a print-cell leak remains unproven. `prepare()` checks `disposed` after its awaits, and `destroy()` releases the models. Call the change hardening, not a fix.
8. **U2 omission:** `startAnimation` returns early at match.page.ts:824 and 831 without resetting `startingRenderer`. A match replaced during loading would then never get a renderer. Use `finally` before adding training restarts.
9. **Estimates, not findings:** the O0 savings, O3 triangle split, T6b 62-64 % and O8 memory figures.

**Conflicts between steps**
- **three-pitch.renderer.ts** is touched by O4, U3c, U4c, V, W1 and X6. Do these serially and put new logic in small pure modules.
- **O2 and V3c** both change rim light. Tune the final values once, in V.
- **O4 and V1a** both raise near-model use. Fix the measurement in O, retune thresholds and measure frame time in V.
- **W1b** (blades) depends on V's camera distance.
- **T and U:** new `m.football` fields such as `flankHeat` or `settled` must be cleared in `setupScenario`, default when missing, and be created lazily because `stateHash` serialises `football`.
- **T6b** can upset the hand-picked penalty challenge seed. Recheck medals, also after T5c and T6a.
- **T before U4**, since both edit switching and AI. AI set-piece routines need their own hash and balance commit.
- **X6 and U4c** share the HUD layout. The layout input should allow two players from the start.
- **X1 (icon component)** is best created early in U, so new pages do not add glyphs. Convert old pages in X.
- **X2a and W3** both touch the coach figure.
- **X3 (breakpoints)** goes last in X, after all new pages exist.

**Covered by no map**
- Foot sliding (4.6 cm sideways, 5.8 cm turning). V's closer camera exposes it. Assign it to V with a motion:check target.
- The large class gap now gives 3.6 goals instead of 3.2. T has no measurement for it.
- Shots on target (8.7) and saves (5.7) are only "watched"; set a target or accept them.
- Team styles do not affect other-division results or cup ties without the player's club: `quickSimulate` uses strength only. State this as a limit.
- Combined cost of O1, V3b, V5b, W1 and W2 on the balanced and phone profiles. Set one budget and measure after each step.
- WebKit flakiness has no diagnosis task.
- In-app handbook updates for new modes and controls.
- "Before" pictures must be taken before O, not in V.

**Order**
Keep O, T, U, V, W, X, Z, with a preparation step.

0. **Preparation:** `npm ci`, git identity, golden hashes on unchanged HEAD, full unit run, 500 balance matches, "before" pictures. Commits: test runner; scene-capture and check-tool options.
1. **O, 3-4 commits:** print hardening; detail measurement; surface and skin shader; tape, then scars and tattoos. Defer the 900-triangle level until V fixes the camera. Defer the female base.
2. **T, 5 commits:** tools and baselines; standing carrier and marker; difficulty by decisions, then easy; styles, stars and flank memory; keeper, penalties and cage. Renew hashes separately in each behaviour commit, with a balance run.
3. **U, 4-5 commits:** gamepad slot fix; shared scenario base with tutorial and training; set pieces and previews; two players, engine first with unchanged hashes, then input and HUD. The daily challenge is optional.
4. **V, 3 commits:** camera and zoom; one light table with shadows; replay cuts, then depth of field only if the frame time holds. Decide on the fourth figure level here.
5. **W, 4 commits:** defects and draw calls; turf; crowd and staff; stadium preview and sound.
6. **X, 6-7 commits:** touch swipe, hint bar and unused image; HUD safe areas; drag; compare; icons and crests; managers and figures; breakpoints last.
7. **Z:** docs and acceptance. Release only after explicit approval, including 2.0.0 versus 4.0.0.

Small defects (LED colour, wear clock, touch swipe, gamepad slot) are independent and can ship whenever a step touches their file.