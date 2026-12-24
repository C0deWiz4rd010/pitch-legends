import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_TOUCH_LAYOUT, TouchLayout } from '../../core/controls/control-prefs';
import { HapticsService } from '../../core/services/haptics.service';
import { TouchControlsComponent } from './touch-controls.component';

@Component({
  imports: [TouchControlsComponent],
  template: `@if (shown()) {
    <app-touch-controls [layout]="layout()" [onBall]="onBall()" [ultimate]="ultimate()"
      (move)="stick.set($event)" (action)="record($event.action, $event.pressed)" (pick)="picks.push($event)" />
  }`,
})
class Host {
  readonly shown = signal(true);
  readonly picks: (readonly [number, number])[] = [];
  readonly onBall = signal(true);
  readonly ultimate = signal(false);
  readonly layout = signal<TouchLayout>({ ...DEFAULT_TOUCH_LAYOUT });
  readonly stick = signal<readonly [number, number]>([0, 0]);
  /** A signal, like the match page: writing it while the pads are removed must be allowed. */
  readonly log = signal<string[]>([]);
  record(action: string, pressed: boolean): void { this.log.update((log) => [...log, `${pressed ? '+' : '-'}${action}`]); }
}

describe('touch controls', () => {
  const pulse = vi.fn();
  const setup = () => {
    TestBed.configureTestingModule({ providers: [{ provide: HapticsService, useValue: { pulse } }] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = (action: string) => root.querySelector<HTMLButtonElement>(`button[data-action='${action}']`)!;
    const fire = (type: string, target: Element, id = 1, x = 100, y = 100) =>
      target.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, button: 0 }));
    return { fixture, host: fixture.componentInstance, root, button, fire };
  };

  beforeEach(() => {
    vi.useFakeTimers();
    pulse.mockClear();
    Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { value: () => undefined, configurable: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    delete (HTMLElement.prototype as any).setPointerCapture;
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('names the man in the direction of a swipe on the switch button', () => {
    const { fixture, host, button, fire } = setup();
    host.onBall.set(false);
    fixture.detectChanges();
    const target = button('switch');
    expect(target.querySelectorAll('.arrow')).toHaveLength(3);
    fire('pointerdown', target);
    fire('pointermove', target, 1, 60, 100);
    fire('pointerup', target, 1, 60, 100);
    expect(host.picks).toEqual([[-1, 0]]);
    expect(host.log()).toEqual([]);
  });

  it('shows few buttons, and the full grid on request', () => {
    const { fixture, host, root } = setup();
    expect(root.querySelectorAll('.touch-actions button')).toHaveLength(6);
    host.ultimate.set(true);
    fixture.detectChanges();
    expect(root.querySelectorAll('.touch-actions button')).toHaveLength(7);
    host.layout.set({ ...DEFAULT_TOUCH_LAYOUT, gestures: false });
    fixture.detectChanges();
    expect(root.querySelectorAll('.touch-actions button')).toHaveLength(11);
  });

  it('changes labels and arrows with the ball but keeps the spoken names', () => {
    const { fixture, host, button } = setup();
    expect(button('pass').textContent?.trim()).toBe('Pass');
    expect(button('pass').querySelectorAll('.arrow')).toHaveLength(3);
    host.onBall.set(false);
    fixture.detectChanges();
    expect(button('pass').textContent?.trim()).toBe('Tackling');
    expect(button('pass').getAttribute('aria-label')).toBe('Pass oder Tackling');
    expect(button('pass').querySelectorAll('.arrow')).toHaveLength(2);
    expect(button('shoot').textContent?.trim()).toBe('Grätsche');
    expect(button('shoot').querySelectorAll('.arrow')).toHaveLength(0);
  });

  it('charges after the short wait and taps with one press and one release', () => {
    const { host, button, fire } = setup();
    fire('pointerdown', button('pass'));
    expect(pulse).toHaveBeenCalledWith('tap', 'touch');
    expect(host.log()).toEqual([]);
    vi.advanceTimersByTime(95);
    expect(host.log()).toEqual(['+pass']);
    fire('pointerup', button('pass'));
    fire('lostpointercapture', button('pass'));
    expect(host.log()).toEqual(['+pass', '-pass']);
    fire('pointerdown', button('pass'), 2);
    fire('pointerup', button('pass'), 2);
    vi.advanceTimersByTime(500);
    expect(host.log()).toEqual(['+pass', '-pass', '+pass', '-pass']);
  });

  it('tackles without waiting when the ball is lost', () => {
    const { fixture, host, button, fire } = setup();
    host.onBall.set(false);
    fixture.detectChanges();
    fire('pointerdown', button('pass'));
    expect(host.log()).toEqual(['+pass']);
    fire('pointermove', button('pass'), 1, 60);
    expect(host.log()).toEqual(['+pass', '-pass', '+lob']);
  });

  it('keeps the shared modifier down until the last finger lifts', () => {
    const { host, button, fire } = setup();
    fire('pointerdown', button('pass'), 1);
    fire('pointermove', button('pass'), 1, 140);
    fire('pointerdown', button('skill'), 2);
    fire('pointermove', button('skill'), 2, 100, 60);
    fire('pointerup', button('pass'), 1, 140);
    expect(host.log()).toEqual(['+modifier', '+pass', '+skill', '-pass']);
    fire('pointerup', button('skill'), 2, 100, 60);
    expect(host.log().slice(4)).toEqual(['-skill', '-modifier']);
  });

  it.each(['pointercancel', 'lostpointercapture'])('releases a held swipe on %s', (type) => {
    const { host, button, fire } = setup();
    fire('pointerdown', button('shoot'));
    fire('pointermove', button('shoot'), 1, 60);
    fire(type, button('shoot'), 1, 60);
    expect(host.log()).toEqual(['+modifier', '+shoot', '-shoot', '-modifier']);
  });

  it('lets go of everything when the pads disappear', () => {
    const { fixture, host, root, button, fire } = setup();
    const stick = root.querySelector('.touch-stick')!;
    fire('pointerdown', stick, 3);
    fire('pointermove', stick, 3, 200);
    expect(host.stick()[0]).toBe(1);
    fire('pointerdown', button('sprint'), 1);
    fire('pointerdown', button('pass'), 2);
    host.shown.set(false);
    fixture.detectChanges();
    vi.advanceTimersByTime(500);
    expect(host.log()).toEqual(['+sprint', '-sprint']);
    expect(host.stick()).toEqual([0, 0]);
  });

  it('releases the ultimate when its button goes away', () => {
    const { fixture, host, button, fire } = setup();
    host.ultimate.set(true);
    fixture.detectChanges();
    fire('pointerdown', button('ultimate'));
    host.ultimate.set(false);
    fixture.detectChanges();
    expect(host.log()).toEqual(['+ultimate', '-ultimate']);
  });

  it('works for clicks without a pointer', () => {
    const { host, button } = setup();
    button('pass').click();
    expect(host.log()).toEqual(['+pass', '-pass']);
  });
});
