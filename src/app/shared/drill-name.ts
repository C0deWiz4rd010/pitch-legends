import { getDrill } from '../data/training-drills';

/** The data knows the drills only by their English name. */
const GERMAN: Record<string, string> = {
  finishing: 'Abschluss', vision: 'Spielübersicht', control: 'Ballkontrolle', tackling: 'Zweikampf', sprints: 'Sprints', strength: 'Kraft', endurance: 'Ausdauer', handling: 'Torwarttraining',
  recovery: 'Regeneration', rondo: 'Rondo', setpieces: 'Standardsituationen', pressing: 'Pressing-Jagd', headers: 'Kopfballpendel', reflexwall: 'Reflexwand', video: 'Videoanalyse',
};

export function drillName(id: string, locale: 'de' | 'en'): string {
  const name = getDrill(id)?.name ?? id;
  return locale === 'de' ? GERMAN[id] ?? name : name;
}
