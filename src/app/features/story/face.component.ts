import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PlayerPortraitComponent } from '../../shared/components/player-portrait.component';
import { Face } from './story-view';

/** A photograph with a white rim, held by a strip of tape. Without a player it is the letterhead of the college paper. */
@Component({
  selector: 'app-story-face',
  imports: [PlayerPortraitComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  
  template: `
    @if (face().player; as player) { <app-player-portrait [player]="player" [team]="face().team ?? undefined" [size]="size()" aria-hidden="true" /> }
    @else { <svg viewBox="0 0 60 60" aria-hidden="true"><path d="M9 7h42v46H9zM15 15h30M15 24h13v13H15zM33 24h12M33 30h12M33 36h12M15 44h30" /></svg> }
  `,
  styles: `
    :host { flex: none; display: block; box-sizing: content-box; width: var(--wide, 76px); height: var(--wide, 76px); padding: 5px 5px 9px; background: linear-gradient(115deg, #fbf6e9, #e9dfc6); box-shadow: 1px 3px 5px rgb(2 9 13 / 45%); transform: rotate(calc(var(--lean, -1.5deg) * var(--tilt))); }
    app-player-portrait { width: 100% !important; height: 100% !important; border-radius: 0; background: #2c4a55; }
    svg { width: 100%; height: 100%; fill: none; stroke: #16262b; stroke-width: 2.5; stroke-linejoin: round; background: #ece2cb; }
  `,
})
export class StoryFaceComponent {
  readonly face = input.required<Face>();
  /** How finely the picture is drawn; how wide it is shown says `--wide`. */
  readonly size = input(76);
}
