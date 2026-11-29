import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { resolvePlayerLook } from '../../core/player-appearance';
import { I18nService } from '../../core/services/i18n.service';
import { PortraitService } from '../../core/services/portrait.service';
import { PlayerLibraryService } from '../../core/services/player-library.service';
import { Player } from '../../models/player.model';
import { Team } from '../../models/team.model';
import { PlayerLook } from '../../models/visual.model';
import { PlayerLookSummaryComponent } from './player-look-summary.component';

@Component({
  selector: 'app-appearance-picker',
  imports: [RouterLink, PlayerLookSummaryComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details>
      <summary>{{ i18n.pick('Aussehen übernehmen', 'Apply appearance') }}</summary>
      <button type="button" class="btn btn--ghost btn--sm" (click)="saveCurrent()">{{ i18n.pick('Aktuelles Aussehen als Vorlage speichern', 'Save current appearance as a preset') }}</button>
      @if (library.figures().length) {
        <label>{{ i18n.pick('Figur aus der Bibliothek', 'Player from the library') }}
          <select #choice [attr.aria-label]="i18n.pick('Figur aus der Bibliothek', 'Player from the library')" [value]="selected()" (change)="selected.set(choice.value)">
            <option value="">{{ i18n.pick('Figur wählen', 'Choose a player') }}</option>
            @for (figure of library.figures(); track figure.id) {
              <option [value]="figure.id">{{ figure.firstName }} {{ figure.lastName }} · {{ figure.group }}</option>
            }
          </select>
        </label>
        @if (preview(); as images) {
          <div class="preview">
            <div class="preview-images">
              <figure><img [src]="images.current" alt="" /><figcaption>{{ i18n.pick('Aktuell', 'Current') }}</figcaption></figure>
              <figure><img [src]="images.next" alt="" /><figcaption>{{ i18n.pick('Vorlage', 'Preset') }}</figcaption></figure>
            </div>
            <app-player-look-summary [look]="images.look" />
          </div>
        }
        <button type="button" class="btn btn--ghost btn--sm" [disabled]="!selected()" (click)="apply()">
          {{ i18n.pick('Aussehen speichern', 'Save appearance') }}
        </button>
      } @else {
        <a routerLink="/players">{{ i18n.pick('Figur in der Werkstatt erstellen', 'Create a player in the studio') }}</a>
      }
      @if (player().appearanceOverride) {
        <button type="button" class="btn btn--ghost btn--sm" (click)="reset()">
          {{ i18n.pick('Ursprüngliches Aussehen', 'Restore original appearance') }}
        </button>
      }
      <span aria-live="polite">{{ message() }}</span>
    </details>
  `,
  styles: [`
    :host { display:block; min-width:0; }
    details { padding:.35rem 0; }
    summary { cursor:pointer; font-weight:700; }
    label { display:grid; gap:.25rem; max-width:20rem; margin:.45rem 0; }
    select { min-width:0; background:var(--panel, #122536); color:inherit; padding:.28rem; font:inherit; border:1px solid var(--border); }
    button { margin:.2rem .25rem .2rem 0; }
    span { display:block; font-size:.76rem; }
    .preview { display:grid; gap:8px; padding:8px; margin:8px 0; border:1px solid var(--border); border-radius:9px; }
    .preview-images { display:flex; gap:8px; }
    figure { margin:0; }
    figure img { display:block; width:64px; height:64px; border-radius:6px; }
    figcaption { margin:3px 0 0; font-size:11px; color:var(--text-dim); }
  `],
})
export class AppearancePickerComponent {
  readonly player = input.required<Player>();
  readonly team = input<Team>();
  readonly lookChange = output<PlayerLook | null>();
  protected readonly library = inject(PlayerLibraryService);
  protected readonly i18n = inject(I18nService);
  private readonly portraits = inject(PortraitService);
  protected readonly selected = signal('');
  protected readonly message = signal('');
  private readonly selectedFigure = computed(() => this.library.figures().find(entry => entry.id === this.selected()));
  protected readonly preview = computed(() => {
    const preset = this.selectedFigure();
    if (!preset) return null;
    const player = this.player();
    const team = this.team();
    return {
      current: this.portraits.thumbnail(player, team),
      next: this.portraits.thumbnail({ ...player, appearanceOverride: preset.look }, team),
      look: resolvePlayerLook(player.visuals, preset.look, player.equipment?.look),
    };
  });

  protected apply(): void {
    const figure = this.selectedFigure();
    if (!figure) return;
    this.lookChange.emit(figure.look);
    this.selected.set('');
    this.message.set(this.i18n.pick('Aussehen übernommen.', 'Appearance applied.'));
  }

  protected saveCurrent(): void {
    this.library.savePlayerLook(this.player());
    this.message.set(this.i18n.pick('Das aktuelle Aussehen ist in der Figurenbibliothek gespeichert.', 'The current appearance is saved to your player library.'));
  }

  protected reset(): void {
    this.lookChange.emit(null);
    this.selected.set('');
    this.message.set(this.i18n.pick('Ursprüngliches Aussehen wiederhergestellt.', 'Original appearance restored.'));
  }
}
