import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NAV_AREAS } from '../../app-navigation';
import { ICONS } from '../icons';
import { IconComponent } from './icon.component';

@Component({ imports: [IconComponent], template: '<app-icon name="check" /><app-icon name="pause" label="Pause" />' })
class HostComponent {}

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
});
