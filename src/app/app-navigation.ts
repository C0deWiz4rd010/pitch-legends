/** The career is split into a few areas; the pages of an area are tabs in the top bar. */
export interface NavPage { path: string; de: string; en: string }
export interface NavArea extends NavPage { id: string; icon: string; pages: NavPage[] }

export const NAV_AREAS: NavArea[] = [
  { id: 'home', path: '', de: 'Zentrale', en: 'Home', icon: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', pages: [] },
  { id: 'match', path: 'match', de: 'Spieltag', en: 'Matchday', icon: 'M3 6h18v12H3zM12 6v12M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM3 10h3v4H3M21 10h-3v4h3',
    pages: [{ path: 'match', de: 'Nächstes Spiel', en: 'Next match' }, { path: 'league', de: 'Liga', en: 'League' }] },
  { id: 'team', path: 'squad', de: 'Mannschaft', en: 'Team', icon: 'M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0z',
    pages: [{ path: 'squad', de: 'Kader', en: 'Squad' }, { path: 'tactics', de: 'Taktik', en: 'Tactics' }, { path: 'training', de: 'Training', en: 'Training' }, { path: 'academy', de: 'Akademie', en: 'Academy' }] },
  { id: 'transfer', path: 'transfer', de: 'Transfers', en: 'Transfers', icon: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', pages: [] },
  { id: 'club', path: 'office', de: 'Verein', en: 'Club', icon: 'M12 3l8 3v6c0 4.5-3.5 7.5-8 9-4.5-1.5-8-4.5-8-9V6z',
    pages: [{ path: 'office', de: 'Trainerbüro', en: 'Manager office' }, { path: 'finances', de: 'Finanzen', en: 'Finances' }, { path: 'facilities', de: 'Anlagen', en: 'Facilities' }] },
  { id: 'modes', path: 'modes', de: 'Modi', en: 'Modes', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    pages: [{ path: 'modes', de: 'Übersicht', en: 'Overview' }, { path: 'legends', de: 'Legends Team', en: 'Legends Team' }, { path: 'quick', de: 'Schnellspiel', en: 'Quick match' }, { path: 'challenges', de: 'Herausforderungen', en: 'Challenges' }, { path: 'meta', de: 'Erfolge', en: 'Achievements' }] },
  { id: 'settings', path: 'settings', de: 'Optionen', en: 'Settings', icon: 'M4 7h9M17 7h3M15 4.5v5M4 17h3M11 17h9M9 14.5v5',
    pages: [{ path: 'settings', de: 'Einstellungen', en: 'Settings' }, { path: 'controls', de: 'Steuerung', en: 'Controls' }] },
];

/** The area a URL belongs to; pages outside the menu (season review) count as part of the match week. */
export function navAreaFor(url: string): NavArea {
  const path = url.replace(/^\//, '').split(/[/?#]/)[0];
  return NAV_AREAS.find(area => area.path === path || area.pages.some(page => page.path === path)) ?? NAV_AREAS[1];
}
