import { Location } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, NgZone, output, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ClubColourService, writingOnPaint } from '../../core/services/club-colour.service';
import { GameStateService } from '../../core/services/game-state.service';
import { HudPrefsService } from '../../core/services/hud-prefs.service';
import { I18nService } from '../../core/services/i18n.service';
import { PersistentStore } from '../../core/storage/persistent-store';
import { APP_VERSION } from '../../core/version';
import { PennantComponent } from '../../shared/components/pennant.component';
import { KitPlate } from '../../shared/kit/rail';
import { KitThing } from '../../shared/kit/thing';
import { ClubFoundingComponent } from './club-founding.component';
import { menInTunnel, nextMatch } from './title-club';
import { HOUSE_KEEPER, HOUSE_KIT, TitleGateComponent } from './title-gate.component';
import { Box, CAP, foundingLayout, PICTURES, titleLayout } from './title-layout';
import { storyHint } from './title-story';

/** One word of the main menu; `walk` leads through the gate instead of straight to the page. */
interface MenuEntry { id: 'continue' | 'play' | 'quick' | 'story' | 'career' | 'legends' | 'challenges' | 'players' | 'meta'; label: string; hint: string; /** The hint begins with this name; where room is short, it gives way. */ club?: string; path?: string; walk?: boolean }

/** The title: the menu is lettered on the wall of the players' tunnel, and the captain's armband lies around the chosen word. */
@Component({
  selector: 'app-start',
  imports: [PennantComponent, KitPlate, KitThing, TitleGateComponent, ClubFoundingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './start.component.html',
  styleUrl: './start.component.scss',
  host: { '(keydown)': 'onKey($event)' },
})
export class StartComponent {
  protected readonly gs = inject(GameStateService);
  protected readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);
  private readonly hud = inject(HudPrefsService);
  private readonly colours = inject(ClubColourService);
  private readonly story = storyHint(inject(PersistentStore).get('pitch-legends:legends-story:v1'));
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly gate = viewChild.required(TitleGateComponent);
  private readonly founding = viewChild<ClubFoundingComponent>('founding');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly mark = viewChild<ElementRef<HTMLElement>>('mark');

  /** From here on the title has to stay until the next page is there, also when a club has been founded and its office could be shown. */
  readonly walking = output<void>();

  protected readonly version = APP_VERSION;
  protected readonly logo = this.picture('logo', 'svg');
  /** A damaged save goes straight to the view that can rescue it. */
  protected readonly view = signal<'menu' | 'career'>(this.gs.loadIssue() ? 'career' : 'menu');
  protected readonly leaving = signal(false);
  /** The next page did not come: said in place of the hint. */
  protected readonly stuck = signal(false);
  /** Arrow keys or a controller are in use: the chosen word shows the ring of the focus as well. */
  protected readonly keys = signal(false);

  protected readonly window = signal({ width: 1280, height: 720 });
  protected readonly layout = computed(() => {
    const { width, height } = this.window(), zoom = this.hud.prefs().textScale;
    return this.view() === 'career' ? foundingLayout(width, height) : titleLayout(width, height, zoom);
  });
  protected readonly other = computed(() => this.i18n.locale() === 'de' ? 'en' as const : 'de' as const);
  protected readonly large = computed(() => this.hud.prefs().textScale > 1);
  protected readonly calm = computed(() => this.hud.prefs().reducedMotion || !!this.gs.game()?.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches);

  protected readonly shirt = computed(() => this.founding()?.shirt() ?? this.colours.colours().club);
  protected readonly onPaint = computed(() => writingOnPaint(this.shirt()));
  protected readonly kit = computed(() => this.founding()?.kit() ?? this.gs.playerTeam()?.visuals.kits.home ?? HOUSE_KIT);
  protected readonly keeperKit = computed(() => this.founding()?.visuals().kits.goalkeeper ?? this.gs.playerTeam()?.visuals.kits.goalkeeper ?? HOUSE_KEEPER);
  private readonly pick = (de: string, en: string) => this.i18n.pick(de, en);
  protected readonly men = computed(() => { const team = this.gs.playerTeam(); return team && this.view() === 'menu' ? menInTunnel(team, this.pick) : {}; });
  /** The one who is seen from behind: in the studio he already wears the name that is being written. */
  protected readonly back = computed(() => {
    const man = this.men().veteran;
    return man ? { name: man.name.toLocaleUpperCase(), number: man.number } : null;
  });
  protected readonly lineUp = computed(() => Object.values(this.men()).map((man) => `${man.name} (${man.fact})`).join(', '));
  protected readonly next = computed(() => {
    const game = this.gs.game(), team = this.gs.playerTeam();
    return game && team && !this.gs.seasonOver() ? nextMatch(this.gs.nextFixture(), team, (id) => this.gs.teamById(id), game.league.fixtures, this.pick) : null;
  });

  protected readonly lead = computed<MenuEntry>(() => {
    const team = this.gs.playerTeam(), { pick } = this;
    return team ? { id: 'continue', label: pick('Karriere fortsetzen', 'Continue career'), path: '/', walk: true, club: team.name, hint: this.gs.seasonOver() ? pick(`${team.name}, Saison ${this.gs.season()} ist gespielt`, `${team.name}, season ${this.gs.season()} is over`) : pick(`${team.name}, Saison ${this.gs.season()}, Woche ${this.gs.currentWeek()}`, `${team.name}, season ${this.gs.season()}, week ${this.gs.currentWeek()}`) } : this.play();
  });
  private readonly play = computed<MenuEntry>(() => ({ id: 'play', label: this.pick('Sofort spielen', 'Play now'), hint: this.pick('Ohne Vorbereitung aufs Feld', 'Straight onto the pitch'), path: '/play', walk: true }));
  protected readonly groups = computed<{ name: string; entries: MenuEntry[] }[]>(() => {
    const team = this.gs.playerTeam(), { pick } = this;
    return [
      { name: pick('Spiel', 'Match'), entries: [...(team ? [this.play()] : []), { id: 'quick', label: pick('Schnellspiel', 'Quick match'), hint: pick('Teams wählen: 11 oder 5 gegen 5', 'Pick the teams: 11 or 5 a side'), path: '/quick' },
        // With a career the row is full and the story has its door among the game modes; without one this is the only way to it.
        ...(team ? [] : [{ id: 'story' as const, label: pick('Endstation', 'Last Stop'), hint: pick(...this.story), path: '/modes/story' }])] },
      { name: pick('Verein', 'Club'), entries: [
        { id: 'career', label: team ? pick('Neue Karriere', 'New career') : pick('Verein gründen', 'Create a club'), hint: pick('Mit eigenem Wappen und Trikot', 'With your own crest and kits') },
        { id: 'legends', label: 'Legends Team', hint: pick('Karten sammeln, Traumteam bauen', 'Collect cards, build a dream team'), path: '/legends' }] },
      { name: pick('Extras', 'Extras'), entries: [
        { id: 'challenges', label: pick('Herausforderungen', 'Challenges'), hint: pick('Pässe, Schüsse, Standards üben', 'Passing, finishing, set pieces'), path: '/challenges' },
        { id: 'players', label: pick('Spielerwerkstatt', 'Player studio'), hint: pick('Spieler ansehen, eigene bauen', 'Meet players, build your own'), path: '/players' }] },
    ];
  });
  /** What has been won has a shelf of its own; the word is lettered on its front. */
  protected readonly honours = computed<MenuEntry>(() => ({ id: 'meta', label: this.pick('Erfolge', 'Achievements'), hint: this.pick('Rekorde und Belohnungen ansehen', 'View records and rewards'), path: '/meta' }));
  private readonly entries = computed(() => [this.lead(), ...this.groups().flatMap((group) => group.entries), this.honours()]);
  protected readonly active = signal<MenuEntry['id']>(this.gs.hasGame() ? 'continue' : 'play');
  protected readonly hint = computed(() => { const { hint = '', club = '' } = this.entries().find((entry) => entry.id === this.active()) ?? {}; return { club, rest: hint.slice(club.length) }; });

  constructor() {
    const leave = inject(DestroyRef);
    const measure = () => this.window.set({ width: this.host.clientWidth || 1280, height: this.host.clientHeight || 720 });
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const watch = new ResizeObserver(measure);
      watch.observe(this.host);
      leave.onDestroy(() => watch.disconnect());
    }
    // Arrow keys work before anything has been clicked.
    const listen = (event: KeyboardEvent) => { if (event.target === document.body) this.onKey(event); };
    document.addEventListener('keydown', listen);
    leave.onDestroy(() => document.removeEventListener('keydown', listen));
    // The sheet of the new club arrives a moment after the wish for it.
    effect(() => { const sheet = this.founding(); if (sheet) afterNextRender(() => sheet.focus(), { injector: this.injector }); });
    // The armband lies where the word stands: after another word, another language, another window and once the letters are there.
    effect(() => {
      this.active(); this.layout(); this.entries(); this.list();
      untracked(() => afterNextRender(() => { this.wear(); this.settle(); }, { injector: this.injector }));
    });
    const lettered = () => this.settle();
    document.fonts?.addEventListener?.('loadingdone', lettered);
    leave.onDestroy(() => { document.fonts?.removeEventListener?.('loadingdone', lettered); cancelAnimationFrame(this.settling); });
    const moved = (event: MouseEvent) => { this.pointer = [event.screenX, event.screenY]; };
    inject(NgZone).runOutsideAngular(() => document.addEventListener('mousemove', moved, { passive: true }));
    leave.onDestroy(() => document.removeEventListener('mousemove', moved));
    // A career that was thrown away takes its entry with it.
    effect(() => { if (!this.entries().some((entry) => entry.id === this.active())) untracked(() => this.active.set(this.entries()[0].id)); });
  }

  /** Resolved against the base href, so the art also loads when the game is served from a sub-path. */
  protected picture(name: string, kind = 'webp'): string { return new URL(`assets/menu/title/${name}.${kind}`, document.baseURI).href; }
  protected readonly cap = computed(() => {
    const { picture: { scale, x }, ledge } = this.layout(), { size: [width], ledge: line } = PICTURES.upright;
    return { ...this.px({ x: -x * scale, y: (CAP.top - line) * scale, w: width * scale, h: CAP.height * scale }), right: 'auto', visibility: ledge ? 'visible' : 'hidden' };
  });
  protected px({ x, y, w, h }: Box): Record<string, string> {
    return { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` };
  }
  protected href(path: string): string { return this.location.prepareExternalUrl(path); }

  protected activate(entry: MenuEntry): void {
    // Everybody who comes back stands on the entry he left with; the message is for him.
    if (entry.id === this.active()) return;
    this.active.set(entry.id);
    this.stuck.set(false);
  }

  private pointer: [number, number] = [NaN, NaN];
  /** When the wall moves under a mouse that lies still, nobody has chosen anything. */
  protected hover(entry: MenuEntry, event: MouseEvent): void {
    if (event.screenX !== this.pointer[0] || event.screenY !== this.pointer[1]) this.activate(entry);
  }

  protected open(entry: MenuEntry, event: MouseEvent): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
    event.preventDefault();
    this.active.set(entry.id);
    if (entry.id === 'career') this.openCareer();
    else void this.leave(entry.path!, !!entry.walk);
  }

  /** Signs, ticket and notes: straight to their page, and a word about it when it does not come. */
  protected go(path: string, event: MouseEvent): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
    event.preventDefault();
    void this.leave(path, false);
  }

  /** To the next page, past the men and out through the gate. Without a connection the page may not come: then everybody is back in the tunnel. */
  protected async leave(path: string, walk = true): Promise<void> {
    if (this.leaving()) return;
    this.stuck.set(false);
    if (walk) {
      this.leaving.set(true);
      this.walking.emit();
      // The next page is fetched on the way.
      const route = this.router.config.filter((one) => one.path === path.slice(1)).find((one) => one.loadComponent);
      await Promise.all([Promise.resolve(route?.loadComponent?.()).catch(() => undefined), this.gate().walk()]);
    }
    const there = await this.router.navigateByUrl(path, { onSameUrlNavigation: 'reload' }).catch(() => false);
    if (there) return;
    const away = walk || this.view() !== 'menu';
    this.gate().stand();
    this.view.set('menu');
    this.leaving.set(false);
    this.stuck.set(true);
    // Whoever pressed a sign still has it in his hand.
    if (away) afterNextRender(() => this.element(this.active())?.focus({ preventScroll: true }), { injector: this.injector });
  }

  /** The club is founded and saved before anybody walks: whoever closes the game on the way still has it. */
  protected found(club: () => void): void {
    if (this.leaving()) return;
    this.walking.emit();
    club();
    this.active.set('continue');
    void this.leave('/');
  }

  protected openCareer(): void {
    this.view.set('career');
  }

  protected closeCareer(): void {
    this.view.set('menu');
    this.active.set('career');
    afterNextRender(() => this.element('career')?.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected onKey(event: KeyboardEvent): void {
    if (this.leaving()) return;
    if (this.view() === 'career') {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      this.closeCareer();
      return;
    }
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key], ids = this.entries().map((entry) => entry.id);
    if (event.key === 'Enter' && event.target === document.body) this.element(this.active())?.click();
    if (!step) return;
    event.preventDefault();
    this.keys.set(true);
    const focused = ids.findIndex((id) => this.element(id) === document.activeElement);
    // The first arrow key picks up where the armband already is.
    const to = focused < 0 ? ids.indexOf(this.active()) : (focused + step + ids.length) % ids.length;
    this.element(ids[to])?.focus({ preventScroll: true });
  }

  private element(id: string): HTMLElement | null { return this.list()?.nativeElement.querySelector<HTMLElement>(`[data-id="${id}"]`) ?? null; }

  private worn = '';
  private place = '';
  private flight?: Animation;
  private settling = 0;
  /** Late letters, larger text and a turned phone move the words once more after the page has been drawn. The band looks again until they stand still. */
  private settle(): void {
    cancelAnimationFrame(this.settling);
    let still = 0;
    const look = () => {
      still = this.wear(false) ? 0 : still + 1;
      if (still < 3) this.settling = requestAnimationFrame(look);
    };
    this.settling = requestAnimationFrame(look);
  }

  /** Puts the armband around the chosen word and says whether it had to move. It flies there as a small ring in front of the wall, never as a bar over two words. */
  private wear(fly = true): boolean {
    const mark = this.mark()?.nativeElement, entry = this.element(this.active()), word = entry?.firstElementChild as HTMLElement | null, list = this.list()?.nativeElement;
    if (!mark || !entry || !word || !list) return false;
    const { kind, row, letters } = this.layout(), lead = entry.classList.contains('lead'), shelf = entry.classList.contains('shelf');
    let x = 0, y = 0;
    for (let node: HTMLElement | null = entry; node && node !== list; node = node.offsetParent as HTMLElement | null) { x += node.offsetLeft; y += node.offsetTop; }
    const pad = shelf ? letters * .35 : kind === 'wide' ? letters * (lead ? .75 : .45) : letters * (lead ? .7 : .4), seam = Math.max(letters * (lead ? .6 : .35), lead ? 20 : 8), tall = shelf ? word.offsetHeight * 1.55 : entry.offsetHeight * (lead ? .9 : Math.min(.86, row > 60 ? .8 : .86));
    // Where two words stand close together the band ends before the next one.
    const next = lead || shelf ? null : entry.nextElementSibling as HTMLElement | null, room = next ? next.offsetLeft - entry.offsetLeft - word.offsetLeft - 13 + pad : Infinity;
    const to = { left: x + word.offsetLeft - pad, top: y + word.offsetTop + word.offsetHeight / 2 - tall / 2 - letters * .04, width: Math.min(room, word.offsetWidth + pad * 2 + seam), height: tall };
    const from = { left: mark.offsetLeft, top: mark.offsetTop, width: mark.offsetWidth, height: mark.offsetHeight }, moved = mark.style.left !== '' && this.worn !== this.active();
    const place = Object.entries(to).map(([key, value]) => `${key}: ${value.toFixed(1)}px`).join('; ');
    if (place === this.place && mark.style.left) return false;
    this.worn = this.active();
    this.place = place;
    for (const [key, value] of Object.entries(to)) mark.style.setProperty(key, `${value.toFixed(1)}px`);
    this.flight?.cancel();
    if (!fly || !moved || this.calm() || !mark.animate) return true;
    const ring = Math.min(to.height, 62), middle = (box: typeof to) => box.left + Math.min(box.width, letters * 7) / 2 - ring / 2, box = (one: Partial<typeof to>) => Object.fromEntries(Object.entries({ ...to, ...one }).map(([key, value]) => [key, `${value}px`]));
    this.flight = mark.animate([
      { ...box(from), easing: 'ease-in' }, { ...box({ left: middle(from), top: from.top - 5, width: ring, height: from.height }), offset: .28 },
      { ...box({ left: middle(to), top: to.top - 3, width: ring }), offset: .66, easing: 'ease-out' }, { ...box({ left: to.left - 5, width: to.width + 10, height: to.height - 3, top: to.top + 1.5 }), offset: .88 }, box({}),
    ], { duration: 150 });
    return true;
  }
}
