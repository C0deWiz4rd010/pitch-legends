import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { App } from './app';

@Component({ template: '<a href="/elsewhere" id="first">first</a>' })
class PlainPage {}
@Component({ template: '<h1 id="own" tabindex="-1">own</h1>' })
class HeadingPage { constructor() { queueMicrotask(() => document.getElementById('own')?.focus()); } }

describe('The focus after a page change', () => {
  let fixture: ComponentFixture<App>, router: Router;
  const go = async (url: string) => { await router.navigateByUrl(url); fixture.detectChanges(); await fixture.whenStable(); };

  beforeEach(async () => {
    localStorage.clear();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    TestBed.configureTestingModule({ providers: [provideServiceWorker('none.js', { enabled: false }), provideRouter([{ path: 'tutorial', component: PlainPage }, { path: 'modes', component: PlainPage }, { path: 'controls', component: HeadingPage }])] });
    fixture = TestBed.createComponent(App);
    document.body.append(fixture.nativeElement);
    router = TestBed.inject(Router);
    await go('/tutorial');
  });

  afterEach(() => {
    fixture.destroy();
    (fixture.nativeElement as HTMLElement).remove();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('leaves the first page alone and lands inside the next one when its link is gone', async () => {
    expect(document.activeElement).toBe(document.body);
    document.getElementById('first')!.focus();
    await go('/modes');
    expect(document.activeElement?.tagName).toBe('MAIN');
    expect(document.activeElement?.contains(document.getElementById('first'))).toBe(true);
  });

  it('keeps a focus that is still there', async () => {
    const outside = document.body.appendChild(document.createElement('button'));
    outside.focus();
    await go('/modes');
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('does not take it from a page that has chosen a place itself', async () => {
    await go('/controls');
    expect(document.activeElement?.id).toBe('own');
  });
});
