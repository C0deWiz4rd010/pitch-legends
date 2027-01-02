# A2, the library, round 1

tmp/a1 is the reference of the six and stays untouched.

## How to work here
- One part quickly: `bash tmp/a2/p.sh near crop,afro`, then `bash tmp/a2/v.sh skip_hair` (HAIR=, HEAD= choose). Pictures in work/, `OUT` decides. Patches in comic/patch-* lie over the built files; move them to patches/ after a full build.
- Everything: `node tools/blender/build-figures.mjs tmp/a2/built` (nine Blender runs and packing). The viewer and the tests read tmp/a2/built.
- Sheets: `node tmp/a2/pilot.mjs <name>`; types: `bash tmp/a2/types.sh`; tests: `npx vitest run --config tmp/a2/vitest.config.mjs`, results in logs/casting.txt and logs/figures.txt.

## Where things are
- tools/blender: figure_style.py (style), figure_hair.py (hair, beards, headwear), figure_faces.json (13 heads), build-figures.mjs (one command).
- rt/: looks.ts (eyes, brows, mouth of every head), head-fit.ts (beards to other heads, hair under bands, flat ears, bending), casting.ts (player to man, tables of bodies and ages, dealing of new looks), head-spots.ts (forehead, mouth, ears in the axes of the head joint).

## Done (2027-01-02)
- Library committed in c5ab541 (tools/blender/figure_style.py, figure_hair.py, figure_faces.json, build-figures.mjs), built into tmp/a2/built: 9 files, 4.93 MB.
- 13 heads, 27 hair shapes plus bald (catalogue 0 to 28), beards 0 to 5, all gear, referee, coach, bib. Casting, bodies, ages and head spots drafted in rt/. All sheets are in sheets/.
- Last change after the build, runtime only: under a long nose the moustache no longer runs out to the tip (underNose in rt/figure-shape.ts); wider lip overlap at the medium level (0.0064).

## Measured
- logs/vitest.txt: 10 of 10 pass. 33 bones, 16 posed joints unmoved; triangles at most 28,976 / 10,444 / 3,658 (limits 29,000 / 10,500 / 3,800); stretch at most 3.75 / 4.33 / 4.57 (limit 4.6).
- 200 new squads of 20: least difference 4.00 (limit 4). Stored squads: 269 of 38,000 pairs (0.71 %) under 4, 13 really alike, because stored looks stay.
- `bash tmp/a2/tests.sh` (about 17 minutes, all heads at both bending limits and the six men): holes 1 of 256 runs (hawk+ calm medium, 39 and 76 px of background between nose and moustache), mouth 1 of 256 runs (joker- effort medium, tongue tip apart at the edge of the picture at -54 degrees).

## Open
- Grey at 40 on light hair is patchy (ages.png, first man): needs a softer paint or finer hair at the temples.
- Nothing ran in the game itself; frame time and memory of 22 such figures are not measured.
- Stored look-alikes: the lead decides whether the face alone may move for them.
- Next: the port into src, list in the report of this step.

# Round 2 (2027-01-02): the review worked off
- Library committed with tmp/a2/commit2.txt (three files in tools/blender); built files in tmp/a2/built, 5.00 MB. Round 1 files in tmp/a2/r1, first near files of round 2 in tmp/a2/r2-first, old patches in tmp/a2/patches.
- rt/ new: head-fit.ts has the tape measure (Girth), pressWarp, bandWarp, sideburnWarp; figure-shape.ts has calmPlanes, soothed (beards without creases), longSleeve, tuckedArm, snoodWarp (neck warmer let out to the man's neck, collar left away under it); face-paint.ts paints buzz, fades, stubble, sideburn, grey (temples and sides first, front only from 0.72 on); casting.ts has the age gates, one loud feature, gear limits, moods, 8 stances, dealIdentity, recastSquad. stance.ts holds the stances.
- Edit scripts edit-r*.py are applied, do not run them again.
- Parts that exist no longer as a mesh: buzz, boot-two-tone (painted). New: trousers, trainers, collar-polo.
- Open: AS_MEN (men's shapes for stored twin braids, double buns, ponytails) is for the lead or the owner to decide; kinesio tape may have the colour of the kit; the hair style `band` is coarse on top; frame time, memory and the game itself not checked.

- Library commit: cce92ee. Tests after the last change: logs/vitest.txt 10 of 10. Holes and mouths (tests.sh) ran before the last changes to neck warmer, grey, sideburn and goatee paint, which touch neither face nor mouth mesh: 3 of 256 outline runs (hawk+ calm, newcomer+ sly, model+ sly, all medium: a slit of background between moustache and nose, not a hole in the skin) and 4 of 256 mouth runs (joker- effort near and medium: mouth cut by the edge of the test picture; newcomer- sly near and horse- joy medium: 4 and 5 px at a head of 1,000 px).
- Sheets all drawn again with the final state; sheet names in all.sh.
