import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/models/match.model.ts', [[`  /** Who was given up for him. */
  leftId?: string;
}`, `  /** Who was given up for him. */
  leftId?: string;
  /** Since when he has been just out of reach: he stays marked for a moment more. */
  lostTick?: number;
}`]]);
edit('src/app/core/football/tuning.ts', [[`    keepAngle: 0.09,
    keepRange: 3,
`, `    keepAngle: 0.09,
    keepRange: 3,
    /** With nobody else to play to he stays marked for so many ticks when he slips out of that by no more than this much again (radians, m). */
    graceTicks: 14,
    graceAngle: 0.06,
    graceRange: 2,
`]]);
edit('src/app/core/football/actions/pass.ts', [[`/** Keeps the receiver of the pass the player is charging,`, `/**
 * The man of a moment ago, when a fresh look finds nobody at all: at the edge of reach he would vanish and be back a few ticks later. Only while
 * the ball still gets to him, that is within a slightly wider cone and range, and never from the keeper's hands, where the throw has its limit.
 */
function graceTarget(m: ArcadeMatch, actor: ArcadeActor, last: PassTarget, power: number, aimX: number, aimY: number, sharp: boolean, chip: boolean): ArcadeActor | undefined {
  if (m.tick - (last.lostTick ?? m.tick) >= T.pass.graceTicks || holdsBall(m, actor)) return undefined;
  if (sameDirection(last.fromX ?? last.aimX, last.fromY ?? last.aimY, aimX, aimY) <= Math.cos(T.pass.holdTurn)) return undefined;
  const mate = m.actors.find((candidate) => candidate.active && candidate.player.id === last.id);
  if (!mate || isDown(mate, m.tick)) return undefined;
  const cone = m.config.assist === 'assisted' ? Math.PI * 0.38 : Math.PI * 0.22, lob = last.kind === 'lob' || (last.kind === 'through' && chip);
  const { dx, dy, length } = passPlan(m, actor, last.kind === 'through', lob, power, aimX, aimY, mate, sharp && !lob);
  const near = Math.max(sameDirection(dx, dy, aimX, aimY), sameDirection(mate.x - actor.x, mate.y - actor.y, aimX, aimY));
  return length < 50 + T.pass.keepRange + T.pass.graceRange && near >= Math.cos(cone + T.pass.keepAngle + T.pass.graceAngle) ? mate : undefined;
}

/** Keeps the receiver of the pass the player is charging,`],
[`    target = m.actors.find((mate) => mate.active && mate.player.id === last.id && !isDown(mate, m.tick)) ?? target;
  }
`, `    target = m.actors.find((mate) => mate.active && mate.player.id === last.id && !isDown(mate, m.tick)) ?? target;
  }
  const lost = !target && running;
  if (lost) target = graceTarget(m, actor, last, power, aimX, aimY, sharp, chip);
`], [`    ...(running && (same ? last.leftId && { leftId: last.leftId } : { leftId: last.id })) } : null;`, `    ...(running && (same ? last.leftId && { leftId: last.leftId } : { leftId: last.id })), ...(lost && { lostTick: last.lostTick ?? m.tick }) } : null;`]]);
