import {readFileSync,writeFileSync} from 'node:fs';
const ed=(p,...pairs)=>{let s=readFileSync(p,'utf8');const crlf=s.includes('\r\n');s=s.replace(/\r\n/g,'\n');for(const [a,b] of pairs){const n=s.split(a).length-1;if(n!==1)throw new Error(p+': '+n+': '+a.slice(0,80));s=s.replace(a,()=>b)}writeFileSync(p,crlf?s.replace(/\n/g,'\r\n'):s)};
ed('src/app/features/match/match.page.html',[`<strong>{{ tacticLabel(opponentStyle()) }}</strong><p>{{ opponentStyle() ? i18n.pick(styleHints[opponentStyle()!].de, styleHints[opponentStyle()!].en) : '' }}</p></div>`,`<strong>{{ tacticLabel(opponentStyle()) }}</strong><p>{{ opponentHint() }}</p></div>`],[`<div class="report-style">`,`<div>`]);
ed('src/app/features/match/match.page.ts',[`  protected readonly isHome = computed(`,`  protected readonly opponentStyle = computed(() => {
    const team = this.opponent();
    return team ? styleName(team.tactics, team.formation) : null;
  });
  /** How to play against it, in one sentence. */
  protected readonly opponentHint = computed(() => {
    const style = this.opponentStyle();
    return style ? this.i18n.pick(STYLE_HINTS[style].de, STYLE_HINTS[style].en) : '';
  });
  protected readonly isHome = computed(`]);
