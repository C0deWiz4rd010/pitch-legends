import * as THREE from 'three';
import { AS_MEN, APART, BANDED, BEARD_FROM, calmStyle, dealIdentity, describes, difference, FACES, factsOf, featuresOf, HAIRS, HEAD_BASE, HEAD_SHAPES, HEAD_YEARS, headOf, Impression, impressionOf, isLong, MOODS, MOST_ALIKE, MOST_HAIRS, MOST_HEADS, MOST_LONG, recastSquad, restingMood, SKINS, STYLES, TITLE_HAIR, uglyOf } from './core/player-casting';
import { createPlayerLook, HAIR_COLORS, resolvePlayerLook, SKIN_COLORS } from './core/player-appearance';
import { createPlayerStyle } from './core/player-style';
import { Rng } from './core/util';
import { createClubVisualIdentity, createPlayerVisualIdentity, ensureGameVisuals } from './core/visual-identity';
import { createNewGame, generateSquad } from './data/generators';
import { BODY_LIMITS, bodyOf, castPlayer, FRAMES, lineUp } from './features/match/footballer/casting';
import { bright, SHAVED_MOST, shavedTone, STUBBLE_MOST, stubbleTone } from './features/match/footballer/face-paint';
import { HEAD_PARTS } from './features/match/footballer/figure-assets';
import { apart, browOf, tapeColor } from './features/match/footballer/modelled-footballer';
import { Player } from './models/player.model';

const squads = Array.from({ length: 200 }, (_, i) => generateSquad(new Rng(1000 + i * 7919), 62 + i % 20, `club-${i}`, 4711 + i));
const pairs = (men: Impression[]) => { const out: number[] = []; for (let i = 0; i < men.length; i++) for (let j = 0; j < i; j++) out.push(difference(men[i], men[j])); return out; };

/** Hair that is only dealt to grown men with a beard or a broad jaw. */
const MANE = ['waves', 'long', 'band', 'bun'];
const most = <T,>(all: readonly T[]) => Math.max(...[...new Set(all)].map((one) => all.filter((other) => other === one).length));

describe('The casting of players', () => {
  it('deals new squads in which nobody looks like anybody else', () => {
    let least = Infinity, men = 0, bad = 0, crowded = 0, over = 0, loudest = 0, sumGrin = 0; const heads = new Map<string, number>(), hairs = new Map<string, number>(), perSquad: number[] = [], grins: number[] = [], grims: number[] = [], rows = { heads: 0, hairs: 0 }, eyes = [0, 0], stands = new Set<string>(), loads = [0, 0, 0, 0, 0];
    for (const squad of squads) {
      const seen: Impression[] = [];
      for (const p of squad) {
        const facts = factsOf(p), made = dealIdentity(p.visuals, facts, seen), man = castPlayer(made, facts), one = impressionOf(made), hair = STYLES[one.hair], { loud, small } = featuresOf(one); seen.push(one); men++; heads.set(one.face, (heads.get(one.face) ?? 0) + 1); hairs.set(hair, (hairs.get(hair) ?? 0) + 1);
        expect(made.skinTone).toBe(p.visuals.skinTone); expect(made.headShape).toBeGreaterThanOrEqual(HEAD_BASE); expect(made.headShape).toBeLessThan(HEAD_SHAPES);
        // The years gate heads, hair and beards.
        expect(p.age).toBeGreaterThanOrEqual(HEAD_YEARS[one.face][0]); expect(p.age).toBeLessThanOrEqual(HEAD_YEARS[one.face][1]);
        if (p.age < 19) { expect(made.facialHair).toBe(0); expect(man.grey).toBeUndefined(); } if (p.age < 22 || one.face === 'boy') expect(MANE).not.toContain(hair); if (one.face === 'boy') expect(made.facialHair).toBeLessThan(2); if (hair === 'mane') expect(p.age).toBeGreaterThan(32);
        expect(['low-bun', 'ponytail', 'braided-ponytail', 'twin-braids', 'double-buns']).not.toContain(hair);
        if (one.gear === 'headband') expect(BANDED.has(hair)).toBe(true);
        const style = calmStyle(createPlayerStyle(made), resolvePlayerLook(made), false), things = +(made.headAccessory !== 'none') + +(one.gear !== 'none' && made.headAccessory === 'none') + +style.snood + +(style.thighTape !== 'none') + +style.gloves + +(style.wrist !== 'none') + +(style.baseLayer !== 'none') + +style.earring + +(resolvePlayerLook(made).gear.tape !== 'none');
        loads[Math.min(4, things)]++; loudest = Math.max(loudest, loud); if (loud > 1 || small > 1) over++; stands.add(man.stance!); if (one.skin > 3) { eyes[1]++; if (['#73894a', '#4a86ae', '#5f8d8a'].includes(man.eyes.iris)) eyes[0]++; }
      }
      const all = pairs(seen); least = Math.min(least, ...all); bad += all.filter((d) => d < APART).length; perSquad.push(new Set(seen.map((one) => one.face)).size); rows.heads = Math.max(rows.heads, most(seen.map((one) => one.face))); rows.hairs = Math.max(rows.hairs, most(seen.map((one) => one.hair)));
      if (most(seen.map((one) => one.face)) > MOST_HEADS) crowded++; const first = seen.slice(0, 18), grin = first.filter((one) => one.mood === 'grin').length; sumGrin += grin; grins.push(grin); grims.push(seen.filter((one) => one.mood === 'grumpy').length); expect(seen.filter((one) => STYLES[one.hair] === 'spikes').length).toBeLessThan(2);
    }
    expect(bad).toBe(0); expect(crowded).toBeLessThan(5); expect(rows.hairs).toBeLessThanOrEqual(MOST_HAIRS); expect(Math.min(...grins)).toBeGreaterThanOrEqual(3); expect(Math.max(...grims)).toBeLessThanOrEqual(4); expect(loads[3] + loads[4]).toBe(0); expect(over / men).toBeLessThan(0.05);
  });

  it('gives squads out of saves new heads and leaves everything else alone', () => {
    let close = 0, twins = 0, all = 0, before = 0, heads = 0, old = 0, title = 0;
    for (const squad of squads) {
      const men = squad.map((p) => ({ visuals: p.visuals, facts: factsOf(p) })), dealt = recastSquad(men), seen = dealt.map((one) => impressionOf(one)), d = pairs(seen); title += seen.filter((one) => { const hair = STYLES[one.hair]; return TITLE_HAIR[one.face] === (AS_MEN[hair] ?? hair); }).length; expect(recastSquad(men)).toEqual(dealt);
      dealt.forEach((one, i) => { expect({ ...one, headShape: 0 }).toEqual({ ...squad[i].visuals, headShape: 0 }); const face = seen[i].face; if (squad[i].age < HEAD_YEARS[face][0] || squad[i].age > HEAD_YEARS[face][1]) old++; });
      all += d.length; close += d.filter((v) => v < APART).length; twins += d.filter((v) => v < 2).length; before += pairs(squad.map((p) => impressionOf(p.visuals))).filter((v) => v < APART).length; heads = Math.max(heads, most(seen.map((one) => one.face)));
    }
    expect(old).toBe(0); expect(twins).toBe(0); expect(title).toBe(0);
  });

  it('takes an old career over once and changes nothing but the head', () => {
    const game = createNewGame({ managerName: 'Karl', clubName: 'Old FC', seed: 8127 });
    const old = (players: Player[]) => players.forEach((player) => { player.visuals = { ...createPlayerVisualIdentity(player.id) }; });
    for (const team of game.teams) old(team.players);
    old(game.transfers.freeAgents);
    const fresh = game.teams[1].players[4], newcomer = createNewGame({ managerName: 'Karl', clubName: 'Old FC', seed: 1 }).teams[0].players[3].visuals;
    fresh.visuals = newcomer;
    const loaded = ensureGameVisuals(game), again = ensureGameVisuals(loaded);
    expect(again.teams).toEqual(loaded.teams);
    expect(loaded.teams[1].players[4].visuals).toEqual(newcomer);
    for (const [t, team] of loaded.teams.entries()) {
      team.players.forEach((player, i) => { expect(player.visuals.headShape).toBeGreaterThanOrEqual(HEAD_BASE); expect({ ...player.visuals, headShape: 0 }).toEqual({ ...game.teams[t].players[i].visuals, headShape: 0 }); });
      expect(new Set(team.players.map((player) => impressionOf(player.visuals).face)).size).toBeGreaterThan(6);
    }
    expect(loaded.transfers.freeAgents.every((player) => player.visuals.headShape >= HEAD_BASE)).toBe(true);
  });

  it('keeps what is stored and is always the same', () => {
    for (const p of squads.slice(0, 40).flat()) {
      const a = castPlayer(p.visuals, factsOf(p)), look = resolvePlayerLook(p.visuals);
      expect(castPlayer(structuredClone(p.visuals), factsOf(p))).toEqual(a);
      expect(SKIN_COLORS).toEqual([...SKINS]); expect(HAIR_COLORS).toEqual([...HAIRS]); expect(a.skin).toBe(SKINS[p.visuals.skinTone]); expect(a.hair).toBe(HAIRS[p.visuals.hairColor]); expect(a.style ?? 'bald').toBe(STYLES[p.visuals.hairStyle]); expect(a.heightCm).toBe(look.body.heightCm);
      const boy = p.age < BEARD_FROM && p.visuals.facialHair > 1;
      // A stored beard of a boy is down or a close shadow until he is a man; what is stored does not change.
      if (boy) { expect(a.whiskers?.beard).toBeUndefined(); expect(a.whiskers?.tache).toBeUndefined(); expect(!!a.whiskers?.fluff || !!a.whiskers?.stubble).toBe(true); }
      else expect([!a.whiskers, !!a.whiskers?.stubble, !!a.whiskers?.tache && !a.whiskers.beard, a.whiskers?.beard === 'goatee', a.whiskers?.beard === 'beard-short', a.whiskers?.beard === 'beard-full'].indexOf(true)).toBe(p.visuals.facialHair);
      // Another season, another club, more strength: the same head.
      const later = castPlayer(p.visuals, { ...factsOf(p), age: p.age + 9, physical: 95, group: 'MID', personality: 'flair' }); expect(later.face).toBe(a.face); if (!boy) expect(later.whiskers).toEqual(a.whiskers); else expect(!!later.whiskers?.beard || !!later.whiskers?.tache).toBe(p.age + 9 >= BEARD_FROM);
    }
  });

  it('has a part for every number of the catalogue and follows a look made by hand', () => {
    // A shaved head is painted and needs no part; every other number has its shape.
    for (const style of STYLES.slice(1)) if (style !== 'buzz') expect(HEAD_PARTS).toContain(style);
    const visuals = squads[0][0].visuals, look = createPlayerLook(visuals);
    for (let shape = 0; shape < HEAD_SHAPES; shape++) for (let style = 0; style < STYLES.length; style++) for (let beard = 0; beard < 6; beard++) {
      const man = castPlayer(visuals, {}, { ...look, face: { ...look.face, shape }, hair: { style, color: 3, beard } });
      expect(man.face).toBe(headOf(shape, 1, true)); expect(MOODS).toContain(restingMood(shape, 1)); expect(man.style).toBe(style ? STYLES[style] : null); if (man.whiskers?.beard) expect(HEAD_PARTS).toContain(man.whiskers.beard); if (man.whiskers?.tache) expect(HEAD_PARTS).toContain(man.whiskers.tache);
    }
  });

  it('keeps every body inside the measured limits and grows without jumps', () => {
    let jump = 0;
    for (const frame of Object.keys(FRAMES) as (keyof typeof FRAMES)[]) for (let seed = 0; seed < 60; seed++) {
      let before: Record<string, number> | null = null;
      for (let age = 16; age <= 40; age++) { const body = bodyOf(frame, seed, { age, physical: 20 + seed, pace: 99 - seed }) as unknown as Record<string, number>; for (const [key, [low, high]] of Object.entries(BODY_LIMITS)) { expect(body[key]).toBeGreaterThanOrEqual(low); expect(body[key]).toBeLessThanOrEqual(high); if (before) jump = Math.max(jump, Math.abs(body[key] - before[key])); } before = body; }
    }
    expect(jump).toBeLessThan(0.05);
  });

  const shadeOf = (hex: string) => new THREE.Color(hex), BROWS = ['#141116', '#201412', '#33201a', '#4a2d1c', '#623a1e', '#7d5527', '#8d713f', '#52201c'];

  it('keeps stubble and clipped hair darker than every skin, whatever the colour of the hair', () => {
    let stubble = 0, shaved = 0, at = '';
    SKINS.forEach((skin, s) => HAIRS.forEach((hair, h) => { for (const grey of [0, 0.3, 0.6, 1]) {
      const light = bright(shadeOf(skin)), most = bright(stubbleTone(shadeOf(skin), shadeOf(BROWS[h]), grey)) / light; if (most > stubble) { stubble = most; at = `skin ${s} hair ${h} grey ${grey}`; }
      if (!grey) shaved = Math.max(shaved, bright(shavedTone(shadeOf(skin), shadeOf(hair))) / light);
    } }));
    expect(stubble).toBeLessThanOrEqual(STUBBLE_MOST + 1e-6); expect(shaved).toBeLessThanOrEqual(SHAVED_MOST + 1e-6);
  });

  it('greys brows with the hair and without a jump', () => {
    const man = { brow: BROWS[1], grey: 0 } as never; let before = bright(browOf(man)), jump = 0;
    for (let grey = 0.02; grey <= 1.001; grey += 0.02) { const now = bright(browOf({ brow: BROWS[1], grey } as never)); expect(now).toBeGreaterThanOrEqual(before - 1e-6); jump = Math.max(jump, now - before); before = now; }
    expect(before).toBeGreaterThan(0.2); expect(jump).toBeLessThan(0.05);
  });

  const ONCE = ['spikes', 'undercut', 'mohawk', 'bun', 'mane', 'bald', 'band', 'flat-top'];

  it('keeps its limits in 200 squads: groups, loud styles, ugly pairs and the six of the title', () => {
    let alike = 0, words = 0, long = 0, once = 0, ugly = 0, title = 0; const why = new Map<string, number>(), full = { same: 0, neighbours: 0, chin: 0, crossed: 0 };
    for (const squad of squads) {
      const seen: Impression[] = [], men = squad.map((p) => { const facts = factsOf(p), made = dealIdentity(p.visuals, facts, seen), one = impressionOf(made); seen.push(one); const bad = uglyOf(one, p.age); if (bad) { ugly++; why.set(bad, (why.get(bad) ?? 0) + 1); } const hair = STYLES[one.hair]; if (TITLE_HAIR[one.face] === (AS_MEN[hair] ?? hair)) title++; return castPlayer(made, facts); });
      alike = Math.max(alike, most(seen.map(describes))); if (most(seen.map(describes)) > MOST_ALIKE) words++; long = Math.max(long, seen.filter((one) => isLong(one.hair)).length); once = Math.max(once, ...ONCE.map((id) => seen.filter((one) => STYLES[one.hair] === id).length));
      for (const [count, perRow] of [[18, 9], [11, 6], [11, 11]] as const) {
        const first = men.slice(0, count), { order, stances } = lineUp(first, perRow); expect([...order].sort((a, b) => a - b)).toEqual(first.map((_, i) => i));
        order.forEach((who, k) => { if (k % perRow && first[order[k - 1]].face === first[who].face) full.same++; if (k % perRow && stances[k - 1] === stances[k]) full.neighbours++; });
        full.chin = Math.max(full.chin, stances.filter((id) => id === 'chin').length); full.crossed = Math.max(full.crossed, stances.filter((id) => id === 'arms-crossed').length);
        order.forEach((who, k) => { if (stances[k] === 'arms-crossed') expect(first[who].stances).toContain('arms-crossed'); });
      }
    }
    expect(words).toBe(0); expect(long).toBeLessThanOrEqual(MOST_LONG); expect(once).toBe(1); expect(ugly).toBe(0); expect(title).toBe(0); expect(full.same).toBe(0); expect(full.neighbours).toBe(0); expect(full.chin).toBeLessThanOrEqual(2); expect(full.crossed).toBeLessThanOrEqual(2);
  });

  it('deals waxed moustaches seldom and the hook to nobody', () => {
    const count = new Map<string, number>(); let all = 0;
    for (const squad of squads) { const seen: Impression[] = []; for (const p of squad) { const facts = factsOf(p), made = dealIdentity(p.visuals, facts, seen), man = castPlayer(made, facts); seen.push(impressionOf(made)); expect(man.hook).toBeFalsy(); if (man.whiskers?.tache && !man.whiskers.beard) { all++; count.set(man.whiskers.tache, (count.get(man.whiskers.tache) ?? 0) + 1); } } }
    expect((count.get('tache-curl') ?? 0) / all).toBeLessThan(0.10); expect((count.get('tache-trim') ?? 0) / all).toBeGreaterThan(0.5);
  });

  it('tapes a leg in a colour that is seen on this skin and beside this kit', () => {
    let least = Infinity, at = '';
    for (const [i, main] of ['#18bb99', '#f5d042', '#35a7ff', '#ffffff', '#101418', '#d92b3a', '#8f7bff', '#ff6fae'].entries()) { const kit = createClubVisualIdentity('Test', 'TST', main, '#102844', i).kits.home; for (const skin of SKINS) for (const accent of ['#f5d042', '#35a7ff', '#ff6fae', '#8f7bff', '#4be3c1', '#f6f1df']) {
      const tape = tapeColor(accent, shadeOf(skin), kit), now = Math.min(...[skin, kit.shirt, kit.shorts, kit.socks].map((hex) => apart(tape, shadeOf(hex)))); if (now < least) { least = now; at = `${main} on ${skin}`; }
    } }
    expect(least).toBeGreaterThan(0.15);
  });
});
