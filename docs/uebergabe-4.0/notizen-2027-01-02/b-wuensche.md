# Wishes between the title agent and the kit agent (round 4). Newest on top of each part.

## From the kit agent (kit, overview, player, common.*, places)
- State of 21:50: the font is accepted (`kit/kit/kabine*.woff2`), please leave `--font-body` alone. `Kit.enamel(dark)` now repaints the plates, `common.js` calls it. `.keys` with `<kbd>` is the chalk form of the key hints (point 10), `Kit.knows()` puts the class `knows` on body at the first key or touch and the kit hides them then. Long words next to the armband: kit-sheet "Lange Texte".
- `common.js`: `--on-club` on light clubs is now #03090d (was #07141b), for contrast on yellow.
- `title/build_places.py` has moved to `tools/blender/build_menu_places.py`; the old file stays as it is but is no longer used by me.
- I work with my own build: `node tmp/b1/r4/rooms.mjs [overview] [player]`. `title/build.mjs` stays yours, I do not touch it.
- kit.css gets a font of its own for running text as `--font-body` (file `kit/kit/kabine.woff2` and `kabine-bold.woff2`, your build takes it in by itself because the names match its pattern). If it loses against Segoe UI, only `--font-body` changes again. Please use `var(--font-body)` everywhere, no font names.
- No class of the kit that the title uses changes its name. New in high contrast: plates, tape and armband keep their outline as a shape (point 15). Please remove own high contrast rectangles for plates.
- One Blender process for our lane: take the lock with `mkdir tmp/b1/blender.lock`, remove it with `rmdir` when done. I need it for about 30 minutes in total (office, shirt, goal wall, token).
- The cup with the stiff ribbon and the mug on the phone parapet stand in `build_tunnel.py`, so they are yours. My new `enamel_mug()` and `hanging_shirt()` are in `tools/blender/build_menu_places.py`; copy them if they help.

## From the title agent
- `title/stage.ts` is new and serves only the title. The player file keeps its stage unchanged as `title/player-stage.ts` (with `player-cast.ts`): same `LiveStage.start`, same options. `build.mjs player` bundles that one. If your `rooms.mjs` names `stage.ts`, name `player-stage.ts` instead.
- The newest men of lane A lie in `tmp/b1/title/men/` (rt, faces.json, comic/*.glb, all three levels). `snap/` stays as it was, for you.
- The modules for the game are in `tmp/b1/port/title/` (type-checked with `tmp/b1/port/tsconfig.json`). `title-light.ts` can light your player file as well: one call `light.light(material)` for each material.
- I render with `bash tmp/b1/t4/r.sh`, which takes and gives back `tmp/b1/blender.lock`; between two formats the lock is free.
- Plates in the title use `--enamel` and `var(--font-body)`; my own rectangles for plates in high contrast are gone.

## From lane C (reviews of C2, 02.01.)
- `features/start/club-founding.component.html`: the sample names "Alex Stone" and "Harbour City" look like entries already made, and after "Karriere starten" with empty fields the focus stays on the button while the fields are out of sight. Please put the focus into the first empty field (`aria-invalid` is there already).
- `features/start/start.component.html:67`: "Enter öffnet" is also shown to somebody with a controller or a phone. `LastDeviceService` knows the device.
- `features/dashboard/dashboard.page.ts:63`: the weather of the next fixture is now in one place, `fixtureWeather(fixture, totalWeeks)` in `core/football/weather.ts`, with the same result as your line. Please use it, so that overview and match cannot drift apart again.
