import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/services/i18n.service';
import { LegendsService } from '../../core/services/legends.service';
import { KitThing } from '../../shared/kit/thing';

/** Game modes outside the career. */
@Component({
  selector: 'app-modes',
  imports: [RouterLink, KitThing],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="modes fade-up">
      <header><span class="eyebrow">{{ text('Alles ohne Einfluss auf deine Karriere', 'None of this affects your career') }}</span><h1>{{ text('Spielmodi', 'Game modes') }}</h1></header>
      <div class="grid">
        <a routerLink="/legends" class="tile legends"><b>{{ text('Legends Team', 'Legends Team') }}</b><span>{{ text('Karten sammeln, Packs öffnen, Chemie bauen, Division Rivals und Draft.', 'Collect cards, open packs, build chemistry, Division Rivals and Draft.') }}</span><small>{{ legends.hasClub() ? text('Weiterspielen', 'Continue') : text('Verein gründen', 'Found a club') }} ›</small></a>
        <a routerLink="/modes/story" appThing class="tile story"><b>{{ text('Endstation', 'Last Stop') }}</b><span>{{ text('Die Geschichte eines Kollegs, das keiner ernst nimmt: vier Turniere im Schuljahr, dazwischen suchst du den Weg.', 'The story of a college nobody takes seriously: four tournaments a year, and in between you choose the way.') }}</span><small>{{ text('Schulmannschaften, vom Bezirk bis ins Land', 'College teams, from the district to the country') }} ›</small></a>
        <a routerLink="/quick" class="tile"><b>{{ text('Schnellspiel', 'Quick match') }}</b><span>{{ text('Zwei Vereine, Stadion, Wetter, Tageszeit, Spieldauer: ein Klick bis zum Anstoß.', 'Two clubs, stadium, weather, time of day, length: one click to kick-off.') }}</span><small>11 v 11 · 5 v 5 ›</small></a>
        <a routerLink="/tutorial" class="tile"><b>{{ text('Tutorial', 'Tutorial') }}</b><span>{{ text('Laufen, Passen, Schießen, Dribbeln und Verteidigen auf dem Platz lernen.', 'Learn to run, pass, shoot, dribble and defend on the pitch.') }}</span><small>{{ text('Sechs kurze Lektionen', 'Six short lessons') }} ›</small></a>
        <a routerLink="/free-training" class="tile"><b>{{ text('Freies Training', 'Free training') }}</b><span>{{ text('Eine Situation mit so vielen Mitspielern und Gegnern, wie du willst, und sofort noch mal.', 'One situation with as many team-mates and opponents as you like, and straight away again.') }}</span><small>{{ text('Sieben Situationen', 'Seven situations') }} ›</small></a>
        <a routerLink="/challenges" class="tile"><b>{{ text('Herausforderungen', 'Challenges') }}</b><span>{{ text('Parcours, Passen, Abschluss, Freistöße und Elfmeter mit Medaillen und Bestleistungen.', 'Course, passing, finishing, free kicks and penalties with medals and personal bests.') }}</span><small>🥉 🥈 🥇 ›</small></a>
        <a routerLink="/controls" class="tile"><b>{{ text('Steuerung', 'Controls') }}</b><span>{{ text('Tasten und Gamepad neu belegen, Touch-Steuerung in Größe und Position anpassen.', 'Rebind keys and gamepad, adjust touch controls in size and position.') }}</span><small>⌨ 🎮 ✋ ›</small></a>
        <a routerLink="/play" class="tile"><b>{{ text('Trainingsspiel', 'Practice match') }}</b><span>{{ text('Sofort losspielen: Harbour Athletic gegen Sunset Rovers.', 'Play right away: Harbour Athletic against Sunset Rovers.') }}</span><small>{{ text('Anstoß', 'Kick off') }} ›</small></a>
      </div>
    </section>
  `,
  styles: [`
    :host { display: block; }
    .modes { display: flex; flex-direction: column; gap: 14px;  }
    .eyebrow { color: var(--text-dim); font: 600 15px var(--font-body); }
    h1 { margin: 6px 0 0; font: 700 36px/1.05 var(--font-display); }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
    .tile { display: flex; flex-direction: column; gap: 10px; min-height: 170px; padding: 16px; border: 1px solid transparent; border-radius: var(--r-xl); background: var(--surface); color: var(--text); text-decoration: none; }
    .tile:hover, .tile:focus-visible { border-color: var(--accent); }
    .tile.legends { background: linear-gradient(160deg, #3b2f55, var(--surface)); }
    b { font: 700 23px/1.1 var(--font-display); }
    span { color: var(--text-mute); font-size: 14px; }
    small { margin-top: auto; color: var(--accent); font: 600 13px var(--font-body); }
  `],
})
export class ModesPage {
  private readonly i18n = inject(I18nService);
  protected readonly legends = inject(LegendsService);
  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
}
