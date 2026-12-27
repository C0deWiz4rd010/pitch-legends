import {readFileSync,writeFileSync} from 'node:fs';
const ed=(p,...pairs)=>{let s=readFileSync(p,'utf8');const crlf=s.includes('\r\n');s=s.replace(/\r\n/g,'\n');for(const [a,b] of pairs){const n=s.split(a).length-1;if(n!==1)throw new Error(p+': '+n+': '+a.slice(0,80));s=s.replace(a,()=>b)}writeFileSync(p,crlf?s.replace(/\n/g,'\r\n'):s)};
let g=readFileSync('src/app/data/generators.ts','utf8').replace(/\r\n/g,'\n');
const body=g.slice(g.indexOf('export function applyManagerPhilosophy')).split('\n}\n')[0]+'\n}\n';
ed('src/app/data/generators.ts',
 [body,`export function applyManagerPhilosophy(team: Team, philosophy: TacticalPhilosophy): void {
  Object.assign(team.tactics, PHILOSOPHY_TACTICS[philosophy]);
}
`],
 [`import { createFormation } from './formations';\n`,`import { createFormation } from './formations';\nimport { PHILOSOPHY_TACTICS } from './philosophies';\n`],
 [`  worldBlueprint.clubIdentities.slice(1).forEach((identity, i) => {`,`  applyManagerPhilosophy(teams[0], ownManager.tacticalPhilosophy);
  worldBlueprint.clubIdentities.slice(1).forEach((identity, i) => {`]);
let t=readFileSync('src/app/core/tactics-analysis.ts','utf8').replace(/\r\n/g,'\n');
const from=t.indexOf('export const TACTIC_PRESETS'), to=t.indexOf('const PRESET_KEYS');
ed('src/app/core/tactics-analysis.ts',[t.slice(from,to),`const BALANCED: TacticPresetValues = {
  mentality: 'balanced',
  pressing: 'medium',
  tempo: 'balanced',
  width: 'balanced',
  defensiveLine: 'medium',
  buildUp: 'balanced',
  passing: 'mixed',
  offsideTrap: false,
  counterAttack: true,
};

/** The same ways of playing as those of the other clubs. */
export const TACTIC_PRESETS: Record<Exclude<TacticPresetId, 'custom'>, TacticPresetValues> = {
  balanced: BALANCED,
  possession: { ...BALANCED, ...PHILOSOPHY_TACTICS.possession },
  gegenpress: { ...BALANCED, ...PHILOSOPHY_TACTICS.gegenpress },
  counter: { ...BALANCED, ...PHILOSOPHY_TACTICS.counter },
  'low-block': { ...BALANCED, ...PHILOSOPHY_TACTICS['low-block'] },
};

`],[`import { Tactics } from '../models/tactics.model';\n`,`import { Tactics } from '../models/tactics.model';\nimport { PHILOSOPHY_TACTICS } from '../data/philosophies';\n`]);
ed('src/app/data/translations.ts',
 [`    'match.mentality': 'Mentalität auf {value} umgestellt.',`,`    'match.flankSeen.left': '{team} hat gemerkt, dass du über links kommst, und verschiebt dorthin.',
    'match.flankSeen.right': '{team} hat gemerkt, dass du über rechts kommst, und verschiebt dorthin.',
    'match.mentality': 'Mentalität auf {value} umgestellt.',`],
 [`    'match.mentality': 'Mentality switched to {value}.',`,`    'match.flankSeen.left': '{team} have seen you keep coming down the left and shift across.',
    'match.flankSeen.right': '{team} have seen you keep coming down the right and shift across.',
    'match.mentality': 'Mentality switched to {value}.',`]);
ed('src/app/shared/tactic-labels.ts',
 [`import type { RecruitmentPhilosophy, TacticalPhilosophy } from '../models/game.model';`,`import type { RecruitmentPhilosophy } from '../models/game.model';
import type { StyleName } from '../core/football/ai/style';`],
 [`Width | TacticalPhilosophy |`,`Width | StyleName |`],
 [`  clear: {`,`  'wing-play': { de: 'Flügelspiel', en: 'Wing play' },
  clear: {`],
 [`export function tacticLabel(`,`/** How to play against each style, for the report on the next opponent. */
export const STYLE_HINTS: Record<StyleName, Label> = {
  balanced: { de: 'Ohne klares Muster. Achte auf den Schlüsselspieler.', en: 'No clear pattern. Watch the key player.' },
  possession: { de: 'Lässt den Ball laufen. Bleib kompakt, stell Passwege zu und schalte nach Ballgewinn schnell um.', en: 'Keeps the ball moving. Stay compact, close passing lanes and break quickly once you win it.' },
  gegenpress: { de: 'Jagt den Ball schon weit vorn. Spiel früh ab oder lang hinter die hohe Linie.', en: 'Hunts the ball high up the pitch. Pass early or go long behind the high line.' },
  counter: { de: 'Wartet tief und sprintet nach Ballgewinn los. Verlier den Ball nicht im Mittelfeld.', en: 'Waits deep and sprints off after winning the ball. Do not lose it in midfield.' },
  'low-block': { de: 'Steht tief und eng. Zieh das Spiel breit, hab Geduld und schieß auch von weiter weg.', en: 'Sits deep and narrow. Stretch the play, be patient and shoot from range too.' },
  'wing-play': { de: 'Kommt über außen und flankt früh. Stell die Flügel zu und bleib im Strafraum nah am Mann.', en: 'Comes down the wings and crosses early. Close the flanks and mark tightly in the box.' },
};

export function tacticLabel(`]);
ed('src/app/features/match/match.page.html',[`          <div><span>{{ i18n.pick('Spielweise', 'Style') }}</span><strong>{{ tacticLabel(opponent()?.tactics?.pressing) }} · {{ opponent()?.tactics?.passing }}</strong></div>`,
`          <div class="report-style"><span>{{ i18n.pick('Spielweise', 'Style') }}</span><strong>{{ tacticLabel(opponentStyle()) }}</strong><p>{{ opponentStyle() ? i18n.pick(styleHints[opponentStyle()!].de, styleHints[opponentStyle()!].en) : '' }}</p></div>`]);
ed('src/app/features/match/match.page.scss',[`.form-inline { display: flex;`,`.report-grid p { margin: 0; color: var(--text-dim); font: 500 14px/1.4 var(--font-body); }
.form-inline { display: flex;`]);
ed('src/app/features/match/match.page.ts',[`import { tacticLabel } from '../../shared/tactic-labels';`,`import { STYLE_HINTS, tacticLabel } from '../../shared/tactic-labels';
import { styleName } from '../../core/football/ai/style';`]);
ed('src/app/features/tactics/tactics.page.ts',[`    const labels: Record<TacticPresetId, [string, string]> = {
      balanced: ['Ausgewogen', 'Balanced'],
      possession: ['Ballbesitz', 'Possession'],
      gegenpress: ['Gegenpress', 'Gegenpress'],
      counter: ['Konter', 'Counter'],
      'low-block': ['Tiefblock', 'Low block'],
      custom: ['Individuell', 'Custom'],
    };
    return this.text(...labels[id]);`,`    if (id === 'custom') return this.text('Individuell', 'Custom');
    const label = TACTIC_LABELS[id];
    return this.text(label.de, label.en);`],[`import { groupForPosition, playerName } from '../../core/ratings';`,`import { TACTIC_LABELS } from '../../shared/tactic-labels';
import { groupForPosition, playerName } from '../../core/ratings';`]);
