import { Foot, Position, PositionGroup } from '../models/enums';
import { SquadRole } from '../models/transfer.model';

type Locale = 'de' | 'en';
type Words = readonly [de: string, en: string];
const say = (words: Words, locale: Locale) => words[locale === 'de' ? 0 : 1];

const POSITIONS: Record<Position, Words> = {
  GK: ['Torwart', 'Goalkeeper'],
  RB: ['Rechtsverteidiger', 'Right-back'], LB: ['Linksverteidiger', 'Left-back'],
  CB: ['Innenverteidiger', 'Centre-back'], RCB: ['Innenverteidiger rechts', 'Right centre-back'], LCB: ['Innenverteidiger links', 'Left centre-back'],
  RWB: ['Schienenspieler rechts', 'Right wing-back'], LWB: ['Schienenspieler links', 'Left wing-back'],
  CDM: ['Sechser', 'Holding midfielder'], CM: ['Zentrales Mittelfeld', 'Central midfielder'], CAM: ['Zehner', 'Attacking midfielder'],
  RM: ['Rechtes Mittelfeld', 'Right midfielder'], LM: ['Linkes Mittelfeld', 'Left midfielder'],
  RW: ['Rechtsaußen', 'Right winger'], LW: ['Linksaußen', 'Left winger'],
  CF: ['Hängende Spitze', 'Second striker'], ST: ['Mittelstürmer', 'Striker'],
};
const GROUPS: Record<PositionGroup, Words> = { GK: ['Tor', 'Goal'], DEF: ['Abwehr', 'Defence'], MID: ['Mittelfeld', 'Midfield'], ATT: ['Angriff', 'Attack'] };
const COUNTRIES: Record<string, string> = { Germany: 'Deutschland', England: 'England', France: 'Frankreich', Spain: 'Spanien', Italy: 'Italien', Brazil: 'Brasilien', Netherlands: 'Niederlande', Poland: 'Polen' };
const FEET: Record<Foot, Words> = { Left: ['linker Fuß', 'left-footed'], Right: ['rechter Fuß', 'right-footed'], Both: ['beidfüßig', 'two-footed'] };
const ROLES: Record<SquadRole, Words> = { prospect: ['Talent', 'Prospect'], rotation: ['Rotation', 'Rotation'], starter: ['Stammspieler', 'Starter'], star: ['Star', 'Star'] };

/** The position in words; lists with little room keep the short code. */
export const positionName = (position: Position, locale: Locale) => say(POSITIONS[position] ?? [position, position], locale);
export const groupName = (group: PositionGroup, locale: Locale) => say(GROUPS[group], locale);
/** Saves keep the English name; an unknown country stays as it is. */
export const countryName = (country: string, locale: Locale) => (locale === 'de' ? COUNTRIES[country] ?? country : country);
export const footName = (foot: Foot, locale: Locale) => say(FEET[foot] ?? [foot, foot], locale);
export const squadRoleName = (role: SquadRole, locale: Locale) => say(ROLES[role], locale);
