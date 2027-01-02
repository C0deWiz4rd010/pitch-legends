import { ArcadeMatch, FIELD_WIDTH, MATCH_TICK, applyPitch } from './core/services/arcade-match';
import { FULL_PITCH } from './core/football/match-types';
import { smallSidedTeam } from './core/football/small-sided';
import { createPracticeTeams } from './core/football/practice';
import { EMPTY_MATCH_COMMAND, MatchCommand, RuleState } from './models/match.model';
import { BALL_RADIUS } from './core/football/ball-physics';

function scene() {
  const {home,away} = createPracticeTeams();
  const match = new ArcadeMatch(home,away,{mode:'play',controllerMode:'human',controlledTeamId:home.id,seed:721,assist:'balanced',halfMinutes:3,difficulty:'normal',playerLockId:null,weather:'clear',inputDevice:'keyboard',camera:{zoom:1,lookAhead:.18,shake:false,reducedMotion:true}});
  match.tick=100;
  return match;
}
function tick(match:ArcadeMatch, command:Partial<MatchCommand>={}, count=1) {
  for(let i=0;i<count;i++) match.step(MATCH_TICK,{...EMPTY_MATCH_COMMAND,device:'keyboard',...command});
}
function restart(match:ArcadeMatch, phase:RuleState['phase'], x=80,y=34) {
  const save=match.checkpoint();
  save.rule={...save.rule,phase,restartSide:'home',spotX:x,spotY:y,elapsed:0};
  save.phase='stoppage';
  save.ball={...save.ball,ownerId:null,x,y,z:BALL_RADIUS,vx:0,vy:0,vz:0};
  match.restore(save);
}

describe('Complete football matches',()=>{
  afterEach(() => applyPitch(FULL_PITCH));

  it('plays a neutral short corner on the ground towards the nearby outlet', () => {
    const match = scene();
    restart(match, 'corner', 105, 0);
    tick(match, { pass: true });
    tick(match, {}, 25);
    expect(match.rule.phase).toBe('playing');
    const outlet = match.actors.find(actor => actor.player.id === match.intendedReceiverId);
    expect(outlet?.y).toBeCloseTo(6, 0);
    expect(match.ball.vx).toBeLessThan(0);
    expect(match.ball.vy).toBeGreaterThan(0);
    expect(match.ball.vz).toBeLessThan(1);
  });
  it('buffers a short restart press, waits for setup and then releases a moving ball',()=>{
    const match=scene();
    restart(match,'freeKick');
    tick(match,{pass:true,aimX:1});
    tick(match,{aimX:1},8);
    expect(match.rule.phase).toBe('freeKick');
    tick(match,{aimX:1},17);
    expect(match.rule.phase).toBe('playing');
    expect(Math.hypot(match.ball.vx,match.ball.vy)).toBeGreaterThan(5);
    expect(match.ball.ownerId).toBeNull();
  });
  it.each(['throwIn','corner','goalKick'] as const)('does not flag direct offside from %s',phase=>{
    const match=scene();
    const forward=match.actors.find(a=>a.side==='home'&&a.player.positionGroup==='ATT')!;
    forward.x=104; forward.y=34;
    restart(match,phase,phase==='goalKick'?5.5:80,phase==='throwIn'?0:34);
    tick(match,{pass:true,aimX:1});
    tick(match,{aimX:1},25);
    expect(match.rule.phase).toBe('playing');
    expect(match.checkpoint().runtime.football?.offsideCandidates).toEqual([]);
    expect(match.checkpoint().runtime.football?.restartRelease?.phase).toBe(phase);
  });
  it('awards an indirect free kick when a taker touches the ball twice',()=>{
    const match=scene();
    restart(match,'freeKick',50,34);
    tick(match,{pass:true,aimX:1}); tick(match,{aimX:1},25);
    const takerId=match.checkpoint().runtime.football!.restartRelease!.takerId;
    const taker=match.actors.find(a=>a.player.id===takerId)!;
    for(const a of match.actors) a.active=a===taker;
    match.config.playerLockId=takerId;
    Object.assign(match.ball,{x:taker.x+.3,y:taker.y,z:BALL_RADIUS,vx:0,vy:0,vz:0,controlledTouch:1});
    tick(match);
    expect(match.rule.phase).toBe('freeKick');
    expect(match.rule.restartSide).toBe('away');
    expect(match.rule.indirect).toBe(true);
  });
  it('does not count an untouched throw directly into either goal',()=>{
    for(const own of [false,true]) {
      const match=scene();
      match.rule.phase='playing';
      for(const a of match.actors) {
        a.active=a.player.id===match.selectedPlayerId;
        a.x=50; a.y=34;
      }
      const save=match.checkpoint();
      save.runtime.football!.restartRelease={phase:'throwIn',side:'home',takerId:'thrower'};
      save.ball={...save.ball,ownerId:null,x:own?-.2:105.2,y:34,z:BALL_RADIUS,vx:0,vy:0,vz:0};
      match.restore(save); tick(match);
      expect(match.homeScore+match.awayScore).toBe(0);
      expect(match.rule.phase).toBe(own?'corner':'goalKick');
      expect(match.rule.restartSide).toBe('away');
    }
  });
  it('uses the nominated penalty taker and places other players outside the area',()=>{
    const match=scene();
    const taker=match.actors.find(a=>a.side==='home'&&a.player.positionGroup==='ATT')!;
    match.home.tactics.penaltyTakerId=taker.player.id;
    restart(match,'penalty',94,34); tick(match);
    expect(match.selectedPlayerId).toBe(taker.player.id);
    expect(taker.x).toBeCloseTo(93.55);
    for(const a of match.actors.filter(a=>a!==taker&&a.player.positionGroup!=='GK')) expect(a.x).toBeLessThanOrEqual(87);
    tick(match,{shoot:true,aimY:.5},35); tick(match,{aimY:.5});
    expect(match.rule.phase).toBe('playing');
    expect(match.homeStats.shots).toBe(1);
  });
  it('never waits indefinitely for an unattended human restart',()=>{
    const match=scene(); restart(match,'throwIn',50,0); tick(match,{},4*60);
    // Still waiting for the player after four seconds, kicked automatically after eight.
    expect(match.rule.phase).toBe('throwIn');
    tick(match,{},5*60);
    expect(match.rule.phase).toBe('playing');
  });
  it('restores substitutions, player lock and tactical changes without allowing re-entry',()=>{
    const match=scene();
    match.rule.phase='playing';
    const outgoing=match.actors.find(a=>a.player.id===match.selectedPlayerId)!;
    const incoming=match.bench()[0];
    match.config.playerLockId=outgoing.player.id;
    expect(match.makeSub(outgoing.player.id,incoming.id)).toBe(true);
    match.home.tactics.width='wide';
    const save=match.checkpoint();
    const twin=scene(); expect(twin.restore(save)).toBe(true);
    expect(twin.bench().some(p=>save.runtime.football!.subbedOutIds!.includes(p.id))).toBe(false);
    expect(twin.config.playerLockId).toBe(incoming.id);
    expect(twin.home.formation).toEqual(match.home.formation);
    expect(twin.home.tactics.width).toBe('wide');
    tick(match,{},60); tick(twin,{},60);
    expect(twin.stateHash()).toBe(match.stateHash());
  });
  it('loads a saved match of five against five after a substitution of either side', () => {
    const teams = createPracticeTeams(), home = smallSidedTeam(teams.home), away = smallSidedTeam(teams.away);
    for (const side of ['home', 'away'] as const) for (const index of [1, 4]) {
      const play = () => new ArcadeMatch(structuredClone(home), structuredClone(away), { ...scene().config, smallSided: true, controlledTeamId: (side === 'home' ? home : away).id });
      const match = play(), off = match.actors.filter((actor) => actor.side === side)[index];
      tick(match, {}, 300);
      expect(match.makeSub(off.player.id, match.bench()[0].id)).toBe(true);
      const twin = play();
      expect(twin.restore(JSON.parse(JSON.stringify(match.checkpoint()))), `${side} ${index}`).toBe(true);
      expect(twin.actors.map((actor) => actor.player.id)).toEqual(match.actors.map((actor) => actor.player.id));
      tick(match, {}, 120); tick(twin, {}, 120);
      expect(twin.stateHash()).toBe(match.stateHash());
    }
  });
  it('lets nobody leave a ball lying on the touchline', () => {
    for (const y of [-0.1, 0, FIELD_WIDTH, FIELD_WIDTH + 0.1]) for (const controllerMode of ['auto', 'human'] as const) {
      const match = scene();
      match.config.controllerMode = controllerMode;
      tick(match, {}, 600);
      match.rule.phase = 'playing';
      Object.assign(match.ball, { x: 60, y, z: 0.11, vx: 0, vy: 0, vz: 0, spin: 0, topspin: 0, ownerId: null, controlledTouch: 5 });
      match.activeShot = match.lastPasser = null;
      match.intendedReceiverId = null;
      let ticks = 0;
      while (!match.ball.ownerId && match.rule.phase === 'playing' && ticks < 600) { tick(match); ticks++; }
      expect(ticks, `${y} ${controllerMode}`).toBeLessThan(480);
    }
  });
});
