import { TestBed } from '@angular/core/testing';
import { createNewGame } from '../../../data/generators';
import { KeyScene } from './key-scenes';
import { MatchBroadcastComponent } from './match-broadcast.component';

describe('Match broadcast graphic', () => {
  const [home, away] = createNewGame({ managerName: 'Test', clubName: 'Test FC', seed: 42 }).teams;
  const create = (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(MatchBroadcastComponent);
    for (const [name, value] of Object.entries({ home, away, kicker: 'Halbzeit', colors: { home: '#5cb8ff', away: '#ff9f2e' }, ...inputs })) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('reads out the result and every comparison', () => {
    const element = create({ homeScore: 2, awayScore: 1, rows: [{ label: 'Schüsse', home: 10, away: 6 }] });
    expect(element.querySelector('h2')!.textContent).toBe(`Halbzeit: ${home.name} 2 zu 1 gegen ${away.name}`);
    expect(element.querySelector('.compare li .sr')!.textContent).toBe(`Schüsse: ${home.name} 10, ${away.name} 6`);
  });

  it('marks the better value, also where fewer is better, and scales the bars to the larger one', () => {
    const element = create({ rows: [
      { label: 'xG', home: 2.7, away: 1.48 }, { label: 'Fouls', home: 4, away: 2, fewerIsBetter: true }, { label: 'Ecken', home: 0, away: 0 },
    ] });
    const rows = [...element.querySelectorAll('.compare li')];
    const leads = rows.map((row) => [...row.querySelectorAll('.figures b')].map((value) => value.classList.contains('lead')));
    expect(leads).toEqual([[true, false], [false, true], [false, false]]);
    expect([...rows[0].querySelectorAll('.figures b')].map((value) => value.textContent)).toEqual(['2.70', '1.48']);
    const widths = rows.map((row) => [...row.querySelectorAll<HTMLElement>('.bar')].map((bar) => Math.round(parseFloat(bar.style.width))));
    expect(widths).toEqual([[100, 55], [100, 50], [0, 0]]);
  });

  it('draws a sketch for scenes with a shot and a mark for the others', () => {
    const shot = { minute: 8, side: 'home', playerId: 'a', x: 95, y: 40, xG: 0.4, goal: true } as const;
    const scenes: KeyScene[] = [
      { minute: 8, side: 'home', kind: 'goal', title: 'Mathieu', detail: 'Tor zum 1:0', shot },
      { minute: 50, side: 'away', kind: 'red', title: 'Brink', detail: 'Rote Karte' },
    ];
    const items = [...create({ scenes }).querySelectorAll('.scene')];
    expect(items.map((item) => !!item.querySelector('.sketch'))).toEqual([true, false]);
    const ball = items[0].querySelector('.sketch .ball')!;
    // Ten metres from goal, six metres to the attacker's right.
    expect([ball.getAttribute('cx'), ball.getAttribute('cy')]).toEqual(['40', '10']);
    expect(items[0].querySelector('.sketch')!.getAttribute('aria-hidden')).toBe('true');
    expect(items[1].querySelector('.card-red')).not.toBeNull();
    expect(items[1].querySelector('.sr')!.textContent).toBe(`${away.name}:`);
  });

  it('puts the scorer of an own goal in his own club', () => {
    const scenes: KeyScene[] = [{ minute: 90, side: 'home', kind: 'goal', title: 'Blanc', detail: 'Eigentor zum 2:2', ownGoal: true }];
    const item = create({ scenes }).querySelector('.scene')!;
    expect(item.classList.contains('home')).toBe(true);
    expect(item.querySelector('.sr')!.textContent).toBe(`${away.name}:`);
  });

  it('says so when nothing big happened, survives missing teams and holds still on request', () => {
    const element = create({ home: null, away: null, reducedMotion: true });
    expect(element.querySelector('.none')!.textContent).toBe('Keine großen Szenen');
    expect(element.querySelector('.compare')).toBeNull();
    expect(element.classList.contains('still')).toBe(true);
  });
});
