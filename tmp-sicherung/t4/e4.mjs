import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["strollPace: 2,\n    runPace: 5,\n", "strollPace: 3,\n    runPace: 5.5,\n"], ["waitDepth: 3.5,", "waitDepth: 2.5,"],
["    /** Whoever stays in the middle to see where it goes leaves", "    /** How often he stays in the middle at a penalty instead of choosing a side, in the match and in a shoot-out: rare enough for the corners, often enough that straight down the middle is no safe goal. */\n    penaltyStay: 0.33,\n    /** Whoever stays in the middle to see where it goes leaves"]]);
edit('src/app/core/football/ai/keeper.ts', [["    if (roll >= 0.2) side = roll < 0.6 ? -1 : 1;", "    if (roll >= T.keeper.penaltyStay) side = roll < (1 + T.keeper.penaltyStay) / 2 ? -1 : 1;"]]);
edit('src/app/core/football/shootout.ts', [[`  const roll = rng.next();
  return roll < 0.4 ? -1 : roll < 0.8 ? 1 : 0;
}`, `  const roll = rng.next(), side = (1 - T.keeper.penaltyStay) / 2;
  return roll < side ? -1 : roll < side * 2 ? 1 : 0;
}`], ["import { shootoutConversionChance } from './penalty';\n", "import { shootoutConversionChance } from './penalty';\nimport { MATCH_TUNING as T } from './tuning';\n"], ["/** What an AI keeper does: a guess between the corners and the middle. */","/** What an AI keeper does: a guess between the corners and the middle, as often as in the match. */"]]);
