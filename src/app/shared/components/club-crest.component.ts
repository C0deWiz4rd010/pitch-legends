import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Team } from '../../models/team.model';
import { crestGlyphPixels, crestPath } from '../../core/club-crest-graphics';
import { ClubVisualIdentity } from '../../models/visual.model';

@Component({
  selector: 'app-club-crest',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.width.px]': 'size()', '[style.height.px]': 'size()', '[attr.title]': 'teamName()' },
  template: `
    <svg viewBox="0 0 32 36" role="img" [attr.aria-label]="teamName() + ' Wappen'" shape-rendering="crispEdges">
      <defs><clipPath [attr.id]="clipId()"><path [attr.d]="shapePath()" /></clipPath></defs>
      <path class="shadow" [attr.d]="shapePath()" transform="translate(2 2)" />
      <path [attr.d]="shapePath()" [attr.fill]="crest().primary" [attr.stroke]="crest().accent" [attr.stroke-width]="crest().border === 'double' ? 3 : 2" />
      <g [attr.clip-path]="'url(#' + clipId() + ')'" [attr.fill]="crest().secondary">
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
        <text x="16" y="20" text-anchor="middle" [attr.fill]="crest().accent">{{ shortName().slice(0, 3) }}</text>
      } @else {
        <g [attr.fill]="crest().accent">
          @for (pixel of glyphPixels(); track $index) { <rect [attr.x]="pixel.x" [attr.y]="pixel.y" width="2" height="2" /> }
        </g>
      }
      @if (crest().initials && crest().emblem !== 'initials') { <text x="16" y="32" text-anchor="middle" [attr.fill]="crest().accent">{{ shortName().slice(0, 3) }}</text> }
    </svg>
  `,
  styles: [`
    :host { display: inline-grid; flex: 0 0 auto; filter: drop-shadow(2px 3px 0 rgba(1,2,8,.8)); }
    svg { display: block; width: 100%; height: 100%; overflow: visible; image-rendering: pixelated; }
    .shadow { fill: #02040a; opacity: .8; }
    text { font: 5px 'Silkscreen', monospace; paint-order: stroke; stroke: #02040a; stroke-width: .7px; }
  `],
})
export class ClubCrestComponent {
  readonly team = input<Team>();
  readonly visuals = input<ClubVisualIdentity>();
  readonly clubName = input('Pitch Legends FC');
  readonly clubShort = input('PL');
  readonly size = input(64);
  protected readonly rivets = [{ x: 6, y: 7 }, { x: 25, y: 7 }, { x: 8, y: 25 }, { x: 23, y: 25 }];
  protected readonly identity = computed(() => this.team()?.visuals ?? this.visuals()!);
  protected readonly teamName = computed(() => this.team()?.name ?? this.clubName());
  protected readonly shortName = computed(() => this.team()?.shortName ?? this.clubShort());
  protected readonly crest = computed(() => this.identity().crest);
  protected readonly clipId = computed(() => `crest-${this.identity().seed.toString(36)}`);
  protected readonly shapePath = computed(() => crestPath(this.crest().shape));
  protected readonly glyphPixels = computed(() => crestGlyphPixels(this.crest().emblem));
}
