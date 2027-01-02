# The title men and the figures of the game

**Nothing has to be switched.** The painted men were rendered from the accepted pilot men, and exactly these men are in the game now
(`MEN` in `src/app/features/match/footballer/men.ts`). Side by side: `tmp/a3/title/painted-beside-game.jpg` (left of each pair the
painted picture without its dye, right the figure of the game). Head, hair, skin, beard and build are the same.

Why living men are not switched on, although it would work:
- The painted men wear the whole kit of the club (pattern, shorts, keeper's kit) and change it at once while a club is founded.
  `livingMen(ids, shirt)` only hears the colour of the shirt, and only once.
- Five men with three faces each are fifteen figures: about 0.3 s of work on this computer in the middle level, 0.8 s in the near one, on the first screen of the game.
- The frame rate on a real graphics card was never measured here; only the software renderer may run.

If it is wanted one day:
1. Copy `tmp/a3/title/title-men.living.ts` over `src/app/features/start/title-men.ts` and export `interface Mood` in `men.ts`. It casts the written men themselves and
   answers with an empty list (so the painted ones stay) on phones and in software rendering.
2. Hand it `kit` and `keeperKit` of the gate instead of `shirt`, and wake the stage again when the club's kit changes.
3. Build the armband as today (the men are built without one), then compare with `tmp/b2/title/painted-or-today.png`.

New stills are only needed when one of the five in `men.ts` changes: `tmp/b2/title/men/shoot.mjs`, then `tools/menu-kit/pack-title.mjs`.
Point `shoot.ts` at `src/app/features/match/footballer/` instead of `tmp/b1/title/men/rt/` first.
