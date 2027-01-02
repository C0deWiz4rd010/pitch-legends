import { TestBed } from '@angular/core/testing';
import { MetaService } from '../../core/services/meta.service';
import { MetaToastsComponent } from './meta-toasts.component';

describe('Notices of unlocks', () => {
  afterEach(() => vi.useRealTimers());

  it('wait while the ball is in play and get their full time afterwards', () => {
    vi.useFakeTimers();
    const meta = TestBed.inject(MetaService), fixture = TestBed.createComponent(MetaToastsComponent);
    const shown = () => { fixture.detectChanges(); TestBed.tick(); return (fixture.nativeElement as HTMLElement).querySelectorAll('.stub').length; };
    meta.quiet.set(true);
    meta.toasts.set([{ id: 901, kind: 'achievement', title: ['Erster Sieg', 'First win'], text: ['', ''] }]);
    expect(shown()).toBe(0);
    vi.advanceTimersByTime(20_000);
    meta.quiet.set(false);
    expect(shown()).toBe(1);
    vi.advanceTimersByTime(4000);
    // The next challenge starts before it has been read.
    meta.quiet.set(true);
    expect(shown()).toBe(0);
    vi.advanceTimersByTime(20_000);
    meta.quiet.set(false);
    expect(shown()).toBe(1);
    vi.advanceTimersByTime(5900);
    expect(shown()).toBe(1);
    vi.advanceTimersByTime(200);
    expect(shown()).toBe(0);
  });
});
