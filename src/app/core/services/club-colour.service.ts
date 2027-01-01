import { DOCUMENT, Injectable, computed, effect, inject } from '@angular/core';
import { contrastRatio, mixHex } from '../visual-identity';
import { GameStateService } from './game-state.service';

const INK = '#07141b', CHALK = '#f3f6ec', HEX = /^#[0-9a-f]{6}$/i;
/** The building before anybody has a club. */
const HOUSE = { club: '#27a48c', second: CHALK };
/** Smallest contrast of a text on its ground. */
const READABLE = 4.5;

export interface ClubColours {
  /** First and second colour exactly as on the shirt. */
  club: string;
  club2: string;
  /** Dark version for plates and signs; chalk is always readable on it. */
  deep: string;
  /** Writing on the three colours. */
  onClub: string;
  onClub2: string;
  onDeep: string;
}

/** Ink or chalk, whatever is easier to read. On a middle grey neither reaches the limit; there it is pure black or white. */
function writingOn(ground: string): string {
  const better = (a: string, b: string) => (contrastRatio(ground, a) >= contrastRatio(ground, b) ? a : b), own = better(INK, CHALK);
  return contrastRatio(ground, own) >= READABLE ? own : better('#000000', '#ffffff');
}

/** Cream plaster as it lies under the paint of the club in the pictures, lit and in the shade. */
const PLASTER = ['#e6d3b2', '#a8906c'];

/** Writing on plaster or cloth that wears the club's colour in a picture: there the colour is darker than on the shirt. */
export function writingOnPaint(club: string): string {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  const painted = PLASTER.map((plaster) => '#' + [1, 3, 5].map((at) => Math.round((channel(club, at) * channel(plaster, at)) / 255).toString(16).padStart(2, '0')).join(''));
  const weakest = (ink: string) => Math.min(...painted.map((ground) => contrastRatio(ground, ink)));
  return [INK, CHALK].reduce((a, b) => (weakest(b) > weakest(a) ? b : a));
}

/** What the menus make of two shirt colours. Every pair can be read, also with a white, a black or a grey shirt. */
export function clubColours(shirt: string | undefined, second: string | undefined): ClubColours {
  const club = shirt && HEX.test(shirt) ? shirt.toLowerCase() : HOUSE.club, club2 = second && HEX.test(second) ? second.toLowerCase() : HOUSE.second;
  const dark = contrastRatio(club, CHALK) < READABLE && contrastRatio(club2, CHALK) >= READABLE ? club2 : club;
  let deep = dark;
  for (let share = 0.1; contrastRatio(deep, CHALK) < READABLE && share <= 1; share += 0.1) deep = mixHex(dark, INK, share);
  return { club, club2, deep, onClub: writingOn(club), onClub2: writingOn(club2), onDeep: CHALK };
}

/** The building belongs to the club: keeps the colours of its home shirt as custom properties on the page. */
@Injectable({ providedIn: 'root' })
export class ClubColourService {
  private readonly gs = inject(GameStateService);
  private readonly root = inject(DOCUMENT).documentElement;
  readonly colours = computed(() => {
    const kit = this.gs.playerTeam()?.visuals?.kits?.home;
    return clubColours(kit?.shirt, kit?.secondary);
  });

  constructor() {
    effect(() => {
      const { club, club2, deep, onClub, onClub2, onDeep } = this.colours();
      const all = { '--club': club, '--club-2': club2, '--club-deep': deep, '--on-club': onClub, '--on-club-2': onClub2, '--on-club-deep': onDeep, '--on-club-paint': writingOnPaint(club) };
      for (const [name, value] of Object.entries(all)) this.root.style.setProperty(name, value);
    });
  }
}
