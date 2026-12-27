import { edit } from './ed.mjs';
edit('src/app/balance-v5.spec.ts', [["actor.side === 'away' && actor.player.positionGroup === 'GK')!;\n      if", "actor.side === 'home' && actor.player.positionGroup === 'GK')!;\n      if"], ["    shooter.player.attributes.shooting = 85;\n", "    match.stat = () => 80;\n"]]);
edit('tools/solo-check.ts', [["const STAND_LIMIT = 12,", "const STAND_LIMIT = 12,"]]);
