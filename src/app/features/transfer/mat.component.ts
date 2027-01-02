import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Player } from '../../models/player.model';
import { Team } from '../../models/team.model';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { PlayerPortraitComponent } from '../../shared/components/player-portrait.component';

/** A beer mat with a player on it, its rim in the colours of his club: what is traded on this table. His name always stands beside it. */
@Component({
  selector: 'app-mat',
  imports: [PlayerPortraitComponent, ClubCrestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[class.turned]': 'turned()', '[style.--d.px]': 'size()', '[style.--rim]': 'kit()?.shirt', '[style.--rim-2]': 'kit()?.secondary' },
  template: `
    <span class="disc">
      @if (turned()) { <svg viewBox="0 0 60 60"><path d="M9 21H51M13 30H47M17 39H43" /></svg> }
      @else { <app-player-portrait [player]="player()" [team]="team() ?? undefined" [size]="inner()" /> }
    </span>
    @if (crest() && team(); as club) { <app-club-crest [team]="club" [size]="crestSize()" /> }
  `,
  styles: `
    :host { --rim: #5f7a78; --rim-2: #f3f6ec; position: relative; display: block; flex: none; width: var(--d); height: var(--d); forced-color-adjust: none; }
    .disc { position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden; border-radius: 50%; background: radial-gradient(closest-side, #f6edd8 0 77%, var(--rim-2) 78% 80%, var(--rim) 81% 92%, #efe2c5 93% 97%, #c9b78d 98%); box-shadow: 0 1px 2px rgb(20 8 0 / 45%), 1px 3px 5px rgb(20 8 0 / 40%); }
    /* In shares of the mat, so that a sheet can lay a smaller one. */
    app-player-portrait { width: 77% !important; height: 77% !important; border-radius: 50%; background: none; }
    app-club-crest { position: absolute; right: -4%; bottom: -5%; width: 38% !important; height: 38% !important; filter: drop-shadow(0 2px 2px rgb(20 8 0 / 50%)); }
    :host(.turned) .disc { background: radial-gradient(closest-side, #e6d9b9 0 94%, #d2c197 95%); }
    .disc svg { width: 62%; fill: none; stroke: #b7a478; stroke-width: 3.4; stroke-linecap: round; stroke-dasharray: 9 4; }
    :host-context(body.high-contrast) .disc { background: #fff; box-shadow: 0 0 0 2px #000508; }
  `,
})
export class MatComponent {
  readonly player = input.required<Player>();
  readonly team = input<Team | null>();
  readonly size = input(64);
  readonly crest = input(false);
  /** Somebody has turned it over: nothing comes of it. */
  readonly turned = input(false);
  protected readonly kit = computed(() => this.team()?.visuals.kits.home);
  protected readonly inner = computed(() => Math.round(this.size() * 0.77));
  protected readonly crestSize = computed(() => Math.round(this.size() * 0.38));
}
