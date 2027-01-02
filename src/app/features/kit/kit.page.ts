import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { clubColours } from '../../core/services/club-colour.service';
import { HudPrefsService } from '../../core/services/hud-prefs.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon.component';
import { CORE_SHAPES } from '../../shared/kit/icons-core';
import { MORE_SHAPES } from '../../shared/kit/icons-more';
import { ShapeName } from '../../shared/kit/icon-shapes';
import { KIT, KIT_FORMS } from '../../shared/kit/kit';
import { PageSignComponent } from '../../shared/kit/page-sign';
import { StrokeComponent, TallyComponent } from '../../shared/kit/progress';
import { Place, RoomComponent } from '../../shared/kit/room';
import { KitDialog, SheetComponent } from '../../shared/kit/sheet';
import { CareComponent, EmptyComponent, KeyComponent, MoneyComponent, RateComponent } from '../../shared/kit/small';
import { ModalDirective } from '../../shared/modal.directive';

/** Every part of the kit in every state, for building and checking. Only in development, see app.routes.ts. */
@Component({
  selector: 'app-kit-page',
  imports: [
    KIT, KIT_FORMS, FormsModule, IconComponent, ModalDirective, RoomComponent, PageSignComponent, SheetComponent, KitDialog,
    StrokeComponent, TallyComponent, MoneyComponent, RateComponent, CareComponent, EmptyComponent, KeyComponent,
  ],
  templateUrl: './kit.page.html',
  styleUrl: './kit.page.scss',
  host: { '[style.--club]': 'club().club', '[style.--club-2]': 'club().club2', '[style.--club-deep]': 'club().deep', '[style.--on-club]': 'club().onClub', '[style.--on-club-2]': 'club().onClub2' },
})
export class KitPage {
  protected readonly i18n = inject(I18nService);
  protected readonly hud = inject(HudPrefsService);
  protected readonly place = signal<Place | undefined>(undefined);
  protected readonly bright = signal(false);
  protected readonly calm = signal(false);
  protected readonly places: { value: Place | undefined; name: string }[] = [{ value: undefined, name: 'wall' }, ...(['office', 'locker', 'pegs', 'tactics', 'cafe', 'shed', 'desk', 'booth', 'workshop', 'fence', 'trophies', 'trophies-far', 'cage', 'pitch', 'pitch-evening', 'tailor', 'boots', 'boiler'] as const).map((name) => ({ value: name, name }))];
  protected readonly switches = computed(() => {
    const prefs = this.hud.prefs(), english = this.i18n.locale() === 'en';
    return [
      { name: this.t('hell', 'bright'), on: this.bright(), press: () => this.bright.set(!this.bright()) },
      { name: this.t('ruhig', 'calm'), on: this.calm(), press: () => this.calm.set(!this.calm()) },
      { name: this.t('Kontrast', 'contrast'), on: prefs.highContrast, press: () => this.hud.update({ highContrast: !prefs.highContrast }) },
      { name: this.t('still', 'still'), on: prefs.reducedMotion, press: () => this.hud.update({ reducedMotion: !prefs.reducedMotion }) },
      { name: '130 %', on: prefs.textScale > 1, press: () => this.hud.update({ textScale: prefs.textScale > 1 ? 1 : 1.3 }) },
      { name: 'English', on: english, press: () => this.i18n.setLocale(english ? 'de' : 'en') },
    ];
  });
  protected readonly table = [{ rank: 3, name: 'Union Talstadt', points: 22 }, { rank: 4, name: 'Hafen 07', points: 21, own: true }, { rank: 5, name: 'Nordend', points: 18 }];
  /** Signs that are easily taken for each other. */
  protected readonly digits = '0O 8B 6 9 1.250.000 · 4:3';
  protected readonly shirt = signal('#2f78d0');
  protected readonly second = signal('#f3f6ec');
  protected readonly club = computed(() => clubColours(this.shirt(), this.second()));
  protected readonly signs = [...Object.keys(CORE_SHAPES), ...Object.keys(MORE_SHAPES)] as ShapeName[];

  protected readonly tab = signal(0);
  protected readonly tabs = computed(() => [this.t('Kader', 'Squad'), this.t('Taktik', 'Tactics'), this.t('Mannschaftsvorstellung', 'Team presentation'), this.t('Training', 'Training'), this.t('Verein', 'Club')]);
  protected readonly pick = signal(1);
  protected readonly picks = computed(() => [this.t('Alle', 'All'), this.t('Tor', 'Goal'), this.t('Abwehr', 'Defence'), this.t('Mittelfeld', 'Midfield')]);
  protected readonly kept = signal(true);
  protected readonly row = signal(0);
  protected readonly level = signal('hard');
  protected readonly volume = signal(60);
  protected readonly age = signal(23);
  protected readonly price = signal(1250000);
  protected readonly name = signal('Hafenstraßenkickers');
  protected readonly ticked = signal(true);
  protected readonly on = signal(true);
  protected readonly off = signal(false);
  protected readonly deleted = signal(0);
  protected readonly pressed = signal(0);
  protected readonly open = signal<'' | 'note' | 'contract' | 'redcard' | 'shoebox'>('');
  protected readonly dialogs = ['note', 'contract', 'redcard', 'shoebox'] as const;

  protected t(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }
}
