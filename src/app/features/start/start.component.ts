import { tacticLabel } from '../../shared/tactic-labels';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, NgZone, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { GameStateService } from '../../core/services/game-state.service';
import { GraphicsPrefsService } from '../../core/services/graphics-prefs.service';
import { SaveService } from '../../core/services/save.service';
import { APP_VERSION } from '../../core/version';
import { Difficulty, ManagerProfile, TacticalPhilosophy } from '../../models/game.model';
import { I18nPipe } from '../../shared/i18n.pipe';
import { I18nService } from '../../core/services/i18n.service';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { IconComponent } from '../../shared/components/icon.component';
import { MiniKitComponent } from '../../shared/components/mini-kit.component';
import {
  createClubVisualIdentity,
  CREST_EMBLEMS,
  CREST_PATTERNS,
  CREST_SHAPES,
  hash32,
  createManagerVisualIdentity,
} from '../../core/visual-identity';
import { PlayerActionState } from '../../models/match.model';
import { Player } from '../../models/player.model';
import { CrestEmblem, CrestPattern, CrestShape, KitDesign } from '../../models/visual.model';
import { generatePersonName, generateWorld } from '../../data/world-generator';
import { ManagerPortraitComponent } from '../../shared/components/manager-portrait.component';

import type { MenuStage } from './menu-stage';

/** One line of the main menu; `move` is what the footballer on the stage does when it is picked. */
interface MenuEntry {
  id: 'continue' | 'play' | 'quick' | 'career' | 'legends' | 'challenges' | 'players' | 'meta';
  label: string;
  hint: string;
  move: PlayerActionState;
  path?: string;
}

const CREST_WORDS: Record<string, string> = {
  classic: 'Klassisch', round: 'Rund', diamond: 'Raute', banner: 'Banner', tower: 'Turm', modern: 'Modern',
  solid: 'Einfarbig', halves: 'Hälften', quarters: 'Viertel', stripe: 'Streifen', hoops: 'Ringe', sash: 'Schärpe', chevron: 'Winkel',
  star: 'Stern', crown: 'Krone', phoenix: 'Phönix', wolf: 'Wolf', wings: 'Flügel', bolt: 'Blitz', wave: 'Welle', mountain: 'Berg', sun: 'Sonne', moon: 'Mond',
  anchor: 'Anker', football: 'Ball', flame: 'Flamme', oak: 'Eiche', sword: 'Schwert', shield: 'Schild', comet: 'Komet', lion: 'Löwe', falcon: 'Falke',
  fist: 'Faust', rose: 'Rose', gear: 'Zahnrad', initials: 'Initialen',
};

@Component({
  selector: 'app-start',
  imports: [FormsModule, RouterLink, I18nPipe, ClubCrestComponent, IconComponent, MiniKitComponent, ManagerPortraitComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './start.component.html',
  styleUrl: './start.component.scss',
  host: { '(keydown)': 'onKey($event)' },
})
export class StartComponent {
  protected readonly gs = inject(GameStateService);
  private readonly saves = inject(SaveService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);

  private readonly destroyRef = inject(DestroyRef);

  readonly managerName = signal('');
  readonly clubName = signal('');
  readonly clubShort = signal('');
  readonly primary = signal('#38e07b');
  readonly secondary = signal('#04240f');
  readonly difficulty = signal<Difficulty>('normal');
  readonly worldSeed = signal(Math.floor(Math.random() * 0x7fffffff));
  readonly managerPhilosophy = signal<TacticalPhilosophy>('balanced');
  /** Start in the top flight or work up from the second division. */
  readonly startTier = signal<1 | 2>(1);
  readonly error = signal('');
  private readonly visualNonce = signal(0);
  readonly visuals = signal(createClubVisualIdentity('Harbour City', 'HBC', '#38e07b', '#04240f', hash32('pitch-legends-club-studio')));
  readonly crestShapes = CREST_SHAPES;
  readonly crestPatterns = CREST_PATTERNS;
  readonly crestEmblems = CREST_EMBLEMS;
  readonly philosophies: TacticalPhilosophy[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block'];
  readonly managerPreview = computed<ManagerProfile>(() => {
    const generated = generatePersonName(this.worldSeed(), 'player-manager');
    const parts = this.managerName().trim().split(/\s+/).filter(Boolean);
    const id = `manager-preview-${this.worldSeed()}`;
    return {
      id, clubId: 'preview', firstName: parts[0] ?? generated.firstName, lastName: parts.slice(1).join(' ') || generated.lastName,
      age: 42, nationality: generated.nationality, visuals: createManagerVisualIdentity(id, this.primary()),
      attributes: { coaching: 55, tactics: 55, scouting: 55, leadership: 55, negotiation: 55, youthDevelopment: 55 },
      tacticalPhilosophy: this.managerPhilosophy(), recruitmentPhilosophy: 'value', preferredFormation: '4-3-3', traits: ['motivator', 'analyst'],
      level: 1, xp: 0, xpToNext: 250, skillPoints: 0, perks: {},
    };
  });

  /** Resolved against the base href, so the art also loads when the game is served from a sub-path. */
  protected readonly stadiumArt = `url(${new URL('assets/menu/stadium.webp', document.baseURI).href})`;
  protected readonly version = APP_VERSION;
  protected readonly shortName = computed(() => (this.clubShort().trim() || this.clubName().replace(/\s/g, '').slice(0, 3) || 'HBC').toUpperCase());
  /** A damaged save goes straight to the view that can rescue it. */
  protected readonly view = signal<'menu' | 'career'>(this.gs.loadIssue() ? 'career' : 'menu');
  protected readonly entries = computed<MenuEntry[]>(() => {
    const pick = (de: string, en: string) => this.i18n.pick(de, en), team = this.gs.playerTeam();
    const list: MenuEntry[] = [
      { id: 'play', label: pick('Sofort spielen', 'Play now'), hint: pick('Direkt aufs Feld, ohne Vorbereitung', 'Straight onto the pitch, no setup'), move: 'shot', path: '/play' },
      { id: 'quick', label: pick('Schnellspiel', 'Quick match'), hint: pick('Teams für 11 gegen 11 oder 5 gegen 5 wählen', 'Pick teams for 11-a-side or 5-a-side'), move: 'pass', path: '/quick' },
      { id: 'career', label: team ? pick('Neue Karriere', 'New career') : pick('Verein gründen', 'Create a club'), hint: pick('Eigenes Wappen, eigene Trikots, eigene Liga', 'Your own crest, kits and league'), move: 'receive' },
      { id: 'legends', label: 'Legends Team', hint: pick('Karten sammeln und ein Traumteam aufstellen', 'Collect cards and build your dream team'), move: 'step-over', path: '/legends' },
      { id: 'challenges', label: pick('Herausforderungen', 'Challenges'), hint: pick('Pässe, Abschlüsse und Standards trainieren', 'Practise passing, finishing and set pieces'), move: 'finesse-shot', path: '/challenges' },
      { id: 'players', label: pick('Spielerwerkstatt', 'Player studio'), hint: pick('Spieler entdecken, bauen und speichern', 'Meet the players, build and save your own'), move: 'roulette', path: '/players' },
      { id: 'meta', label: pick('Erfolge', 'Achievements'), hint: pick('Bestleistungen und Freischaltungen ansehen', 'View personal bests and unlocks'), move: 'celebrate', path: '/meta' },
    ];
    if (team) list.unshift({ id: 'continue', label: pick('Karriere fortsetzen', 'Continue career'), move: 'step-over', path: '/',
      hint: pick(`${team.name}, Saison ${this.gs.season()}, Woche ${this.gs.currentWeek()}`, `${team.name}, season ${this.gs.season()}, week ${this.gs.currentWeek()}`) });
    return list;
  });
  protected readonly active = signal<MenuEntry['id']>(this.gs.hasGame() ? 'continue' : 'play');
  protected readonly hint = computed(() => this.entries().find((entry) => entry.id === this.active())?.hint ?? '');

  private readonly injector = inject(Injector);
  private readonly zone = inject(NgZone);
  private readonly graphics = inject(GraphicsPrefsService);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('stage');
  private readonly careerTitle = viewChild<ElementRef<HTMLElement>>('careerTitle');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly stage = signal<MenuStage | null>(null);
  private readonly standIn = signal<{ player: Player; kit: KitDesign; club: string } | null>(null);
  protected readonly stageReady = signal(false);
  protected readonly shownKit = signal<'home' | 'away' | 'goalkeeper'>('home');
  /** The best outfield player of the career club, otherwise the star of the practice side. */
  private readonly star = computed(() => {
    const squad = this.gs.playerTeam()?.players.filter((player) => player.positionGroup !== 'GK') ?? [];
    return squad.length ? squad.reduce((best, player) => (player.overall > best.overall ? player : best)) : this.standIn()?.player ?? null;
  });
  /** In the menu he wears his club's shirt, in the club studio the one being designed. */
  private readonly shirt = computed(() => {
    if (this.view() === 'career') return this.visuals().kits[this.shownKit()];
    return this.gs.playerTeam()?.visuals.kits.home ?? this.standIn()?.kit ?? this.visuals().kits.home;
  });
  protected readonly shirtColour = computed(() => this.shirt().shirt);
  protected readonly plate = computed(() => {
    const star = this.star();
    if (this.view() === 'career') return { name: this.clubName().trim() || 'Harbour City', detail: `${this.managerPreview().firstName} ${this.managerPreview().lastName}` };
    if (!star) return { name: '', detail: '' };
    const club = this.gs.playerTeam()?.name ?? this.standIn()?.club ?? '';
    return { name: `${star.firstName} ${star.lastName}`.trim(), detail: this.i18n.pick(`${club}, Stärke ${star.overall}`, `${club}, rated ${star.overall}`) };
  });
  protected readonly confirmDiscard = signal(false);
  protected readonly confirmReplace = signal(false);
  readonly hasLegacySave = this.saves.hasLegacySave();

  readonly presets = [
    { primary: '#38e07b', secondary: '#04240f' },
    { primary: '#22d3ee', secondary: '#082f49' },
    { primary: '#f5455c', secondary: '#2a0a12' },
    { primary: '#f5c542', secondary: '#3b1d0e' },
    { primary: '#a855f7', secondary: '#1f0a2e' },
    { primary: '#2563eb', secondary: '#0b1020' },
  ];

  /** The footballer reacts to the entry that is picked, by mouse, keyboard or controller. */
  protected activate(entry: MenuEntry): void {
    if (this.active() === entry.id) return;
    this.active.set(entry.id);
    this.stage()?.play(entry.move);
  }

  protected run(entry: MenuEntry): void {
    if (entry.id === 'career') this.openCareer();
  }

  protected openCareer(): void {
    this.view.set('career');
    afterNextRender(() => this.careerTitle()?.nativeElement.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected closeCareer(): void {
    this.view.set('menu');
    this.error.set('');
    this.confirmReplace.set(false);
    this.active.set('career');
    afterNextRender(() => this.list()?.nativeElement.querySelector<HTMLElement>('.entry.active')?.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected onKey(event: KeyboardEvent): void {
    if (this.view() === 'career') {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      this.closeCareer();
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const items = [...(this.list()?.nativeElement.querySelectorAll<HTMLElement>('.entry') ?? [])];
    if (!step || !items.length) return;
    event.preventDefault();
    const focused = items.indexOf(document.activeElement as HTMLElement);
    // The first arrow key picks up where the highlight already is.
    const from = focused >= 0 ? focused : items.findIndex((item) => item.classList.contains('active')) - step;
    items[(from + step + items.length) % items.length].focus();
  }

  /** three.js and the figure arrive after the menu itself; without 3D the stadium picture stands alone. */
  private async raiseCurtain(): Promise<void> {
    let gone = false;
    this.destroyRef.onDestroy(() => { gone = true; this.stage()?.dispose(); });
    try {
      const { MenuStage, menuStandIn } = await import('./menu-stage');
      if (gone) return;
      const calm = matchMedia('(prefers-reduced-motion: reduce)');
      const still = () => calm.matches || document.body.classList.contains('reduce-motion');
      this.standIn.set(menuStandIn());
      this.stage.set(this.zone.runOutsideAngular(() => new MenuStage(this.canvas().nativeElement, still, this.graphics.prefs())));
    } catch (error) {
      console.warn('The 3D menu stage could not start.', error);
    }
  }

  constructor() {
    afterNextRender(() => void this.raiseCurtain());
    // Arrow keys work before anything has been clicked.
    const listen = (event: KeyboardEvent) => { if (event.target === document.body) this.onKey(event); };
    document.addEventListener('keydown', listen);
    this.destroyRef.onDestroy(() => document.removeEventListener('keydown', listen));
    effect((onCleanup) => {
      const stage = this.stage(), player = this.star(), kit = this.shirt();
      if (!stage || !player) return;
      // Rolling through designs builds one figure, not ten.
      const timer = setTimeout(() => void this.zone.runOutsideAngular(() => stage.show(player, kit)).then(() => this.stageReady.set(true)).catch(() => undefined), untracked(this.stageReady) ? 160 : 0);
      onCleanup(() => clearTimeout(timer));
    });
    effect(() => {
      const name = this.clubName().trim() || 'Harbour City';
      const short = this.shortName();
      const seed = hash32(`${name}|${short}|${this.primary()}|${this.secondary()}|${this.visualNonce()}`);
      this.visuals.set(createClubVisualIdentity(name, short, this.primary(), this.secondary(), seed));
    });
  }

  rollAll(): void {
    this.visualNonce.update((value) => value + 1);
  }

  rollWorld(): void {
    this.worldSeed.set(Math.floor(Math.random() * 0x7fffffff));
  }

  rollManager(): void {
    const person = generatePersonName(this.worldSeed(), `player-manager-${this.visualNonce()}`);
    this.managerName.set(`${person.firstName} ${person.lastName}`);
    this.visualNonce.update((value) => value + 1);
  }

  rollEverything(): void {
    this.rollWorld();
    const blueprint = generateWorld(this.worldSeed(), Array.from({ length: 12 }, (_, index) => `preview-${index}`), 'Legends FC');
    const city = blueprint.world.cities[0];
    this.clubName.set(`${city.name} Athletic`);
    this.clubShort.set(city.name.slice(0, 3).toUpperCase());
    this.rollManager();
    this.selectPalette(this.presets[this.worldSeed() % this.presets.length].primary, this.presets[this.worldSeed() % this.presets.length].secondary);
    this.managerPhilosophy.set(this.philosophies[this.worldSeed() % this.philosophies.length]);
  }

  copySeed(): void {
    void navigator.clipboard?.writeText(String(this.worldSeed()));
  }

  rollCrest(): void {
    const current = this.visuals();
    const generated = createClubVisualIdentity(
      this.clubName().trim() || 'Harbour City',
      this.clubShort().trim() || 'HBC',
      this.primary(),
      this.secondary(),
      hash32(`${current.seed}|crest`),
    );
    this.visuals.set({ ...current, seed: generated.seed, crest: generated.crest });
  }

  rollKits(): void {
    const current = this.visuals();
    const generated = createClubVisualIdentity(
      this.clubName().trim() || 'Harbour City',
      this.clubShort().trim() || 'HBC',
      this.primary(),
      this.secondary(),
      hash32(`${current.seed}|kits`),
    );
    this.visuals.set({ ...current, seed: generated.seed, kits: generated.kits });
  }

  swapColors(): void {
    const primary = this.primary();
    this.primary.set(this.secondary());
    this.secondary.set(primary);
  }

  selectPalette(primary: string, secondary: string): void {
    this.primary.set(primary);
    this.secondary.set(secondary);
  }

  setCrestShape(shape: CrestShape): void {
    this.visuals.update((visuals) => ({ ...visuals, crest: { ...visuals.crest, shape } }));
  }

  setCrestPattern(pattern: CrestPattern): void {
    this.visuals.update((visuals) => ({ ...visuals, crest: { ...visuals.crest, pattern } }));
  }

  setCrestEmblem(emblem: CrestEmblem): void {
    this.visuals.update((visuals) => ({ ...visuals, crest: { ...visuals.crest, emblem, initials: emblem === 'initials' } }));
  }

  start(): void {
    if (!this.managerName().trim() || !this.clubName().trim()) {
      this.error.set(this.i18n.pick('Bitte Manager- und Vereinsnamen eingeben.', 'Please enter a manager and club name.'));
      return;
    }
    // One career slot: replacing a running career takes a second click.
    if (this.gs.hasGame() && !this.confirmReplace()) { this.confirmReplace.set(true); return; }
    this.gs.newGame({
      managerName: this.managerName().trim(),
      clubName: this.clubName().trim(),
      clubShort: this.clubShort().trim() || undefined,
      primary: this.primary(),
      secondary: this.secondary(),
      difficulty: this.difficulty(),
      locale: this.i18n.locale(),
      visuals: structuredClone(this.visuals()),
      seed: this.worldSeed(),
      managerPhilosophy: this.managerPhilosophy(),
      startTier: this.startTier(),
    });
    this.router.navigateByUrl('/', { onSameUrlNavigation: 'reload' });
  }

  protected restoreBackup(): void {
    if (this.gs.restoreBackup()) this.router.navigateByUrl('/', { onSameUrlNavigation: 'reload' });
    else this.error.set(this.i18n.pick('Die Sicherung ließ sich ebenfalls nicht lesen.', 'The backup could not be read either.'));
  }

  protected exportDamaged(): void {
    this.saves.exportCorrupt();
  }

  /** Two clicks: the damaged career is only removed when the player confirms. */
  protected discardDamaged(): void {
    if (!this.confirmDiscard()) { this.confirmDiscard.set(true); return; }
    this.gs.deleteGame();
    this.confirmDiscard.set(false);
  }

  protected crestLabel(value: string): string {
    return this.i18n.pick(CREST_WORDS[value] ?? value, value.charAt(0).toUpperCase() + value.slice(1));
  }

  protected label(value: string): string {
    return tacticLabel(value, this.i18n.locale());
  }

  onImport(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const state = this.saves.parseImport(String(reader.result));
        this.gs.importState(state);
        this.router.navigateByUrl('/', { onSameUrlNavigation: 'reload' });
      } catch {
        this.error.set(this.i18n.pick('Diese Datei ist kein lesbarer Pitch-Legends-Spielstand.', 'That file could not be read as a Pitch Legends save.'));
      }
    };
    reader.readAsText(file);
  }
}
