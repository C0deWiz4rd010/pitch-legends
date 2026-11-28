import { Injectable, inject } from '@angular/core';
import { recordClubMovement } from '../career/club-season';
import { addChronicle } from '../rpg/story';
import { playerName } from '../ratings';
import { autoFillLineup } from '../../data/generators';
import { ScoutAssignment } from '../../models/career.model';
import { MAX_SQUAD_SIZE, reservedSquadSize } from '../transfer-engine';
import { startScoutAssignment } from '../career/scouting';
import { GameStateService } from './game-state.service';
import { MetaService } from './meta.service';
import type { Position } from '../../models/enums';
import { setYouthFocus } from '../rpg/youth-development';

/** Academy decisions and scout assignments of the player's club. */
@Injectable({ providedIn: 'root' })
export class CareerService {
  private readonly gs = inject(GameStateService);
  private readonly meta = inject(MetaService);

  promoteProspect(playerId: string): { ok: boolean; reason?: 'full' | 'missing' } {
    let result: { ok: boolean; reason?: 'full' | 'missing' } = { ok: false, reason: 'missing' };
    this.gs.mutate((draft) => {
      const club = draft.teams.find((team) => team.id === draft.clubId);
      const prospect = draft.academy?.prospects.find((candidate) => candidate.id === playerId);
      if (!club || !prospect) return;
      if (reservedSquadSize(draft, club) >= MAX_SQUAD_SIZE) { result = { ok: false, reason: 'full' }; return; }
      const used = new Set(club.players.map((player) => player.kitNumber));
      while (used.has(prospect.kitNumber)) prospect.kitNumber = prospect.kitNumber >= 99 ? 24 : prospect.kitNumber + 1;
      club.players.push(prospect);
      const { season, currentWeek: week } = draft.league;
      addChronicle(prospect, { kind: 'academyPromotion', season, week, params: { club: club.name } });
      recordClubMovement(draft, { id: `academy-${prospect.id}`, kind: 'academy', name: playerName(prospect), week }, prospect);
      draft.academy.prospects = draft.academy.prospects.filter((candidate) => candidate.id !== playerId);
      autoFillLineup(club);
      result = { ok: true };
    });
    if (result.ok) this.meta.record({ type: 'academy-promoted' });
    return result;
  }

  releaseProspect(playerId: string): void {
    this.gs.mutate((draft) => {
      if (draft.academy) draft.academy.prospects = draft.academy.prospects.filter((candidate) => candidate.id !== playerId);
    });
  }

  developYouth(playerId: string, position: Position, mentorId?: string): boolean {
    let changed = false;
    this.gs.mutate((draft) => {
      const club = draft.teams.find((team) => team.id === draft.clubId);
      if (!club) return;
      const player = club.players.find((candidate) => candidate.id === playerId)
        ?? draft.academy.prospects.find((candidate) => candidate.id === playerId);
      if (player) changed = setYouthFocus(player, position, mentorId, club.players);
    });
    return changed;
  }

  startScout(regionId: string, group: ScoutAssignment['positionGroup']): { ok: boolean; reason?: string } {
    let result: { ok: boolean; reason?: string } = { ok: false, reason: 'club' };
    this.gs.mutate((draft) => { result = startScoutAssignment(draft, regionId, group); });
    return result;
  }
}
