import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Team } from '../../models/team.model';
import { crestGlyphPixels, crestPath } from '../../core/club-crest-graphics';
import { ClubVisualIdentity } from '../../models/visual.model';

let crests = 0;

@Component({
  selector: 'app-club-crest',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.width.px]': 'size()', '[style.height.px]': 'size()', '[attr.title]': 'teamName()' },
  template: `
    <svg viewBox="0 0 32 36" role="img" [attr.aria-label]="teamName() + ' Wappen'" [attr.shape-rendering]="cloth() ? 'auto' : 'crispEdges'" [class.cloth]="cloth()">
      <defs><clipPath [attr.id]="clipId"><path [attr.d]="shapePath()" /></clipPath></defs>
      <path [attr.d]="shapePath()" [attr.fill]="crest().primary" [attr.stroke]="crest().accent" [attr.stroke-width]="crest().border === 'double' ? 3 : 2" />
      <g [attr.clip-path]="'url(#' + clipId + ')'" [attr.fill]="crest().secondary">
        @switch (crest().pattern) {
          @case ('halves') { <rect x="16" y="0" width="16" height="36" /> }
          @case ('quarters') { <rect x="0" y="0" width="16" height="18" /><rect x="16" y="18" width="16" height="18" /> }
          @case ('stripe') { <rect x="12" y="0" width="8" height="36" /> }
          @case ('hoops') { <rect x="0" y="8" width="32" height="5" /><rect x="0" y="19" width="32" height="5" /> }
          @case ('sash') { <path d="M-5 3 1-3 37 31 31 37z" /> }
          @case ('chevron') { <path d="M1 9 16 22 31 9v7L16 29 1 16z" /> }
        }
      </g>
      @if (crest().border === 'double') { <path [attr.d]="shapePath()" fill="none" [attr.stroke]="crest().secondary" stroke-width="1" transform="scale(.88) translate(2.2 2.3)" /> }
      @if (crest().border === 'riveted') {
        @for (point of rivets; track $index) { <rect [attr.x]="point.x" [attr.y]="point.y" width="1" height="1" [attr.fill]="crest().accent" /> }
      }
      @if (crest().emblem === 'initials') {
        <text x="16" [attr.y]="cloth() ? 22 : 20" text-anchor="middle" [attr.fill]="crest().accent">{{ shortName().slice(0, 3) }}</text>
      } @else {
        <g [attr.fill]="crest().accent">
          @for (pixel of glyphPixels(); track $index) { <rect [attr.x]="pixel.x" [attr.y]="pixel.y" width="2" height="2" /> }
        </g>
      }
      @if (crest().initials && crest().emblem !== 'initials') { <text x="16" y="32" text-anchor="middle" [attr.fill]="crest().accent">{{ shortName().slice(0, 3) }}</text> }
    </svg>
  `,
  styles: [`
    :host { display: inline-grid; grid-template: 100% / 100%; flex: 0 0 auto; }
    svg { display: block; width: 100%; height: 100%; overflow: visible; image-rendering: pixelated; }
    text { font: 700 6px 'Bahnschrift', 'Arial Narrow', sans-serif; paint-order: stroke; stroke: #02040a; stroke-width: .7px; }
    .cloth text { font: 400 10.5px var(--font-sign); stroke-width: 1.6px; stroke-linejoin: round; }
  `],
})
export class ClubCrestComponent {
  readonly team = input<Team>();
  readonly visuals = input<ClubVisualIdentity>();
  readonly clubName = input('Pitch Legends FC');
  readonly clubShort = input('PL');
  readonly size = input(64);
  /** Sewn on a pennant or painted on a sign: smooth edges instead of pixels. */
  readonly cloth = input(false);
  protected readonly rivets = [{ x: 6, y: 7 }, { x: 25, y: 7 }, { x: 8, y: 25 }, { x: 23, y: 25 }];
  protected readonly identity = computed(() => this.team()?.visuals ?? this.visuals()!);
  protected readonly teamName = computed(() => this.team()?.name ?? this.clubName());
  protected readonly shortName = computed(() => this.team()?.shortName ?? this.clubShort());
  protected readonly crest = computed(() => this.identity().crest);
  /** Of its own for every crest: a shared one is gone as soon as the crest it came from is hidden. */
  protected readonly clipId = `crest-${++crests}`;
  protected readonly shapePath = computed(() => crestPath(this.crest().shape));
  protected readonly glyphPixels = computed(() => crestGlyphPixels(this.crest().emblem));
}
