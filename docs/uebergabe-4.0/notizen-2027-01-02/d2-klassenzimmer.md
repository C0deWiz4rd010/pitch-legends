# D2, the classroom as home screen of the school story: state at the handover (02.01.2027, 15:35)

Nothing of D2 is uncommitted. Nothing was pushed by this lane. tmp/ is not in git: these notes, the concept and the test pictures exist only on this computer.

## Done (commits on feature/4.0-training)
- c2f9d1e, 9b797e0, 5070dfe: map generator, painter, worker, ways, slips (first round).
- 99830d6: the classroom from Blender, pictures in public/assets/story/room, script tools/blender/build_classroom.py.
- 1636c7c: second round of the maps. Four to six ground plans per landscape, one river/coast/bank for all four sheets, old town and large shapes in the city. Crash of urteil7 gone. Slips of the next game and the own school always hang.
- 273f9a4: bridges cross their water, the pier no longer cuts rivers, pennants hang at their own school, cranes and sheds on an empty pier.
- 7e99c6c: harbour and lake names no longer on schools and brooks.
- 210e94d: dry remarks on the district in the room print as well.
- The classroom PAGE is not started. No page uses the maps or the room pictures yet.

## Points of the last judge (tmp/d2/urteil2, full text in tmp/d2/land/berichte.txt)
M = src/app/core/schoolworld/map, S = src/app/features/story/map

| Point | State | Where, next step |
|---|---|---|
| Crash urteil7/city | FIXED | M/wall-wide.ts, wall-city.ts: smaller old town after 8 and 15 attempts, a city without one after 24. 474 words (1896 sheets) over several steps of this work: nothing thrown; with the final code 97 words (388 sheets), urteil7 and the six words of the judge included. There is still a throw at the very end of both loops (240 attempts wide, 80 grounds x 3 district). |
| Slip of next game / "Ihr seid hier" missing | FIXED | S/slips.ts, FIRST: beside the school, over the printed name it repeats, further off, at last over other print. 0 missing in the last 360 sheets, room and phone; the spec demands 0. `over: true` on a slip means: its thread runs above something, draw it on top. |
| Phone: opponent and own school not labelled | FIXED | same. Looked at q9/district and kaffee/district. |
| Phone: thread crosses canal, lands at the wrong place | PARTLY | q9/district: slip Gleisdreieck hangs across the canal, its thread runs over its own pennant. Next: in FIRST weigh "over other print, close" against "far away"; maybe let slips cover the own pennant on the phone. |
| Phone: cut names and title at the edge | OPEN | M/wall-phone.ts phoneView moves the window only as far as it can. Next: do not print phone names that the first view cuts, or print the name again at run time. |
| Pennants far from their school | FIXED, rare rest | M/wall-district.ts hangsBy, wall-wide.ts pennantFor: at most half a width away, nearer to the own school than to any other. c1 to c30, district: 11 of 240 further away, 2 of 240 nearer to another school; on the wide sheets none of 720. Rule in the spec (5 %, 2 %). |
| Bridges along the water | MOSTLY FIXED | M/net.ts alongWater. nebel/district and 12/district are right. Rest: words that need more than 18 attempts may lean (c6, c10, c20, c30 district). Wide sheets and RAIL bridges are not checked at all: M/wall-roads.ts weave, rails, and wall-district.ts layRail. Next: same test there. |
| Waters that end cut off | FIXED for the cause found | M/lands.ts mole(): the pier of the school lay across the river. 12/district has one whole river now. In urteil18/district the river only runs below the title plate. Springs of side rivers on the country sheet still start in the open. |
| X of lanes, rail and road bridge on top of each other, dead ends | OPEN | M/wall-district.ts layRail: make crossings with s.over (street bridges) dear; gatesFor/solitaires: drop lanes that cross or end nowhere. |
| Empty sand in harbour plans | FIXED | M/wall-district.ts quayside. Large bare areas around some schools (Saurer Hang, Kohlacker) are OPEN: infill/leftovers in M/wall-life.ts. |
| No dry remarks at home | FIXED | spotsForRemarks, five large kinds. |
| Same title, same three schools everywhere | OPEN, needs a decision | Comes from the story (HOME_DISTRICT, WRITTEN_SCHOOLS). Next: two or three variants of the buildings pier/craft/trade per landscape in S/signs-places.ts. New: on kaffee/district the school Leuchtturmweg shows the same house as Fischmarkt (both trade schools). |
| Own rule check red (38 of 575) | FIXED | rounding in marginBox, names kept off schools and brooks. Last run: 0 faults on 360 sheets. |
| Time | OPEN | 3 processes at once: median 0.49 s, p95 2.6 s, maximum 7.6 s per sheet (the judge, 8 processes: 0.52 / 1.9 / 6.5). The stricter bridge and pennant rules cost attempts. kaffee alone in Chrome: district 3.3 s, city 3.5 s. The page needs a good waiting state; layout of the other sheets in the background. Worst kinds: see tmp/d2/map/found.py and wwhy.py (why attempts fail). |
| wall.spec.ts could not run | FIXED | see "How to check". |
Also open: the river has no name on 7 of 96 sheets (before 15 of 96). City kaffee: the name Planquadrat lies on the border of the own district.

Never checked by anyone: Firefox, Safari, a real phone, high contrast, keyboard and screen reader on the map, the new maps inside the real room picture, `ng build` with the map worker.

## Fresh pictures of one word (kaffee), all looked at
tmp/d2/land/bilder/
- kaffee-district-spring-room-de.png: walled ring town on the Flachwasser. Dense, harbour pier filled.
- kaffee-city-spring-room-de.png: Brackwick, own district red, old town Planquadrat. Roads still a little angular.
- kaffee-region-spring-room-de.png: Westmarsch, mountains in the south.
- kaffee-country-spring-room-de.png: Hinterwieden, sea in the north, abroad in the south.
- demo-kaffee-district-room.png, demo-kaffee-country-room.png, demo-kaffee-district-phone.png, demo-q9-district-phone.png: a full week pinned on it, plainly drawn.
- start-*.png one folder up: the present start page, two languages and sizes, and the page after "Aussteigen".

## The present start page
/modes/story works (`node tmp/d2/land/start.mjs 4366`, EXIT 0): German and English, 1366x768 and 390x844, no error, nothing wider than the window, a story starts and is still there after a reload. Keep it reachable until the classroom is finished.

## How to build the page next
Read in this order:
1. tmp/d/EINBAU.md, part "Hauptbildschirm": the building blocks (app-story-ways, -scene, -cards, -match, -report, -cup, -team, -schools, -chronicle, -ending, -begin). StoryPage only decides what is shown. Keep the inputs kicked, standing, again and the output giveAway of app-story-match; e2e/story.spec.ts checks story-left, story-play, story-forfeit. The functions districtSheet/wideSheet named there are the OLD maps: use the new ones below.
2. tmp/d/konzepte/klassenzimmer: IDEE.md, haupt.png, nah.png, handy.png are the yardstick the owner chose. page.css, room.html, near.html, phone.html, place.mjs show how the pictures were put together.
3. tmp/d2/land/berichte.txt, report 0 (room) and 1 (map): all interfaces and the order of the layers.
4. tmp/d2/room/test.mjs: a working example of the whole room with map, light, club colour and things.

Room pictures: public/assets/story/room, 56 webp and room.json (corners of map, board, calendar, notice board, book, photos; light and tone curves per season). Formats wide 2560x1440, flat 1940x950, upright 1266x1800; spring, summer, autumn, winter, night. Test pictures: tmp/d2/room/probe.

Maps: S/wall-prints.ts, `WallPrints.print({ word, sheet, season, mode, lang, term, wide })` gives `{ pins, image, took }`. Then waysFrom (M/ways.ts), lensOf, pinSlips, plaqueSpot, phoneView, paperBox (S/slips.ts). Set `close: true` on the slips of the next game and the own school, and put them first.

Steps, each one a commit:
1. ngsw-config.json: take /assets/story/room/** out of the prefetch and into the group "rooms" (shared file, lane B, one line).
2. New component in features/story: room and map, no people, one season, wide. Compare with haupt.png. Then `ng build`, because of the worker.
3. Ways, pennants, slips, tracing paper, tap on a stop; the blackboard writes opponent, time, place, weather; the armband takes you there. Book = team, calendar = year, notice board = events.
4. Going near (mode near), and the four maps that roll up and down (roll.webp).
5. Phone upright and sideways, seasons, night, club colour. Keyboard, screen reader list, high contrast, large text.
6. The two men (only in wide, light in room.json). tmp/d2/room/konzept/men.mjs is built against an old figure-shape.ts (c8056df); render them with the present figures instead.
7. Switch StoryPage over, run e2e/story.spec.ts, keep the old list as a fallback. Then a judge that compares with the concept.

## How to check
- Types: `npx tsc --noEmit -p tsconfig.app.json`
- Spec: `bash tmp/d2/land/spec.sh 9` (about 2 minutes, log tmp/d2/land/spec9.txt). It uses tmp/d2/land/tsconfig.spec.json, which takes only the map specs, so that broken spec files of other lanes do not stop it. At 14:53 the normal command failed on src/app/keeper-duel.spec.ts:217 (TS2345, lane E); not tried again since.
- Many words: `bash tmp/d2/land/run.sh <prefix> <words per process>` (3 processes; 30 each takes about 100 s). Thrown, faults, missing slips, times.
- Bridges and pennants: `node tmp/d2/land/bridges.mjs c 1 10`. River names: `node tmp/d2/land/river.mjs c 1 8`.
- Pictures: `LANES=3 node tmp/d2/map/shot.mjs <folder> .5 word/district word/city/winter/near/en`, with slips `node tmp/d2/land/demo.mjs <folder> .64 word/district word/district/phone`.
