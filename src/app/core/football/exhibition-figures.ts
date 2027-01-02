import { Team } from '../../models/team.model';
import { StudioFigure } from '../services/player-library.service';
import { setPlayerAppearance } from '../player-appearance';
import { dealSquad } from '../player-casting';
import { createPlayerVisualIdentity } from '../visual-identity';

export function regenerateExhibitionLooks(team: Team, seed: number): void {
  for (const player of team.players) {
    player.visuals = createPlayerVisualIdentity(`${team.id}|${player.id}|exhibition-look|${seed}`);
    delete player.appearanceOverride;
  }
  dealSquad(team.players);
}

/** Exhibition teams are fresh copies. Keep the slot's ID, rules, role and playing attributes. */
export function applyExhibitionFigure(team: Team, slotId: string, figure: StudioFigure): boolean {
  const slot = team.formation.slots.find(candidate => candidate.id === slotId);
  const player = team.players.find(candidate => candidate.id === slot?.playerId);
  if (!player || player.positionGroup !== figure.group) return false;
  setPlayerAppearance(player, figure.look);
  if (figure.firstName || figure.lastName) {
    player.firstName = figure.firstName;
    player.lastName = figure.lastName;
  }
  return true;
}
