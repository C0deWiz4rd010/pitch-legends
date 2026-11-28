import type { PositionGroup } from '../../models/enums';
import type { MatchParticipation, Side, SignatureReport } from '../../models/match.model';
import type { Player } from '../../models/player.model';
import { playerName } from '../ratings';
import { clamp, Rng, round } from '../util';
import { Cond } from './conditions';
import { roleActionCount } from './role-contributions';
import { createRuntimes } from './signatures';

interface SignatureEstimate {
  player: Player;
  group: PositionGroup;
  appearance: MatchParticipation;
  side: Side;
  shotsAgainst: number;
  passesReceived: number;
  goalDifference: number;
  goals: number;
}

/** Estimates activation from the real trigger catalog and the background match's sampled opportunities. */
export function estimateSignatureReports(context: SignatureEstimate, rng: Rng): SignatureReport[] {
  const { player, group, appearance, side, shotsAgainst, passesReceived, goals } = context;
  if (appearance.minutes <= 0 || !appearance.roleActions) return [];
  const actions = appearance.roleActions;
  const ballWon = appearance.interceptions + actions.tacklesWon + actions.saves;
  const forward = actions.progressivePasses + actions.qualityShots;
  const opportunities = {
    ballWon,
    ballLost: passesReceived,
    passReceived: passesReceived,
    skillWon: Math.round(forward / 3),
    shotAgainst: shotsAgainst,
    bigChanceAgainst: Math.round(shotsAgainst / 5),
  };
  return createRuntimes(player.dna).flatMap(({ state, definition, seconds, cooldown }) => {
    const trigger = definition.trigger;
    const eligible =
      trigger.kind === 'event'
        ? Math.min(
            opportunities[trigger.event],
            trigger.requires ? conditionOpportunities(context, trigger.requires) : Infinity,
          )
        : Math.max(0, ...trigger.any.map((mask) => conditionOpportunities(context, mask)));
    const window = trigger.kind === 'event' ? seconds : 7;
    const duration = appearance.minutes * 4;
    // A positional window can recur as teams change ends or trade possession between sampled actions.
    const trials =
      trigger.kind === 'event'
        ? Math.min(Math.ceil(duration / (window + cooldown)), eligible)
        : Math.min(24, Math.round(eligible * 1.6));
    const activations = sample(rng, trials, 0.8);
    if (!activations) return [];
    const minAwake = trigger.kind === 'event' ? 0.05 : 0.18;
    const awake = clamp((activations * window) / duration, minAwake, 0.55);
    const awakeGoals = sample(rng, goals, awake);
    const shots = awakeGoals + sample(rng, actions.qualityShots - goals, awake);
    const roleActions =
      group === 'ATT' ? 0 : sample(rng, roleActionCount(group, appearance), awake);
    return [
      {
        playerId: player.id,
        playerName: playerName(player),
        side,
        signatureId: state.id,
        name: state.name,
        activations,
        shots,
        xG: round(awakeGoals * 0.32 + (shots - awakeGoals) * 0.19, 2),
        goals: awakeGoals,
        roleActions,
      },
    ];
  });
}

function conditionOpportunities(context: SignatureEstimate, mask: number): number {
  const { appearance, group, passesReceived, shotsAgainst, goalDifference } = context;
  const actions = appearance.roleActions!;
  const forward = actions.progressivePasses + actions.qualityShots;
  if (mask & Cond.late && appearance.minutes < 75) return 0;
  if (mask & Cond.winning && goalDifference <= 0) return 0;
  if (mask & Cond.losing && goalDifference >= 0) return 0;
  if (mask & Cond.facingShot) return shotsAgainst;
  if (mask & Cond.inOppBox) return actions.qualityShots + (group === 'ATT' ? 1 : 0);
  if (mask & Cond.inOwnBox) return group === 'GK' || group === 'DEF' ? shotsAgainst : 0;
  if (mask & Cond.inOppHalf)
    return forward + (group === 'MID' || group === 'ATT' ? passesReceived : 0);
  if (mask & Cond.outOfPossession)
    return appearance.interceptions + actions.tacklesWon + passesReceived;
  if (mask & Cond.underPressure) return passesReceived + forward;
  if (mask & Cond.counter) return group === 'GK' ? 0 : Math.ceil((forward + passesReceived) / 2);
  return appearance.minutes >= 60 ? 2 : 0;
}

function sample(rng: Rng, trials: number, chance: number): number {
  let hits = 0;
  for (let index = 0; index < trials; index++) if (rng.bool(chance)) hits++;
  return hits;
}
