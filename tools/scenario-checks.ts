import type { ArcadeMatch } from '../src/app/core/services/arcade-match';
import { Rng } from '../src/app/core/util';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';

/* What the specs of scenarios and of free training share. */

/** Somebody who presses everything there is, a while each. */
export function restlessPlayer(seed: number): () => MatchCommand {
  const rng = new Rng(seed);
  let command: MatchCommand = EMPTY_MATCH_COMMAND, left = 0;
  return () => {
    if (left-- <= 0) {
      left = rng.int(3, 25);
      const [moveX, moveY] = [rng.float(-1, 1), rng.float(-1, 1)];
      command = {
        ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX, moveY, aimX: moveX, aimY: moveY, sprint: rng.bool(), pass: rng.bool(0.2), through: rng.bool(0.1), lob: rng.bool(0.1), shoot: rng.bool(0.25),
        skill: rng.bool(0.2), switchPlayer: rng.bool(0.2), jockey: rng.bool(0.2), request: rng.bool(0.1), modifier: rng.bool(0.1), keeperRush: rng.bool(0.05),
      };
    }
    return command;
  };
}

/** Everything a setup decides, without what is the match around it: clock, score, dice. */
export function begin(match: ArcadeMatch) {
  const { stoppage: _time, opponentSubs: _subs, subbedOutIds: _off, ...football } = match.football;
  return JSON.stringify({
    football, rule: match.rule, phase: match.phase, paused: match.paused, ball: match.ball, selected: match.selectedPlayerId, previousInput: match.previousInput, actionHeld: match.actionHeld,
    power: match.actionPower, shot: match.activeShot, passer: match.lastPasser, receiver: match.intendedReceiverId, offside: match.pendingOffsideTargetId, passOrigin: match.passOriginX,
    owner: [match.lastOwnerId, match.lastOwnerSide], gained: match.possessionGainedTick, focus: match.focus, ultimate: [match.ultimateUntil, match.ultimateUser],
    replay: [match.replayBuffer.latest().length, match.frozenReplay.length],
    actors: match.actors.map(({ player, stats: _block, animationDistance: _drawn, actionStartedTick, sig, ...actor }) => ({ ...actor, id: player.id, since: match.tick - actionStartedTick, sig: sig?.map(({ until, readyAt, awake }) => [until, readyAt, awake]) })),
  });
}
