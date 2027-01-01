import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NAV_AREAS, NavArea, NavPage } from '../app-navigation';
import { APP_VERSION } from '../core/version';
import { GameStateService } from '../core/services/game-state.service';
import { I18nService } from '../core/services/i18n.service';
import { ClubCrestComponent } from '../shared/components/club-crest.component';
import { ModalDirective } from '../shared/modal.directive';
import { KitChalk, KitSnip, KitThing } from '../shared/kit/thing';

/**
 * The way through the career: seven lockers of the staff, painted in the colour of the club. The open one is where you are. On a phone the
 * same lockers stand in a cabinet of their own behind the small door at the top; there the pages of every area hang on a list next to them.
 */
@Component({
  selector: 'app-lockers',
  imports: [RouterLink, RouterLinkActive, ClubCrestComponent, ModalDirective, KitChalk, KitSnip, KitThing],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lockers.component.html',
  styleUrl: './lockers.component.scss',
  host: { '[style.--doors]': 'picture("doors")', '[style.--doors-club]': 'picture("doors-club")', '[style.--doors-open]': 'picture("doors-open")', '[style.--doors-open-club]': 'picture("doors-open-club")' },
})
export class LockersComponent {
  protected readonly gs = inject(GameStateService);
  protected readonly i18n = inject(I18nService);
  private readonly base = inject(DOCUMENT).baseURI;
  readonly area = input.required<NavArea>();
  /** The cabinet of a phone. */
  readonly open = input(false);
  readonly revision = input('');
  readonly closed = output<void>();
  readonly help = output<void>();
  protected readonly version = APP_VERSION;
  protected readonly areas = NAV_AREAS;
  /** What hangs on the list: the pages a locker does not open by itself. */
  protected readonly lists = computed(() => NAV_AREAS.filter((area) => area.pages.length > 1).map((area) => ({ area, pages: area.pages.slice(1) })));

  protected label(page: NavPage): string {
    return this.i18n.pick(page.de, page.en);
  }

  /** Only a phone needs these pictures, and only when the cabinet is opened. */
  protected picture(name: string): string | null {
    return this.open() ? `url("${new URL(`assets/menu/rooms/${name}.webp`, this.base).href}")` : null;
  }
}
