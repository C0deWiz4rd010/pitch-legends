import { readFileSync } from 'node:fs';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RoomComponent } from '../../shared/kit/room';
import { KitDialog } from '../../shared/kit/sheet';
import { CareComponent } from '../../shared/kit/small';
import { TextScaleService, scaleMedia, unscaleViewportUnits } from './text-scale.service';

@Component({ imports: [RoomComponent, KitDialog, CareComponent], template: '<app-room><app-care text="x" /></app-room><dialog appSheet="note"></dialog>' })
class KitHostComponent {}

describe('text scale', () => {
  it('moves the breakpoints with the zoom', () => {
    expect(scaleMedia('(max-width: 1020px) and (max-height: 480px)', 1.3)).toBe('(max-width: 1326px) and (max-height: 624px)');
    expect(scaleMedia('(pointer: coarse)', 1.3)).toBe('(pointer: coarse)');
  });

  it('takes the zoom out of viewport units only', () => {
    expect(unscaleViewportUnits('max-height: calc(100dvh - 32px); width: min(92vw, 440px)', 1.25)).toBe('max-height: calc(80dvh - 32px); width: min(73.6vw, 440px)');
    expect(unscaleViewportUnits('background: url("a-3vh.png"); color: #12vh', 1.3)).toBe('background: url("a-3vh.png"); color: #12vh');
  });

  it('reaches every rule of the menu kit and gives it back again', () => {
    TestBed.createComponent(KitHostComponent).detectChanges();
    const styles = () => Array.from(document.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules)).flatMap((rule) => ('style' in rule && /kit-/.test((rule as CSSStyleRule).selectorText) ? [rule as CSSStyleRule] : []));
    const read = (selector: RegExp, name: string) => styles().filter((rule) => selector.test(rule.selectorText)).map((rule) => rule.style.getPropertyValue(name)).find(Boolean);
    const before = styles().map((rule) => rule.style.cssText), service = TestBed.inject(TextScaleService);
    expect(before.length).toBeGreaterThan(40);
    service.set(1.25);
    // The wall fills the window and a dialog stays inside it, however large the letters are.
    expect(read(/^\.kit-room-stage\s*:is\(img,/, 'height')).toBe('80dvh');
    expect(read(/^\.kit-dialog$/, 'max-height')).toBe('73.6dvh');
    expect(read(/^\.kit-dialog$/, 'max-width')).toContain('73.6vw');
    expect(read(/^\.kit-care-label$/, 'max-width')).toContain('64vw');
    service.set(1);
    expect(styles().map((rule) => rule.style.cssText)).toEqual(before);
    // What is loaded at the start has nothing that would have to be adapted.
    for (const sheet of ['_kit', '_kit-tokens']) expect(readFileSync(`src/styles/${sheet}.scss`, 'utf8')).not.toMatch(/\d[dsl]?v(?:h|w|min|max)\b|@media \((?:min|max)-/);
  });
});
