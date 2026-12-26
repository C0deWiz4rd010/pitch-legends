import type { Mentality, PressingIntensity, Width } from '../models/enums';
import type { MatchWeather } from '../models/match.model';
import type { RecruitmentPhilosophy } from '../models/game.model';
import type { StyleName } from '../core/football/ai/style';

type Label = { de: string; en: string };

/** Readable, bilingual names for enum values that used to be shown raw. */
export const TACTIC_LABELS: Record<Mentality | PressingIntensity | Width | StyleName | RecruitmentPhilosophy | MatchWeather, Label> = {
  academy: { de: 'Nachwuchs', en: 'Academy' },
  stars: { de: 'Stars', en: 'Stars' },
  value: { de: 'Preis-Leistung', en: 'Value' },
  athletic: { de: 'Athletik', en: 'Athletic' },
  loyalty: { de: 'Treue', en: 'Loyalty' },
  'ultra-defensive': { de: 'Mauern', en: 'Park the bus' },
  defensive: { de: 'Defensiv', en: 'Defensive' },
  balanced: { de: 'Ausgewogen', en: 'Balanced' },
  attacking: { de: 'Offensiv', en: 'Attacking' },
  'ultra-attacking': { de: 'Alles nach vorn', en: 'All out attack' },
  low: { de: 'Tief', en: 'Low' },
  medium: { de: 'Mittel', en: 'Medium' },
  high: { de: 'Hoch', en: 'High' },
  gegenpress: { de: 'Gegenpressing', en: 'Gegenpress' },
  narrow: { de: 'Eng', en: 'Narrow' },
  wide: { de: 'Breit', en: 'Wide' },
  possession: { de: 'Ballbesitz', en: 'Possession' },
  counter: { de: 'Konter', en: 'Counter' },
  'low-block': { de: 'Tiefer Block', en: 'Low block' },
  'wing-play': { de: 'Flügelspiel', en: 'Wing play' },
  clear: { de: 'Klar', en: 'Clear' },
  rain: { de: 'Regen', en: 'Rain' },
  storm: { de: 'Sturm', en: 'Storm' },
  snow: { de: 'Schnee', en: 'Snow' },
};

/** How to play against each style, for the report on the next opponent. Each piece of advice about width and tempo gained points in runs with equal squads. */
export const STYLE_HINTS: Record<StyleName, Label> = {
  balanced: { de: 'Ohne klares Muster. Achte auf den Schlüsselspieler.', en: 'No clear pattern. Watch the key player.' },
  possession: { de: 'Lässt den Ball laufen. Steh eng, damit er nicht durch die Mitte kommt, und spiel nach Ballgewinn mit hohem Tempo.', en: 'Keeps the ball moving. Stay narrow to block the middle and play at a high tempo once you win it.' },
  gegenpress: { de: 'Jagt den Ball schon weit vorn. Spiel mit hohem Tempo und rück mit hoher Linie nach, dann findet er weniger Platz.', en: 'Hunts the ball high up the pitch. Play at a high tempo and push up with a high line to leave less space.' },
  counter: { de: 'Wartet tief und sprintet nach Ballgewinn los. Spiel nicht zu breit, sonst fehlen dir Leute, wenn er losläuft.', en: 'Waits deep and sprints off after winning the ball. Do not play too wide, or you are short of men when they break.' },
  'low-block': { de: 'Steht tief und eng. Schieb mit hoher Linie nach, bleib eng und spiel durch die Mitte.', en: 'Sits deep and narrow. Push up with a high line, stay narrow and play through the middle.' },
  'wing-play': { de: 'Kommt über außen und flankt früh. Bleib in der Mitte eng, dort kommen die Flanken an, und spiel mit hohem Tempo.', en: 'Comes down the wings and crosses early. Stay narrow in the middle, that is where the crosses land, and play at a high tempo.' },
};

export function tacticLabel(value: string | undefined | null, locale: 'de' | 'en'): string {
  if (!value) return '—';
  const label = TACTIC_LABELS[value as keyof typeof TACTIC_LABELS];
  return label ? label[locale] : value;
}
