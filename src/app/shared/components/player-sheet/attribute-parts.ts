import { AttributeSources, attributeSources } from '../../../core/rpg/stat-block';
import { AttributeKey } from '../../../models/enums';
import { Player } from '../../../models/player.model';

/** What an attribute is made of. Asked for several times a picture, so it is kept per player as long as nothing about him changes. */
const memo = new WeakMap<Player, { stamp: string; byKey: Map<AttributeKey, AttributeSources> }>();

export function partsOf(player: Player, key: AttributeKey): AttributeSources {
  const stamp = JSON.stringify([
    player.attributes,
    player.form,
    player.morale,
    player.fitness,
    player.traitIds,
    player.talentRanks,
    player.equipment,
    player.training?.buffs,
    player.dna?.quirks,
  ]);
  let entry = memo.get(player);
  if (entry?.stamp !== stamp) memo.set(player, (entry = { stamp, byKey: new Map() }));
  let parts = entry.byKey.get(key);
  if (!parts) entry.byKey.set(key, (parts = attributeSources(player, key, player.position)));
  return parts;
}

export const valueOf = (player: Player, key: AttributeKey): number =>
  Math.round(partsOf(player, key).total);

/** "Basis 65, Talente +3, Training +1" */
export function sourceLine(player: Player, key: AttributeKey, locale: 'de' | 'en'): string {
  const parts = partsOf(player, key),
    de = locale === 'de',
    number = (value: number) =>
      (Math.round(value * 10) / 10).toLocaleString(de ? 'de-DE' : 'en-GB').replace('-', '−'),
    signed = (value: number) => (value > 0 ? '+' : '') + number(value);
  const line = [`${de ? 'Basis' : 'Base'} ${number(parts.base)}`];
  const add = (value: number, nameDe: string, nameEn: string) => {
    if (Math.abs(value) >= 0.05) line.push(`${de ? nameDe : nameEn} ${signed(value)}`);
  };
  add(parts.talents, 'Talente', 'talents');
  add(parts.traits, 'Eigenschaften', 'traits');
  add(parts.training, 'Training', 'training');
  add(parts.quirks, 'Macken', 'quirks');
  add(parts.state, 'Tagesform', 'form of the day');
  return line.join(', ');
}
