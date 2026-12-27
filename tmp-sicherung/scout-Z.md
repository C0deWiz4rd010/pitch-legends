# Z - acceptance, release and test harness

Nothing was run; this is reading plus read-only git and Node queries. CI triggers only on pushes to develop, so pushing master starts no repository workflow. Release-please owns tags `pitch-legends-vX.Y.Z` and already proposes 2.0.0; git-flow release/hotfix finish would collide. Node 26.15.1 satisfies Angular 22.1's engines, but its built-in localStorage very likely breaks 20 specs under Vitest 4.1.10 unless NODE_OPTIONS=--no-experimental-webstorage is set. The runner must also put Fork's git on PATH. This machine lacks node_modules, tmp/, gh, Playwright browsers, Blender in its default folder, and a git identity. There are 117 unit spec files (about 1022 declarations) and 27 e2e files (about 86). CI never runs balance or solo checks.

## Z0 Machine prerequisites (this PC differs from the handoff prompt)
- exists: Node 26.15.1, npm 11.21.3, installed Chrome at C:\Program Files\Google\Chrome\Application\chrome.exe, Fork git 2.56.1 with bin\bash.exe. CPU reports 32 logical processors (Ryzen AI MAX+ 395, 16 cores), about 31 GB RAM. HEAD develop = ac2033d = origin/develop. Nothing was listening on port 4200. src/app/game does not exist here.
- missing: node_modules; tmp/; gh not on PATH; no %LOCALAPPDATA%\ms-playwright (so no bundled Chromium, Firefox or WebKit); no C:\Program Files\Blender Foundation (other locations not searched); git not on PATH; no user.name returned by git config, so commits will probably fail until an identity is set. The handoff prompt's work folder %USERPROFILE%\PitchLegends-Sicherung is not the folder the user named.
- change: Run npm ci first (lockfile install, same as CI). Ask before downloading Playwright browsers, gh or Blender. Set the git identity per repository from the existing author name with a GitHub noreply address that the user confirms. Correct the folder and the gh/Blender statements in docs/PITCH_LEGENDS_4_0_RESTPLAN.md lines 120, 129, 137-147 and 167.
- reuse: package-lock.json, .claude/launch.json (npm start, port 4200)
- risk: tools/write-build-info.mjs:4 calls execFileSync('git'), so it fails with ENOENT until $env:LOCALAPPDATA\Fork\git\2.56.1\cmd is on PATH. Fork's version folder changes on update; resolve it by wildcard.
- verify: npm ci exits 0; node tools/write-build-info.mjs prints the revision; npm run version:check

## Z0 Node 26 locally versus Node 22 in CI
- exists: package-lock.json: @angular/core 22.1.0, @angular/build and cli 22.1.2 declare node ^22.22.3 || ^24.15.0 || >=26.0.0. Vitest 4.1.10: ^20 || ^22 || >=24. jsdom 28.1.0: ^20.19 || ^22.12 || >=24. Vite 8.1.5, Rolldown, Playwright 1.62.1, esbuild 0.28.1 and faker also accept it. CI uses node-version 22 (deploy.yml, all three npm jobs). So Node 26.15.1 is formally supported.
- missing: No engines field, no .nvmrc. Unhandled difference: on Node 26 'localStorage' in globalThis is true but its value is undefined (measured here). A fetched summary of the Vitest 4.1.10 source says keys already on global are skipped unless listed, and that localStorage is not in the list. jsdom's storage is then not installed. 20 spec files use localStorage (74 lines), for example career-longrun.spec.ts:85 localStorage.clear().
- change: Set NODE_OPTIONS=--no-experimental-webstorage in the runner for the unit tests. Measured here: with it, 'localStorage' in globalThis is false, as on Node 22. Before any gameplay change, run engine-golden alone on unmodified HEAD. If it differs, use Node 22 for testing and do not touch the hashes.
- reuse: src/app/engine-golden.spec.ts (15 hashes, line 11; check against Math.pow and ** at line 84)
- risk: The localStorage failure is inferred from source, not reproduced, because node_modules is absent. V8 differs (14.6 here), so equal golden hashes are expected but unproven. Never regenerate hashes on Node 26 without CI on Node 22 confirming them.
- verify: npm test -- --watch=false --include src/app/engine-golden.spec.ts, then --include src/app/platform.spec.ts with and without the option

## Z1 Unit tests: inventory, slow files, timeouts
- exists: 117 spec files under src (109 of the listed ones sit directly in src/app or its subfolders without any config), about 1022 textual it/test declarations; it.each and loops make the real number higher. angular.json test target is only @angular/build:unit-test, no options, no vitest config, so the 5 s Vitest default applies where no timeout is given. The builder's isolate default is false. Explicit long timeouts: career-longrun 300 s per seed, three seeds (line 180); engine-golden 120 s (line 96); gameplay-phase9 120 s for 24 full matches; 60 s in balance-qa:120, foundation-phase0:38, keeper-v4:92, match-flow:126, meta-v3:166, passing-finishing:169, player-figure:76, player-head:39/44/57, presentation-pose-v3b:220, rpg-effects:181, signatures:181/188; 15 to 30 s in app, career-integrity, career-squad-development, career-v2, game-modes, goalkeeper (7 tests), gameplay-actions-v3b, ball-pose, touchline, transitions.
- missing: The five files the plan calls flaky under load have tests on the 5 s default: centre-back-development.spec.ts:40, 53, 84 and 120 (the first plays a complete match), match-flow.spec.ts except line 108, all of quirks-story.spec.ts, gameplay-actions-v3b.spec.ts except line 246 (line 105 steps up to 12,000 ticks), presentation-v2.spec.ts:72 (builds a figure per player). No timings are recorded anywhere, so 'slow' is derived from timeouts and match counts, not measured.
- change: Preferred: a small vitest base config with testTimeout 20_000, referenced through the test target's runnerConfig option, so CI and local agree. Minimal alternative: explicit 20_000 on the five files. Keep the existing larger limits.
- reuse: Existing third-argument timeout style; builder options include, exclude, filter, reporters, outputFile, runnerConfig, listTests
- risk: A higher default hides hangs for up to 20 s but does not affect determinism or hashes. Changing isolate would alter shared-state behaviour versus CI; leave it.
- verify: Five files alone, then the full unit run at full load, twice

## Z1 E2E suite and playwright.config.ts
- exists: 27 spec files, about 86 textual tests; helpers e2e/console.ts and e2e/storage.ts. playwright.config.ts: workers 1, fullyParallel false, retries 2 only when CI is set, fixed baseURL http://127.0.0.1:4200, --mute-audio for Chromium. PLAYWRIGHT_PRODUCTION=1 serves dist through tools/serve-production.mjs and never reuses a server. PLAYWRIGHT_CROSS_BROWSER=1 adds firefox and webkit with grep @cross (37 tagged tests, 90 s timeout). platform.spec.ts:165 (offline service worker) is skipped without the production flag. gameplay-performance.spec.ts is strict locally (median 18, p95 20, p99 35 ms, no long tasks; fallback p95 34 and p99 51 for headless vsync) and only warns in CI.
- missing: Port 4200 is hard-coded in the config, in serve-production.mjs:39 and in the noise filter e2e/console.ts, so two groups cannot run at the same time. Longest limits: player-builder 210 s, game-modes 150 s, player-kit-seams 150 s, then 120 s in career-v2, centre-back-development, legends-progression, match-interface.
- change: Run sequentially against the production build. Do not set CI=1 locally: it would turn on retries and switch the frame budget to warnings. Put gameplay-performance last and alone with nothing else running.
- reuse: PLAYWRIGHT_CHROMIUM_EXECUTABLE with the installed Chrome; PLAYWRIGHT_STRICT_PERF; PROFILE_MATCH
- risk: Installed Chrome is not the pinned Playwright Chromium that CI installs, and Windows GPU rendering differs from CI's Linux runner. Local green is strong evidence, not proof.
- verify: npm run test:e2e; attached frame-pacing.json

## Z1 Replacement full test runner (specification)
- exists: CI order in .github/workflows/deploy.yml, job quality: npm ci, version:check, styles:check, i18n:check, format:check, typecheck, npm test -- --watch=false, Playwright Chromium install, write-build-info, production build, test:e2e with PLAYWRIGHT_PRODUCTION=1. The restplan (lines 139-141) lists the additional local checks.
- missing: tmp/fulltest.sh is lost. Since tmp/ is git-ignored, any replacement there is lost again.
- change: Create a tracked node script, for example tools/full-test.mjs, plus an npm script test:full; flags --gameplay, --animation, --cross, --only. Environment: prepend Fork's git cmd folder to PATH; PLAYWRIGHT_CHROMIUM_EXECUTABLE; leave CI unset. Write one log per stage to tmp/fulltest/ and a summary of exit codes, continue after failures, exit 1 at the end if a gate failed.
Stage 1, parallel: version:check, styles:check, i18n:check, format:check -- --end-of-line auto, typecheck.
Stage 2, unit, NODE_OPTIONS=--no-experimental-webstorage, one process at a time. 2a: npm test -- --watch=false --include src/app/engine-golden.spec.ts, stop on failure. 2b: heavy files with VITEST_MAX_WORKERS=8: career-longrun, balance-qa, gameplay-phase9, goalkeeper, passing-finishing, keeper-v4, game-modes, trainer-v3, shootout, gameplay-actions-v3b, match-flow, centre-back-development, quirks-story, rpg-effects, signatures, meta-v3, foundation-phase0. 2c: everything else through --exclude of 2a and 2b, VITEST_MAX_WORKERS=12. Check with --list-tests that 2a+2b+2c equals 117 files. Rerun a failing file once alone and report it as flaky, not green. Before a release also run the plain CI command npm test -- --watch=false once.
Stage 3: node tools/write-build-info.mjs, then npm run build -- --configuration production; fail on budget errors.
Stage 4, PLAYWRIGHT_PRODUCTION=1, port 4200 free, sequential. 4a match group: gameplay-ball, gameplay-movement, match-audio, match-control-help, match-interface, match-signatures, mobile-match-layout, platform, player-kit-seams, sprite-renderer, three-playground, game-modes. 4b: the remaining 14 files. 4c: gameplay-performance alone. Give each group its own --output folder, because Playwright clears test-results at the start of a run.
Stage 5 with --gameplay, one after another: balance:check, solo:check, movement:check, ball:check. With --animation: motion:check.
Stage 6 with --cross, after approved browser downloads: PLAYWRIGHT_CROSS_BROWSER=1, --project webkit, then --project firefox --headed; advisory only.
- reuse: All existing npm scripts; esbuild creates tmp/ through --outfile. Fork's bash could run a .sh file, but node avoids quoting and the PowerShell 5.1 stderr problem.
- risk: Worker counts and grouping are proposals to be tuned after the first timed run; no duration was measured here. balance-check uses availableParallelism()-3 workers (29 here) and solo-check all 32, so never overlap them with stage 4c or with averageMatchMs timing. The flag spelling --include was read from the builder schema, not executed.
- verify: File counts 117 and 27; a deliberately broken assertion must produce exit 1; compare with one CI run

## Z1 Balance, solo, movement, ball and motion checks
- exists: tools/balance-check.ts gates at lines 186-196: goals 2.2-3.4, shots per team 8-18, pass accuracy 65-88, draws 20-32 %, home wins 42-52 %, tactic telemetry, averageMatchMs <= 600. Last logged values (IMPLEMENTATION_4_0_LOG.md, step H): 2.94 goals, 68.5 %, fouls 0.70, draws 26.8 %, home wins 46.0 %. solo-check exits 1 above 5 goals per match or 8 s average spell. movement-check and ball-check throw only on non-determinism.
- missing: CI runs none of them. Fouls are reported but not gated, although the plan names about 0.7. motion-check prints tables and has no pass limit. tools/contact-check.ts has no npm script. averageMatchMs is wall-clock and shares exit code 1 with the gameplay gates.
- change: Let the runner read the failure list and show the 600 ms line as a separate performance result; do not relax the limit before measuring on this faster machine. Optionally add contact:check and a fouls band.
- reuse: tools/balance-check.ts, tools/solo-check.ts, tools/movement-check.ts, tools/ball-check.ts, tools/motion-check.ts, tools/contact-check.ts
- risk: Balance corridor: draws and home wins at 500 seeds have a spread of roughly 2 percentage points, so home wins at 42.0 (logged once) sat exactly on the limit.
- verify: npm run balance:check on unchanged HEAD should reproduce the logged step H values; that also validates Node 26

## Z1/Z3 Ten-season run and old saves
- exists: src/app/career-longrun.spec.ts runs ten seasons for three seeds inside the normal unit tests. Migration is covered by save-v7.spec.ts, platform.spec.ts:192, career-v2.spec.ts:157, living-world-v1-4.spec.ts:43; e2e/platform.spec.ts covers localStorage import, damaged saves and full storage.
- missing: The ten-season run uses quickSimulate, not the 60 Hz engine, so it does not prove match balance over a career. I found no stored real save file from a released version, and no automated comparison of appearance from old saves; the search for the latter was not exhaustive.
- change: For acceptance, export a save from released v1.11.0, anonymised and generated from a seed, and use it as a fixture for load plus appearance comparison.
- reuse: Existing migration specs, JSON export/import in settings, e2e/storage.ts seedStore
- risk: Checkpoint compatibility: engine snapshot fields added in steps T and U need defaults for older checkpoints.
- verify: save-v7, platform, career-v2, living-world-v1-4 specs and e2e/platform.spec.ts

## Z2 Frame time
- exists: e2e/gameplay-performance.spec.ts measures median, p95, p99 and long tasks; the plan wants median around 16.7 ms and p95 at most 20 ms. tools/scene-capture.mjs records render figures. Budgets in angular.json: initial 500 kB warning, 1 MB error; component style 21/24 kB. public/assets/figures is 5,563,236 bytes.
- missing: The stableHeadlessVsync branch accepts p95 up to 34 ms, looser than the plan. No real-phone measurement exists.
- change: For acceptance, take a headed run and check the raw p95 against 20 ms in frame-pacing.json, not just the test result. Phone profile needs the user.
- reuse: frame-pacing.json attachment, PLAYWRIGHT_STRICT_PERF, data-graphics drawCalls on the canvas
- risk: This PC's GPU differs from the laptop behind the logged 8.4 ms, so old and new values are not comparable; take a new baseline first.
- verify: npx playwright test gameplay-performance --headed; node tools/scene-capture.mjs

## Workflows: does pushing a new master branch trigger anything?
- exists: Exactly two workflow files. deploy.yml: push to develop or manual dispatch. release-please.yml: push to develop or manual dispatch, target-branch develop. Neither has tag, pull_request or master triggers. origin/HEAD points to develop. Remote heads: develop, the release-please branch, sicherung/2026-12-23. No master exists locally or remotely.
- missing: Repository settings on GitHub (default code scanning, branch rules, Pages environment restrictions) are not visible from files.
- change: Creating and pushing master starts no repository workflow and publishes nothing. Keep develop as default branch. Create master from pitch-legends-v1.11.0 (bc0d6f8, an ancestor of develop, 97 commits behind) so it means 'last release', which is the git-flow meaning.
- reuse: Existing tag pitch-legends-v1.11.0
- risk: The harmful direction is pushing develop: every push runs the quality gate and then deploys to GitHub Pages, including documentation commits. The pages concurrency group cancels a running deployment when a new push arrives.
- verify: After the push: Actions tab shows no run for master; git ls-remote --heads origin

## Git-flow in Fork and collision with release-please
- exists: Release-please tags are pitch-legends-vX.Y.Z (component prefix, lightweight) and release commits land on develop by merged pull request (#6 to #11). Only v1.0.0 and v1.1.0 use the plain form. An open release branch 0d5c543 proposes 2.0.0 because commit 9f16099 contains 'Release-As: 2.0.0'. No gitflow.* keys are configured. Fork's bundled git has no flow command, and I found no gitflow files in the Fork folder.
- missing: master, which git-flow initialisation needs; I did not see Fork's actual error message, so this is the likely cause, not a proven one. CONTRIBUTING.md lines 24-26 promise a vX.Y.Z tag, which does not match the real tag names.
- change: Create master as above, then set gitflow.branch.master=master, gitflow.branch.develop=develop, prefixes feature/ bugfix/ release/ hotfix/ support/, and gitflow.prefix.versiontag=pitch-legends-v. Use git-flow for the branch view and feature branches only. Do not use 'release finish' or 'hotfix finish'; release-please stays the only creator of versions, tags and changelog. After each release, fast-forward master to the new release tag and push it.
- reuse: release-please-config.json, .release-please-manifest.json, tools/check-version.mjs
- risk: With the same prefix, a git-flow finish could create the tag first, on a different commit, and block or misplace the GitHub release. With an empty or v prefix there would be a second tag line that release-please ignores. A finish also merges into develop, and pushing that deploys. Versions bumped by hand break version:check or desynchronise the manifest.
- verify: git config --get-regexp gitflow; git merge-base --is-ancestor master develop; Fork shows both branches

## Version sync and the release number
- exists: tools/check-version.mjs compares five places: package.json, both lockfile entries, the manifest and src/app/core/version.ts (marker x-release-please-version). All are 1.11.0. The app shows APP_VERSION in app.ts:33, settings.page.ts:37 and start.component.ts:95. The release branch changes all of these plus CHANGELOG.md.
- missing: The product is called 4.0 while the pending release is 2.0.0.
- change: User decision: keep 2.0.0, or put a commit with footer 'Release-As: 4.0.0' on develop so the pending release is recalculated. Release itself is merging the release-please pull request, only after explicit approval. Never edit the version by hand.
- reuse: Release-please pull request; npm run version:check
- risk: Merging the release pull request pushes develop and deploys. A tag made by release-please triggers no workflow, because none listens to tags.
- verify: version:check on the release branch; settings page and build-info.json after deployment

## Z4 README, contributing guide, third-party list
- exists: README.md describes the 3.0 state, the test environment variables and balance check. docs/THIRD_PARTY_ASSETS.md covers three.js, Quaternius clips, Faker, d3-delaunay and Kenney glyphs with hashes. The newest screenshots are from 2026-10-09.
- missing: README: no link to the 4.0 plan or log, still says 'procedural 3D footballers', omits the solo, movement, ball and motion checks, the Node requirement and the Windows notes. It says License MIT but there is no LICENSE file. CONTRIBUTING lists only five commands; CI also runs styles, i18n, format and typecheck. THIRD_PARTY does not mention that the footballer models come from the repository's own tools/blender/build_footballer.py (log section I: no external body, no licence needed). No screenshots of the new menu, match display or models.
- change: Update these after V, W and X are finished, so screenshots are taken once. Ask the user before adding a LICENSE file. Remove public/assets/pixel/stadium-night.jpg (the pixel folder holds one file, 237,684 bytes) in step X after a reference search.
- reuse: tools/scene-capture.mjs and tools/menu-backdrop.mjs for pictures
- risk: Files under public/assets, except figures, are prefetched by the service worker (ngsw-config.json), so any new bundled font or image adds to the first offline download.
- verify: styles:check, i18n:check, e2e presentation and platform (offline test)

## Key files
C:\Meine Projekte\pitch-legends\package.json
C:\Meine Projekte\pitch-legends\package-lock.json
C:\Meine Projekte\pitch-legends\angular.json
C:\Meine Projekte\pitch-legends\playwright.config.ts
C:\Meine Projekte\pitch-legends\.github\workflows\deploy.yml
C:\Meine Projekte\pitch-legends\.github\workflows\release-please.yml
C:\Meine Projekte\pitch-legends\release-please-config.json
C:\Meine Projekte\pitch-legends\.release-please-manifest.json
C:\Meine Projekte\pitch-legends\src\app\core\version.ts
C:\Meine Projekte\pitch-legends\tools\check-version.mjs
C:\Meine Projekte\pitch-legends\tools\write-build-info.mjs
C:\Meine Projekte\pitch-legends\tools\serve-production.mjs
C:\Meine Projekte\pitch-legends\tools\balance-check.ts
C:\Meine Projekte\pitch-legends\tools\solo-check.ts
C:\Meine Projekte\pitch-legends\src\app\engine-golden.spec.ts
C:\Meine Projekte\pitch-legends\src\app\career-longrun.spec.ts
C:\Meine Projekte\pitch-legends\e2e\gameplay-performance.spec.ts
C:\Meine Projekte\pitch-legends\e2e\platform.spec.ts
C:\Meine Projekte\pitch-legends\README.md
C:\Meine Projekte\pitch-legends\CONTRIBUTING.md
C:\Meine Projekte\pitch-legends\docs\THIRD_PARTY_ASSETS.md
C:\Meine Projekte\pitch-legends\docs\PITCH_LEGENDS_4_0_RESTPLAN.md

## Blockers
npm ci is required before any build or test; node_modules is absent.
Git identity: git config returned no user.name; the user must confirm name and a noreply address before the first commit.
Playwright Firefox and WebKit (and Chromium, if CI parity is wanted) are downloads that need approval; installed Chrome covers the main local run.
gh is not on PATH, so runs cannot be watched with gh run watch; install with approval or check the Actions page.
Blender 4.5 LTS was not found in its default folder; needed only if models are rebuilt (step O), and would be a download.
Real phone, real gamepad, sound and a full manual shoot-out need the user.
Release: explicit user approval and a decision between version 2.0.0 (already proposed) and 4.0.0.
Whether to add a LICENSE file for the MIT statement in README is the user's decision.
GitHub repository settings for master (code scanning, branch rules) could not be seen from the files.

## Commits
test: add a full local test runner that matches the quality job
test: give full-match specs a 20 s limit under load
docs: correct the release tag name and the local checks in the contributing guide
docs: update the 4.0 handoff for the new machine and the master branch
docs: bring the README, screenshots and third-party list up to 4.0