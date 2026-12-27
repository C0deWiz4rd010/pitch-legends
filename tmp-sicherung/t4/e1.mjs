import { edit } from './ed.mjs';
edit('src/app/core/football/keeper-ai.ts', [[`/** Angle play between the posts, or sweeping a loose ball close to goal. */
export function keeperPositionIntent(keeper: ArcadeActor, ball: ArcadeBall, ballOwned: boolean, direction: 1 | -1, oneOnOne = false, wet = false): KeeperIntent {`,
`/**
 * How far he comes out to a man who is through (m). Whoever runs at goal or is near is met far out, the ball will be there in a moment. A man who
 * stands or strolls further away can shoot at any time: against him he stays where he sees the ball long enough. \`closing\` is the pace of the
 * carrier towards goal (m/s).
 */
export function oneOnOneDepth(ballDepth: number, closing: number): number {
  const k = T.keeper, away = ballDepth / (FIELD_LENGTH / 105), full = clamp(ballDepth * k.oneOnOneDepth, 2.5, 9);
  const near = clamp((k.waitFrom - away) / (k.waitFrom - k.meetFrom), 0, 1), running = clamp((closing - k.strollPace) / (k.runPace - k.strollPace), 0, 1);
  return full + (Math.min(full, k.waitDepth) - full) * (1 - near) * (1 - running);
}

/** Angle play between the posts, or sweeping a loose ball close to goal. \`closing\`: the pace towards goal of a carrier he is alone against. */
export function keeperPositionIntent(keeper: ArcadeActor, ball: ArcadeBall, ballOwned: boolean, direction: 1 | -1, oneOnOne = false, wet = false, closing = Infinity): KeeperIntent {`],
["clamp(ballDepth * T.keeper.oneOnOneDepth, 2.5, 9)", "oneOnOneDepth(ballDepth, closing)"]]);
edit('src/app/core/football/ai/keeper.ts', [["keeperIsAlone(m, keeper, owner, direction), m.config.weather !== 'clear');", "keeperIsAlone(m, keeper, owner, direction), m.config.weather !== 'clear', owner ? -owner.vx * direction : 0);"]]);
edit('src/app/core/football/tuning.ts', [[`    oneOnOneDepth: 0.42,
`, `    oneOnOneDepth: 0.42,
    /**
     * That goes for a man within \`meetFrom\` (m) and for one who comes at goal with \`runPace\` (m/s). Against one who stands or strolls (\`strollPace\`)
     * from \`waitFrom\` on he only comes out so far (m), with a gradual change in between.
     */
    meetFrom: 14,
    waitFrom: 17,
    strollPace: 2,
    runPace: 5,
    waitDepth: 3.5,
`]]);
