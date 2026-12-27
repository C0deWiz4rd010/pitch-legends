import { edit } from './ed.mjs';
edit('src/app/core/football/tuning.ts', [["channel: 8 },", "channel: 8, pass: 0.003, hold: 0.25, cross: 0 },"]]);
edit('src/app/core/football/tactical-intent.ts', [["  /** This side plays one, and", "  /** The opponents stand narrow: there is room on the wings. */\n  openWings?: boolean;\n  /** This side plays one, and"],
["    if (style.wing && actor.player", "    const wings = Math.max(style.wing, context.openWings && reads ? T.narrow.hold / T.style.wingHold : 0);\n    if (wings && actor.player"],
["* style.wing * T.style.wingHold;", "* wings * T.style.wingHold;"]]);
edit('src/app/core/football/ai/carrier.ts', [["    appeals: m.teamOf(side)", "    openWings: m.teamOf(other).tactics.width === 'narrow',\n    appeals: m.teamOf(side)"],
["    value += strengthsOf(mate.player, team).star", "    if (open && Math.abs(mate.y - FIELD_WIDTH / 2) > FIELD_WIDTH * 0.27 && ownDepth + forward > FIELD_LENGTH * 0.4) value += T.narrow.pass;\n    value += strengthsOf(mate.player, team).star"],
["  // In front of goal a side that keeps", "  const open = m.aiLevel(actor.side) !== 'easy' && !!shapeContext(m, actor.side).openWings;\n  // In front of goal a side that keeps"]]);
