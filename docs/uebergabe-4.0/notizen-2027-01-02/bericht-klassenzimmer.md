# klassenzimmer: reports of the run wf_dcdeabf4-9db, oldest first

## Report 0

CLASSROOM (room builder, lane D2): done and committed as 99830d6 on feature/4.0-training. Nothing pushed.

## Files
- Script: tools\blender\build_classroom.py. It takes its shapes, materials and tone curve from build_tunnel.py beside it.
- Pictures and JSON: public\assets\story\room\ (56 webp files + room.json, 39 kB).
- Test pictures: tmp\d2\room\probe\ (wide, flat and upright in every season, plus wide-states.png and wide-21x9.png).
- Test page, a working example of the whole assembly: tmp\d2\room\test.mjs
- Notes: tmp\d2\room\NOTES.md

Formats (size, always visible `core` as x,y,w,h):
- wide: 2560x1440, core 320,0,1920,1080
- flat (phone sideways): 1940x950, core 126,0,1688,780
- upright: 1266x1800, core 263,0,740,1688

Seasons: spring, summer, autumn, winter, and night (the evening before a big match).

## Sizes
- All webp together 3,094,994 bytes (limit 6 MB). Largest is wide-summer with 250,818 bytes (limit 450 kB).
- Loaded for one season in one format, from the file sizes: wide about 390 kB, phones about 200 kB.

| file | content |
|---|---|
| `<format>-<season>.webp` | room, transparent where the map hangs |
| `<format>-<season>-light.webp` | light on the map: window bars, branch shadow, curl, folds (half size) |
| `<format>-<season>-things.webp` | sheet with the changeable pieces |
| `<format>-club.webp`, `<format>-things-club.webp` | share of the school colour, as luminance (half size) |
| `men-shadow-left/right.webp` | contact shadows of the two men (wide only) |
| `roll.webp`, `chalk.webp`, `wear.webp` | map roll coming down, piece of chalk, worn folds for the map |

## room.json (all positions in pixels of the full picture)
- `formats.<f>`: size, core, camera (position, frustum as tangents), `light` [x0,y0,x1,y1], `quads`, `thingsClub`. Only wide also has `men`.
- `quads` (4 corners each, clockwise from top left): map, board, tray, notice, calendar, book, bookLabel, bookShield, bookPage, photo1-3, armband. Only wide also has desk and window.
- `seasons.<s>.formats.<f>`: `print` {saturate, curves[3][17]} and `things.<piece>` {in:[x,y,w,h] on the sheet, at:[x,y,w,h] in the picture}.
- `seasons.<s>.sun` and `seasons.<s>.men.left/right`: light for the men (probe = 9 spherical-harmonic coefficients, sunlit 0..1, lamps with position, target, colour, candela and angle).
- `single`: place of the men's shadows [x,y,w,h], size of roll and chalk. `behindMen`: pieces that belong behind the men.

Pieces: armband, bell, bell-left, bell-right, book-ajar, book-open, notches, notch-five, plant-seedling/well/grown/dry. Wide only: mark-1 to mark-5 (desk scratches of five school years). The base picture contains NO bell, plant or armband; the page always lays them in. The closed book is in the base picture.

## How the page puts it together (bottom to top)
1. Map, with matrix3d onto `quads.map`, `wear.webp` over it. SVG filter on the map, color-interpolation-filters="sRGB": feColorMatrix saturate = `print.saturate`, then feComponentTransfer type="table" with `print.curves` for R, G, B. Without this step the map looks cold and grey.
2. `-light` in the `light` rectangle, mix-blend-mode: multiply.
3. Room picture.
4. School colour: full area with background = club colour, multiply, mask = `-club.webp`, mask-mode: luminance.
5. Pieces from `behindMen`.
6. Per man: his shadow (multiply), then the man. Clip the right man at `men.right.front.y`. Render the men with the camera of the WHOLE picture, not the core, or the keeper's elbow is cut off at 21:9.
7. Remaining pieces, each followed by its `thingsClub` tint where it has one (the opened book).
8. Lettering and photos with matrix3d on the quads.

Scale: fit = min(vw/coreW, vh/coreH); scale = min(max(fit, vw/W, vh/H), fit*1.05). Without the max(), 27 px are missing at 3440x1440. Windows wider than about 21:9 are not covered: fill the sides or crop more.

## FOR THE COORDINATOR: service worker
ngsw-config.json prefetches `/assets/**`, so EVERY season and format would be loaded in advance. `/assets/story/room/**` must be excluded there and added to the lazy group "rooms". The file is not in my task, so I did not change it.

## Checks
- `bash tmp/d2/room/all.sh` (Blender Cycles, processor, 64 samples): 15 of 15 rooms "exit 0". Only flagged line, in every run: "WARNING CUEW initialization failed" (no graphics card library; rendering was on the processor).
- `build_classroom.py -- <raw> pack public/assets/story/room`: exit 0. It stops by itself above 450 kB per picture or 6 MB in all.
- Python syntax check of the script: exit 0. Search for machine paths and names in the script: no hits.
- `test.mjs` in headless Chrome with only the delivered files: all 15 rooms, 1920x1080, 844x390, 390x844 and 3440x1440 "fills the window".
- With earlier spring renders or drafts also 2560x1080, 1366x768, 1024x768, 768x1024, 667x375, 932x430, 360x640: all filled.
- After the renders I changed only one line of the script's header comment; the pictures were not re-rendered for it.

Measured:
- The split of the light into curves and layer misses the true tone curve by 6.8 to 7.0 of 255 on average (spring).
- Colours against haupt.png at 23 spots (wide spring): paper in shade at most 2 levels off, board 2, walls 13, desk 12.
- Larger differences: the armband is up to 30 levels darker. Some lit map spots differ by up to 33; I did not trace why (the light does not fall in exactly the same place as in the concept). In the test page the men's skin differs by up to 58 (right man) and 31 (keeper).

Only looked at: wide in all seasons, upright and flat (most seasons only as small overviews), crops at original size against haupt.png (spring), the opened book, tilted bell, all five scratches and the withered plant in red club colour, roll and chalk.

Not checked: Firefox and Safari, real phones, loading time and frame rate, high contrast and large text, contrast of lettering on the pictures, the map builder's new map sheets, handy.png side by side, seedling and half-open book in the final render.

## Weak points
- The test page is not the finished screen: lettering is placeholder, pennants, routes and photos are missing, and the men are lit only approximately.
- The men exist only in wide. On phones there is neither place, light nor shadow for them.
- The opened book covers the map's title plate in flat and reaches the keeper's glove in wide. If that disturbs, dim the map or use only the page area.
- Desk scratches are hard to see at night, and the notice board in upright is very small: not suited for information there.
- The night room has neutral decoration (no blossom, no snow) and serves all seasons.
- The dark notice board and calendar at night need light enough or dark enough writing; the page has to check that.

## For the page builder: footballer men
My test renderer uses figure-shape.ts from c8056df, because the newer version no longer exports `applyWarps`. tmp/b1/title/men-2251 therefore no longer builds against the current source. That affects only tests, not the delivered files.

## Cleared away
Only my own raw renders (.npy, .exr) in tmp/d2/room; all.sh makes them again in about 90 minutes. The concept folder and other lanes' files are unchanged.

## Report 1

MAP BUILDER D2: DONE. The generator now draws all four sheets (district, city, region, country) from the word alone, with no hand work.
Commits on feature/4.0-training, nothing pushed: c2f9d1e, 9b797e0, 5070dfe. None of my files is uncommitted.

## INTERFACES FOR THE PAGE BUILDER
Sheet units are 3000 x 2000 (WALL_W, WALL_H).

**1. Picture:** src/app/features/story/map/wall-prints.ts, injectable `WallPrints`
- `print({ word, sheet, season, mode, lang, term, wide }): Promise<{ pins, image, took }>`
- `sheet`: 'district' | 'city' | 'region' | 'country'. `mode`: 'room' | 'near' | 'phone'. `term` = year x 4 + season, and picks the remarks at the edge. `wide` = device pixels, rounded up to 1200, 1560, 1920, 2400, 3000 or 3600.
- `image` is an ImageBitmap or a canvas. It is shared from the cache, so never call `close()` on it.
- It falls back by itself: worker, then worker layout with sliced printing on the page, then everything on the page.

**2. Data:** `pins` holds
- `places[]`: id, kind, name, `call` (short name for the phone, schools only), box, pitch, pennant, color, reason, km, gate
- `names`, `net`, `kept`, `plaque`
- `phone: [x0, x1]`: what the phone shows first. Your own school and its pennant are always inside it.

**3. Ways:** src/app/core/schoolworld/map/ways.ts
- `waysFrom(pins, 'home', ids)` returns lines in sheet units. Shared streets run side by side where there is room.

**4. Slips:** src/app/features/story/map/slips.ts
- `lensOf([tl, tr, br, bl])` maps the sheet onto the hanging map, perspective included. `boxThrough(lens, box)` gives the picture box, `paperBox(place)` the tracing paper over an unknown school.
- `pinSlips({ pins, mode, lens, view, slips, ways, rope, pennants, kept })` returns one `{ x, y, away, thread }` per slip, or `null`.
- `null` means the place is out of view or there is no room: put that text in the page's list.
- The most important slip goes first. Draw the thread once `away` is more than about half the slip's height.
- On the phone use `place.call` and short words.

Pennants, ways, slips and tracing paper are not painted into the map. The demo pictures draw them plainly; their look is yours.

## CHECKS
| Command | Exit | Result |
|---|---|---|
| `bash tmp/d2/map/big.sh 8 100 1` (b1–b800, 4 sheets each) | 0 | 3200 sheets, 0 faults |
| `bash tmp/d2/map/big.sh 8 60 2001` (b2001–b2480) | 0 | 1920 sheets, 0 faults |
| `ng test` with wall.spec.ts and schoolworld-exact.spec.ts | 0 | 6 tests passed |
| `npx tsc --noEmit -p tsconfig.app.json` (before commit 5070dfe) | 0 | no errors |
| `node tmp/d2/map/live.mjs` (real Chrome) | 0 | times below |
| `node tmp/d2/map/missing.mjs 400`, then `node tmp/d2/map/missing.cjs` | 0 | 1 of 6258 phone slips without a place |

- **Rules checked:** nothing overlaps, no name is cut, every school is reachable and on the sheet, no way leaves the sheet, and slips are free in the room and on the phone.
- **Also in the spec:** contrast of names at least 4.5 in all four seasons, 20 terms without a repeated remark, and the same layout under disturbed maths (a1, a5, a9).
- **The normal spec run covers only 6 worlds.** Set `WALL_WORLDS` for more; the large runs use the same rule functions through my script.
- **Earlier red runs:** `ng test` failed several times on other lanes' compile errors (modelled-footballer.spec.ts, personal-rivals.ts). I did not touch those files; later runs were green.

**Two defects that only looking at the pictures showed, both fixed and now rules:**
- Ways ran out over the frame and came back further down, in 341 of 800 districts.
- District pennants hung on their own school, and the test had an exception for exactly that.

**Two rules I set myself, please know them:**
- If nothing else is free, a slip may cover a building without a pitch (kiosk, hall, landmark), never a school, pitch, name, pennant or way.
- On the phone only your own school and the nearest game must always find a place; the third and fourth slip may return `null`.

## SPEED (this PC, other lanes running)
| Case | Time |
|---|---|
| Room 1920x1280, worker | layout 0.31–0.51 s, print 0.42–0.57 s, total 0.8–1.1 s |
| Near 3600x2400, layout already known | 1.1–1.4 s |
| Phone 1560x1040, layout already known | 0.36–0.46 s |
| Longest page stop with the worker | 27 ms over 84 prints, 31 ms in the final run |
| No OffscreenCanvas | page stops 115–333 ms |
| No worker at all | page stops 314–610 ms |

- **Slowest districts:** in the last run alone over 400 worlds the layout had a median of 0.3 s and a maximum of 2.7 s. Those rare words miss the 2 second goal. This was before one last small road check.
- **Phone:** only an estimate, about 4–6 s in the background.
- **Memory (calculated, not measured):** 9.8 MB per room picture, about 30 MB while printing. Near: 34.6 MB, about 104 MB while printing. Cache up to about 48 MB.

## PICTURES: tmp\d2\map\final
- **blatt-alles.png**: contact sheet of all 29
- **blatt-bezirke.png**: a1 to a9, unselected
- **blatt-weit.png**: 3 cities, 2 regions, 2 countries, 2 in English
- **blatt-zeiten.png**: four seasons of a8
- **blatt-handy.png**: 3 phone prints
- **blatt-demo.png** and demo-a1-district-room.png: a full week pinned on the map
- **Near prints:** a4-district-spring-near-de.png, a2-region-spring-near-de.png

I improved over four rounds and compared with haupt.png by eye. My judgement: same print style and close in density. The hand-made one still has the better composition.

## WEAK
- Threads on the phone sometimes cross a pennant or building (a1, Fischmarkt).
- Some pennants hang nearer to a neighbour than to their own school. The crest must make clear whose it is.
- All districts share one set of building signs, and school names such as Werft Drei and Fischmarkt return in most worlds.
- Wide sheets still show some angular roads, and a few districts have thin areas (a4, bottom middle).
- Without any worker the layout is not sliced, hence the long stops.

## NOT CHECKED
- A real phone, Firefox and Safari.
- The production Angular build with this worker: no page uses the service yet, so please run `ng build` first after wiring it in.
- The map hanging in the real room picture. Slips were only tested with an assumed room perspective.
- Near prints of city and country, and English beyond two sheets.

Notes and tools: tmp\d2\map\NOTES.md

## Report 2

```json
{
 "ready": false,
 "beauty": 8,
 "variety": 6,
 "clarity": 6,
 "problems": [
  "VARIETY, blocker: within one kind of land there is one template. k3, Sommerregen and 77 are the same place with moved houses: same S-shaped river, tributary from the top in column D, title plate at E3/F3, compass on the lower bend. Cause, read in src/app/core/schoolworld/map/lands.ts, case 'river': the seven points have fixed x values (560, 1060, 1640, 2220, 2700), always run west to east and are only flipped; the tributary always joins at s.line[30]. I printed 3 worlds each of six more kinds (tmp/d2/urteil1/blatt-arten.png): mountain (peaks on top, lake in a lower corner), mills (one sea edge, two parallel canals, one cross canal) and border (river with a round pond, lake in an upper corner) repeat the same way; hilltown, mine and islands vary a little more. Wanted: 3 to 4 really different basic plans per kind (river north-south, one big loop, fork with an island, two arms, river only at the edge) and free x positions. Test: any two districts of one kind must differ clearly in the land/water grid, mirrored versions included.",
  "CLARITY, blocker: district and city contradict each other, so 'damit man sieht wo man ist' fails when rolling up. (a) The water changes its name: k3 Krumme becomes Grauach, 77 Schlickau becomes Grauach, zora Hechtsee becomes Osse. Measured over 66 words: of 55 worlds with water names on both sheets only 6 share one. (b) The bank changes: fuchs and k3 have the school north of the river in the district and south of it in the city, 77 the other way round; in Sommerregen the river runs west-east in the district and north-south in the city. Wanted: name, direction and own bank of the main water are decided once per world, and all sheets use them.",
  "CLARITY, blocker: the lime way to the next game often makes a big detour and then does not read as 'the way there'. Seen: zora district, Seefahrtschule Leuchtturmweg: the way runs around three sides of the block and ends behind the school, though it passes its front on the street at E2. fuchs district, Brunnenviertel: from D2 to the far left bridge and back, because no road bridge lies near. 77: the way to Schlotgrund in the west starts east and goes round half the map. Measured over 60 words, 3 ways each: longer than twice the straight distance for 83 of 180 in the district, 109 in the city, 95 in the region, 119 in the country; longer than three times for 39, 62, 53 and 68. For the very first game longer than twice in 30, 37, 30 and 42 of 60 worlds (measured from the middle of the own school to the edge of the target, so short ways look somewhat worse than they are). Wanted: the gate on the side the way arrives from, a second gate at the own school, one more bridge near the hub, and a limit of about 1.8 for the first game as a rule in the spec.",
  "CLARITY: ways begin and end on the street and never touch a school, so start and goal stay unclear. lampe district: the lime way to Technikum Brunnenviertel ends on the street directly under the tracing paper of Neue Mole, above the technical school, and reads as the way to the unknown school. 77: all three ways start in the street at D4, clearly away from the own school. Wanted: a short last piece from the street to the school gate or edge of the pitch, at the start as well.",
  "PHONE, broken: the way to the next game runs straight across the small title plate in k3 (demo-k3-district-phone.png, 'OSTUFER' is painted over). Measured with the first visible game: 2 of 120 districts. In fuchs the red thread of Fischmarkt also cuts through the plate. The plate must keep clear of ways and threads, or move at run time.",
  "PHONE: the way to the next game leaves the first phone view and comes back in, so it looks torn into two pieces (fuchs: the lime way vanishes on the left and returns further down). Measured over 120 words with the nearest visible school: 18 districts, 14 cities, 7 regions, 7 countries. The view must be chosen so that own school, next game AND the way between them are inside.",
  "PHONE: threads are far too long and cross everything. k3: the thread of Setzerviertel runs over half the picture height across a way, the river and houses, and its slip lies next to Schlotgrund; the slip 'Endstation, Ihr seid hier' hangs in the river, far below the school. lampe: the lime slip Brunnenviertel hangs in the lake under the title plate. The builder reported crossing threads for one case only, I saw it in most of my district phone pictures. Wanted: a maximum thread length of about two slip heights, never across a way, plate, name or other slip; own school and next game always directly beside their school, otherwise use the list.",
  "CLARITY: quarter names do not stand where the school of that name stands. lampe: 'NEUE MOLE' is printed in the block above, while the school Neue Mole stands right above the name 'BRUNNENVIERTEL'; 'SEILERBAHN' stands in a wood below the street, its glass school in the block called Gleisdreieck. zora: 'FISCHMARKT' stands in the block of the Gewerbeschule Gleisdreieck. Wanted: the name of a school's quarter always in the same block as the school and nearer to it than to any other school.",
  "BROKEN: tracing paper cuts printed names. k3 district in the room: 'SEILERBAHN' loses its lower half under the paper of the unknown school; k3 country: 'Schlickfleet' is cut at the top. In k3 country the lime slip also covers the remark 'Wasser, sehr viel'. The size of paperBox must be part of the overlap rule for names, and slips must know the remarks.",
  "VARIETY: the same headline everywhere. All worlds are called 'Ostufer' in the district and 'Brackwick' in the city (120 of 120), and Handelsschule Fischmarkt, Berufskolleg Werft Drei and Kolleg Neue Mole are in every district (40 of 40). That is fixed by the story (HOME_DISTRICT and WRITTEN_SCHOOLS), not by the map builder, so do not rename them here. But then the map must set the worlds apart: on the title plate make the second line large and individual (for example 'Ostufer an der Krumme' instead of the same 'Bezirk am Fluss' three times), and give the three fixed schools a fitting place. Today Werft Drei and Neue Mole mostly stand far from any water, and the white ship school stands between houses.",
  "BEAUTY: the city is the weakest sheet and the one with the least variety. An even carpet of tiny houses, no recognisable centre, no large park or harbour, and thick angular roads that end dead in the middle of houses (fuchs city: near A2, E3 and C1; also lampe and zora). The six cities can hardly be told apart at first glance. Wanted: visible district borders or district tints, an old town with a ring or wall, a few large shapes such as harbour, park or works, curved roads, and roads that end at a school, a place or the edge of the sheet. The own district should stand out on it as a marked quarter.",
  "BEAUTY: rivers on the country sheet are straight, evenly wide bars that start from nothing with a rounded end (77 and zora country, k3 at the top, 'Ostschelfe'). Yardstick is the living coast of haupt.png. Wanted: source in the mountains or a lake, growing width, bends. In 77 country a road bridge also runs along the coast through the sea at Graufleet (A2).",
  "BEAUTY, small things: state names run over the red border into the foreign country (77: ALTSCHELFE, HOCHWICKE; fuchs: NIEDERFORST). Near prints have remarks on top of houses, hardly legible ('Schranke, launisch' in fuchs city F4, 'Maulwurf 1:0' in k3 region with a hut in the digits, 'bus any minute' in 77 country). Phone prints carry the large title plate and the small one at the same time, so both are seen when panning (zora country).",
  "HONEST SCOPE of this verdict. Commands: node tmp/d2/map/shot.mjs for 24 room prints (log without FAIL or PAGE lines, exit code not recorded because it ran in the background), 5 near prints EXIT 0, 4 phone prints EXIT 0, 18 further districts EXIT 0; node tmp/d2/map/demo.mjs, 15 pinned weeks without an error line (exit code not recorded) plus 3 more EXIT 0; own measuring scripts tmp/d2/urteil1/mess.cjs and mess2.cjs EXIT 0, kinds.cjs ran through a pipe. Only looked at: beauty, names, threads, roads; about 20 pictures in large size, the rest on contact sheets. Not checked: the unit tests, times, a real phone, Firefox and Safari, the map inside the real room picture, high contrast, large text. The pins in the demo pictures are the builder's plain drawing; I did not mark down their look, only their place. All my files are in tmp/d2/urteil1, nothing in src was changed."
 ],
 "keep": "The print style is right and comes close to haupt.png: paper, ink lines, colours, hatched water, folds, frame with letters and numbers, title plate with its dry joke, compass. The district is the best sheet, large, dense and detailed, also in the near print; here the owner would say 'schoen gross und detailliert und nicht so billig'. The nine kinds of land really are different places among each other (islands, walled hill town, mountains, mills, mine, border are recognisable at once); keep that and only add more basic plans within each kind. Also keep: the distinct school buildings (ship, circus tent, glass works, fire station, conservatory) with their own pitch colours, the stadium and the landmarks, the fish with the cap and the sea serpent with the scarf, the remarks at the edge, the seasons (autumn and winter are convincing), the country sheet with its coloured states, mountains and coast, the separate print for the phone with few large names, the short names on phone slips, ways running side by side on shared streets, and the speed: 0.25 to 0.6 s for the layout and 0.26 to 0.46 s for a room print in my run."
}
```

## Report 3

```json
{
 "ready": false,
 "beauty": 8,
 "variety": 8,
 "clarity": 6,
 "problems": [
  "CRASH: schoolWorld('urteil7') throws 'no city map for URTEIL7' on the city sheet after 10.5 s. That is 1 of 576 sheets (144 words, 4 levels; node tmp/d2/urteil2/count.mjs, 8 lanes, EXIT 0 with the throw caught; the first run without the catch had EXIT 1). A player with such a word gets no city map. wallMap needs a fallback that always delivers a sheet, for example relaxed rules or a simpler plan after n attempts.",
  "CLARITY, the main reason for no: the lime slip of the next game finds no place on 249 of 575 sheets in the home view (district 58, city 43, region 60, country 88 of about 144 each). 'Ihr seid hier' is missing on 123 of 575. On the phone 70 and 45 are missing. Measured with the spec's own slip sizes (next 246x58, home 150x50, phone 200x80 and 176x80) and its own room corners; I did not weigh other sizes in the count. My flat pictures with somewhat narrower slips still lose the next-game slip on 6 of 24 home sheets: kaffee/country, nebel/country, q9/region, Montag/city, 12/district, ida/country. See tmp/d2/urteil2/d-home/demo-12-district-home.png: only a green line runs to an unnamed school. CLOSE=0.6 or nothing is too hard. Reserve a free rectangle beside every school and the home school when the sheet is generated, or let these two slips replace the printed quarter name. They must never be missing.",
  "PHONE: on q9/district neither opponent nor own school is labelled; kaffee/district likewise, and there even the printed name of the opponent (Faehrhaus) is gone. nebel/district, Montag/country, 12/country, kaffee/region and kaffee/country lack the opponent slip. Who you play cannot be read on the map within two seconds. Pictures: tmp/d2/urteil2/d-phone.",
  "PHONE: a thread of the slip 'Neue Mole' crosses a canal and lands beside the wrong things (q9/district: 159 px away, hanging below the moat on the other bank). Names beside the edge are cut (ERTEL, HOF, AU, CHE), and half title blocks are cut on Montag/district, nebel/country and q9/region.",
  "PENNANTS hang away from their school and beside foreign buildings. kaffee/district: the own pennant hangs below the ring road over old town houses. nebel/district: below the next road; the orange one of Werft Drei hangs in an orchard. Montag/city: own and Kastanienallee pennants hang side by side on the border, so nobody can tell which belongs to which. In the concept each pennant hangs at its own building. Limit the distance (edge to edge at most half a pennant width) and test that no other school or pennant is nearer.",
  "BROKEN DRAWING, bridges along the water: on nebel/district a red arch bridge runs lengthwise down the Schlickau for about 250 of 1280 px, between two proper bridges, from near one bank to the other (crop tmp/d2/urteil2/k1.png). Shorter cases of the same fault: 12/district (k2.png, bridge along the side channel), Montag/district C2, ida/district E2, and several in blatt-more.png (urteil0, urteil13, urteil18). Forbid bridges whose length is clearly more than the water width across them, and demand a crossing angle above about 50 degrees.",
  "BROKEN DRAWING, waters that end cut off: on 12/district the Brake, as wide as a harbour, ends in a straight edge in row 2 and starts again as a spike in row 3; a second thin channel runs beside it. The city sheet of the same word shows one continuous river. urteil18/district has the same cut river. It reads as an error, not as dikes. Either join them or draw a visible weir, lock or dam.",
  "Lanes cross as a loose X and end in the open at C2 on ida/district (k3.png). Rail bridge and road bridge lie on top of each other on the Krumme (ida/district B/C1) and on the Brake (12/city C3). Dead-end stubs that lead to nothing appear on most districts.",
  "Empty sand in harbour plans: a large blank rectangle stands in the water on kaffee/district E/F2, urteil1, urteil4 and urteil12. The old concept filled such places with cranes, containers, warehouses, a shipyard. There are also large bare areas around schools (Weites Feld on 12/district, Kohlacker on q9/district, Saurer Hang on kaffee/district). The concept is denser and more dramatic there; this is why beauty is 8 and not 9.",
  "The home district print has almost no dry remarks: on the six districts of my words in 'room' mode none is printed, while the concept shows 'hier zieht's' and 'traegt Schal' at home already. They appear only in the near view.",
  "VARIETY is clearly better and passes, but just so. Ground plans differ really (ring wall, river island, square moat, grid at a mine, harbour bay, mountain pass, lagoon, border). What still makes sheets look related: the title is always OSTUFER / BRACKWICK, and Handelsschule Fischmarkt, Berufskolleg Werft Drei and Kolleg Neue Mole stand in 144 of 144 districts with the same three buildings, also in mine and mountain country far from any sea. Probably fixed by the story, I did not check that. If so, give these three at least building variants per landscape. The 'stone block' landmarks (stadium, park oval, town hall, market) are also the same drawing everywhere.",
  "The project's own rule check finds faults on 38 of 575 sheets: 35 times 'remark ... is not free' (also on kaffee, q9, Montag and ida districts), 'name Kistenkai under the paper' on urteil85/city and urteil101/city, 'name Krummer See on a stream' on urteil121/region. Under the builder's own rules this is a red test.",
  "TIME: median 518 ms, p95 1904 ms, maximum 6483 ms per sheet, measured with 8 processes at once, so alone it is faster. In Chrome with 6 pages side by side kaffee took 3.4 to 4.0 s on each level. Needs at least a good waiting state.",
  "NOT CHECKED: wall.spec.ts could not run. NODE_OPTIONS=--no-experimental-webstorage npx ng test --watch=false --include src/app/core/schoolworld/map/wall.spec.ts gave EXIT 1 three times because the build failed in other lanes' files (TS2345 in src/app/keeper-duel.spec.ts:217, later also TS2304 Cannot find name 'HEADBAND'). In it the limit first/sheets < 0.12 would presumably fail with the numbers above. Also not checked: same map in Firefox or Safari, English text, other seasons, high contrast, keyboard or screen reader, and the map inside the real rendered room with light and figures (my home view is the flat sheet at 1192 px with plain slips and pennants of my own).",
  "The whole state judged here (files of 14:28) is uncommitted: 20 changed or new files in core/schoolworld/map and features/story/map. tsc --noEmit -p tsconfig.app.json was EXIT 0 at 14:36."
 ],
 "keep": "The print itself: line, paper, folds, frame with grid letters, title block with dry second lines ('Norden ist oben, meistens', 'Vermessen bei Regen'), water contour lines, little trains, smoke and ships. At full size it holds up against haupt.png and nah.png and is not cheap. Keep the ground plans (walled ring, island in the river, square moat, mine grid, mountain pass, lagoon, border), the city sheet with its dense houses, old town ring and red home district, the country sheets with sea, mountains, coloured provinces and 'Ausland', and that river and coast carry the same name and direction through all four levels. Ways follow the streets, start and end at the pitch and are readable in all views; phoneView showed own school, goal and way whole in all 24 phone pictures. Region and country names are easy to read at home size. Fix only bridges, cut waters, guaranteed slips, pennant distance and the crash; do not redraw the style. Evidence: tmp/d2/urteil2 (room, d-home, d-near, d-phone, more, blatt-*.png, k1-k3.png, count.mjs, sum.cjs, NOTES.md)."
}
```
