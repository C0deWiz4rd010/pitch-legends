import { Component, Injector, afterNextRender, computed, effect, inject, signal, isDevMode, untracked, DOCUMENT } from '@angular/core';
import { Location } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GameStateService } from './core/services/game-state.service';
import { StartComponent } from './features/start/start.component';
import { LockersComponent } from './shell/lockers.component';
import { KitBand } from './shared/kit/band';
import { KitPlate, KitRail } from './shared/kit/rail';
import { KitChalk, KitThing } from './shared/kit/thing';
import { MoneyComponent } from './shared/kit/small';
import { ControlHandbookComponent } from './shared/components/control-handbook.component';
import { SystemNoticesComponent } from './shared/components/system-notices.component';
import { MetaToastsComponent } from './shared/components/meta-toasts.component';
import { ControlHelpService } from './core/services/control-help.service';
import { NavPage, navAreaFor } from './app-navigation';
import { I18nService } from './core/services/i18n.service';
import { GamepadMenuService } from './core/services/gamepad-menu.service';
import { HudPrefsService } from './core/services/hud-prefs.service';
import { TextScaleService } from './core/services/text-scale.service';
import { ClubColourService } from './core/services/club-colour.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, StartComponent, LockersComponent, KitBand, KitChalk, KitPlate, KitRail, KitThing, MoneyComponent, ControlHandbookComponent, SystemNoticesComponent, MetaToastsComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '(window:resize)': 'outgrown()' },
})
export class App {
  protected readonly gs = inject(GameStateService);
  protected readonly controlHelp = inject(ControlHelpService);
  protected readonly i18n = inject(I18nService);
  private readonly document = inject(DOCUMENT);
  protected readonly menuOpen = signal(false);
  protected readonly revision = signal('');
  private readonly router = inject(Router);
  protected readonly standalonePage = signal(/\/(?:play|players|meta|kit)(?:[/?#]|$)/.test(location.pathname));

  protected readonly mainMenu = signal(/\/menu(?:[/?#]|$)/.test(location.pathname));

  /** Somebody walks through the gate of the title, which stays until the next page is there. */
  protected readonly walking = signal(false);
  protected readonly onTitle = computed(() => this.walking() || this.mainMenu() || !(this.gs.hasGame() || this.standalonePage()));

  /** Path below the base href, so the right area is active before the first navigation ends. */
  private readonly url = signal(inject(Location).path());
  protected readonly area = computed(() => navAreaFor(this.url()));
  /** The match page has its own next step. */
  protected readonly onMatchPage = computed(() => /^\/match(?:[/?#]|$)/.test(this.url()));

  /** The coach's office greets by itself; its ticket already carries the next step. */
  protected readonly atHome = computed(() => this.area().id === 'home');
  protected readonly greeting = computed(() => {
    const name = this.gs.manager()?.firstName || this.gs.game()?.managerName || '';
    if (this.gs.seasonOver()) return this.i18n.pick(`Feierabend, ${name}`, `Full time, ${name}`);
    if (!this.gs.game()?.results.length && this.gs.currentWeek() === 1 && this.gs.season() === 1) return this.i18n.pick(`Willkommen, ${name}`, `Welcome, ${name}`);
    return this.i18n.pick(`Guten Spieltag, ${name}`, `Matchday, ${name}`);
  });

  /** After the last match the career counts on into the summer. */
  protected readonly week = computed(() => Math.min(this.gs.currentWeek(), this.gs.totalWeeks()));

  constructor() {
    // Resolved against the base href: root-relative URLs in stylesheets miss the deployed sub-path.
    this.document.documentElement.style.setProperty('--stadium-art', `url("${new URL('assets/menu/stadium.webp', this.document.baseURI).href}")`);
    this.document.documentElement.style.setProperty('--wall-art', `url("${new URL('assets/menu/rooms/office.webp', this.document.baseURI).href}")`);
    // The device setting and an older career setting both calm the menus, not only the 3D camera.
    const hud = inject(HudPrefsService), text = inject(TextScaleService);
    effect(() => {
      const prefs = hud.prefs(), body = this.document.body;
      body.classList.toggle('reduce-motion', prefs.reducedMotion || !!this.gs.game()?.settings.reducedMotion);
      body.classList.toggle('high-contrast', prefs.highContrast);
      body.classList.toggle('safe-colors', prefs.safeColors);
      body.classList.toggle('large-text', prefs.textScale > 1);
      body.style.setProperty('--text-scale', String(prefs.textScale));
      text.set(prefs.textScale);
    });
    inject(GamepadMenuService).start();
    inject(ClubColourService);
    const injector = inject(Injector);
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (!(event instanceof NavigationEnd)) return;
      this.standalonePage.set(/^\/(?:play|players|legends|quick|challenges|tutorial|free-training|modes|controls|meta|kit)(?:[/?#]|$)/.test(event.urlAfterRedirects));
      // The frame around the pages stays: without this a page begins as far down as the one before was scrolled.
      const path = (url: string) => url.split(/[?#]/)[0], frame = this.document.querySelector('.standalone-play, .content');
      const turned = path(this.url()) !== path(event.urlAfterRedirects);
      if (frame && turned) frame.scrollTop = 0;
      if (turned && event.id > 1) afterNextRender(() => this.catchFocus(), { injector });
      this.url.set(event.urlAfterRedirects);
      this.menuOpen.set(false);
      this.walking.set(false);
      this.mainMenu.set(/^\/menu(?:[/?#]|$)/.test(event.urlAfterRedirects));
    });
    // Resume an existing career automatically so a page reload persists state.
    if (this.gs.hasStoredSave()) this.gs.loadFromStorage();
    // Founding a club keeps the address, so no navigation tells that the title has gone.
    let title = untracked(this.onTitle), address = untracked(this.url);
    effect(() => {
      const now = this.onTitle(), url = this.url();
      if (title && !now && url === address) afterNextRender(() => this.catchFocus(), { injector });
      title = now;
      address = url;
    });
    if (!isDevMode()) void fetch(new URL('build-info.json', document.baseURI))
      .then((response) => response.ok ? response.json() : null)
      .then((build: { revision?: string } | null) => {
        if (build?.revision && /^[a-f0-9]{40}$/.test(build.revision)) this.revision.set(build.revision.slice(0, 8));
      }).catch(() => { /* Development and offline-first startup need no build metadata. */ });
  }

  /** The link that led here went with its page, and the focus with it: Tab and a screen reader go on inside the new one. A page that has chosen a place itself keeps it. */
  private catchFocus(): void {
    const active = this.document.activeElement;
    if (!active || active === this.document.body) this.document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true });
  }

  protected label(page: NavPage): string {
    return this.i18n.pick(page.de, page.en);
  }

  /** A phone that was turned into a wide window has the lockers beside the page again. */
  protected outgrown(): void {
    if (this.menuOpen() && !this.document.querySelector<HTMLElement>('.cabinet')?.offsetParent) this.menuOpen.set(false);
  }
}
