# Rules for every agent of the 4.0 waves (read completely before you start)

Repository:  (Angular 22, three.js, deterministic football simulation in src/app/core/football). Everybody works in this one checkout on the feature branch that is checked out.

## The owner's decisions (they win over every older note)
- First come players with variety, their own style and charm, then gameplay, RPG mechanics and a beautiful title menu.
- Figures: sporty comic characters. About 5.75 heads tall, large head, hands and boots, strong brows and eyes, recognisable by silhouette. Running careers get the new faces; skin, hair, hair colour and beard stay.
- Men only. Anything female is removed; female first names go.
- Title menu: the players' tunnel. Own style and charm everywhere, NOTHING GENERIC: no standard menus, no standard buttons.
- Match feel: arcade with honest rules (AI and human obey the same physics) and a little exaggeration.
- Free hand: improve what you notice inside your files; write down what lies outside them in your notes. At the end everything must work.
Plans: docs/PITCH_LEGENDS_4_0_FIGUREN_TITEL_PLAN.md and docs/PITCH_LEGENDS_4_0_SPIEL_RPG_PLAN.md. Studies: tmp/entwurf/*.md (prioritaeten-0 title, -1 gameplay, -2 RPG, -3 players, -4 corrections that win over the other four; menue-grafik-4 and u1-reparatur-5 win over their siblings).

## One tree, several lanes
- Never touch a file that your task does not give you. Other lanes edit the same tree at the same time: never revert, reformat or "clean up" changes you did not make. If a check fails because of a file of another lane, wait a minute and repeat, then report it.
- Never push, stash, reset, restore, checkout, rebase, amend or change branches. No worktrees and no second copies of the project. Compare with old states through git show into tmp/.
- Commit only when your task says so and only with: bash tmp/commit.sh <message file in tmp/> <path> <path>... (explicit paths, English message in the style of git log). Never git add or git commit directly. Each commit compiles and its tests pass.
- Never touch src/app/game/. Never edit the version. No downloads, no installs, no new dependencies.
- Work that exists is never deleted, not even unfinished work. Remove only what you created yourself and can recreate.
- Own scripts, logs and pictures go to tmp/<your step>/. Ports 4275 to 4279 belong to another project. Start every server on your own port, hidden, and stop it before you report, by process id. Stop only processes you started.

## Technique
- Shell: PowerShell 5.1 or Git Bash on Windows. In PowerShell git is not on PATH: $env:PATH="C:\Program Files\Git\cmd;$env:PATH".
- Unit tests: NODE_OPTIONS=--no-experimental-webstorage npx ng test --watch=false --include src/app/<file>.spec.ts. Dev server beside other lanes: npm start -- --host 127.0.0.1 --port <yours> --watch=false --live-reload=false.
- E2E: PLAYWRIGHT_CHROMIUM_EXECUTABLE="C:/Program Files/Google/Chrome/Application/chrome.exe" and PLAYWRIGHT_PORT of your own.
- Browsers only headless, muted (--mute-audio), through playwright.config.ts, tools/ or browserArgs from tools/browser-args.mjs. tmp/software-gl exists: everything is drawn on the processor, so frame times say nothing. Compare draw calls, triangles, CPU time.
- Blender: "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" only with --background --factory-startup --python-exit-code 1 --threads 8. Cycles on CPU only, never EEVEE, never GPU, never the viewport. One Blender process per lane. The graphics driver of this computer is suspected of blue screens.
- At most 8 worker processes per lane.
- Simulation: fixed 60 Hz, same seed gives the same match. Randomness only from m.rng, never from previews or drawing. No Math.pow and no ** in the engine; power and square from src/app/core/util.ts. ACTION_CONTACT_TICKS and ACTION_DURATION_TICKS stay unchanged. New m.football fields are optional and default when missing. Old saves and mid-match checkpoints load. Golden hashes are renewed only for a deliberate change, and you say so.
- Balance: 2.2 to 3.4 goals, 65 to 88 % passes, fouls near 0.7.
- Interface: lime is the next step, chalk white is selected, gold is money. At least 13 px. Texts through i18n.pick('de','en').
- three-pitch.renderer.ts is crowded: new logic goes to small modules of its own. Match the style of the surrounding code; comments only for reasons.
- The repository is public: no personal data and no machine paths in files.

## Interruptions and honesty
- After every finished part write to tmp/<your step>/NOTES.md: what is done, what was measured, what comes next. Read it first if it exists.
- Report what was measured, what was only looked at and what was not checked. Open your pictures and look at them. Do not call something good because you built it.

## Extra
- Builders of lane A (not the judges): read tmp/a1/HINWEISE.md, the art notes of the lead.
- Python 3.15 is installed on this computer now. Use its standard library if it helps, but install no packages.
- tmp/zeigen/ holds pictures already shown to the owner: never change them.
- The session scratchpad is shared by all lanes: put pictures and scripts into your own folder under tmp/, never into the scratchpad root.
- Disk space matters to the owner: delete raw renders (.exr and the like) that YOU made and can render again as soon as the packed pictures are accepted.

## Two lanes in src (since the evening of 01.01.)
- Lane C (match, core/football, settings as far as camera and feedback need it) and lane B (menus: features/start, shell, overview, shared/kit, src/styles) both commit in this tree. Own files only, small commits. If git reports a lock, wait a few seconds and try again; never delete a lock file.
- A shared file (app.ts, app.routes.ts, package.json, angular.json, locale texts, styles.scss) belongs to lane B now. Lane C may add single lines there and commits them at once.
- If a test fails in a file that is not yours and shows up in `git status`, somebody is in the middle of it: wait, repeat, then report.

## Lane E (since 02.01., 03:45)
- Lane E builds C3 and C4a in the engine: src/app/core/football (except impact.ts), core/rpg, core/services/arcade-match.ts, data files of talents, quirks, signatures, actions, and the golden hashes. Lane C (C2) keeps features/match, impact.ts, audio, haptics, settings and pause menu and no longer edits the engine; if it needs a hook there, it writes the wish to tmp/e/WUENSCHE.md.
- Golden hashes may therefore change between two of your runs through a commit of lane E. Whoever must prove "hashes unchanged" compares the files he changed, not only the test.

## Lane A goes into src (since 02.01., 04:45)
- Lane A ports the new men: features/match/footballer (figure, face, material, stance files), footballer-portrait.ts, three-player.factory.ts, public/assets/figures, core/player-appearance.ts, core/visual-identity.ts, data/player-look-catalog.ts, data/generators.ts (looks only), player-lab. Lane C keeps the rest of features/match, lane E clips-keeper.ts and the engine.
- A file that two lanes need (three-pitch.renderer.ts, ball-pose.ts, touchline.ts, clips-*.ts): look at git status first. If it has uncommitted changes that are not yours, do other work and come back; then edit only your lines and commit at once. Never commit somebody else's open lines.

## Story home screen: the classroom (since 02.01., 04:55)
- The owner chose concept 1, the classroom (tmp/d/konzepte/klassenzimmer). The other four are archived in docs/archiv/geschichte-startbild-konzepte (VERMERK.md); their full folders lie in tmp/archiv. Never clean up tmp/archiv.
- New lane D2: map builder owns core/schoolworld/map and a new folder features/story/map; room builder owns tools/blender/build_classroom.py and public/assets/story/room; page builder gets features/story once tmp/d/NOTES.md says "NACHARBEIT FERTIG".

## Slow commands
- Do not let slow commands run one after the other: split test runs, checks and renders into parts that do not depend on each other and run them side by side, within your limit of worker processes. A measuring script of your own should end in about a minute unless a reliable answer needs more. Never skip a check for speed.

## After the pause of 02.01.
- All lanes were stopped at 05:09 in the middle of their work and go on now. You may be the SECOND agent for your task: before you start, look at git log since 03:30, git status and the newest files in your folder under tmp/ and in the files your lane owns. Uncommitted files there are the work of your predecessor: read them, test them, go on from them, do not begin again and do not delete them.
- Open at the pause, by lane. C (impact): impact.ts, impact-time.ts, impact-watch.ts, camera-kick.ts, turf-spray.ts, crowd-mood.ts, crowd-level.ts, audio, haptics, match.page.ts, three-pitch.renderer.ts, impact.spec.ts. E (keeper duels): actions/kick, shot, skill, ai/attack, carrier, keeper-body, keeper-duel, keeper-ai, match-snapshot, tuning, arcade-match, match.model, duel-check, duel-player. B (rooms): menu/rooms pictures, build_menu_places.py, pack-rooms.mjs, shared/kit/room.*. A: figure_faces.json, figure_hair.py, figure_style.py. Story: core/story, data/story-mode, features/story, story-rules.spec.ts. D2: schoolworld/map, features/story/map, build_classroom.py.

## Lane D3: people and rivals in the career (since 02.01., 11:25)
- Lane D3 connects what the story agent left ready: the patch for match.page.ts (tmp/d/patch, one quick commit), club rivals, personal rivals and story arcs in the career (core/services/season.service.ts, core/career, GameState model, save migration, match lower third), the lists of first names. It shows them on the overview through single parts; the overview page itself stays with lane B.

## Which model for helpers (owner's wish, 02.01.)
- If you start a helper of your own for something that is not demanding (running checks, taking pictures, replaying a list, packing, looking things up), use model "sonnet" with effort "medium". Keep demanding work (art, engine, judgement) yourself.

## After the handover of 02.01.2027 (evening)
- The session of 02.01. is over, all its lanes are closed and committed. Nobody works in the tree any more, so the lane owners named above no longer hold: the new lead deals the files anew. State and order: docs/uebergabe-4.0/UEBERGABE-2027-01-02.md.
