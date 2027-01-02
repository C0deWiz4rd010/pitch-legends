import { DOCUMENT, inject } from '@angular/core';
import { GameStateService } from '../../../core/services/game-state.service';
import { Player } from '../../../models/player.model';

const NETS = ['goalwall-net-0', 'goalwall-net-1', 'goalwall-net-2', 'goalwall-net-3'] as const;

/** The pictures of the goal wall as custom properties. Not in a style sheet: there they would be fetched with every page that can open a file. */
export function wallPictures(): Record<string, string> {
  const base = inject(DOCUMENT).baseURI,
    picture = (name: string) => `url("${new URL(`assets/menu/rooms/${name}.webp`, base).href}")`;
  return {
    '--board': picture('goalwall-board'),
    '--ball': picture('goalwall-ball'),
    ...Object.fromEntries(NETS.map((name, i) => [`--net-${i}`, picture(name)])),
  };
}

/** The net tells how often he hits: a spider lives there, nearly new, stretched, shot to pieces. */
export const netFor = (value: number): 0 | 1 | 2 | 3 =>
  value < 45 ? 0 : value < 66 ? 1 : value < 79 ? 2 : 3;

/** Changes a man of the managed squad in the saved career. */
export function changeOwn(
  gs: GameStateService,
  id: string,
  change: (player: Player) => void,
): void {
  gs.mutate((draft) => {
    const player = draft.teams
      .find((team) => team.id === draft.clubId)
      ?.players.find((candidate) => candidate.id === id);
    if (player) change(player);
  });
}

/** Lets balls fly from one place to another. Calm mode leaves it out. */
export function kick(balls: readonly Element[], to: Element, landed: () => void): void {
  const calm =
    document.body.classList.contains('reduce-motion') ||
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (calm || !balls.length || typeof to.animate !== 'function') {
    landed();
    return;
  }
  const goal = to.getBoundingClientRect(),
    zoom = (to as HTMLElement).offsetWidth ? goal.width / (to as HTMLElement).offsetWidth : 1;
  balls.forEach((ball, i) => {
    const from = ball.getBoundingClientRect(),
      x = (goal.x + goal.width / 2 - from.x - from.width / 2) / zoom,
      y = (goal.y + goal.height / 2 - from.y - from.height / 2) / zoom;
    const flight = ball.animate(
      [
        { transform: 'none', zIndex: 9 },
        {
          transform: `translate(${x * 0.5}px, ${y * 0.5 - 60}px) rotate(200deg) scale(.9)`,
          offset: 0.5,
        },
        { transform: `translate(${x}px, ${y}px) rotate(420deg) scale(.5)`, zIndex: 9 },
      ],
      { duration: 380, delay: i * 80, easing: 'ease-out', fill: 'forwards' },
    );
    if (i === balls.length - 1) {
      // Whoever leaves the page while the ball is in the air has shot all the same.
      let done = false;
      const land = () => {
        if (done) return;
        done = true;
        landed();
        flight.cancel();
        to.animate(
          [
            { transform: 'none' },
            { transform: 'scale(.93, 1.04)' },
            { transform: 'scale(1.03, .98)' },
            { transform: 'none' },
          ],
          280,
        );
      };
      flight.onfinish = land;
      flight.oncancel = land;
    } else flight.onfinish = () => setTimeout(() => flight.cancel(), 120);
  });
}
