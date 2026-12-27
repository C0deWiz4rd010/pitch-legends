import { rep } from './rep.mjs';
rep('tools/lesson-players.ts',[["towards(ball.x + ball.vx * 0.5, ball.y + ball.vy * 0.5)","towards(ball.x + ball.vx * 0.5, ball.y + ball.vy * 0.5, { sprint: step === 1 })"],["charge(18, { through: true }, aim)","charge(10, { through: true }, aim)"],
["        const side = step === 1 ? (held ? round : round) : -1;\n        if (step === 1) return charge(24, { shoot: true }, { aimX: 1, aimY: cornerOf(match) * Math.min(1, 0.8 + off * 0.1), moveX: 0.4, moveY: cornerOf(match) * 0.6 });","        if (step === 1) { const side = round % 2 ? 1 : -1; return charge(24, { shoot: true }, { aimX: 1, aimY: side * Math.min(1, 0.75 + off * 0.1) }); }"],
["(keeper && keeper.y > mid ? -1 : side < 0 ? 1 : 1) * 0.85","(keeper && keeper.y > mid ? -1 : 1) * 0.85"],
["  function cornerOf(match: ArcadeMatch): number { return match.homeScore % 2 === 1 ? -1 : 1; }\n",""]]);
rep('tools/lesson-check.ts',[["[automatic|receivers|manual]","[receivers|assisted|manual]"]]);
