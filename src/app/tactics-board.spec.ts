import { FULL_PITCH, PITCH, applyPitch } from './core/football/match-types';
import { createFormation } from './data/formations';
import { createNewGame } from './data/generators';
import { ROLES } from './data/roles';
import { arrow, line } from './features/tactics/chalk';
import { movementOf } from './features/tactics/movement';
import { moveSlot, putOn, takeOff, zoneOf } from './features/tactics/shape';
import { LEVERS, briefOf, roleWords } from './features/tactics/words';
import { Team } from './models/team.model';
import { defaultInstruction } from './models/tactics.model';

const club = (): Team => { const game = createNewGame({ managerName: 'Test', clubName: 'Test FC', seed: 42 }); return game.teams.find((team) => team.id === game.clubId)!; };
const at = (team: Team, position: string) => team.formation.slots.find((slot) => slot.position === position)!;

describe('The tactics board', () => {
  it('swaps two men, puts one on from the bench and sends one there', () => {
    const team = club(), [, a, b] = team.formation.slots, first = a.playerId, second = b.playerId, sub = team.players.find((player) => !team.formation.slots.some((slot) => slot.playerId === player.id))!.id;
    putOn(team, { slot: a.id }, b.id);
    expect([a.playerId, b.playerId]).toEqual([second, first]);
    putOn(team, { player: sub }, a.id);
    expect(a.playerId).toBe(sub);
    expect(team.formation.slots.some((slot) => slot.playerId === second)).toBe(false);
    // Somebody who already plays changes places instead of standing there twice.
    putOn(team, { player: first! }, a.id);
    expect([a.playerId, b.playerId]).toEqual([first, sub]);
    takeOff(team, a.id);
    putOn(team, { slot: b.id }, a.id);
    expect([a.playerId, b.playerId]).toEqual([sub, null]);
    putOn(team, { slot: a.id }, a.id);
    expect(a.playerId).toBe(sub);
  });

  it('keeps every line in its part of the pitch and turns a left-back into a right-back', () => {
    const team = club();
    team.formation = createFormation('4-4-2');
    const back = at(team, 'LB'), zone = zoneOf(back);
    moveSlot(team, back.id, 0.9, 0.5);
    expect(back.x).toBe(zone.to);
    expect(back.position).toBe('LB');
    moveSlot(team, back.id, back.x, 0.99);
    expect([back.position, back.y]).toEqual(['RB', 0.92]);
    expect(ROLES.find((role) => role.id === back.roleId)!.positions).toContain('RB');
  });

  it('draws what the match does with a role, and leaves the pitch of the match alone', () => {
    const team = club(), cage = { ...FULL_PITCH, length: 40, width: 25, id: 'small' as const };
    team.formation = createFormation('4-3-3');
    team.formation.slots.forEach((slot, index) => (slot.playerId = team.players[index].id));
    applyPitch(cage);
    try {
      const wing = at(team, 'RW');
      wing.roleId = 'if';
      const inside = movementOf(team, 'ball').goes[wing.id];
      expect(Math.abs(inside.y - 0.5)).toBeLessThan(Math.abs(wing.y - 0.5));
      wing.instruction.stayInPosition = true;
      const tied = movementOf(team, 'ball').goes[wing.id];
      expect(Math.abs(tied.x - wing.x)).toBeLessThan(0.07);
      expect(Math.abs(tied.y - wing.y)).toBeLessThan(0.09);
      expect(PITCH).toBe(cage);
    } finally { applyPitch(FULL_PITCH); }
  });

  it('shows the levers: how many go for the ball, how high the line stands, how wide they are', () => {
    const team = club(), ask = (change: Partial<Team['tactics']>, phase: 'ball' | 'against') => movementOf({ ...team, tactics: { ...team.tactics, ...change } }, phase);
    const wide = (change: Partial<Team['tactics']>) => { const [from, to] = ask(change, 'against').wide!; return to - from; };
    expect(ask({ pressing: 'low' }, 'against').hunters).toHaveLength(1);
    expect(ask({ pressing: 'gegenpress' }, 'against').hunters.length).toBeGreaterThanOrEqual(ask({ pressing: 'medium' }, 'against').hunters.length);
    expect(ask({ defensiveLine: 'deep' }, 'against').line!).toBeLessThan(ask({ defensiveLine: 'high' }, 'against').line!);
    expect(wide({ width: 'narrow' })).toBeLessThan(wide({ width: 'wide' }));
  });

  it('draws nothing for the order, for an empty team, and for nobody', () => {
    const team = club(), order = movementOf(team, 'order');
    for (const slot of team.formation.slots) expect(order.goes[slot.id].x).toBeCloseTo(slot.x);
    team.formation.slots.forEach((slot) => (slot.playerId = null));
    for (const phase of ['order', 'ball', 'against'] as const) expect(movementOf(team, phase)).toMatchObject({ goes: {}, line: null, wide: null });
    expect(arrow({ x: 0, y: 0 }, { x: 20, y: 0 }, 12, 1)).toBe('');
    expect(arrow({ x: 0, y: 0 }, { x: 200, y: 0 }, 12, 1)).toBe(arrow({ x: 0, y: 0 }, { x: 200, y: 0 }, 12, 1));
    expect(line({ x: 0, y: 0 }, { x: 100, y: 0 })).toMatch(/^M0 0Q/);
  });

  it('has a word for every role and every card, in both languages', () => {
    for (const role of ROLES) for (const words of [roleWords(role), ...briefOf(role.id, defaultInstruction(role.defaultDuty), role.id === 'gk' || role.id === 'sk')]) expect(words.every((text) => text.length > 2), role.id).toBe(true);
    for (const lever of LEVERS) expect(new Set(lever.cards.map((card) => card.does[0])).size, lever.key).toBe(lever.cards.length);
    const tied = briefOf('w', { ...defaultInstruction('attack'), stayInPosition: true, forwardRuns: 'often' }, false).map((words) => words[0]).join(' ');
    expect(tied).not.toContain('Startet');
  });
});
