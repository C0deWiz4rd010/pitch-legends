import { kickOutcome, aiKeeperDive } from '../../../src/app/core/football/shootout';
import { Rng } from '../../../src/app/core/util';
for (const [s, g] of [[55, 85], [65, 80], [72, 72], [85, 72], [92, 75]]) { const rng = new Rng(7), n = 100000, out: string[] = []; for (const aim of [0, 1] as const) for (const power of [false, true]) { let k = 0; for (let i = 0; i < n; i++) if (kickOutcome(s, g, 0, { aim, power }, aiKeeperDive(rng), rng).scored) k++; out.push(`${aim ? 'corner' : 'middle'}${power ? ' hard' : ''} ${(k / n * 100).toFixed(1)}`); } console.log(s, g, out.join(', ')); }
