import { Component, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { DrillHud } from '../../../core/football/drill';
import { LESSONS, TutorialController, lessonTeams } from '../../../core/football/tutorial';
import { ArcadeMatch } from '../../../core/services/arcade-match';
import { I18nService } from '../../../core/services/i18n.service';
import { LessonPanelComponent } from './lesson-panel.component';
import { RepeatButtonComponent } from './repeat-button.component';
import { ResultFocusDirective } from './result-focus.directive';
import { TrainingPanelComponent } from './training-panel.component';

const FLASH = { de: 'Ball weg', en: 'Ball lost' };

function lessonHud(): DrillHud {
  const { home, away } = lessonTeams(LESSONS[1]);
  const controller = new TutorialController(LESSONS[1], new ArcadeMatch(home, away, home.id, 3, 1));
  controller.start();
  return controller.hud();
}

function show<T>(type: Type<T>, hud: DrillHud): { fixture: ComponentFixture<T>; regions: () => HTMLElement[] } {
  const fixture = TestBed.createComponent(type);
  fixture.componentRef.setInput('hud', hud);
  fixture.componentRef.setInput('device', 'keyboard');
  fixture.detectChanges();
  return { fixture, regions: () => [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role=status]')] };
}

describe('What a screen reader hears in a drill', () => {
  // A spec before this one may have left the other language behind.
  beforeEach(() => TestBed.inject(I18nService).setLocale('de'));
  afterEach(() => vi.useRealTimers());

  it('gets every message in an element that was there before it, in lessons and in free training', () => {
    const training: DrillHud = { attempt: 1, attempts: 1, score: 0, seconds: 0, flash: null, training: { de: 'Ecke', en: 'Corner' } };
    for (const [type, hud] of [[LessonPanelComponent, lessonHud()], [TrainingPanelComponent, training]] as const) {
      const { fixture, regions } = show(type as Type<unknown>, hud), region = regions()[0];
      expect(region.textContent).toBe('');
      expect(getComputedStyle(region).visibility).not.toBe('hidden');
      for (const flash of [FLASH, null, FLASH]) {
        fixture.componentRef.setInput('hud', { ...hud, flash });
        fixture.detectChanges();
        expect(regions()[0]).toBe(region);
        expect(region.textContent?.trim()).toBe(flash ? 'Ball weg' : '');
      }
    }
  });

  it('says the whole sentence a moment after the panel has come, and the next one as a whole', () => {
    vi.useFakeTimers();
    const hud = lessonHud(), { fixture, regions } = show(LessonPanelComponent, hud), sentence = (fixture.nativeElement as HTMLElement).querySelector('p')!;
    expect(regions()[1].textContent).toBe('');
    vi.advanceTimersByTime(250);
    fixture.detectChanges();
    expect(regions()[1].textContent).toBe(sentence.textContent);
    expect(regions()[1].textContent).toContain('J');
    // Read once, not twice: the sentence with the keys is for the eyes.
    expect(sentence.getAttribute('aria-hidden')).toBe('true');
    fixture.componentRef.setInput('hud', { ...hud, lesson: { ...hud.lesson!, step: 2, text: LESSONS[1].steps[1].text } });
    fixture.detectChanges();
    expect(regions()[1].textContent).toBe(sentence.textContent);
    expect(regions()[1].childNodes).toHaveLength(1);
  });
});

@Component({ imports: [ResultFocusDirective], template: `<div appResultFocus><button id="other">o</button><button class="btn--primary" (click)="pressed = pressed + 1">n</button></div>` })
class ResultHost { pressed = 0; }

describe('The buttons of a result', () => {
  let fixture: ComponentFixture<ResultHost>, now = 1000;
  const next = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.btn--primary')!;
  const key = (type: string, code: string, repeat = false) => !next().dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code, repeat, bubbles: true, cancelable: true }));

  beforeEach(async () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    fixture = TestBed.createComponent(ResultHost);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => { (fixture.nativeElement as HTMLElement).remove(); vi.restoreAllMocks(); });

  it('gives the next step the focus', () => expect(document.activeElement).toBe(next()));

  it('takes no press that was meant for the match', () => {
    // A and B of the controller come as a click and an Escape.
    next().click();
    expect(fixture.componentInstance.pressed).toBe(0);
    expect(key('keydown', 'Escape')).toBe(true);
    expect(key('keydown', 'Enter')).toBe(true);
    now += 500;
    expect(key('keydown', 'Space', true)).toBe(true);
    expect(key('keyup', 'Space')).toBe(true);
    expect(key('keydown', 'Space')).toBe(false);
    expect(key('keyup', 'Space')).toBe(false);
    expect(key('keydown', 'Escape')).toBe(false);
    next().click();
    expect(fixture.componentInstance.pressed).toBe(1);
  });
});

it('the repeat button does not take the focus from the match when it is clicked', () => {
  const fixture = TestBed.createComponent(RepeatButtonComponent);
  fixture.componentRef.setInput('device', 'keyboard');
  fixture.detectChanges();
  const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
  expect(button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))).toBe(false);
});
