import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NAV_AREAS } from '../../app-navigation';
import { ICONS } from '../icons';
import { FILLED_ICONS, loadShapes, shape } from '../kit/icon-shapes';
import { CORE_SHAPES } from '../kit/icons-core';
import { MORE_SHAPES } from '../kit/icons-more';
import { IconComponent } from './icon.component';

@Component({ imports: [IconComponent], template: '<app-icon name="check" /><app-icon name="pause" label="Pause" />' })
class HostComponent {}

@Component({ imports: [IconComponent], providers: [{ provide: FILLED_ICONS, useValue: true }], template: '<app-icon name="check" /><app-icon name="stud" />' })
class RoomHostComponent {}

describe('Icons', () => {
  it('are decoration without a label and a named picture with one', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const [plain, named] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('app-icon')];
    expect([plain.getAttribute('aria-hidden'), plain.getAttribute('role'), plain.getAttribute('aria-label')]).toEqual(['true', null, null]);
    expect([named.getAttribute('aria-hidden'), named.getAttribute('role'), named.getAttribute('aria-label')]).toEqual([null, 'img', 'Pause']);
    expect(plain.querySelector('path')!.getAttribute('d')).toBe(ICONS.check);
  });

  it('are plain lines on one grid', () => {
    for (const [name, path] of Object.entries(ICONS)) {
      expect(path, name).toMatch(/^M[\d\sMLHVCSAZa-z.,-]+$/);
      for (const [, x, y] of path.matchAll(/[ML](\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g)) expect(Math.max(+x, +y), name).toBeLessThanOrEqual(24);
    }
  });

  it('exist for every area of the menu', () => {
    for (const area of NAV_AREAS) expect(ICONS[area.icon], area.id).toBeTruthy();
  });

  it('are filled in a converted room, and bring the rarer ones along when they are needed', async () => {
    const fixture = TestBed.createComponent(RoomHostComponent);
    fixture.detectChanges();
    const path = (at: number) => (fixture.nativeElement as HTMLElement).querySelectorAll('app-icon path')[at].getAttribute('d');
    expect(path(0)).toBe(CORE_SHAPES.check);
    await loadShapes();
    fixture.detectChanges();
    expect(path(1)).toBe(MORE_SHAPES.stud);
  });

  it('exist filled for every line icon, as closed shapes on the same grid', () => {
    for (const name of Object.keys(ICONS)) expect(shape(name) ?? (MORE_SHAPES as Record<string, string>)[name], name).toBeTruthy();
    for (const [name, path] of Object.entries({ ...CORE_SHAPES, ...MORE_SHAPES })) {
      expect(path, name).toMatch(/^M[\d\sMLQCzZ.,-]+z$/);
      for (const [, x, y] of path.matchAll(/[ML](-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)) expect(Math.min(+x, +y) >= 0 && Math.max(+x, +y) <= 24, `${name} ${x} ${y}`).toBe(true);
    }
  });
});
