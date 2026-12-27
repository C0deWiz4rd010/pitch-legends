import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["  /** After a save, the woodwork or a block: how long", `  /** Five a side: goals are small, somebody is always near and the whole pitch is within range, so a shot has to wait for a better chance. Added to the value it needs, with the ball at his feet and first time. */
  cage: { waits: 0.06, waitsFirstTime: 0, solo: 0 },
  /** After a save, the woodwork or a block: how long`]]);
edit('src/app/core/football/ai/carrier.ts', [["+ style.shotBias + distanceCost;", "+ style.shotBias + distanceCost + (PITCH.id === 'small' ? T.cage.waits : 0);"],
["import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, distance, len2 } from '../match-types';", "import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, PITCH, distance, len2 } from '../match-types';"],
["    if (gap < 4 || gap > far) continue;", "    if (gap < 4 * scale || gap > far) continue;"],
["  const here = expectedThreat(actor.x, actor.y, direction);\n  const ownDepth = direction > 0 ? actor.x : FIELD_LENGTH - actor.x;\n", "  const here = expectedThreat(actor.x, actor.y, direction);\n  const ownDepth = direction > 0 ? actor.x : FIELD_LENGTH - actor.x, scale = FIELD_LENGTH / 105;\n"],
["if (!through && !long && forward > 2 && gap < 22 && goalDistance", "if (!through && !long && forward > 2 * scale && gap < 22 * scale && goalDistance"],
["(forward > 16 && len2(target.vx, target.vy) > 4) || (intoRun > 0 && forward > 8 &&", "(forward > 16 * scale && len2(target.vx, target.vy) > 4) || (intoRun > 0 && forward > 8 * scale &&"],
["    const shotRange = 39 * FIELD_LENGTH / 105;", "    const shotRange = 39 * FIELD_LENGTH / 105, scale = FIELD_LENGTH / 105;"]]);
edit('src/app/core/football/ai/attack.ts', [[`  const spaceX = actor.x + direction * 10, spaceY = actor.y;`, `  // The room it needs shrinks with the pitch.
  const scale = FIELD_LENGTH / 105, spaceX = actor.x + direction * 10 * scale, spaceY = actor.y;`],
["distance(other, { x: spaceX, y: spaceY }) < 5) return false;", "distance(other, { x: spaceX, y: spaceY }) < 5 * scale) return false;"],
["&& distance(actor, receiver) < 22;", "&& distance(actor, receiver) < 22 * scale;"]]);
edit('src/app/core/football/actions/aerial.ts', [["queued.expiresTick < m.tick : m.config.smallSided || (!served && !follows)) continue;", "queued.expiresTick < m.tick : !served && !follows) continue;"],
["if (goalDistance > (human ? 34 : 24) ||", "if (goalDistance > (human ? 34 : 24 * FIELD_LENGTH / 105) ||"],
["< T.ai.firstTimeValue) return false;", "< T.ai.firstTimeValue + (m.config.smallSided ? T.cage.waitsFirstTime : 0)) return false;"]]);
