import { readFileSync, writeFileSync } from 'node:fs';
const edit = (path, pairs) => { let s = readFileSync(path, 'utf8'); const crlf = s.includes('\r\n'); s = s.replaceAll('\r\n', '\n'); for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(path + ' ' + s.split(a).length + ': ' + a.slice(0, 80)); s = s.replace(a, () => b); } writeFileSync(path, crlf ? s.replaceAll('\n', '\r\n') : s); };
const F = 'src/app/core/football/';
edit(F + 'ai/flank.ts', [
[`right), seen in the direction of attack, so that it still holds after the change of ends. Every attack counts when it comes into the last third and
 * once more when it gets to the area; one through the middle or down the other side takes away from it, and so does time.
 */`, `right), seen in the direction of attack, so that it still holds after the change of ends. It is a moving share: every attack that comes into the last third
 * pulls it towards its own flank, or towards 0 when it comes through the middle. Time takes only a little away, because a side has no more than
 * about ten such attacks in a match: how one-sided they are is to decide, not how fast they follow each other.
 */`],
[`  if (heat?.attack && (heat.attack.side !== side || depth < 0.5)) heat.attack = null;
  const stage = depth > T.flank.box ? 2 : depth > T.flank.third ? 1 : 0;
  if (stage <= (heat?.attack?.stage ?? 0)) return;
  const across = ((forward ? m.ball.y : FIELD_WIDTH - m.ball.y) / FIELD_WIDTH - 0.5) * 2;
  const now = m.football.flankHeat ??= { home: 0, away: 0 };
  now.attack = { side, stage };
  // Who comes down the wing and cuts inside has still come down the wing.
  if (Math.abs(across) > T.flank.wide) now[side] = clamp(now[side] + Math.sign(across) * T.flank.weight, -1, 1);
  else if (stage === 1) now[side] *= 1 - T.flank.weight / 2;
  tellPlayer(m, side);
`, `  // Second balls and rebounds in front of the area belong to the same attack: it is over when the ball has been brought out.
  if (heat?.attack && (heat.attack.side === side ? depth : 1 - depth) < T.flank.over) heat.attack = null;
  if (depth < T.flank.third) return;
  const across = ((forward ? m.ball.y : FIELD_WIDTH - m.ball.y) / FIELD_WIDTH - 0.5) * 2, wide = Math.abs(across) > T.flank.wide;
  // Who comes down the wing and cuts inside has still come down the wing; who comes through the middle and is out wide at the area has done so too.
  if (heat?.attack?.side === side && (heat.attack.wide || !wide || depth < T.flank.box)) return;
  const now = m.football.flankHeat ??= { home: 0, away: 0 };
  now.attack = { side, wide };
  now[side] += ((wide ? Math.sign(across) : 0) - now[side]) * T.flank.weight;
  tellPlayer(m, side);
`]]);
edit('src/app/models/match.model.ts', [['/** The attack that is under way and how far it has been counted. */ attack?: { side: Side; stage: number } | null;', '/** The attack that has been counted last and whether as one down the wing. */ attack?: { side: Side; wide: boolean } | null;']]);
edit(F + 'tuning.ts', [
[`    /** An attack counts from this depth (share of the length) on, and again from here; and it is wide this far from the middle (1 is the touchline). */
    third: 0.667,
    box: 0.84,
    wide: 0.34,
    /** How much each of the two counts (one through the middle takes half as much away), and in how many football minutes half of it is forgotten. */
    weight: 0.28,
    minutes: 15,
    /** From here on the defence reacts, and here in full. */
    notices: { easy: Infinity, normal: 0.68, hard: 0.58 } as Record<Difficulty, number>,
    full: 0.95,
`, `    /** An attack counts from this depth (share of the length) on, one through the middle that goes out wide also from here, and it is over when the ball is back here. */
    third: 0.667,
    box: 0.84,
    over: 0.58,
    /** It is wide this far from the middle (1 is the touchline). */
    wide: 0.34,
    /** How far one attack pulls the figure towards its own flank, and in how many football minutes half of it is forgotten. */
    weight: 0.25,
    minutes: 30,
    /** From here on the defence reacts (after three attacks in a row on hard, four on normal), and here in full. */
    notices: { easy: Infinity, normal: 0.58, hard: 0.45 } as Record<Difficulty, number>,
    full: 0.8,
`]]);
edit(F + 'tactical-intent.ts', [
[`    // Attacked down the same flank again and again the side leans over to it, less when the ball is on the other side: that must not become an open door.
    const lean = context.flank ? context.flank * clamp(1 + (ball.y - FIELD_WIDTH / 2) / FIELD_WIDTH * 4 * Math.sign(context.flank), 0, 1) : 0;
    if (lean) {
      const farBack = actor.player.positionGroup === 'DEF' && (actor.homeY - FIELD_WIDTH / 2) * lean < -16 * sy * Math.abs(lean);
      y += lean * T.flank.shift * sy * (farBack ? T.flank.farShare : 1);
      if (frame.wings[lean < 0 ? 0 : 1] === actor) {
        y += (FIELD_WIDTH / 2 + Math.sign(lean) * (FIELD_WIDTH / 2 - 10 * sy) - y) * Math.abs(lean) * T.flank.tuckIn;
        depth -= Math.abs(lean) * T.flank.tuckBack * sx;
      }
    }
`, ''],
[`        y += (owner.y + (danger.y - owner.y) * 0.45 - y) * 0.6;
      }
    }
`, `        y += (owner.y + (danger.y - owner.y) * 0.45 - y) * 0.6;
      }
    }
    // Attacked down the same flank again and again the side leans over to it, less when the ball is on the other side: that must not become an open door.
    // It comes after the covering of passing lanes, which would take most of it back; who marks a man stays with him.
    const lean = context.flank && !threat ? context.flank * clamp(1 + (ball.y - FIELD_WIDTH / 2) / FIELD_WIDTH * 4 * Math.sign(context.flank), 0, 1) : 0;
    if (lean) {
      const farBack = actor.player.positionGroup === 'DEF' && (actor.homeY - FIELD_WIDTH / 2) * lean < -16 * sy * Math.abs(lean);
      y += lean * T.flank.shift * sy * (farBack ? T.flank.farShare : 1);
      if (frame.wings[lean < 0 ? 0 : 1] === actor) {
        y += (FIELD_WIDTH / 2 + Math.sign(lean) * (FIELD_WIDTH / 2 - 10 * sy) - y) * Math.abs(lean) * T.flank.tuckIn;
        depth -= Math.abs(lean) * T.flank.tuckBack * sx;
      }
    }
`],
[`  // A side that stands high holds that place only while the ball is far away.
  const hold = ownBall ? 1 :`, `  // A side that stands high holds that place only while the ball is far away. In the cage there are no lines to keep.
  const hold = ownBall || PITCH.id === 'small' ? 1 :`],
[`const floor = t.defensiveLine === 'deep' ? Math.min(`, `const floor = t.defensiveLine === 'deep' && PITCH.id !== 'small' ? Math.min(`]]);
edit(F + 'ai/carrier.ts', [
[`      const early = plan.wing > 0 &&`, `      const shoots = shotValue >= shotThreshold && goalDistance < shotRange;
      const early = plan.wing > 0 &&`],
[`      if (pressured || passes || early || (shotValue >= shotThreshold && goalDistance < shotRange)) {`, `      if (pressured || passes || early || shoots) {`],
[`            return;
          }
        }
        if (option) {
          const target`, `            return;
          }
        }
        // Early only for the cross: nobody to find in the area, so he goes on with the ball.
        if (!pressured && !passes && !shoots) return;
        if (option) {
          const target`]]);
edit('src/app/features/match/lower-third.ts', [
[`'injury' | 'signature';`, `'injury' | 'signature' | 'notice';`],
[`    case 'commentary': {
`, `    case 'commentary': {
      if (event.messageKey?.startsWith('match.flankSeen.')) {
        const right = event.messageKey.endsWith('.right');
        return {
          // The event is the player's, the caption is about the others.
          kind: 'notice', side: event.side === 'home' ? 'away' : 'home', kicker: \`\${c.pick('Gegner stellt um', 'Opponent adapts')} · \${minute}\`,
          title: right ? c.pick('Rechts wird es eng', 'Right flank closing') : c.pick('Links wird es eng', 'Left flank closing'),
          detail: c.pick(\`\${param(event, 'team')} hat dein Muster erkannt\`, \`\${param(event, 'team')} have read your pattern\`),
        };
      }
`]]);
