import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["  narrow: { own: 0.72, block: 0.72, channel: 8, pass: 0.003, hold: 0.25, cross: 0 },\n", ""], ["  /**\n   * The offside trap.", `  /**
   * A narrow side keeps its men this close together with the ball, but less so without it: every block closes up anyway, and whoever pulls his
   * wide men in completely leaves the wings to the opponents.
   */
  narrow: { ball: 0.72, block: 0.86 },
  /**
   * The offside trap.`]]);
edit('src/app/core/football/tactical-intent.ts', [["  /** The opponents stand narrow: there is room on the wings. */\n  openWings?: boolean;\n", ""],
["    const wings = Math.max(style.wing, context.openWings && reads ? T.narrow.hold / T.style.wingHold : 0);\n    if (wings && actor.player", "    if (style.wing && actor.player"],
["* wings * T.style.wingHold;", "* style.wing * T.style.wingHold;"], ["ownBall ? T.narrow.own", "ownBall ? T.narrow.ball"], ["T.narrow.channel", "8"]]);
edit('src/app/core/football/ai/carrier.ts', [["    openWings: m.teamOf(other).tactics.width === 'narrow',\n", ""],
["    if (open && Math.abs(mate.y - FIELD_WIDTH / 2) > FIELD_WIDTH * 0.27 && ownDepth + forward > FIELD_LENGTH * 0.4) value += T.narrow.pass;\n", ""],
["  const open = m.aiLevel(actor.side) !== 'easy' && !!shapeContext(m, actor.side).openWings;\n", ""]]);
