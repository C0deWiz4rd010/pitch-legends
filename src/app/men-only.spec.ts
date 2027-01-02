import { TestBed } from '@angular/core/testing';
import { de, en, es, fr, it as italian, nl, pl, pt_BR } from '@faker-js/faker';
import { candidatesFor } from './core/career/staff';
import { academyIntake } from './core/career/lifecycle';
import { createCard } from './core/legends/cards';
import { createLegendsState } from './core/legends/legends-engine';
import { createPlayerLook, diversifySquadLooks, rollPlayerLook } from './core/player-appearance';
import { renameInCheckpoint } from './core/career/men-only';
import { playerName } from './core/ratings';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { renameFemaleCards } from './core/services/legends.service';
import { SaveService } from './core/services/save.service';
import { createPlayerVisualIdentity } from './core/visual-identity';
import { createNewGame } from './data/generators';
import { FEMALE_SOUNDING_NAMES } from './data/female-sounding-names';
import { HAIR_CATALOG } from './data/player-look-catalog';
import { FIRST_NAMES } from './data/story-mode/first-names';
import { generatePersonName, isFemaleName, maleNameFor } from './data/world-generator';
import { MatchCheckpoint } from './models/match.model';
import { STAFF_ROLES } from './models/staff.model';
import { PLAYER_HAIR_STYLES } from './models/visual.model';

const LISTS: Record<string, { male: readonly string[]; female: readonly string[] }> = Object.fromEntries(
  Object.entries({ Germany: de, England: en, France: fr, Spain: es, Italy: italian, Brazil: pt_BR, Netherlands: nl, Poland: pl })
    .map(([nation, locale]) => [nation, locale.person!.first_name as never]));
const isMans = ({ firstName, nationality }: { firstName: string; nationality: string }) => LISTS[nationality].male.includes(firstName) && !FEMALE_SOUNDING_NAMES.has(firstName);

describe('Everybody in the game is a man', () => {
  it('gives every generated person a man\'s first name, always the same one', () => {
    const people = Array.from({ length: 4000 }, (_, key) => generatePersonName(99, key));
    expect(people.filter((person) => !isMans(person))).toEqual([]);
    expect(people.slice(0, 50)).toEqual(Array.from({ length: 50 }, (_, key) => generatePersonName(99, key)));
    expect(new Set(people.map((person) => person.firstName)).size).toBeGreaterThan(1000);
  });

  it('holds for squads, managers, staff, free agents, the academy and the cards', () => {
    const game = createNewGame({ managerName: 'Mara Voss', clubName: 'Men FC', seed: 8123 });
    const people = [...game.teams.flatMap((team) => team.players), ...game.managers, ...game.transfers.freeAgents, ...academyIntake(game),
      ...STAFF_ROLES.flatMap((role) => candidatesFor(game, role)), ...Array.from({ length: 60 }, (_, index) => createCard(5, index, 'gold', { index }).player)];
    expect(people.length).toBeGreaterThan(500);
    expect(people.filter((person) => !isMans(person))).toEqual([]);
    expect(game.managerName).toBe('Mara Voss');
  });

  it('knows which names are clearly a woman\'s in the country of the player', () => {
    for (const [name, nation] of [['Petra', 'Germany'], ['Andrea', 'Germany'], ['Abigail', 'England'], ['Ecrin', 'Germany'], ['Constance', 'France'], ['Petra', 'Atlantis']]) expect(isFemaleName(name, nation), name).toBe(true);
    // Men in Italy, women to everybody who plays this.
    for (const [name, nation] of [['Andrea', 'Italy'], ['Simone', 'Italy'], ['Vivien', 'France'], ['Salomè', 'Italy'], ['Taylor', 'Atlantis']]) expect(isFemaleName(name, nation), name).toBe(true);
    for (const [name, nation] of [['Kim', 'Germany'], ['Camille', 'France'], ['Robin', 'Netherlands'], ['Jordan', 'England'], ['Xyrax', 'Germany'], ['Kim', 'Atlantis']]) expect(isFemaleName(name, nation), name).toBe(false);
  });
});

describe('Names that only the library takes for a man\'s', () => {
  it('leaves enough men in every country, and strikes nobody who is not listed', () => {
    const left = Object.fromEntries(Object.entries(LISTS).map(([nation, { male }]) => [nation, male.filter((name) => !FEMALE_SOUNDING_NAMES.has(name)).length]));
    expect(left).toEqual({ Germany: 556, England: 466, France: 459, Spain: 106, Italy: 1053, Brazil: 88, Netherlands: 565, Poland: 229 });
    const everybody = Object.values(LISTS).flatMap(({ male }) => male);
    expect([...FEMALE_SOUNDING_NAMES].filter((name) => !everybody.includes(name))).toEqual([]);
    expect(FIRST_NAMES.filter((name) => FEMALE_SOUNDING_NAMES.has(name))).toEqual([]);
  });

  it('never hands one out, by either way a man gets his name', () => {
    const given = Array.from({ length: 30000 }, (_, key) => generatePersonName(3, key).firstName);
    expect(given.filter((name) => FEMALE_SOUNDING_NAMES.has(name))).toEqual([]);
    const replaced = Object.keys(LISTS).flatMap((nation) => Array.from({ length: 2000 }, (_, id) => maleNameFor(`p-${id}`, nation)));
    expect(replaced.filter((name) => FEMALE_SOUNDING_NAMES.has(name))).toEqual([]);
  });

  it('renames an Andrea of an old save and lets the manager keep the name he was given', () => {
    const game = createNewGame({ managerName: 'Andrea Simone', clubName: 'Old FC', seed: 8127 }), italian = game.teams[3].players.find((player) => player.nationality === 'Italy') ?? game.teams[3].players[0];
    italian.firstName = 'Andrea';
    const loaded = TestBed.inject(SaveService).parseImport(JSON.stringify(game));
    expect(loaded.teams[3].players.find((player) => player.id === italian.id)!.firstName).toBe(maleNameFor(italian.id, italian.nationality));
    expect([loaded.managerName, loaded.manager.firstName]).toEqual(['Andrea Simone', 'Andrea']);
  });
});

describe('Names in old saves', () => {
  /** A save as older versions wrote it: a few women in the squads, one of them in the news and in the transfers. */
  function oldSave() {
    const game = createNewGame({ managerName: 'Petra Voss', clubName: 'Old FC', seed: 8124 });
    const german = game.teams.flatMap((team) => team.players).filter((player) => player.nationality === 'Germany');
    const [anna, kim, andrea] = german, freeAgent = { ...structuredClone(german[3]), id: 'free-1', firstName: 'Petra' };
    anna.firstName = 'Anna';
    anna.lastName = 'Ott';
    kim.firstName = 'Kim';
    andrea.firstName = 'Andrea';
    Object.assign(game.managers[0], { firstName: 'Sofia', nationality: 'Spain' });
    game.transfers.freeAgents.push(freeAgent);
    game.news.push({ ...game.news[0], id: 'news-anna', params: { player: 'Anna Ott (19, 61)', other: 'Johanna Otto', manager: 'Petra Voss' } });
    return { game, raw: JSON.stringify(game), anna: anna.id, kim: kim.id, andrea: andrea.id };
  }

  it('replaces the clear ones by the id, everywhere they are mentioned, and leaves what the player typed', () => {
    const { game, raw, anna, kim, andrea } = oldSave(), saves = TestBed.inject(SaveService), loaded = saves.parseImport(raw);
    const find = (id: string) => loaded.teams.flatMap((team) => team.players).find((player) => player.id === id)!;
    expect(find(anna).firstName).toBe(maleNameFor(anna, 'Germany'));
    expect(LISTS['Germany'].male).toContain(find(anna).firstName);
    expect(find(anna).lastName).toBe('Ott');
    expect(LISTS['Germany'].male).toContain(find(andrea).firstName);
    expect(find(kim).firstName).toBe('Kim');
    expect(LISTS['Spain'].male).toContain(loaded.managers[0].firstName);
    expect(isMans(loaded.transfers.freeAgents.at(-1)!)).toBe(true);
    expect(loaded.news.at(-1)!.params).toEqual({ player: `${find(anna).firstName} Ott (19, 61)`, other: 'Johanna Otto', manager: 'Petra Voss' });
    expect([loaded.managerName, loaded.manager.firstName, loaded.manager.lastName]).toEqual(['Petra Voss', 'Petra', 'Voss']);
    expect(saves.parseImport(raw).teams).toEqual(loaded.teams);
    expect(saves.parseImport(JSON.stringify(loaded)).teams).toEqual(loaded.teams);
    // Skin, hair, beard and everything else stay as they were.
    for (const team of game.teams) for (const { firstName: _, ...player } of team.players) expect(find(player.id)).toMatchObject(player);
  });

  it('puts the new names into a match that was broken off before', () => {
    const game = createNewGame({ managerName: 'Petra Voss', clubName: 'Old FC', seed: 8125 }), women: Record<string, string> = { Germany: 'Anna', England: 'Abigail', France: 'Constance', Spain: 'Lucia', Italy: 'Giulia', Brazil: 'Mariana', Netherlands: 'Sanne', Poland: 'Agnieszka' };
    for (const team of game.teams.slice(0, 2)) for (const player of team.players) player.firstName = women[player.nationality];
    const raw = JSON.stringify(game), squads = (state: typeof game) => state.teams.slice(0, 2).flatMap((team) => team.players);
    const session = ([home, away]: typeof game.teams) => new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'auto', seed: 9, fixtureId: 'old', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced',
      playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
    const before = session(game.teams);
    for (let tick = 0; tick < 9000; tick++) {
      if (before.phase === 'halftime') before.resumeSecondHalf();
      if (before.phase === 'goalReplay') before.endReplay();
      before.step(MATCH_TICK);
    }
    const checkpoint = JSON.parse(JSON.stringify(before.checkpoint())) as MatchCheckpoint, kai = squads(game)[3];
    checkpoint.events.push({ minute: 40, type: 'goal', side: 'home', playerId: squads(game)[2].id, messageKey: 'match.goal', params: { player: playerName(squads(game)[2]), assist: playerName(kai) } },
      { minute: 41, type: 'commentary', side: null, playerId: null, messageKey: 'match.throwIn', params: { team: 'Old FC' } });
    checkpoint.runtime.effects!.signatureStats.push({ playerId: kai.id, playerName: playerName(kai), side: 'home', signatureId: 'x', name: ['X', 'X'], activations: 1, shots: 0, xG: 0, goals: 0 });

    const loaded = TestBed.inject(SaveService).parseImport(raw), now = new Set(squads(loaded).map(playerName));
    const mentions = () => checkpoint.events.flatMap((event) => ['player', 'assist', 'by', 'keeper', 'incoming', 'outgoing'].map((key) => event.params?.[key])).filter((name) => typeof name === 'string' && name.includes(' ')) as string[];
    expect(mentions().length).toBeGreaterThan(20);
    expect(mentions().some((name) => !now.has(name))).toBe(true);
    renameInCheckpoint(checkpoint, squads(loaded));
    expect(mentions().filter((name) => !now.has(name))).toEqual([]);
    const of = (id: string) => playerName(squads(loaded).find((player) => player.id === id)!);
    expect(checkpoint.events.at(-2)!.params).toEqual({ player: of(squads(game)[2].id), assist: of(kai.id) });
    expect(checkpoint.events.at(-1)!.params).toEqual({ team: 'Old FC' });
    expect(checkpoint.runtime.effects!.signatureStats.at(-1)!.playerName).toBe(of(kai.id));
    // He is meant himself, not a namesake.
    for (const event of checkpoint.events) if (event.playerId && event.params?.['player']) expect(event.params['player']).toBe(of(event.playerId));
    expect(session(loaded.teams).restore(checkpoint)).toBe(true);
  });

  it('gives an old card the name the same player bears when he is drawn again', () => {
    const state = createLegendsState('Petra Kickers', 31), fresh = structuredClone(state);
    for (const card of state.cards.slice(0, 6)) Object.assign(card.player, { firstName: LISTS[card.player.nationality].female[3] });
    renameFemaleCards(state);
    expect(state).toEqual(fresh);
  });

  it('changes no name in a save without such names', () => {
    const game = createNewGame({ managerName: 'Karl', clubName: 'New FC', seed: 8125 });
    const names = (teams: typeof game.teams) => teams.flatMap((team) => team.players.map((player) => `${player.firstName} ${player.lastName}`));
    expect(names(TestBed.inject(SaveService).parseImport(JSON.stringify(game)).teams)).toEqual(names(game.teams));
  });
});

describe('Hair that reads as a woman\'s', () => {
  const chosenOnly = ['bun', 'ponytail', 'long', 'twin-braids', 'double-buns', 'braided-ponytail'];
  const name = (id: number) => PLAYER_HAIR_STYLES[id];

  it('is never given by chance, all other styles still are', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 3000; seed++) {
      seen.add(name(createPlayerVisualIdentity(`hair-${seed}`).hairStyle));
      const look = rollPlayerLook(seed, undefined, ['hair']);
      seen.add(name(look.hair.style));
      const again = rollPlayerLook(seed, look, ['hair']);
      expect(again.hair.style).not.toBe(look.hair.style);
      seen.add(name(again.hair.style));
      for (const hairFamily of ['long', 'braids'] as const) {
        const { style } = rollPlayerLook(seed, look, ['hair'], { hairFamily }).hair;
        expect(HAIR_CATALOG[style].family).toBe(hairFamily);
        seen.add(name(style));
      }
    }
    const squad = Array.from({ length: 300 }, (_, index) => ({ visuals: { ...createPlayerVisualIdentity(`same-${index}`), headShape: 0, hairStyle: 2, facialHair: 0 } }));
    diversifySquadLooks(squad as never);
    for (const { visuals } of squad) seen.add(name(visuals.hairStyle));
    expect([...seen].sort()).toEqual(PLAYER_HAIR_STYLES.filter((style) => !chosenOnly.includes(style)).sort());
  });

  it('can still be chosen and stays on whoever wears it', () => {
    const style = PLAYER_HAIR_STYLES.indexOf('twin-braids');
    expect(HAIR_CATALOG.map((cut) => cut.style)).toEqual([...PLAYER_HAIR_STYLES]);
    expect(createPlayerLook({ ...createPlayerVisualIdentity('wearer'), hairStyle: style }).hair.style).toBe(style);
    const game = createNewGame({ managerName: 'Karl', clubName: 'Hair FC', seed: 8126 });
    game.teams[0].players[0].visuals.hairStyle = style;
    expect(TestBed.inject(SaveService).parseImport(JSON.stringify(game)).teams[0].players[0].visuals.hairStyle).toBe(style);
  });
});
