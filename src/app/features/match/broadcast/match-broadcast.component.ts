import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '../../../core/services/i18n.service';
import type { ShotRecord, Side } from '../../../models/match.model';
import type { Team } from '../../../models/team.model';
import { ClubCrestComponent } from '../../../shared/components/club-crest.component';
import { KeyScene, shotPitch } from './key-scenes';

export interface BroadcastRow {
  label: string;
  home: number;
  away: number;
  /** Fouls and cards: the smaller number is the better one. */
  fewerIsBetter?: boolean;
}

/** Metres of the attacking half a sketch shows; longer shots sit on its lower edge. */
const SKETCH_DEPTH = 42;

/** The pitch of a sketch, seen from behind the attack with the goal on top. */
function sketchOf(shot: ShotRecord) {
  const pitch = shotPitch(shot);
  const middle = pitch.width / 2;
  // The small cage is drawn at the scale that makes it as wide as the big pitch.
  const scale = 68 / pitch.width;
  const box = (halfWidth: number, depth: number) => ({ x: 34 - halfWidth * scale, width: halfWidth * 2 * scale, height: depth * scale });
  return {
    x: Math.min(66, Math.max(2, 34 + (shot.y - middle) * scale)),
    y: Math.min(SKETCH_DEPTH - 3, Math.max(1, (pitch.length - shot.x) * scale)),
    area: box(pitch.penaltyHalfWidth, pitch.penaltyDepth),
    goalArea: box(pitch.id === 'small' ? pitch.goalWidth : 9.16, pitch.goalAreaDepth),
    goal: { x: 34 - pitch.goalWidth / 2 * scale, width: pitch.goalWidth * scale },
  };
}

/** Half-time and full-time graphic as on television: score, comparison of both sides and the key scenes. */
@Component({
  selector: 'app-match-broadcast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ClubCrestComponent],
  templateUrl: './match-broadcast.component.html',
  styleUrl: './match-broadcast.component.scss',
  host: {
    '[class.still]': 'reducedMotion()',
    '[style.--home]': 'colors().home',
    '[style.--away]': 'colors().away',
  },
})
export class MatchBroadcastComponent {
  protected readonly i18n = inject(I18nService);
  readonly home = input<Team | null>(null);
  readonly away = input<Team | null>(null);
  readonly homeScore = input(0);
  readonly awayScore = input(0);
  /** "Halbzeit", "Abpfiff" … */
  readonly kicker = input('');
  /** One line under the score, such as the player of the match. */
  readonly note = input('');
  readonly colors = input<{ home: string; away: string }>({ home: 'var(--accent-2)', away: 'var(--accent-3)' });
  readonly rows = input<readonly BroadcastRow[]>([]);
  readonly scenes = input<readonly KeyScene[]>([]);
  readonly reducedMotion = input(false);

  protected readonly summary = computed(() => {
    const home = this.home()?.name ?? '', away = this.away()?.name ?? '';
    const result = this.i18n.pick(`${home} ${this.homeScore()} zu ${this.awayScore()} gegen ${away}`, `${home} ${this.homeScore()}, ${away} ${this.awayScore()}`);
    return this.kicker() ? `${this.kicker()}: ${result}` : result;
  });

  protected readonly bars = computed(() => this.rows().map((row) => {
    const most = Math.max(row.home, row.away);
    const digits = Number.isInteger(row.home) && Number.isInteger(row.away) ? 0 : 2;
    const lead = row.home === row.away ? null : (row.home > row.away) !== !!row.fewerIsBetter ? 'home' : 'away';
    return {
      label: row.label, lead,
      home: row.home.toFixed(digits), away: row.away.toFixed(digits),
      homeShare: most > 0 ? row.home / most : 0, awayShare: most > 0 ? row.away / most : 0,
    };
  }));

  /** Crest and name of the player's own club, also for an own goal; the stripe shows the side that gains. */
  protected readonly cards = computed(() => this.scenes().map((scene) => ({
    ...scene, team: this.teamOf(scene.ownGoal && scene.side ? (scene.side === 'home' ? 'away' : 'home') : scene.side), sketch: scene.shot ? sketchOf(scene.shot) : null,
  })));
  /** Without a single shot (quick simulation) the list needs no room for sketches. */
  protected readonly sketched = computed(() => this.cards().some((card) => card.sketch));
  /** Enough scenes for two columns where there is room. */
  protected readonly many = computed(() => this.scenes().length > 5);
  protected readonly half = computed(() => Math.ceil(this.scenes().length / 2));

  private teamOf(side: Side | null): Team | null {
    return side === 'home' ? this.home() : side === 'away' ? this.away() : null;
  }
}
