import { LESSONS, TutorialController, lessonTeams } from '../../../src/app/core/football/tutorial';
import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../../src/app/models/match.model';
import { restlessPlayer } from '../../../tools/scenario-checks';
const cfg = (home: any, seed: number) => ({ mode: 'play', controllerMode: 'human', seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'easy', assist: 'balanced', autoSwitch: 'receivers', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } }) as any;
const c = (p: Partial<MatchCommand> = {}): MatchCommand => ({ ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...p });
/** start a lesson at a given step */
function at(li: number, step: number) {
  const lesson = LESSONS[li], { home, away } = lessonTeams(lesson); const m = new ArcadeMatch(home, away, cfg(home, lesson.seed)); const t = new TutorialController(lesson, m) as any;
  t.start(); if (step) { t.step = step; t.count = 0; t.place(); } return { m, t, lesson };
}
type P = (m: ArcadeMatch, tick: number) => MatchCommand;
const pulse = (key: keyof MatchCommand, hold: number, period: number, rest: Partial<MatchCommand> = {}): P => (_m, k) => c({ ...rest, ...(k % period < hold && k > 30 ? { [key]: true } : {}) });
const toGoal: P = (m) => { const me = m.actors.find(a => a.player.id === m.selectedPlayerId)!; const own = m.ball.ownerId === me.player.id; const tx = own ? 107 : m.ball.x, ty = own ? 34 : m.ball.y; const d = Math.hypot(tx - me.x, ty - me.y) || 1; return c({ moveX: (tx - me.x) / d, moveY: (ty - me.y) / d, aimX: 1, sprint: true }); };
const players: Record<string, () => P> = {
  idle: () => () => c(), mashPass: () => pulse('pass', 8, 40), mashShoot: () => pulse('shoot', 20, 60, { aimX: 1 }), mashLob: () => pulse('lob', 10, 60), mashThrough: () => pulse('through', 10, 60),
  runGoal: () => toGoal, runShoot: () => (m, k) => ({ ...toGoal(m, k), shoot: k % 90 < 22 && k > 60 }), restless: () => { const r = restlessPlayer(5); return () => r(); }, holdJockey: () => () => c({ jockey: true }), mashSkill: () => pulse('skill', 6, 14), mashSwitch: () => pulse('switchPlayer', 6, 30),
};
for (let li = 0; li < LESSONS.length; li++) for (let s = 0; s < LESSONS[li].steps.length; s++) {
  const out: string[] = [];
  for (const [name, make] of Object.entries(players)) {
    const { m, t } = at(li, s); const p = make(); let replay = 0, dead = 0, longDead = 0, epoch = m.teleportEpoch, since = 0, longest = 0, fails = 0, good = 0, flash: any = null, passedAt = 0; const phases = new Set<string>(); const msgs = new Map<string, number>();
    for (let k = 0; k < 60 * 90 && !t.done && t.hud().lesson.step === s + 1; k++) {
      m.step(MATCH_TICK, p(m, k)); t.afterStep();
      if (m.phase === 'goalReplay') { replay++; if (replay % 300 === 0) m.endReplay(); }
      const live = m.rule.phase === 'playing' || m.rule.phase === 'advantage'; dead = live ? 0 : dead + 1; if (dead > 30) phases.add(m.rule.phase + '/' + m.rule.restartSide); longDead = Math.max(longDead, dead);
      const h = t.hud(); if (h.flash && h.flash !== flash) { if (h.flash.good) good++; else { fails++; msgs.set(h.flash.de, (msgs.get(h.flash.de) ?? 0) + 1); } } flash = h.flash; passedAt = k;
    }
    out.push(`   ${name.padEnd(11)} ok ${good} fails ${fails} ${t.done || t.hud().lesson.step !== s + 1 ? 'PASSED ' + (passedAt / 60).toFixed(0) + 's' : 'open'} replayTicks ${replay} deadLongest ${longDead} ${[...phases].join(',')} ${[...msgs].map(([a, b]) => `${a} x${b}`).join('; ')}`);
  }
  console.log(`${LESSONS[li].id} step ${s + 1}\n${out.join('\n')}`);
}
