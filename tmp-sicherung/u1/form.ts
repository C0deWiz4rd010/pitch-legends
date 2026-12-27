import { createPracticeTeams } from '../../src/app/core/football/practice';
for (const seed of [80201,80202]) { const t = createPracticeTeams(seed);
for (const team of [t.home, t.away]) console.log(team.formation.name, team.formation.slots.map((s,i)=>{const p=team.players.find(p=>p.id===s.playerId)!;return `${i}:${s.position}(${s.x},${s.y}) sh${p.attributes.shooting} gk${(p.attributes as any).goalkeeping}`}).join(' | '), team.tactics.cornerTakerId, team.tactics.penaltyTakerId, team.tactics.freeKickTakerId); }
