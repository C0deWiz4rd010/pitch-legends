import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { smallSidedTeam } from '@engine/app/core/football/small-sided';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '@engine/app/models/match.model';
type S = (tick: number, x: number, y: number, L: number, W: number) => Partial<MatchCommand>;
const to = (x: number, y: number, tx: number, ty: number, near: Partial<MatchCommand>, sprint = true): Partial<MatchCommand> => { const g = Math.hypot(tx - x, ty - y); return g < 1.2 ? near : { moveX: (tx - x) / g, moveY: (ty - y) / g, sprint }; };
// x is measured in the direction of attack
const STYLES: Record<string, S> = {
  stand: () => ({}), shield: () => ({ jockey: true }),
  circle45: (t) => ({ moveX: Math.cos(t / 45), moveY: Math.sin(t / 45), sprint: true }),
  circle70: (t) => ({ moveX: Math.cos(t / 70), moveY: Math.sin(t / 70), sprint: true }),
  circle100: (t) => ({ moveX: Math.cos(t / 100), moveY: Math.sin(t / 100), sprint: true }),
  circleJog: (t) => ({ moveX: Math.cos(t / 90), moveY: Math.sin(t / 90) }),
  corner: (_t, x, y, L, W) => to(x, y, L - 1.5, y > W / 2 ? W - 1.5 : 1.5, { jockey: true }),
  ownCorner: (_t, x, y, _L, W) => to(x, y, 1.5, y > W / 2 ? W - 1.5 : 1.5, { jockey: true }),
  touchline: (_t, x, y, _L, W) => to(x, y, x, y > W / 2 ? W - 1.2 : 1.2, { jockey: true }),
  touchlineStand: (_t, x, y, _L, W) => to(x, y, x, y > W / 2 ? W - 1.2 : 1.2, {}),
  stopgo: (t) => t % 240 < 110 ? {} : { moveX: t % 480 < 240 ? 1 : -1, moveY: 0, sprint: true },
  stopgoShield: (t) => t % 260 < 130 ? { jockey: true } : { moveX: t % 520 < 260 ? 1 : -1, moveY: 0, sprint: true },
  walk: (t) => ({ moveX: t % 600 < 300 ? 0.3 : -0.3, jockey: true }),
};
function play(style: string, cell: string, index: number) {
  const [level, pressing] = cell.split(':'), small = level === 'small';
  let { home, away } = createPracticeTeams();
  if (pressing) (index % 2 ? home : away).tactics.pressing = pressing as never;
  if (small) { home = smallSidedTeam(home); away = smallSidedTeam(away); }
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: 17000 + index, fixtureId: 'solo', controlledTeamId: index % 2 ? away.id : home.id, halfMinutes: 3, smallSided: small,
    difficulty: (small ? 'normal' : level) as never, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  const T0 = { ticks: 0, noSent: 0, resets: 0, firstFront: 0, firstNear: 0, twoNear: 0, edge: 0, ballOutside: 0, still: 0, out: {} as Record<string, number> }; const hist: Record<string, number[][]> = {}; let seenT = 0, since = 0, had = false, raw = 0, real = 0, on = false, id = '';
  const raws: number[] = [], reals: number[] = [];
  const endReal = () => { if (on) { reals.push(real / 60); on = false; real = 0; } };
  for (let guard = 0; !m.finished && guard < 60_000; guard++) {
    if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; }
    if (m.phase === 'goalReplay') { m.endReplay(); continue; }
    const c: Partial<MatchCommand> = {}, me = m.actors.find((a) => a.player.id === m.selectedPlayerId)!, d = m.attackDirection(m.controlledSide), owner = m.owner();
    const playing = m.rule.phase === 'playing' || m.rule.phase === 'advantage', mine = owner === me && playing && m.football.keeperHold?.id !== me.player.id;
    if (!playing) { Object.assign(c, { pass: m.tick % 40 < 12, shoot: m.rule.phase === 'penalty' && m.tick % 60 < 30, aimX: 1, aimY: 0 }); endReal(); }
    else if (owner === me) {
      const L = m.pitch.length, W = m.pitch.width;
      Object.assign(c, STYLES[style](m.tick, d > 0 ? me.x : L - me.x, me.y, L, W));
    } else {
      const dx = (m.ball.x + m.ball.vx * 0.3 - me.x) * d, dy = m.ball.y + m.ball.vy * 0.3 - me.y, gap = Math.hypot(dx, dy) || 1;
      Object.assign(c, { moveX: dx / gap, moveY: dy / gap, sprint: gap > 3, pass: !!owner && owner.side !== me.side && gap < 1.5 && m.tick % 24 < 3 });
    }
    // raw: as solo-check counts. real: until somebody else has it, or the game stops.
    if (mine) { raw++; if (on && id !== me.player.id) endReal(); if (!on) { on = true; id = me.player.id; real = 0; } real++; }
    else if (on) { if (owner && owner.player.id !== id) endReal(); else real++; }
    if (had && !mine) { raws.push(raw / 60); raw = 0; }
    if (mine && real > 480) { const st = m.football.settled, sent = st?.sent, W = m.pitch.width, L = m.pitch.length; T0.ticks++; if (!sent) T0.noSent++; if (st && st.sinceTick !== since) { T0.resets++; } since = st?.sinceTick ?? 0;
      const e0=(x:number,y:number)=>Math.min(x,y,L-x,W-y); const f = sent && m.actors.find((a) => a.player.id === sent[0]), g = sent && m.actors.find((a) => a.player.id === sent[1]);
      if (f) { const d = Math.hypot(f.x - me.x, f.y - me.y); if (d < 1.4) T0.firstNear++; if (d < 1.4) { const bl = Math.hypot(m.ball.x-me.x,m.ball.y-me.y)||1, ox=(f.x-me.x)/d, oy=(f.y-me.y)/d, tx=(m.ball.x-me.x)/bl, ty=(m.ball.y-me.y)/bl, cos=ox*tx+oy*ty, turn=ox*ty-oy*tx>=0?0.94:-0.94; const ux=me.x+(ox*0.342-oy*turn)*1.25, uy=me.y+(ox*turn+oy*0.342)*1.25; const K=T0 as any; K.cosOk=(K.cosOk??0)+(cos>0.6?1:0); K.cosMid=(K.cosMid??0)+(cos<=0.6&&cos>0?1:0); K.cosBack=(K.cosBack??0)+(cos<=0?1:0); if(cos<=0.6){K.stepOff=(K.stepOff??0)+(e0(ux,uy)<0.8?1:0);} else {K.frontOff=(K.frontOff??0)+(e0(me.x+tx*0.87,me.y+ty*0.87)<0.8?1:0);} const h=(hist[f.player.id]??=[]); h.push([f.x,f.y]); if(h.length>30){const p=h.shift()!; if(Math.hypot(p[0]-f.x,p[1]-f.y)<0.12)K.stuck=(K.stuck??0)+1;} K.recover=(K.recover??0)+((f.tackleCooldown>0)?1:0); } if (d < 1.4 && Math.hypot(f.x - m.ball.x, f.y - m.ball.y) < d - 0.1) T0.firstFront++; }
      if (g && Math.hypot(g.x - me.x, g.y - me.y) < 1.4) T0.twoNear++;
      const e = (x: number, y: number) => Math.min(x, y, L - x, W - y); if (e(me.x, me.y) < 1.8) T0.edge++; if (e(m.ball.x, m.ball.y) < e(me.x, me.y) - 0.1) T0.ballOutside++; if (Math.hypot(me.vx, me.vy) < 1.5) T0.still++;
      const t = m.football.lastTackle; if (t && t.tick !== seenT && t.tick >= m.tick - 1) T0.out[t.outcome] = (T0.out[t.outcome] ?? 0) + 1; seenT = t?.tick ?? 0; }
    had = mine;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
  }
  if (raw) raws.push(raw / 60);
  endReal();
  const h = m.controlledSide === 'home', other = m.stats(h ? 'away' : 'home');
  return { T0, raws, reals, fouls: other.fouls, tackles: other.tacklesWon, scored: h ? m.homeScore : m.awayScore, conceded: h ? m.awayScore : m.homeScore };
}
if (!isMainThread) parentPort!.on('message', (j: [string, string, number]) => parentPort!.postMessage(play(...j)));
else {
  const n = +process.argv[2], cells = process.argv[3].split(','), styles = process.argv[4]?.split(',') ?? Object.keys(STYLES);
  const jobs = cells.flatMap((c) => styles.flatMap((s) => Array.from({ length: n }, (_, i): [string, string, number] => [s, c, i])));
  const res = new Map<string, ReturnType<typeof play>[]>();
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism(), jobs.length) }, () => new Promise<void>((ok, bad) => {
    const w = new Worker(new URL(import.meta.url));
    let j = jobs[next++];
    w.on('error', bad);
    w.on('message', (r) => { const k = `${j[1]} ${j[0]}`; res.set(k, [...(res.get(k) ?? []), r]); if (next >= jobs.length) { void w.terminate(); ok(); return; } w.postMessage(j = jobs[next++]); });
    w.postMessage(j);
  })));
  const line = (a: number[]) => { a.sort((x, y) => x - y); const s = a.reduce((x, y) => x + y, 0); return `n ${String(a.length).padStart(4)} mean ${(s / Math.max(1, a.length)).toFixed(1).padStart(5)} p95 ${(a[Math.floor(a.length * 0.95)] ?? 0).toFixed(1).padStart(5)} max ${(a.at(-1) ?? 0).toFixed(1).padStart(5)} >12s ${(a.filter((v) => v > 12).length / Math.max(1, a.length) * 100).toFixed(1).padStart(4)}% sum ${(s / n).toFixed(0).padStart(3)}`; };
  for (const c of cells) for (const s of styles) {
    const r = res.get(`${c} ${s}`)!, avg = (k: 'fouls' | 'tackles' | 'scored' | 'conceded') => (r.reduce((x, y) => x + y[k], 0) / n).toFixed(1);
    const S: Record<string, number> = {}; for (const x of r) { for (const [k, v] of Object.entries(x.T0)) if (typeof v === 'number') S[k] = (S[k] ?? 0) + v; for (const [k, v] of Object.entries(x.T0.out)) S['t-' + k] = (S['t-' + k] ?? 0) + v; }
    console.log(c, s, 'beyond 8 s:', (S['ticks'] / 60).toFixed(0), 's;', Object.entries(S).filter(([k]) => k !== 'ticks').map(([k, v]) => k.startsWith('t-') || k === 'resets' ? `${k} ${(v / (S['ticks'] / 3600)).toFixed(1)}/min` : `${k} ${(v / S['ticks'] * 100).toFixed(0)}%`).join('  '));
    if (0) console.log(`${c.padEnd(12)}${s.padEnd(15)}RAW ${line(r.flatMap((x) => x.raws))} | REAL ${line(r.flatMap((x) => x.reals))} | tackled ${avg('tackles')} fouled ${avg('fouls')} goals ${avg('scored')}:${avg('conceded')}`);
  }
}
