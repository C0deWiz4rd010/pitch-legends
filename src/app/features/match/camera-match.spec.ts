import { createPracticeTeams } from '../../core/football/practice';
import { ArcadeMatch, FIELD_LENGTH, FIELD_WIDTH, MATCH_TICK } from '../../core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand, MatchConfig } from '../../models/match.model';
import { BroadcastCamera, CAMERA_PRESETS, CameraOptions, inPicture } from './broadcast-camera';
import { cameraScene } from './camera-scene';
import { clearHeight, coveredCorners, hudLayout, inShares } from './hud-layout';

/** Runs at the goal and passes as soon as he has had the ball for a moment: the press comes while the camera is still on its way to him. */
function passer(match: ArcadeMatch): () => MatchCommand {
  let held = 0, rest = 0;
  return () => {
    const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId)!, way = match.attackDirection(match.controlledSide), command: Partial<MatchCommand> = {};
    if (match.rule.phase !== 'playing' && match.rule.phase !== 'advantage') { held = 0; return { ...EMPTY_MATCH_COMMAND, device: 'keyboard', aimX: 1, pass: match.tick % 40 < 12 }; }
    if (match.owner() === me) {
      Object.assign(command, { moveX: 1, aimX: 1, moveY: (FIELD_WIDTH / 2 - me.y) / 60 });
      if (--rest <= 0) { if (++held <= 10) command.pass = true; else { held = 0; rest = 45; } }
    } else {
      const dx = (match.ball.x - me.x) * way, dy = match.ball.y - me.y, gap = Math.hypot(dx, dy) || 1;
      Object.assign(command, { moveX: dx / gap, moveY: dy / gap, sprint: gap > 3 }); held = 0;
    }
    return { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...command };
  };
}

describe('The camera over whole matches', () => {
  const SIZES = [{ width: 1600, height: 900, touch: false, most: 0.01 }, { width: 844, height: 390, touch: true, most: 0.025 }, { width: 667, height: 375, touch: true, most: 0.045 }];

  it('shows whom a pass reaches, and keeps man and ball out from under thumbs, map and card', () => {
    const books = SIZES.map(({ width, height, touch }) => {
      const view = { width, height, touch, pixelRatio: 1, mapAspect: FIELD_WIDTH / FIELD_LENGTH }, corners = coveredCorners(view, hudLayout(view, { scale: 1, minimap: null }));
      return { hidden: inShares(corners, view), covers: inShares(corners, view, 6), camera: new BroadcastCamera(), passes: 0, seen: 0, ticks: 0, covered: 0 };
    });
    for (const seed of [9100, 9102]) {
      const { home, away } = createPracticeTeams(), match = new ArcadeMatch(home, away, {
        mode: 'play', controllerMode: 'human', controlledTeamId: home.id, halfMinutes: 3, seed, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard',
        camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: false },
      } as MatchConfig), act = passer(match);
      let target = '';
      while (!match.finished) {
        if (match.phase === 'halftime') { match.resumeSecondHalf(); continue; }
        if (match.phase === 'goalReplay') { match.endReplay(); continue; }
        match.step(MATCH_TICK, act());
        const state = match.renderState(), playing = match.rule.phase === 'playing', pass = match.football.passTarget, released = target && !pass?.charging ? target : '';
        target = pass?.charging ? pass.id : '';
        const at = (x: number, y: number, up: number) => ({ x: (x - FIELD_LENGTH / 2) * state.attackDirection, z: y - FIELD_WIDTH / 2, y: up });
        const me = state.players.find(({ id }) => id === state.controlledPlayerId), to = state.players.find(({ id }) => id === released);
        SIZES.forEach(({ width, height, touch }, index) => {
          const book = books[index], { covers, hidden } = book;
          const options: CameraOptions = {
            preset: CAMERA_PRESETS.arcade, zoom: 1, aspect: width / height, covers, clear: { ...clearHeight(height, { touch, scale: 1, waiting: !playing, drill: false }), right: touch ? 0.42 : 0.75 }, onMan: false, reduced: false, ahead: 1,
          };
          const scene = cameraScene(match, state, { replay: false, time: 0, showReceiver: true, markers: [] });
          const pose = book.camera.update(scene, options, MATCH_TICK), lens = { ...options.preset, aspect: options.aspect }, spot = (x: number, y: number, up: number) => inPicture(at(x, y, up), pose, lens);
          if (!playing || !me) return;
          book.ticks++;
          const under = (point: { x: number; y: number }) => hidden.some((area) => point.x > area.left && point.x < area.right && point.y > area.bottom && point.y < area.top);
          if (under(spot(me.x, me.y, 0.9)) || under(spot(state.ball.x, state.ball.y, state.ball.z))) book.covered++;
          if (to) { book.passes++; const { x, y } = spot(to.x, to.y, 1); if (Math.abs(x) < 0.98 && Math.abs(y) < 0.98) book.seen++; }
        });
      }
    }
    books.forEach(({ passes, seen, ticks, covered }, index) => {
      const { width, most } = SIZES[index], said = `${width}: ${seen} of ${passes} receivers, covered ${(covered / ticks * 100).toFixed(2)} %`;
      expect(passes, said).toBeGreaterThan(40);
      expect(seen / passes, said).toBeGreaterThan(0.7);
      expect(covered / ticks, said).toBeLessThan(most);
    });
  }, 60_000);
});
