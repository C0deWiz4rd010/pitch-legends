import { readFileSync } from 'node:fs';
import { scoutCost } from './core/services/transfer.service';
import { createNewGame } from './data/generators';
import { LANDLADY } from './features/transfer/remarks';
import { Foot, Position } from './models/enums';
import { countryName, footName, groupName, positionName, squadRoleName } from './shared/player-words';
import { localizeTransferText, readMove } from './shared/transfer-text';

describe('What the transfer page says', () => {
  it('has an English line for every message of the transfer engine', () => {
    const source = readFileSync('src/app/core/transfer-engine.ts', 'utf8');
    const plain = [...source.matchAll(/'([A-ZÄÖÜ][^'\n]*\.)'/g)].map((match) => match[1]);
    const filled = [...source.matchAll(/`(\$\{[^`\n]*\.)`/g)].map((match) => match[1].replace(/\$\{[^}]*toLocaleString[^}]*\}/g, '12.000').replace(/\$\{[^}]*\}/g, 'Anna Ott'));
    expect(plain.length).toBeGreaterThan(20);
    expect(filled.length).toBeGreaterThan(5);
    for (const text of [...plain, ...filled]) expect(localizeTransferText(text, 'en'), text).not.toBe(text);
  });

  it('reads who moved where from a line of the league market', () => {
    expect(readMove('Ben de Vos: FA -> HAF · CR 0')).toEqual({ player: 'Ben de Vos', from: null, to: 'HAF', fee: 0 });
    expect(readMove('Ben de Vos: POE -> HAF · CR 1.250.000')).toEqual({ player: 'Ben de Vos', from: 'POE', to: 'HAF', fee: 1_250_000 });
    expect(readMove('Ein ruhiger Tag.')).toBeNull();
  });

  it('names positions, feet and countries in both languages', () => {
    const positions: Position[] = ['GK', 'RB', 'RCB', 'CB', 'LCB', 'LB', 'RWB', 'LWB', 'CDM', 'CM', 'CAM', 'RM', 'LM', 'RW', 'LW', 'CF', 'ST'];
    for (const locale of ['de', 'en'] as const) for (const position of positions) expect(positionName(position, locale).length).toBeGreaterThan(4);
    for (const foot of ['Left', 'Right', 'Both'] as Foot[]) expect(footName(foot, 'de')).not.toBe(foot);
    expect([countryName('Poland', 'de'), countryName('Poland', 'en'), countryName('Atlantis', 'de')]).toEqual(['Polen', 'Poland', 'Atlantis']);
    expect([groupName('DEF', 'de'), squadRoleName('prospect', 'en')]).toEqual(['Abwehr', 'Prospect']);
  });

  it('lets the landlady say several different things in every mood', () => {
    for (const [mood, lines] of Object.entries(LANDLADY)) {
      expect(lines.length, mood).toBeGreaterThan(3);
      expect(new Set(lines.map(([de]) => de)).size, mood).toBe(lines.length);
      for (const line of lines) for (const text of line) expect(text.length, text).toBeLessThan(90);
    }
  });
});

describe('The price of a scouting report', () => {
  const game = () => createNewGame({ managerName: 'Kim Ott', clubName: 'Hafen 07', seed: 927 });
  it('falls with the perk and never below 500', () => {
    const state = game(), before = scoutCost(state);
    state.manager.perks.scouting = 2;
    expect(scoutCost(state)).toBeLessThanOrEqual(before - 800);
    state.manager.perks.scouting = 9;
    expect(scoutCost(state)).toBe(500);
  });
});
