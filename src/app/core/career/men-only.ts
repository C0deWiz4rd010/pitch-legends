import { isFemaleName, maleNameFor } from '../../data/world-generator';
import type { MatchCheckpoint } from '../../models/match.model';
import type { Player } from '../../models/player.model';
import { playerName } from '../ratings';

interface Person { id: string; firstName: string; lastName: string; nationality: string }

function isPerson(value: object): value is Person {
  const person = value as Partial<Person>;
  return typeof person.id === 'string' && typeof person.firstName === 'string' && typeof person.lastName === 'string' && typeof person.nationality === 'string';
}

/**
 * Saves from before all persons in the game were men: everybody the game itself gave a woman's name gets a man's name that depends only on his id,
 * and news, transfers and records that mention him follow. Changes the state in place; a second run finds nothing left to do.
 * `own` are the parts with names the player typed: they are never touched.
 */
export function replaceFemaleNames(state: object, own: readonly string[] = [], nameFor: (person: Person) => string = (person) => maleNameFor(person.id, person.nationality)): void {
  const renamed = new Map<string, string>();
  const visit = (value: unknown, onText?: (text: string) => string): void => {
    if (!value || typeof value !== 'object') return;
    if (!onText && isPerson(value) && isFemaleName(value.firstName, value.nationality)) {
      const before = `${value.firstName} ${value.lastName}`;
      value.firstName = nameFor(value);
      renamed.set(before, `${value.firstName} ${value.lastName}`);
    }
    for (const [key, entry] of Object.entries(value)) {
      if (value === state && own.includes(key)) continue;
      if (typeof entry !== 'string') visit(entry, onText);
      else if (onText && entry.includes(' ')) (value as Record<string, unknown>)[key] = onText(entry);
    }
  };
  visit(state);
  if (!renamed.size) return;
  const names = [...renamed.keys()].map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const mention = new RegExp(`(?<!\\p{L})(?:${names})(?!\\p{L})`, 'gu');
  visit(state, (text) => text.replace(mention, (name) => renamed.get(name)!));
}

/**
 * A match broken off before the men got their names is stored apart from the career: what it has noted so far still says the old ones. Whoever is
 * mentioned with a woman's name and the last name of a man of the two squads now bears his. Changes the checkpoint in place.
 */
export function renameInCheckpoint({ events, runtime }: MatchCheckpoint, players: readonly Player[]): void {
  const today = new Set(players.map(playerName));
  const rename = (notes: object, id: string | null): void => {
    for (const [key, text] of Object.entries(notes)) {
      if (typeof text !== 'string' || !text.includes(' ') || today.has(text)) continue;
      const meant = players.filter(({ lastName, nationality }) => text.endsWith(` ${lastName}`) && isFemaleName(text.slice(0, -lastName.length - 1), nationality));
      const man = meant.find((player) => player.id === id) ?? meant[0];
      if (man) (notes as Record<string, unknown>)[key] = playerName(man);
    }
  };
  for (const event of events) {
    rename(event, event.playerId);
    if (event.params) rename(event.params, event.playerId);
  }
  for (const entry of runtime.effects?.signatureStats ?? []) rename(entry, entry.playerId);
}
