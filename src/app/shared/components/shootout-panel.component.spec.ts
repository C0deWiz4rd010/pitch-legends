import { TestBed } from '@angular/core/testing';
import type { Aim, ShootoutPrompt } from '../../core/football/shootout';
import { ShootoutPanelComponent } from './shootout-panel.component';

const prompt = {
  role: 'dive',
  shooterSide: 'away',
  round: 1,
  takerName: 'Taker',
  keeperName: 'Keeper',
  takerShooting: 74,
  keeperGoalkeeping: 76,
  goals: { home: 0, away: 0 },
  shootout: { home: 0, away: 0, attempts: [] },
} as unknown as ShootoutPrompt;

describe('shoot-out panel, keeping goal', () => {
  function open(byHand: boolean) {
    const fixture = TestBed.createComponent(ShootoutPanelComponent),
      dives: { dive: Aim; timing?: number }[] = [];
    fixture.componentRef.setInput('prompt', prompt);
    fixture.componentRef.setInput('byHand', byHand);
    fixture.componentInstance.dive.subscribe((dive) => dives.push(dive));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const press = (selector: string, index = 0) => {
      root.querySelectorAll<HTMLButtonElement>(selector)[index].click();
      fixture.detectChanges();
    };
    const go = () => root.querySelector<HTMLButtonElement>('.go')!;
    /** As the browser does it: the key goes down, and Enter clicks on every repeat that is not stopped. */
    const enter = (repeat = false) => {
      if (
        go().dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', repeat, bubbles: true, cancelable: true }),
        )
      )
        go().click();
      fixture.detectChanges();
    };
    return { root, dives, press, go, enter };
  }

  it('dives with one press into the chosen corner by default', () => {
    const { root, dives, press } = open(false);
    expect(root.querySelector('.runup')).toBeNull();
    press('.dive', 0);
    expect(dives).toEqual([{ dive: -1 }]);
  });

  it('asks for corner and moment when the player keeps goal himself', () => {
    const { dives, press } = open(true);
    press('.dive', 0);
    expect(dives).toEqual([]);
    press('.go');
    expect(dives).toEqual([]);
    // Pressed again at once: far too early, and the taker sees it.
    press('.go');
    expect(dives).toHaveLength(1);
    expect(dives[0].dive).toBe(-1);
    expect(dives[0].timing).toBeLessThan(-0.5);
  });

  it('takes a key held down for one press', () => {
    const { dives, enter } = open(true);
    enter();
    for (let i = 0; i < 5; i++) enter(true);
    expect(dives).toEqual([]);
    enter();
    expect(dives).toHaveLength(1);
    // The same press does not let the next taker run up.
    enter(true);
    expect(dives).toHaveLength(1);
  });

  it('dives as the button goes down, and the click after it does nothing', () => {
    const { dives, press, go } = open(true);
    press('.go');
    go().dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));
    expect(dives).toHaveLength(1);
    go().click();
    go().dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));
    expect(dives).toHaveLength(1);
  });

  it('leaves the keeper in the middle when the second press never comes', async () => {
    const { dives, press } = open(true);
    press('.go');
    // The run-up is not always the same; this is past the longest one.
    await new Promise((resolve) => setTimeout(resolve, 2900));
    expect(dives).toEqual([{ dive: 0 }]);
  });
});
