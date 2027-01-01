import { ChangeDetectionStrategy, Component, ViewEncapsulation, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../components/icon.component';
import { KitChalk } from './thing';

/** What a page is called, painted on its wall: the only `h1` of the page. What belongs beside it, such as the purse, goes inside. */
@Component({
  selector: 'app-page-sign',
  imports: [RouterLink, IconComponent, KitChalk],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-page-sign' },
  template: `
    @if (back(); as path) { <a appChalk [routerLink]="path"><app-icon name="back" /><span>{{ backLabel() || i18n.pick('Zurück', 'Back') }}</span></a> }
    <h1 class="kit-sign kit-worn">{{ title() }}</h1>
    <ng-content />
  `,
  styles: `
    .kit-page-sign { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 22px; margin: 0 0 18px; }
    .kit-page-sign > h1 { --size: 40px; flex: 1 1 240px; min-width: 0; font-weight: 400; }
    @media (max-width: 720px) { .kit-page-sign > h1 { --size: 30px; } }
  `,
})
export class PageSignComponent {
  protected readonly i18n = inject(I18nService);
  readonly title = input.required<string>();
  /** Where the way back leads, if the frame around the page does not show it already. */
  readonly back = input('');
  readonly backLabel = input('');
}
