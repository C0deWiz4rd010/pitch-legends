import { describe, expect, it } from 'vitest';
import { PEOPLE, VOICES } from './data/story-mode/people';
import { BUILDINGS, FINDS } from './data/story-mode/finds';
import { ENDINGS, EPILOGUES } from './data/story-mode/endings';
import { HEADLINES } from './data/story-mode/headlines';
import { LESSONS } from './data/story-mode/lessons';
import { PROMISES } from './data/story-mode/promises';
import { SCENES } from './data/story-mode/scenes';
import { getTrait } from './data/traits';
import { signaturesFor } from './data/signatures';
import { PLAYER_HAIR_STYLES } from './models/visual.model';
import { wordFor } from './core/schoolworld/seed-word';
import { schoolOf, schoolWorld } from './core/schoolworld/world';
import { castOf, holds, speakersHere } from './core/story/cast';
import { act, run, startStory } from './core/story/engine';
import type { Effect, Line, Scene, When } from './core/story/scene';
import { Bot, playUntil } from './core/story/story-bot';
import { kickoff, theirTeam } from './core/story/match';
import { migrateStory, readSave } from './core/story/save';
import { byId, playerOf } from './core/story/squad';
import type { Change, StoryState } from './models/story-mode.model';
import { Rng } from './core/util';

const WORD = 'KRAN-KREIDE-07', world = schoolWorld(WORD);
const fresh = (word = WORD): StoryState => startStory(schoolWorld(word), { word, firstName: 'Jonte', lastName: 'Brandt', archetype: 'finisher', onlyFootball: false, run: 1, now: 'x' });
const bot = (seed: number, skill = 0): Bot => ({ rng: new Rng(seed), skill, careful: seed % 2 === 0 });
const linesOf = (scene: Scene): readonly Line[] => [...scene.lines, ...(scene.choices ?? []).flatMap((c) => [...(c.lines ?? []), ...(c.risk?.goodLines ?? []), ...(c.risk?.badLines ?? [])])];
const effectsOf = (scene: Scene): readonly Effect[] => [...(scene.then ?? []), ...(scene.choices ?? []).flatMap((c) => [...(c.then ?? []), ...(c.risk?.good ?? []), ...(c.risk?.bad ?? [])])];

/** A state in which the condition holds, as far as it can be set by hand. */
function stateFor(when: When | undefined, base = fresh()): StoryState {
  const s = structuredClone(base);
  s.waiting = [];
  for (const p of s.players) { p.fitness = 70; p.morale = 60; }
  if (!when) return s;
  const year = when.endless ? 6 : typeof when.year === 'number' ? when.year : when.year?.[0];
  if (year) s.year = year;
  if (when.here?.includes('nils')) s.year = Math.max(2, s.year);
  if (s.year >= 2) { s.players.push(playerOf(PEOPLE.find((p) => p.id === 'nils')!, 1)); s.trust['nils'] = 50; }
  if (when.part) s.part = typeof when.part === 'string' ? when.part : when.part[0];
  if (when.tier) s.tier = when.tier[0] as StoryState['tier'];
  for (const id of when.gone ?? []) { const player = byId(s.players, id)!; s.gone.push({ id, player, year: 1, why: 'moved' }); s.players = s.players.filter((p) => p !== player); }
  for (const flag of typeof when.flag === 'string' ? [when.flag] : (when.flag ?? [])) s.flags[flag] = 1;
  for (const [id, range] of Object.entries(when.trust ?? {})) s.trust[id] = Math.round((range![0] + range![1]) / 2);
  if (when.seen) s.seen[when.seen] = 0;
  if (when.respect) s.rival.respect = when.respect[0];
  if (when.friction) s.rival.friction = when.friction[0];
  if (when.mood) for (const p of s.players) p.morale = when.mood[0] + 20;
  if (when.marks) s.marks = when.marks[0] + 20;
  if (when.strength) for (const p of s.players) p.fitness = when.strength[0] + 40;
  if (when.built) s.built.push(when.built);
  return s;
}
const newcomer = (s: StoryState): void => { const p = structuredClone(byId(s.players, 'jupp')!); p.id = 'new-man'; p.firstName = 'Anton'; s.players.push(p); s.trust['new-man'] = 50; };

describe('the words of the story', () => {
  it('name only people, traits, promises, finds and scenes that exist', () => {
    const ids = SCENES.map((s) => s.id), people = new Set<string>([...PEOPLE.map((p) => p.id), ...Object.keys(VOICES), 'A', 'B', 'C']);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    for (const scene of SCENES) {
      const cast = (scene.cast ?? []).length;
      for (const [who] of linesOf(scene)) { expect(people.has(who), `${scene.id}: ${who}`).toBe(true); if (who.length === 1) expect('ABC'.indexOf(who), scene.id).toBeLessThan(cast); }
      for (const e of effectsOf(scene)) {
        if ('trait' in e) expect(getTrait(e.id), `${scene.id}: ${e.id}`).toBeTruthy();
        if ('promise' in e) expect(PROMISES.find((p) => p.id === e.promise)?.to, scene.id).toBe(e.to);
        if ('scene' in e) expect(ids).toContain(e.scene);
        if ('find' in e && e.find !== 'offer') expect(FINDS.some((f) => f.id === e.find), scene.id).toBe(true);
      }
      expect(scene.choices === undefined || scene.choices.length >= 2, scene.id).toBe(true);
      if (scene.choices) expect(scene.choices.length, scene.id).toBeLessThanOrEqual(4);
    }
    for (const when of SCENES.map((s) => s.when)) if (when?.seen) expect(ids).toContain(when.seen);
    for (const lesson of LESSONS) for (const e of lesson.gives) if ('trait' in e) expect(getTrait(e.id), lesson.id).toBeTruthy();
    for (const person of PEOPLE) { expect(signaturesFor(person.archetype).some((s) => s.id === person.signature), person.id).toBe(true); expect(PLAYER_HAIR_STYLES).toContain(person.look.hair); expect(person.age).toBeGreaterThanOrEqual(18); }
  });

  it('are there in both languages, clean and short enough to read', () => {
    const texts: [string, string, string][] = [];
    for (const scene of SCENES) { texts.push([scene.id, ...scene.title]); for (const [, de, en] of linesOf(scene)) texts.push([scene.id, de, en]); for (const c of scene.choices ?? []) texts.push([`${scene.id} choice`, ...c.text]); }
    for (const ending of ENDINGS) { texts.push([ending.id, ...ending.title], [ending.id, ...ending.hint]); for (const [, de, en] of [...ending.lines, ...(ending.bare ? [ending.bare] : [])]) texts.push([ending.id, de, en]); }
    for (const e of EPILOGUES) texts.push([e.who, ...e.text]);
    for (const h of HEADLINES) texts.push([h.id, ...h.text]);
    for (const find of FINDS) texts.push([find.id, ...find.name], [find.id, ...find.story], [find.id, ...find.does]);
    for (const [id, de, en] of texts) {
      for (const text of [de, en]) {
        expect(text.trim(), id).toBe(text);
        expect(text.length, `${id}: ${text}`).toBeGreaterThan(0);
        expect(text.length, `${id}: ${text}`).toBeLessThan(260);
        expect(text, id).not.toMatch(/ {2}|undefined|[^.]\.\.[^.]|'|"/);
        expect(text.replace(/\{(A|B|C|hero|school|captain|cup|score|man|games)\}/g, ''), id).not.toMatch(/[{}]/);
      }
      expect(de.split('„').length, `${id}: ${de}`).toBe(de.split('“').length);
      expect(en.split('“').length, `${id}: ${en}`).toBe(en.split('”').length);
      expect(en, id).not.toContain('„');
    }
  });

  it('read every mark that is set, and set every mark that is read', () => {
    const set = new Set<string>(), read = new Set<string>();
    const look = (when: When | undefined): void => { for (const f of [when?.flag, when?.no].flat()) if (f) read.add(f as string); };
    for (const scene of SCENES) { look(scene.when); for (const c of scene.choices ?? []) look(c.when); for (const e of effectsOf(scene)) if ('flag' in e) set.add(e.flag); }
    for (const e of EPILOGUES) look(e.when);
    // Read by the rules of the year: `sold` by the endings, `site` by where friendlies are played.
    for (const flag of ['sold', 'site']) read.add(flag);
    const byRules = ['cups', 'gustl-scored', ...PROMISES.flatMap((p) => [`kept:${p.id}`, `broke:${p.id}`])];
    expect([...set].filter((f) => !read.has(f))).toEqual([]);
    expect([...read].filter((f) => !set.has(f) && !byRules.includes(f))).toEqual([]);
  });
});

describe('every scene', () => {
  it('can be reached, can be played by men who are there, and every choice changes something', () => {
    for (const scene of SCENES) {
      if (scene.moment === 'call') continue;
      const s = stateFor(scene.when);
      newcomer(s);
      const around = { facts: new Set(scene.when?.facts ?? []) };
      expect(holds(s, scene.when, around), `${scene.id} holds`).toBe(true);
      expect(speakersHere(s, scene), `${scene.id} speakers`).toBe(true);
      const cast = castOf(s, scene, new Rng(4));
      expect(cast, `${scene.id} cast`).not.toBeNull();
      let open = 0;
      for (const [i, choice] of (scene.choices ?? []).entries()) {
        const can = holds(s, choice.when, around);
        open += Number(can);
        for (const effects of choice.risk ? [[...(choice.then ?? []), ...choice.risk.good], [...(choice.then ?? []), ...choice.risk.bad]] : [choice.then ?? []]) {
          const after = structuredClone(s), changes: Change[] = [];
          run(world, after, effects, cast!, changes);
          expect(JSON.stringify(after), `${scene.id} choice ${i}`).not.toBe(JSON.stringify(s));
        }
        for (const [who] of choice.lines ?? []) if (PEOPLE.some((p) => p.id === who) && can) expect(!!byId(s.players, who) || !!scene.when?.gone?.includes(who), `${scene.id} choice ${i}: ${who} is not there`).toBe(true);
      }
      if (scene.choices) expect(open, scene.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('never lets a man speak who may have left without saying so', () => {
    // These three can leave. A scene with one of them must ask for him, or is only played when he speaks in its opening lines.
    for (const scene of SCENES) for (const id of ['hinnerk', 'kaan', 'momo', 'nils'] as const) {
      const late = (scene.choices ?? []).some((c) => [...(c.lines ?? []), ...(c.risk?.goodLines ?? []), ...(c.risk?.badLines ?? [])].some(([who]) => who === id) && !c.when?.here?.includes(id));
      const safe = scene.lines.some(([who]) => who === id) || scene.when?.here?.includes(id) || scene.when?.gone?.includes(id) || (scene.when?.year === 1 && id !== 'nils');
      if (late) expect(safe, `${scene.id}: ${id}`).toBe(true);
    }
  });
});

describe('five years', () => {
  it('run to an end for the good, the unlucky and the hopeless, and on into the endless years', () => {
    for (const [seed, skill] of [[1, 12], [2, 0], [3, -14], [4, -60]] as const) {
      const word = wordFor(seed * 77), s = playUntil(schoolWorld(word), fresh(word), bot(seed, skill), 8);
      expect(ENDINGS.some((e) => e.id === s.ending), s.ending ?? 'none').toBe(true);
      expect(s.players.length).toBeGreaterThanOrEqual(13);
      expect(s.trophies).toHaveLength(28);
      expect(s.rules).toHaveLength(2);
      expect(s.tier).toBeGreaterThanOrEqual(3);
      for (const p of s.players) { expect(p.overall).toBeLessThanOrEqual(99); expect(p.fitness).toBeGreaterThanOrEqual(0); expect(Number.isInteger(p.attributes.passing)).toBe(true); }
    }
  });

  it('are the same twice, and never change the state they started from', () => {
    const start = fresh(), copy = JSON.stringify(start), a = playUntil(world, start, bot(9), 3), b = playUntil(world, fresh(), bot(9), 3);
    expect(JSON.stringify(start)).toBe(copy);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('survive losing nearly everybody', () => {
    const s = fresh();
    s.waiting = [];
    s.players = s.players.slice(0, 6);
    for (const p of s.players.slice(1, 4)) s.out[p.id.replace('story-', '')] = 9;
    expect(playUntil(world, s, bot(5), 3).year).toBe(3);
  });

  it('refuse moves that are not possible', () => {
    const s = fresh();
    expect(act(world, s, { do: 'go', stop: '0a' })).toBe(s);
    expect(act(world, s, { do: 'lesson', lesson: 'momo-run' })).toBe(s);
    expect(act(world, s, { do: 'choose', index: 9 })).toBe(s);
    expect(act(world, s, { do: 'style', style: 'wing' })).toBe(s);
  });

  it('only show choices when the player wants nothing but football', () => {
    const quiet = startStory(world, { word: WORD, firstName: 'A', lastName: 'B', archetype: 'speedster', onlyFootball: true, run: 1, now: 'x' });
    playUntil(world, quiet, bot(6), 2, (s) => { const first = s.waiting[0]; if (first?.is === 'scene' && first.picked === undefined && !/^(kept|broke):/.test(first.scene)) expect(SCENES.find((x) => x.id === first.scene)!.choices, first.scene).toBeTruthy(); });
  });
});

describe('a match of the story', () => {
  it('puts the line-up, the finds and the captains on the pitch', () => {
    const s = playUntil(world, fresh(), bot(2), 2);
    s.finds = ['raincoats', 'boots', 'gloves'];
    const match = { id: 'x', kind: 'friendly' as const, schoolId: 'mole', small: false, home: false, weather: 'rain' as const, night: true, derby: true, knockout: false, strength: 55 };
    const lineup = s.players.filter((p) => p.positionGroup !== 'GK').slice(0, 10).map((p) => p.id.replace('story-', '')), kick = kickoff(world, s, match, ['piet', ...lineup]);
    expect(kick.side).toBe('away');
    const keeper = kick.home.players.find((p) => p.id === kick.home.formation.slots.find((slot) => slot.position === 'GK')!.playerId)!, captain = kick.home.players.find((p) => p.id === kick.home.tactics.captainId)!;
    expect([keeper.lastName, captain.lastName]).toEqual(['Voigt', 'Ahrendt']);
    expect(theirTeam(schoolOf(world, 'mole'), 60, false, 6).players.some((p) => p.lastName === 'Voigt')).toBe(false);
    expect(kick.home.players.every((p) => p.age >= 18)).toBe(true);
    const hero = kick.away.players.find((p) => p.id === 'story-hero')!, effects = hero.training!.buffs![0].effects;
    expect(effects.some((e) => e.hook === 'shotPower')).toBe(true);
    expect(effects.some((e) => e.hook === 'keeperReach')).toBe(false);
    expect(new Set(kick.away.formation.slots.map((slot) => slot.playerId)).size).toBe(11);
    expect(kick.away.rivalTeamIds).toContain(kick.home.id);
    expect(byId(s.players, 'hero')!.training?.buffs?.some((b) => b.drillId === 'story') ?? false).toBe(false);
  });
});

describe('the save', () => {
  it('comes back as it was, fills what is missing, and is never overwritten when it cannot be read', () => {
    const s = playUntil(world, fresh(), bot(2), 2);
    expect(readSave(JSON.stringify({ version: 2, story: s, past: [] }))!.story).toEqual(s);
    const old = structuredClone(s) as Partial<StoryState> & Pick<StoryState, 'word' | 'players'>;
    delete old.promises; delete old.cupStarts; delete old.rules; old.finds = ['gone-from-the-game', 'boots'];
    const back = migrateStory(old);
    expect(back.promises).toEqual([]);
    expect(back.finds).toEqual(['boots']);
    expect(playUntil(world, back, bot(3), 3).year).toBe(3);
    expect(readSave(null)!.story).toBeNull();
    for (const broken of ['{', '[]x', '{"version":99}', '{"version":1,"story":{"word":"A"}}', 'null']) expect(readSave(broken), broken).toBeNull();
  });

  it('knows the men who had another name in the first version', () => {
    const now = { 'story-luca': 'story-emil', 'story-emil': 'story-luca', 'story-onno': 'story-wanja', 'story-tammo': 'story-tadek' } as Record<string, string>, s = fresh();
    s.hero.firstName = s.players.find((p) => p.id === 'story-hero')!.firstName = 'Emil';
    for (const p of s.players) { p.id = now[p.id] ?? p.id; if (p.id === 'story-emil') p.firstName = 'Emil'; }
    const { onno, tammo, ...rest } = s.trust;
    Object.assign(s, { trust: { ...rest, wanja: onno, tadek: 71 }, links: { 'emil|wanja': 0.5 }, flags: { 'kept:luca-starts': 1 }, promises: [{ id: 'emil-assist', to: 'emil', year: 1, part: 'autumn', need: 1, have: 0, until: { year: 1, part: 'autumn' }, state: 'open' }] });
    const back = readSave(JSON.stringify({ version: 1, story: s, past: [] }))!.story!;
    expect(tammo).toBe(50);
    expect(back.trust['tammo']).toBe(71);
    expect(back.links).toEqual({ 'luca|onno': 0.5 });
    expect(back.flags['kept:emil-starts']).toBe(1);
    expect(back.promises[0]).toMatchObject({ id: 'luca-assist', to: 'luca' });
    expect(byId(back.players, 'luca')).toMatchObject({ firstName: 'Luca', lastName: 'Ferrante' });
    expect(byId(back.players, 'hero')!.firstName).toBe('Emil');
  });

  it('stays small', () => {
    const s = playUntil(world, fresh(), bot(4), 6);
    expect(JSON.stringify(s).length).toBeLessThan(400_000);
    expect(BUILDINGS.length).toBe(6);
  });
});
