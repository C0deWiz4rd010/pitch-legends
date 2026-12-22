import { NAV_AREAS, navAreaFor } from './app-navigation';
import { routes } from './app.routes';

describe('career navigation', () => {
  it('only links to pages that exist', () => {
    const known = new Set(routes.map(route => route.path));
    for (const area of NAV_AREAS) for (const page of [area, ...area.pages]) expect(known.has(page.path), page.path).toBe(true);
  });

  it('opens each area on its first tab', () => {
    for (const area of NAV_AREAS) if (area.pages.length) expect(area.pages[0].path).toBe(area.path);
  });

  it('finds the area of a page, with or without a query', () => {
    expect(navAreaFor('/').id).toBe('home');
    expect(navAreaFor('/tactics?slot=3').id).toBe('team');
    expect(navAreaFor('/meta#path').id).toBe('modes');
    expect(navAreaFor('/season-review').id).toBe('match');
  });
});
