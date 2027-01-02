import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PORTRAIT_RENDERER_LOADER, PortraitService } from './core/services/portrait.service';
import { GraphicsPrefsService } from './core/services/graphics-prefs.service';
import { createPracticeTeams } from './core/football/practice';

const render = vi.fn(async (_player: unknown, _kit: unknown, _frame: string, needed: () => boolean) => needed() ? 'data:image/png;base64,portrait' : '');
const release = vi.fn();

describe('Portrait work lifecycle', () => {
  beforeEach(() => {
    render.mockClear(); release.mockClear();
    TestBed.configureTestingModule({ providers: [{ provide: PORTRAIT_RENDERER_LOADER, useValue: async () => ({ footballerPortrait: render, disposePortraitRenderer: release }) }] });
  });
  afterEach(() => TestBed.resetTestingModule());
  it('skips abandoned requests before they reach the graphics renderer', async () => {
    const service = TestBed.inject(PortraitService), { home } = createPracticeTeams();
    const request = new AbortController();
    const image = service.portrait(home.players[0], home, request.signal);
    request.abort();
    expect(await image).toBe('');
    expect(render).not.toHaveBeenCalled();
    expect(await service.portrait(home.players[0], home)).toContain('data:image/png');
    expect(render).toHaveBeenCalledTimes(1);
  });
  it('keeps a shared request alive while another visible consumer still needs it', async () => {
    const service = TestBed.inject(PortraitService), { home } = createPracticeTeams();
    const first = new AbortController(), second = new AbortController();
    const a = service.portrait(home.players[0], home, first.signal);
    const b = service.portrait(home.players[0], home, second.signal);
    first.abort();
    expect(await a).toBe(await b);
    expect(await b).toContain('data:image/png');
    expect(render).toHaveBeenCalledTimes(1);
  });
  it('draws the same man whatever figures are chosen for the match, small for lists and large to look at', async () => {
    const service = TestBed.inject(PortraitService), graphics = TestBed.inject(GraphicsPrefsService), { home } = createPracticeTeams();
    graphics.update({ figures: undefined });
    expect(service.ready(home.players[0], home)).toBe('');
    const small = await service.portrait(home.players[0], home);
    graphics.update({ figures: 'classic' });
    expect(await service.portrait(home.players[0], home)).toBe(small);
    expect(service.ready(home.players[0], home)).toBe(small);
    await service.portrait(home.players[0], home, undefined, 150);
    graphics.update({ figures: undefined });
    expect(render.mock.calls.map((call: unknown[]) => call[2])).toEqual(['small', 'large']);
  });
  it('keeps a limited number of pictures and forgets the one not seen for longest', async () => {
    const service = TestBed.inject(PortraitService), { home } = createPracticeTeams(), man = (i: number) => ({ ...home.players[1], id: `crowd-${i}` });
    for (let i = 0; i < 512; i++) await service.portrait(man(i), home);
    await service.portrait(man(0), home);
    await service.portrait(man(512), home);
    expect(service.ready(man(0), home)).not.toBe('');
    expect(service.ready(man(1), home)).toBe('');
  });
  it('invalidates queued work when the portrait cache is cleared', async () => {
    const service = TestBed.inject(PortraitService), { home } = createPracticeTeams();
    const image = service.portrait(home.players[0], home);
    service.clear();
    expect(await image).toBe('');
    expect(render).not.toHaveBeenCalled();
  });
  it('releases the menu context after outstanding images finish and retains cached images', async () => {
    const service = TestBed.inject(PortraitService), { home } = createPracticeTeams();
    const image = service.portrait(home.players[0], home);
    await service.releaseGraphics();
    expect(release).toHaveBeenCalledTimes(1);
    expect(await service.portrait(home.players[0], home)).toBe(await image);
    expect(render).toHaveBeenCalledTimes(1);
  });
});
