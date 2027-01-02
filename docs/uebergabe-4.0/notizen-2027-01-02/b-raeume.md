# Rooms of the career pages (lane B, M3)

STATE 02.01., evening: all rooms are finished: pegs, tactics, cafe, shed (1e64fae) and desk, booth, workshop, fence, trophies, trophies-far, cage, pitch, pitch-evening, tailor, boots, boiler, plus the cardboard ground `workshop-model-1` to `-5`. Nothing is left of the plan below except `pegs` with other light for the match report. Raw files are deleted, the developed PNGs are in tmp/b3/rooms/final and can be packed again.

Script: `tools/blender/build_menu_places.py` (first four rooms at the end, `# ---- the rooms of the career pages`) and `tools/blender/menu_rooms.py` (the other twelve; the first script runs it, call only the first). Packer: `tools/menu-kit/pack-rooms.mjs`. Part: `src/app/shared/kit/room.ts` and `room.scss`.
My helpers: `tmp/b3/rooms/` (r.sh render, look.mjs room as the game lays it, measure.mjs contrast of a zone, game.mjs the `/kit` page in every room in a real build).

## For page builders: how a room works
`<app-room place="pegs|tactics|cafe|shed|desk|booth|workshop|fence|trophies|trophies-far|cage|pitch|pitch-evening|tailor|boots|boiler">`. Nothing else to do:
- The wall stands still behind the page. PC picture 1660x1080, phone sideways `-flat` 1688x780, phone upright `-upright` 900x1950; `app-room` picks. The club colour lies in the `-club` masks, `[club]="false"` leaves it away.
- **The foot** (`-foot`, 1660x200, cut out) is the furniture at the END of the page: bench, chalk tray, breakfast table, shed floor. It scrolls with the page. `app-room` keeps its height free itself (12 % of the width, at least 104 px), so no writing ever runs across it; do not add your own bottom padding for it. A short page has it at the lower edge of the window. `[foot]="false"` for a page that needs every pixel (then the joke is gone, too).
- On phones the foot shows its right end, where the joke sits.
- `fence` is the only bright room: `app-room` sets `kit-bright` there by itself, writing is dark. All others are never cream: writing on them is chalk white (`--on-wall`). `--on-wall-dim` is a little lighter in these rooms than on the plain wall. Gold writing (`app-money`) directly on the wall reaches only about 3.8 to 1 in the two lamp pools (top 35 % of the wall, x 5 to 55 % on the PC) and in the cafe's sun patch: there it goes on a sheet.
- Offline without a picture there is the painted wall, as before.

### Calm zones (share of the picture; x from the left, y from the top; in the PC picture 1 % = 16.6 px across, 10.8 px down)
| Room | PC | sideways | upright | what is outside |
|---|---|---|---|---|
| pegs | x 0 to 78 %, y 7 to 100 % | x 0 to 84 %, y 18 to 100 % | all from y 6 % | rail with brass hooks along the top (62 px on the PC, 48 css px sideways, 42 upright): a row of page things can hang from it; right column: boots, club towel (to y 50 %), net with balls (to y 70 %) |
| tactics | x 3.5 to 92 %, y 5.5 to 100 % | x 4 to 91 %, y 9 to 100 % | x 5 to 95 %, y 3 to 100 % | board frame at all sides (top edge 50 px PC, 27 css px sideways, 18 upright), six magnets at the right edge (to y 33 %). Last week's wiped arrows are in the zone on purpose, they count in the measurement |
| cafe | x 0 to 88 %, y 0 to 100 % | x 0 to 87 % | all | cup (to y 19 %), keys (to y 39 %) in the right column. The sun patch of the window lies on the left (x 0 to 45 %, y 0 to 66 %), it is measured |
| shed | x 0 to 87 %, y 8.5 to 100 % | x 0 to 90 %, y 14 to 100 % | all from y 4 % | washing line with a few empty pegs along the top: seven bibs of the page can hang on a line of their own just below; right column: sock, shelf with cones, bibs, bottles (to y 68 %) |
| desk | x 4.5 to 86 %, y 7 to 100 % | same, y 10 to 100 % | x 6 to 94 %, y 3.5 to 100 % | edge of the table at all sides; right column: cup (to y 19 %), pencils (to y 35 %), stamp, paper clips (to y 60 %); sideways only the pencils, upright nothing |
| booth | x 0 to 79 %, y 6.5 to 100 % | x 0 to 80 %, y 10 to 100 % | all from y 4.5 % | awning in club colour along the top; right column: hatch (to y 43 %), roll of tickets (to y 75 %) |
| workshop | x 0 to 84 %, y 7.5 to 100 % | x 0 to 84 %, y 11.5 to 100 % | all from y 5 % | jars under a shelf along the top; right column: saw, hammer, spanner, empty outline (to y 84 %) |
| fence (dark writing) | x 0 to 82 %, all of it | x 0 to 82 % | all from y 5.5 % | twig at the top right, fence post from x 86 % |
| trophies | x 0 to 78 %, y 5.5 to 100 % | x 0 to 82 %, y 8.5 to 100 % | all from y 3.5 % | picture rail along the top; right column: glass case (to y 85 %) |
| trophies-far | x 0 to 82 %, y 5.5 to 100 % | x 0 to 84 %, y 8.5 to 100 % | all from y 3.5 % | picture rail; right column: portrait (to y 33 %), pale spot (to y 54 %), team picture (to y 79 %) |
| cage | x 2 to 85 %, y 4 to 100 % | x 2 to 86 %, y 6.5 to 100 % | x 3 to 92 %, y 2.5 to 100 % | posts and bar of the cage; right column: boots (to y 30 %), lamp, mesh, sign. Lit windows are in the zone, they are measured |
| pitch, pitch-evening | x 0 to 92 %, all of it | x 0 to 92 % | x 0 to 95 % | touchline and cones on the right |
| tailor | x 0 to 82 %, y 8.5 to 100 % | x 0 to 83 %, y 14 to 100 % | all from y 5.5 % | measuring tape along the top; right column: shirt (to y 37 %), bolts of cloth (to y 86 %) |
| boots | x 0 to 82 %, y 8.5 to 100 % | x 0 to 84 %, y 15 to 100 % | all from y 5.5 % | laces along the top; right column: three shelves with boxes (to y 83 %) |
| boiler | x 0 to 84 %, y 8.5 to 100 % | x 0 to 86 %, y 14 to 100 % | all from y 5.5 % | two pipes along the top; right column: scarf, gauge, valve, fuse board |

What a page lays on a sheet, tape or card may lie anywhere, also over the things on the right. Only writing directly on the wall belongs in the zone. Measured there on the packed pictures, lightest spot of word size: chalk white at least 5.0, dim at least 4.5 to 1. Outside (line, hooks, frame, towel, cup) single words fell to between 1.4 and 4.3: keep a free right margin and begin below the line. The page scrolls and the wall does not, so what runs under the line for a moment is covered by the header of the shell, except in the window of `/kit`, which has none.
The jokes of the new rooms, each in the foot where phones see it: gnome asleep in the third drawer with his glasses on (desk), piggy bank with a plaster (booth), cork as a keeper in a cardboard goal (workshop), snail with a football for a house (fence), the smallest cup on the largest cushion behind a rope (trophies), mop with a medal (trophies-far), cat asleep on the crossbar (cage), mole as a linesman, and the chalk line makes a detour round his hill (pitch), hat block with a moustache (tailor), a box with air holes and two eyes (boots), mouse in a deckchair by the fire (boiler).

### The cardboard ground for /facilities
`assets/menu/rooms/workshop-model-<1..5>.webp` and `-club.webp`, 1400x920, cut out, one for each level of the stadium (the plan said four, the stadium has five; each step shows something new). It is a picture, not a place: lay the image, above it the club colour with the `-club` picture as mask (`mix-blend-mode: multiply; mask-mode: luminance`), as `.kit-room-foot` does. Give it an `alt` with the level. Dashed pencil lines show what can still be built. The gnome who sits in the stand is the one missing on the tool wall. Together 488 kB, one level with mask 60 to 146 kB: load only the level that is shown.

The jokes of the first four: duck with the club scarf (pegs), free-kick wall of five chalks (tactics), breakfast that smiles (cafe), hedgehog with a cone as a hat (shed).

## How to make a room
1. Write `def <room>(s)` and put it in the table in `furnish()`, its measures in `ROOMS` (metres per pixel, lower edge of the foot, eye height for the foot). `SHAPE` is '', 'flat', 'upright' or 'foot'; `X0, X1, Z0, Z1` is what the picture shows of the wall in metres.
2. `house(s, wall)` gives wall, light and the two lamps of the shell's strip (1660 px = the office right of the lockers, same metres, same lamps). A foot starts with `catcher(s)`: the wall becomes a shadow catcher, the picture is cut out, shadows fade before the upper edge. Things seen from above: `lay(s, x, z, make)`, table plane = wall plane (cafe).
   Ready: put, blob, towel, hooks, net_of_balls, duck, bottle, magnet, cone, hedgehog, sock, peg, check (gingham), coffee, rolls, fork, keys, boots_by_the_laces, frame_bar.
3. Draft: `bash tmp/b3/rooms/r.sh tmp/b3/rooms/<dir> <place>,<place> scale=.35 samples=24` (15 s each). Look: `node tmp/b3/rooms/look.mjs <dir> <png> <room,room> pc|flat|upright [club colour] [1 for text]`. Measure: `node tmp/b3/rooms/measure.mjs <png>@x0,y0,x1,y1` (Git Bash eats a colon there).
4. Final: same with `samples=80` and no scale. Pack: `node tools/menu-kit/pack-rooms.mjs <dir> <room>` writes to `public/assets/menu/rooms`. Name in `Place` and `LAYERS` (room.ts), then `/kit` shows it: add it to the list in `features/kit/kit.page.ts` and to `rooms` in pack-rooms.mjs.
5. Measure like this, all three must end with exit 0: `bash tmp/b3/rooms/peaks.sh public/assets/menu/rooms .webp` (lightest spot of word size in each calm zone; the zones are in zones.mjs, for peaks.sh and game.mjs), then a build `node tmp/b2/title/build.mjs development tmp/b3/rooms/dist` and `node tmp/b3/rooms/game.mjs tmp/b3/rooms/dist tmp/b3/rooms/g2 [room,room]` (every writing of the `/kit` page in four windows; both read zones.mjs). `zoom.mjs` shows a piece of a foot large, `contrast.mjs` high contrast.
6. A new room needs its calm width in `CALM` in the script: `quiet()` holds the lamp pools and sun patches there below the brightness where `--on-wall-dim` falls under 4.5 to 1. `CROWN` (metres from the top) leaves an awning, a pipe or a rail out of it. The bright room (fence) is not in `CALM`; there the darkest spot counts, also the joints between the stones.
7. Changed only the grading, the club share or the alpha? Same command with `reuse`, as long as `raw/` is there. Delete `raw/` when the pictures are accepted.
8. `tmp/b1/blender.lock` belongs to r.sh. If it is there and no Blender of `build_menu_places.py` runs, it is left over from a killed run: rmdir it.
9. Do not edit the script while a list of renders runs: every picture reads it anew.

Learned:
- Percentiles over the whole zone hide the lamp pool: the lightest percent looked fine (4.9) while a word in the middle of the pool had 3.8. Judge by word size (peak.mjs).
- Club cloth in a foot had a white rim because the mask ended before the soft edge; the mask now reaches to alpha .08.
- Flat metal seen from above mirrors the area light and burns out white: use a dull painted material (`key brass`, `key steel`).
- The bulb meshes of `gooseneck` shine with a fixed strength, whatever `power` says: `house` removes them, otherwise the top rows burn out (lightest percent .24 instead of .14).
- Lightness: median about .06, lightest percent below .145, then chalk white has 5 to 1 everywhere. The office itself (median .12) is too light for writing directly on it.
- Nothing bright in the calm zone, no row of brass at mid height: pages scroll, the wall does not.
- The header of the shell hides the lower 10 to 17 % of the wall picture, so nothing important stands there. That is why the foot is a picture of its own.
- `base=` and `view=` are only needed for the office (tmp/b1/r4/p.sh); everything else uses the committed tunnel script.

- `tone()` makes colours clearly stronger than their hex: choose them duller.
- Two boxes that meet in the same plane at a corner render black there: let the upright ones end where the level ones begin.
- Chain link: neighbouring wires in opposite phase, otherwise it is a row of chevrons.
- Joints between light stones were 2.4 to 1 under dark writing: `blocks(..., joint=.95, deep=-.0010)`.
- Grass costs as much as all other rooms together at the usual quality: the packer takes .58 for both pitches (563 and 383 kB instead of 1273 and 839).
- A name check over the script (used but not defined) takes a second; a removed helper cost one render.

## Render times
80 samples, 8 threads, CPU, while lane D2 was rendering too. Both passes (picture + club mask) plus about 20 s start and denoising each.
| | PC | sideways | upright | foot |
|---|---|---|---|---|
| pegs | 218 s | 129 s | 170 s | about 50 s |
| tactics | 181 s | 130 s | 151 s | about 50 s |
| cafe | 83 s | 54 s | 70 s | about 50 s |
| shed | 224 s | 129 s | 193 s | about 50 s |
All 16 together: 30 minutes. Developing again from the raw files (`reuse`): 5 to 10 s a picture. Draft (scale=.35 samples=24): 15 s each.

The other twelve and the five levels: 60 to 170 s a picture, 53 pictures in about two hours beside two other lanes.

## The plan they were built from (done)
| Room | Page | Picture | Calm zone | Joke, idea |
|---|---|---|---|---|
| desk | /office | from above like the cafe: `lay`, darker wood (`table_top` with another colour), blotter as calm middle, lamp cone from the upper left | middle and left, things on the right | pencil pot, mug from above, a pair of reading glasses on the gnome's nose; foot: three drawer fronts cut by the edge |
| booth | /finances | planks (`planks`), hatch with a roller blind on the right, counter as foot | left 80 % | receipts on a spike in the foot, a piggy bank with a plaster |
| workshop | /facilities | pegboard wall with tools on the right (outline where one is missing), bench as foot. The cardboard ground is a layer of its own: place `workshop-model` with `level=0..3`, film_transparent like `goalwall`, seen from above at an angle | left 80 % | a garden gnome as spectator in the cardboard stand |
| fence | /academy | daylight, bright wall: needs `bright`, so the numbers turn round: dark writing, darkest percent counts | wall above the fence | a ball stuck in the fence; foot: grass edge (`fringe`) with small boots |
| trophies, trophies-far | /season-review, /meta | dark corridor, glass cases on the right, second camera the far end with pale spots on the wall. Two rooms in `ROOMS`, one function | left 75 % | one case holds only a dust ring and a feather duster |
| cage | /quick | mesh of the cage only at the edges, evening sky dark | middle | a cat on the crossbar |
| pitch, pitch-evening | /tutorial, /free-training | turf from above (`turf`, a blade texture with little contrast), chalk line at the edge, two lights | all but the line | foot: a mole hill with a corner flag |
| tailor | /players | dark wood wall, rolls of cloth on the right (club mask), measuring tape along the top | left 80 % | dummy with a moustache |
| boots | /controls | shelf with shoe boxes on the right | left 80 % | one box with air holes and two eyes |
| boiler | /settings | pipes along the top and right, gauge, fuse board | left 80 % | a pipe with a knitted scarf, foot: a sleeping cat by the boiler |
Also wanted by the plan: `pegs` with other light for the match report, `goalwall` with another crop for /challenges (CSS).
