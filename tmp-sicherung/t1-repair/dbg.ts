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
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: (small ? 7000 : 17000) + index, fixtureId: 'solo', controlledTeamId: index % 2 ? away.id : home.id, halfMinutes: 3, smallSided: small,
    difficulty: (small ? 'normal' : level) as never, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  let had = false, raw = 0, real = 0, on = false, id = '';
  const raws: number[] = [], reals: number[] = [], stays: number[] = [], notes: string[] = []; let ax = 0, ay = 0, stay = 0, best = 0, outcomes = '', snap = '', last = '';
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
    if (mine) {
      if (!had || Math.hypot(me.x - ax, me.y - ay) >= 12) { ax = me.x; ay = me.y; stay = 0; if (!had) { best = 0; snap = ''; outcomes = ''; } }
      best = Math.max(best, ++stay);
      const sent = m.football.settled?.sent ?? [];
      last = `${m.football.settled ? ((m.tick - m.football.settled.sinceTick) / 60).toFixed(0) : '-'}s me ${(d > 0 ? me.x : m.pitch.length - me.x).toFixed(1)},${me.y.toFixed(1)} v ${Math.hypot(me.vx, me.vy).toFixed(1)} ${me.action} face ${me.facingX.toFixed(1)},${me.facingY.toFixed(1)} ball ${(m.ball.x - me.x).toFixed(2)},${(m.ball.y - me.y).toFixed(2)} sent ${sent.map((id) => { const a = m.actors.find((q) => q.player.id === id)!; return `${(a.x - me.x).toFixed(2)},${(a.y - me.y).toFixed(2)} ${a.player.positionGroup} ${a.action}`; }).join(' / ')}`;
      const lt = m.football.lastTackle as { tick: number; actorId: string; outcome: string } | undefined; if (lt && lt.tick === m.tick) outcomes += ` ${lt.outcome}@${m.actors.find((q) => q.player.id === lt.actorId)!.player.positionGroup}`;
      if (index===4 && stay>900 && stay<960 && stay%6===0) console.log(stay, m.football.settled!.sent!.map((id)=>{const a=m.actors.find((q)=>q.player.id===id)!;return a.player.positionGroup+" d "+(a.x-me.x).toFixed(2)+","+(a.y-me.y).toFixed(2)+" v "+a.vx.toFixed(2)+","+a.vy.toFixed(2)+" intent "+(a.intentX-me.x).toFixed(2)+","+(a.intentY-me.y).toFixed(2)+" "+a.action+" rec "+((m.football.recoveryUntil?.[id]??0)-m.tick)}).join(" | "), "me", me.x.toFixed(2), me.y.toFixed(2), "others", m.actors.filter((q)=>q!==me&&q.active&&Math.hypot(q.x-me.x,q.y-me.y)<2).map((q)=>q.side+q.player.positionGroup+(q.x-me.x).toFixed(2)+","+(q.y-me.y).toFixed(2)).join(" "));
      if (stay % 180 === 0 && stay >= 540) snap += `\n      ${last}`;
    }
    if (had && !mine) { stays.push(best / 60); if (best > 720) notes.push(`seed ${index} ${(best / 60).toFixed(0)} s ended ${m.rule.phase} ${owner ? owner.side === me.side ? 'mate' : 'opponent' : 'loose'}${outcomes}${snap}`); }
    if (mine) { raw++; if (on && id !== me.player.id) endReal(); if (!on) { on = true; id = me.player.id; real = 0; } real++; }
    else if (on) { if (owner && owner.player.id !== id) endReal(); else real++; }
    if (had && !mine) { raws.push(raw / 60); raw = 0; }
    had = mine;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
  }
  if (had) { stays.push(best / 60); if (best > 720) notes.push(`seed ${index} ${(best / 60).toFixed(0)} s AT END reds ${m.actors.filter((q) => !q.active).length} side ${m.controlledSide} active others ${m.actors.filter((q) => q.active && q.side !== m.controlledSide).map((q) => q.player.positionGroup + " " + q.action)}${outcomes}${snap}`); }
  if (raw) raws.push(raw / 60);
  endReal();
  const h = m.controlledSide === 'home', other = m.stats(h ? 'away' : 'home');
  return { stays, notes, raws, reals, fouls: other.fouls, tackles: other.tacklesWon, scored: h ? m.homeScore : m.awayScore, conceded: h ? m.awayScore : m.homeScore };
}
if (!isMainThread) parentPort!.on('message', (j: [string, string, number]) => parentPort!.postMessage(play(...j)));
else {
  const n = +process.argv[2], cells = process.argv[3].split(','), styles = process.argv[4]?.split(',') ?? Object.keys(STYLES);
  const jobs = cells.flatMap((c) => styles.flatMap((s) => Array.from({ length: n }, (_, i): [string, string, number] => [s, c, i])));
  const res = new Map<string, ReturnType<typeof play>[]>();
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(10, availableParallelism(), jobs.length) }, () => new Promise<void>((ok, bad) => {
    const w = new Worker(new URL(import.meta.url));
    let j = jobs[next++];
    w.on('error', bad);
    w.on('message', (r) => { const k = `${j[1]} ${j[0]}`; res.set(k, [...(res.get(k) ?? []), r]); if (next >= jobs.length) { void w.terminate(); ok(); return; } w.postMessage(j = jobs[next++]); });
    w.postMessage(j);
  })));
  const line = (a: number[]) => { a.sort((x, y) => x - y); const s = a.reduce((x, y) => x + y, 0); return `n ${String(a.length).padStart(4)} mean ${(s / Math.max(1, a.length)).toFixed(1).padStart(5)} p95 ${(a[Math.floor(a.length * 0.95)] ?? 0).toFixed(1).padStart(5)} max ${(a.at(-1) ?? 0).toFixed(1).padStart(5)} >12s ${(a.filter((v) => v > 12).length / Math.max(1, a.length) * 100).toFixed(1).padStart(4)}% sum ${(s / n).toFixed(0).padStart(3)}`; };
  for (const c of cells) for (const s of styles) {
    const r = res.get(`${c} ${s}`)!, avg = (k: 'fouls' | 'tackles' | 'scored' | 'conceded') => (r.reduce((x, y) => x + y[k], 0) / n).toFixed(1);
    console.log(`${c.padEnd(12)}${s.padEnd(15)}RAW ${line(r.flatMap((x) => x.raws))} | STAY ${line(r.flatMap((x) => x.stays))} | tackled ${avg('tackles')} fouled ${avg('fouls')} goals ${avg('scored')}:${avg('conceded')}`);
    for (const note of r.flatMap((x) => x.notes).slice(0, +(process.argv[5] ?? 0))) console.log('   ', note);
  }
}
