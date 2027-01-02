import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { resolvePlayerLook } from '../../core/player-appearance';
import { I18nService } from '../../core/services/i18n.service';
import { PortraitService } from '../../core/services/portrait.service';
import { PlayerLibraryService } from '../../core/services/player-library.service';
import { Player } from '../../models/player.model';
import { Team } from '../../models/team.model';
import { PlayerLook } from '../../models/visual.model';
import { KIT } from '../kit/kit';
import { KitList } from '../kit/list';
import { PlayerLookSummaryComponent } from './player-look-summary.component';

@Component({
  selector: 'app-appearance-picker',
  imports: [RouterLink, PlayerLookSummaryComponent, KIT, KitList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details>
      <summary appFold><span>{{ i18n.pick('Aussehen übernehmen', 'Apply appearance') }}</span></summary>
      <div class="inside">
        @if (library.figures().length) {
          <label><span>{{ i18n.pick('Figur aus der Bibliothek', 'Player from the library') }}</span>
            <span class="kit-list"><select #choice appList [attr.aria-label]="i18n.pick('Figur aus der Bibliothek', 'Player from the library')" [value]="selected()" (change)="selected.set(choice.value)">
              <option value="">{{ i18n.pick('Figur wählen', 'Choose a player') }}</option>
              @for (figure of library.figures(); track figure.id) { <option [value]="figure.id">{{ figure.firstName }} {{ figure.lastName }}, {{ figure.group }}</option> }
            </select></span>
          </label>
          @if (preview(); as images) {
            <div class="preview">
              <figure><img [src]="images.current" alt="" /><figcaption>{{ i18n.pick('Jetzt', 'Now') }}</figcaption></figure>
              <figure><img [src]="images.next" alt="" /><figcaption>{{ i18n.pick('Danach', 'After') }}</figcaption></figure>
              <app-player-look-summary [look]="images.look" />
            </div>
          }
          <button type="button" appTape="small" [disabled]="!selected()" (click)="apply()">{{ i18n.pick('Aussehen speichern', 'Save appearance') }}</button>
        } @else { <a appTape="small" routerLink="/players">{{ i18n.pick('Figur in der Werkstatt erstellen', 'Create a player in the studio') }}</a> }
        @if (player().appearanceOverride) { <button type="button" appTape="small" (click)="reset()">{{ i18n.pick('Ursprüngliches Aussehen', 'Restore original appearance') }}</button> }
        <button type="button" appTape="small" (click)="saveCurrent()">{{ i18n.pick('Aktuelles Aussehen als Vorlage speichern', 'Save current appearance as a preset') }}</button>
        <p aria-live="polite">{{ message() }}</p>
      </div>
    </details>
  `,
  styles: [`
    :host { display: block; min-width: 0; align-self: stretch; container: picker / inline-size; font: 400 15px/1.4 var(--font-read); }
    .inside { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; padding: 10px 2px 4px; }
    label { display: grid; gap: 6px; flex: 1 1 100%; max-width: 380px; min-width: 0; }
    .preview { flex: 1 1 100%; display: flex; flex-wrap: wrap; gap: 10px 14px; }
    figure { margin: 0; text-align: center; }
    img { display: block; box-sizing: border-box; width: 84px; height: 84px; border: 4px solid #f9f4e6; box-shadow: 1px 3px 5px rgb(2 9 13 / 45%); }
    app-player-look-summary { flex: 1 1 200px; }
    p { flex: 1 1 100%; margin: 0; }
    /* Under a small card there is hardly room for the words. */
    @container picker (max-width: 200px) { summary > span { font-size: 15px; } .inside { gap: 10px; } .inside :is(button, a) { max-width: 100%; } img { width: 64px; height: 64px; } }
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
