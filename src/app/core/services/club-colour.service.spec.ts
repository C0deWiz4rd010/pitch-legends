import { readFileSync, readdirSync } from 'node:fs';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { contrastRatio } from '../visual-identity';
import { ClubColourService, clubColours, writingOnPaint } from './club-colour.service';
import { GameStateService } from './game-state.service';

/** Every colour a shirt can get: from the club, country and palette lists, and from the page where a club is founded. */
function shirtColours(): string[] {
  const files = [...readdirSync('src/app/data', { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts')).map((name) => `src/app/data/${name}`),
    'src/app/core/visual-identity.ts', 'src/app/core/kit-visuals.ts', 'src/app/features/start/start.component.ts'];
  return [...new Set(files.flatMap((file) => readFileSync(file, 'utf8').match(/#[0-9a-f]{6}\b/gi) ?? []).map((hex) => hex.toLowerCase()))];
}

const EXTREMES = ['#ffffff', '#000000', '#808080', '#777777', '#ffff00', '#0000ff', '#ff0000', '#00ff00', '#f3f6ec', '#07141b'];

describe('The colours of the club in the menus', () => {
  it('can be read with every shirt, white, black and grey ones too', () => {
    const colours = [...shirtColours(), ...EXTREMES];
    expect(colours.length).toBeGreaterThan(60);
    let worst = Infinity;
    for (const shirt of colours) for (const second of colours) {
      const { club, club2, deep, onClub, onClub2, onDeep } = clubColours(shirt, second);
      worst = Math.min(worst, contrastRatio(club, onClub), contrastRatio(club2, onClub2), contrastRatio(deep, onDeep));
    }
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });

  it('leave the large writing on the painted lockers readable, lit and in the shade', () => {
    // The paint multiplies the colour with the plaster below, once bright and once dark.
    const over = (shirt: string, plaster: readonly number[]) => '#' + plaster.map((value, i) => Math.round(parseInt(shirt.slice(1 + 2 * i, 3 + 2 * i), 16) * value / 255).toString(16).padStart(2, '0')).join('');
    for (const shirt of [...shirtColours(), ...EXTREMES]) for (const plaster of [[230, 211, 178], [168, 144, 108]])
      expect(contrastRatio(over(shirt, plaster), writingOnPaint(shirt)), shirt).toBeGreaterThanOrEqual(3);
  });

  it('keep the shirt as it is and take a dark second colour for the plates', () => {
    expect(clubColours('#FFFFFF', '#0b1020')).toMatchObject({ club: '#ffffff', club2: '#0b1020', deep: '#0b1020', onClub: '#07141b' });
    expect(clubColours('#000000', '#ffffff')).toMatchObject({ club: '#000000', deep: '#000000', onClub: '#f3f6ec' });
  });

  it('are those of the house without a club and with a broken save', () => {
    const house = clubColours(undefined, undefined);
    expect(house.club).toBe('#27a48c');
    expect(clubColours('red', 'url(x)')).toEqual(house);
  });

  it('follow the club on the page', () => {
    const team = signal<unknown>(undefined);
    TestBed.configureTestingModule({ providers: [{ provide: GameStateService, useValue: { playerTeam: team } }] });
    TestBed.inject(ClubColourService);
    TestBed.tick();
    const style = document.documentElement.style;
    expect(style.getPropertyValue('--club')).toBe('#27a48c');
    team.set({ visuals: { kits: { home: { shirt: '#c93a50', secondary: '#ffd06b' } } } });
    TestBed.tick();
    expect([style.getPropertyValue('--club'), style.getPropertyValue('--club-2')]).toEqual(['#c93a50', '#ffd06b']);
    for (const name of [...Array.from(style)]) style.removeProperty(name);
  });
});
