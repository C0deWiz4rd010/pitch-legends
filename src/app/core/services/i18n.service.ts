import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { TRANSLATIONS } from '../../data/translations';
import { MessageParams } from '../../models/game.model';
import { MatchEvent } from '../../models/match.model';
import { PersistentStore } from '../storage/persistent-store';
import { GameStateService } from './game-state.service';

const LOCALE_KEY = 'pitch-legends:locale:v1';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly gs = inject(GameStateService);
  private readonly store = inject(PersistentStore);
  /** Before there is a career, and for whoever only plays lessons and friendlies: the last choice made on this device. */
  private readonly startLocale = signal<'de' | 'en'>(this.store.get(LOCALE_KEY) === 'en' ? 'en' : 'de');
  readonly locale = computed(() => this.gs.game()?.settings.locale ?? this.startLocale());

  constructor() {
    // Screen readers and hyphenation follow the chosen language.
    effect(() => { if (typeof document !== 'undefined') document.documentElement.lang = this.locale(); });
  }

  /** Inline bilingual text; prefer translation keys for anything reused. */
  pick(de: string, en: string): string {
    return this.locale() === 'de' ? de : en;
  }

  setLocale(locale: 'de' | 'en'): void {
    if (this.gs.game()) this.gs.patchSettings((settings) => (settings.locale = locale));
    this.startLocale.set(locale);
    void this.store.set(LOCALE_KEY, locale);
  }

  /** A message may bring its own words: `{text}` also finds `textDe` or `textEn`, so the key `{text}` shows just them. */
  t(key: string, params?: MessageParams): string {
    const language = this.locale(), template = TRANSLATIONS[language][key] ?? TRANSLATIONS.en[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? params?.[name + (language === 'de' ? 'De' : 'En')] ?? `{${name}}`));
  }

  event(event: MatchEvent): string {
    return event.messageKey ? this.t(event.messageKey, event.params) : (event.text ?? '');
  }
}
