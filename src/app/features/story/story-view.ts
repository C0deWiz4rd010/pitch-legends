import { Injectable, inject } from '@angular/core';
import { PLACE_WORDS } from '../../data/story-mode/atlas-words';
import { buildingOf, findOf } from '../../data/story-mode/finds';
import { VOICES, VoiceId, personSpec } from '../../data/story-mode/people';
import { promiseOf } from '../../data/story-mode/promises';
import type { Pair, SchoolStyle } from '../../data/story-mode/school-words';
import { STAFF } from '../../data/story-mode/staff';
import { HOME_SCHOOL, RIVAL_KEEPERS, RIVAL_SCHOOL } from '../../data/story-mode/written-schools';
import { PART_WORDS, TIER_WORDS, YEAR_TITLES, ENDLESS_TITLE } from '../../data/story-mode/year-words';
import { getQuirk } from '../../data/quirks';
import { getTrait } from '../../data/traits';
import type { Change, StoryState } from '../../models/story-mode.model';
import type { PositionGroup } from '../../models/enums';
import type { Player } from '../../models/player.model';
import type { Team } from '../../models/team.model';
import type { Stop } from '../../core/schoolworld/term-path';
import { School, schoolOf } from '../../core/schoolworld/world';
import { I18nService } from '../../core/services/i18n.service';
import { StoryService } from '../../core/services/story.service';
import { firstMeeting } from '../../core/story/cast';
import { ourTeam, theirTeam } from '../../core/story/match';
import type { Choice, Effect, Who } from '../../core/story/scene';
import { byId, playerOf, storyId } from '../../core/story/squad';
import { attributeName } from '../../shared/attribute-name';
import { hash32 } from '../../core/visual-identity';

export interface Face { name: string; role: string; player: Player | null; team: Team | null }

const GROUPS: Record<PositionGroup, Pair> = { GK: ['Tor', 'Goal'], DEF: ['Abwehr', 'Defence'], MID: ['Mittelfeld', 'Midfield'], ATT: ['Angriff', 'Attack'] };
const STYLE_NAMES: Record<SchoolStyle, { name: Pair; text: Pair }> = {
  balanced: { name: ['Ausgewogen', 'Balanced'], text: ['Von allem etwas.', 'A bit of everything.'] },
  possession: { name: ['Ballbesitz', 'Possession'], text: ['Kurze Pässe, viel Geduld.', 'Short passes, plenty of patience.'] },
  gegenpress: { name: ['Pressing', 'High press'], text: ['Früh stören. Kostet Kraft.', 'Close them down early. Tiring.'] },
  counter: { name: ['Konter', 'Counter-attack'], text: ['Hinten warten, vorn laufen.', 'Wait at the back, run at the front.'] },
  'low-block': { name: ['Abwehrriegel', 'Low block'], text: ['Fünf hinten. Schön ist das nicht.', 'Five at the back. Nobody calls it pretty.'] },
  wing: { name: ['Über außen', 'Wing play'], text: ['Breit stehen, flanken.', 'Stay wide and cross.'] },
};

/** Turns what the story knows into what a page shows: names, faces, kits and sentences. */
@Injectable({ providedIn: 'root' })
export class StoryView {
  private readonly i18n = inject(I18nService);
  private readonly service = inject(StoryService);
  private readonly teams = new Map<string, Team>();

  text(de: string, en: string): string { return this.i18n.pick(de, en); }
  pair(pair: Pair | readonly [string, string]): string { return this.i18n.pick(pair[0], pair[1]); }
  both(words: { de: string; en: string }): string { return this.i18n.pick(words.de, words.en); }

  year(s: Pick<StoryState, 'year'>): string { return this.pair(YEAR_TITLES[s.year - 1] ?? ENDLESS_TITLE); }
  part(part: keyof typeof PART_WORDS): string { return this.pair(PART_WORDS[part]); }
  tier(tier: keyof typeof TIER_WORDS): string { return this.pair(TIER_WORDS[tier]); }
  group(group: PositionGroup | 'all'): string { return group === 'all' ? this.text('Alle', 'Everybody') : this.pair(GROUPS[group]); }
  style(style: SchoolStyle): { name: string; text: string } { return { name: this.pair(STYLE_NAMES[style].name), text: this.pair(STYLE_NAMES[style].text) }; }

  school(id: string): School | null { const world = this.service.world(); return world && id !== HOME_SCHOOL.id ? schoolOf(world, id) ?? null : null; }
  call(id: string): string { const school = this.school(id); return this.both(school ? school.call : HOME_SCHOOL.call); }

  /** Where a stop of the term lies. */
  place(s: StoryState, stop: Stop): string {
    if (stop.school) return this.call(stop.school);
    if (stop.kind === 'feud') return this.call(RIVAL_SCHOOL);
    const names = PLACE_WORDS[stop.place];
    return names.length ? this.both(names[hash32(`${s.word}|${stop.place}`) % names.length]) : '';
  }

  ourKit(): Team { return this.team('home', () => ourTeam({ players: [], finds: [], tonic: [], trust: {}, out: {}, links: {}, style: 'balanced' } as unknown as StoryState, { small: false } as never, [])); }
  /** The side of a school with its captain, for faces and kits. */
  side(school: School): Team { return this.team(`${school.id}|${school.captain.lastName}`, () => theirTeam(school, 60, false)); }
  captain(school: School): Face { const team = this.side(school), player = team.players.find((p) => p.id === team.tactics.captainId) ?? null; return { name: `${school.captain.firstName} ${school.captain.lastName}`, role: this.text(`Kapitän, ${school.call.de}`, `Captain, ${school.call.en}`), player, team }; }
  /** Voigt is no captain. He is only there. */
  private voigt(school: School): Pick<Face, 'player' | 'team'> { const team = this.side(school); return { player: team.players.find((p) => p.lastName === RIVAL_KEEPERS.voigt.lastName) ?? null, team }; }

  man(s: StoryState, id: string): Player | undefined { return byId(s.players, id) ?? s.gone.find((g) => g.id === id)?.player; }
  first(s: StoryState, id: string): string { return this.man(s, id)?.firstName ?? personSpec(id)?.firstName ?? id; }

  /** A half sentence from a list, on its own feet. */
  sentence(pair: readonly string[]): string { const text = this.pair(pair as Pair); return `${text[0].toUpperCase()}${text.slice(1)}.`; }

  /** Who stands behind a word of a scene. */
  face(s: StoryState, who: Who, cast: readonly string[], school?: string): Face {
    const id = who === 'A' ? cast[0] : who === 'B' ? cast[1] : who === 'C' ? cast[2] : who;
    const man = this.man(s, id);
    if (man) return { name: `${man.firstName} ${man.lastName}`, role: this.job(s, id), player: man, team: this.ourKit() };
    if (id === 'reimers' || id === 'quast') return { name: this.pair(VOICES[id].name), role: this.pair(VOICES[id].role), ...this.staff(id) };
    const world = this.service.world(), theirs = { klaasen: 'werft', tiedemann: 'fisch', reuth: 'ober' }[id as string];
    if (world && id === 'voigt') return { name: this.pair(VOICES.voigt.name), role: this.pair(VOICES.voigt.role), ...this.voigt(schoolOf(world, RIVAL_SCHOOL)) };
    if (world && theirs) return { ...this.captain(schoolOf(world, theirs)), role: this.pair(VOICES[id as VoiceId].role) };
    void school;
    const voice = VOICES[id as VoiceId];
    return { name: voice ? this.pair(voice.name) : id, role: voice ? this.pair(voice.role) : '', player: null, team: null };
  }

  /** Why somebody cannot play. */
  absence(s: StoryState, id: string): string { return { hurt: this.text('verletzt', 'injured'), red: this.text('gesperrt', 'suspended'), detention: this.text('sitzt nach', 'in detention'), away: this.text('fehlt', 'away') }[s.why[id] ?? 'away']; }

  /** The first match against a school in an earlier year, as a sentence. */
  meeting(s: StoryState, school: string): string {
    const first = firstMeeting(s, school);
    return first ? this.text(`Das erste Mal, Jahr ${first.year}, ${this.part(first.part)}: ${first.goals}:${first.against}.`, `The first time, year ${first.year}, ${this.part(first.part).toLowerCase()}: ${first.goals}–${first.against}.`) : '';
  }

  job(s: StoryState, id: string): string { const spec = personSpec(id); return spec ? this.pair(spec.job) : s.about[id] ? this.pair(s.about[id].job) : ''; }

  /** Puts the names into a line. */
  fill(s: StoryState, text: string, cast: readonly string[], school?: string): string {
    const there = school ? this.school(school) : null, cup = s.tournament;
    return text.replace(/\{(A|B|C|hero|school|captain|cup|games)\}/g, (_, key: string) => {
      if (key === 'hero') return s.hero.firstName;
      if (key === 'school') return there ? this.both(there.call) : '';
      if (key === 'captain') return there?.captain.lastName ?? '';
      if (key === 'games') return String(s.records.filter((r) => r.kind === 'tournament' || r.kind === 'final').length);
      if (key === 'cup') return cup ? this.both(cup.name) : '';
      return this.first(s, cast['ABC'.indexOf(key)] ?? '');
    });
  }

  /** What a choice gives and costs, as far as numbers decide. Everything else shows itself later. */
  hints(s: StoryState, choice: Choice, cast: readonly string[]): { sure: string[]; odds: number; good: string[]; bad: string[] } {
    const list = (effects: readonly Effect[] = []): string[] => effects.map((e) => this.effect(s, e, cast)).filter((t) => t);
    return { sure: [...list(choice.then), ...(choice.warn ? [this.pair(choice.warn)] : [])], odds: choice.risk?.odds ?? 0, good: list(choice.risk?.good), bad: list(choice.risk?.bad) };
  }

  effect(s: StoryState, e: Effect, cast: readonly string[]): string {
    const who = (w: string): string => (w === 'A' ? cast[0] : w === 'B' ? cast[1] : w === 'C' ? cast[2] : w);
    if ('mood' in e) return this.change(s, { what: 'mood', by: e.mood });
    if ('strength' in e) return this.change(s, { what: 'strength', by: e.strength });
    if ('marks' in e) return this.change(s, { what: 'marks', by: e.marks });
    if ('bricks' in e) return this.change(s, { what: 'bricks', by: e.bricks });
    if ('points' in e) return this.change(s, { what: 'points', by: e.points });
    if ('trust' in e) return this.change(s, { what: 'trust', who: who(e.trust), by: e.by });
    if ('grow' in e) return this.change(s, { what: 'grow', who: who(e.grow), key: e.key, by: e.by });
    if ('tonic' in e) return this.change(s, { what: 'grow', who: e.group, key: `${e.tonic}:next`, by: e.by });
    if ('promise' in e) return this.change(s, { what: 'promise', who: e.to, key: e.promise, by: 0 });
    if ('out' in e) return this.change(s, { what: 'injury', who: who(e.out), by: e.rounds });
    if ('plan' in e) return s.styles.includes(e.plan) ? '' : this.change(s, { what: 'plan', key: e.plan });
    if ('find' in e) return e.find === 'offer' ? this.text('eine von drei Fundsachen', 'one of three finds') : this.change(s, { what: 'find', key: e.find });
    if ('nextYear' in e) return this.change(s, { what: 'next', key: e.nextYear });
    if ('leaves' in e && e.leaves === 'A') return '';
    if ('respect' in e) return this.change(s, { what: 'respect', by: e.respect });
    if ('friction' in e) return this.change(s, { what: 'friction', by: e.friction });
    return '';
  }

  change(s: StoryState, c: Change): string {
    const by = c.by ?? 0, sign = by > 0 ? `+${round(by)}` : by < 0 ? `−${round(-by)}` : '', name = c.who ? (c.who === 'all' || c.who in GROUPS ? this.group(c.who as PositionGroup) : this.first(s, c.who)) : '', locale = this.i18n.locale();
    switch (c.what) {
      case 'mood': return this.text(`${sign} Stimmung`, `${sign} mood`);
      case 'strength': return this.text(`${sign} Kraft`, `${sign} strength`);
      case 'marks': return this.text(`${sign} Noten`, `${sign} marks`);
      case 'bricks': return this.text(`${sign} Ziegel`, `${sign} ${Math.abs(by) === 1 ? 'brick' : 'bricks'}`);
      case 'points': return this.text(`${sign} Jahrespunkte`, `${sign} points for the year`);
      case 'trust': return this.text(`${name}: ${sign} Vertrauen`, `${name}: ${sign} trust`);
      case 'respect': return this.text(`Voigt: ${sign} Achtung`, `Voigt: ${sign} respect`);
      case 'friction': return this.text(`Voigt: ${sign} Reibung`, `Voigt: ${sign} friction`);
      case 'grow': {
        const [key, next] = (c.key ?? '').split(':');
        if (!key) return this.text(`${name}: Stärke ${sign}`, `${name}: rating ${sign}`);
        return `${name}: ${attributeName(key, locale)} ${sign}${next ? this.text(' im nächsten Spiel', ' in the next match') : ''}`;
      }
      case 'trait': return this.text(`${name} kann jetzt: ${this.trait(c.key!)}`, `${name} has learnt: ${this.trait(c.key!)}`);
      case 'tamed': { const quirk = getQuirk(c.key!), what = quirk ? this.pair(quirk.name) : ''; return this.text(`${name} hat im Griff: ${what}`, `${name} has it under control: ${what}`); }
      case 'find': { const find = findOf(c.key!); return find ? this.text(`Fundsache: ${find.name[0]}`, `Find: ${find.name[1]}`) : ''; }
      case 'link': { const other = this.first(s, c.key!); return by >= 0 ? this.text(`${name} und ${other}: eingespielter`, `${name} and ${other}: better together`) : this.text(`${name} und ${other}: auf Abstand`, `${name} and ${other}: further apart`); }
      case 'promise': { const spec = promiseOf(c.key!), what = spec ? this.pair(spec.text) : ''; return by > 0 ? this.text(`Versprechen gehalten: ${what}`, `Promise kept: ${what}`) : by < 0 ? this.text(`Versprechen gebrochen: ${what}`, `Promise broken: ${what}`) : this.text(`Versprochen: ${what}`, `Promised: ${what}`); }
      case 'injury': return this.text(`${name} fehlt ${by} ${by === 1 ? 'Spiel' : 'Spiele'}`, `${name} is out for ${by} ${by === 1 ? 'match' : 'matches'}`);
      case 'plan': return this.text(`Neue Spielweise: ${this.style(c.key as SchoolStyle).name}`, `New way to play: ${this.style(c.key as SchoolStyle).name}`);
      case 'joins': return this.text(`${name} ist wieder da`, `${name} is back`);
      case 'next': return c.key === 'find' ? this.text('im Herbst: eine von drei Fundsachen', 'in autumn: one of three finds') : this.text('im Herbst: +15 Noten', 'in autumn: +15 marks');
      case 'leaves': return this.text(`${name} geht`, `${name} leaves`);
    }
  }

  trait(id: string): string { const trait = getTrait(id); return trait ? this.text(trait.nameDe ?? trait.name, trait.name) : id; }
  built(id: string): string { const building = buildingOf(id); return building ? this.pair(building.name) : id; }
  nameOf(player: Player): string { return `${player.firstName} ${player.lastName}`; }
  idOf(player: Player): string { return storyId(player); }

  private staff(id: 'reimers' | 'quast'): Pick<Face, 'player' | 'team'> {
    const { spec, jacket, trim } = STAFF[id], kit = structuredClone(this.ourKit());
    const team = this.team(id, () => { for (const one of [kit.visuals.kits.home, kit.visuals.kits.goalkeeper]) Object.assign(one, { pattern: 'solid', shirt: jacket, secondary: trim, trim, collar: 'polo' }); return kit; });
    return { player: this.faces[id] ??= { ...playerOf(spec, 7), id: `story-${id}`, positionGroup: 'DEF' }, team };
  }
  private readonly faces: Partial<Record<string, Player>> = {};

  private team(key: string, make: () => Team): Team { let team = this.teams.get(key); if (!team) this.teams.set(key, (team = make())); return team; }
}

const round = (value: number): string => String(Math.round(value * 10) / 10);
