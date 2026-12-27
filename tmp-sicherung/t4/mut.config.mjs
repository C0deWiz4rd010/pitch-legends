import path from 'node:path';
const M = {
  none: null,
  restarts: ['ai/carrier.ts', "!withoutOffside(m) && ", ""],
  charge: ['ai/keeper.ts', "-owner.vx * direction : 0)", "(m.actionHeld.shoot > 0.5 ? 0 : -owner.vx * direction) : 0)"],
  closing: ['ai/keeper.ts', "owner ? -owner.vx * direction : 0)", "Infinity)"],
  waits: ['ai/carrier.ts', "(PITCH.id === 'small' ? T.cage.waits : 0)", "0"],
  through: ['ai/carrier.ts', "forward > 16 * scale &&", "forward > 16 &&"],
  gap: ['ai/carrier.ts', "gap < 4 * scale ||", "gap < 4 ||"],
  sprint: ['services/arcade-match.ts', "square(14 * FIELD_LENGTH / 105)", "square(14)"],
  meet: ['keeper-ai.ts', "PITCH.id === 'small' ?", "false ?"],
  keeperOut: ['ai/attack.ts', "keeperOut = Math.abs(goalX - keeper.x) / scale", "keeperOut = Math.abs(goalX - keeper.x)"],
  firstTime: ['actions/aerial.ts', "(m.config.smallSided ? T.cage.firstTime : 0)", "0"],
  shootout: ['football/shootout.ts', "(1 - T.keeper.penaltyStay) / 2", "0.4"],
  match: ['ai/keeper.ts', "roll >= T.keeper.penaltyStay", "roll >= 0.2"],
  appealsPart: ['ai/carrier.ts', "&& behindLine(m, side)", ""],
  eases: ['tactical-intent.ts', "context.scoreDiff >= T.easesOff", "false"],
};
const mut = M[process.env.MUT];
export default { root: process.cwd(), cacheDir: 'tmp/t4/vite-' + process.env.MUT, plugins: [{ name: 'mut', enforce: 'pre', transform(code, id) {
  if (mut && id.replaceAll('\\', '/').endsWith(mut[0])) { if (!code.includes(mut[1])) throw new Error('not found ' + process.env.MUT); return code.replace(mut[1], mut[2]); } } }],
  test: { globals: true, include: (process.env.SPECS ?? 'src/app/balance-v5.spec.ts').split(','), environment: 'node', maxWorkers: Number(process.env.W ?? 1), testTimeout: 60000 } };
