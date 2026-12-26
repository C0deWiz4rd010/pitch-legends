import type { IconName } from './shared/icons';

/** The career is split into a few areas; the pages of an area are tabs in the top bar. */
export interface NavPage { path: string; de: string; en: string }
export interface NavArea extends NavPage { id: string; icon: IconName; pages: NavPage[] }

export const NAV_AREAS: NavArea[] = [
  { id: 'home', path: '', de: 'Zentrale', en: 'Home', icon: 'home', pages: [] },
  { id: 'match', path: 'match', de: 'Spieltag', en: 'Matchday', icon: 'pitch',
    pages: [{ path: 'match', de: 'Nächstes Spiel', en: 'Next match' }, { path: 'league', de: 'Liga', en: 'League' }] },
  { id: 'team', path: 'squad', de: 'Mannschaft', en: 'Team', icon: 'shirt',
    pages: [{ path: 'squad', de: 'Kader', en: 'Squad' }, { path: 'tactics', de: 'Taktik', en: 'Tactics' }, { path: 'training', de: 'Training', en: 'Training' }, { path: 'academy', de: 'Akademie', en: 'Academy' }] },
  { id: 'transfer', path: 'transfer', de: 'Transfers', en: 'Transfers', icon: 'transfer', pages: [] },
  { id: 'club', path: 'office', de: 'Verein', en: 'Club', icon: 'shield',
    pages: [{ path: 'office', de: 'Trainerbüro', en: 'Manager office' }, { path: 'finances', de: 'Finanzen', en: 'Finances' }, { path: 'facilities', de: 'Anlagen', en: 'Facilities' }] },
  { id: 'modes', path: 'modes', de: 'Modi', en: 'Modes', icon: 'grid',
    pages: [{ path: 'modes', de: 'Übersicht', en: 'Overview' }, { path: 'legends', de: 'Legends Team', en: 'Legends Team' }, { path: 'quick', de: 'Schnellspiel', en: 'Quick match' }, { path: 'challenges', de: 'Herausforderungen', en: 'Challenges' }, { path: 'tutorial', de: 'Tutorial', en: 'Tutorial' }, { path: 'free-training', de: 'Freies Training', en: 'Free training' }, { path: 'meta', de: 'Erfolge', en: 'Achievements' }] },
  { id: 'settings', path: 'settings', de: 'Optionen', en: 'Settings', icon: 'sliders',
    pages: [{ path: 'settings', de: 'Einstellungen', en: 'Settings' }, { path: 'controls', de: 'Steuerung', en: 'Controls' }] },
];

/** The area a URL belongs to; pages outside the menu (season review) count as part of the match week. */
export function navAreaFor(url: string): NavArea {
  const path = url.replace(/^\//, '').split(/[/?#]/)[0];
  return NAV_AREAS.find(area => area.path === path || area.pages.some(page => page.path === path)) ?? NAV_AREAS[1];
}
