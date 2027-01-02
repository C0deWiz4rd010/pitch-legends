import { afterNextRender, ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, Injector, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { SaveService } from '../../core/services/save.service';
import { createClubVisualIdentity, createManagerVisualIdentity, CREST_EMBLEMS, CREST_PATTERNS, CREST_SHAPES, hash32 } from '../../core/visual-identity';
import { generatePersonName, generateWorld } from '../../data/world-generator';
import { Difficulty, ManagerProfile, TacticalPhilosophy } from '../../models/game.model';
import { CrestEmblem, CrestPattern, CrestShape } from '../../models/visual.model';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { ManagerPortraitComponent } from '../../shared/components/manager-portrait.component';
import { MiniKitComponent } from '../../shared/components/mini-kit.component';
import { I18nPipe } from '../../shared/i18n.pipe';
import { KitBand, KitTape } from '../../shared/kit/band';
import { KitStrip } from '../../shared/kit/fields';
import { KitList } from '../../shared/kit/list';
import { KitPocket } from '../../shared/kit/pocket';
import { KitChalk, KitPick, KitThing } from '../../shared/kit/thing';
import { tacticLabel } from '../../shared/tactic-labels';

/** Names of crest shapes, patterns and emblems in German; English takes the word itself. */
const CREST_WORDS: Record<string, string> = {
  classic: 'Klassisch', round: 'Rund', diamond: 'Raute', banner: 'Banner', tower: 'Turm', modern: 'Modern',
  solid: 'Einfarbig', halves: 'Hälften', quarters: 'Viertel', stripe: 'Streifen', hoops: 'Ringe', sash: 'Schärpe', chevron: 'Winkel',
  star: 'Stern', crown: 'Krone', phoenix: 'Phönix', wolf: 'Wolf', wings: 'Flügel', bolt: 'Blitz', wave: 'Welle', mountain: 'Berg', sun: 'Sonne', moon: 'Mond',
  anchor: 'Anker', football: 'Ball', flame: 'Flamme', oak: 'Eiche', sword: 'Schwert', shield: 'Schild', comet: 'Komet', lion: 'Löwe', falcon: 'Falke',
  fist: 'Faust', rose: 'Rose', gear: 'Zahnrad', initials: 'Initialen',
};

@Component({
  selector: 'app-club-founding',
  imports: [FormsModule, I18nPipe, ClubCrestComponent, MiniKitComponent, ManagerPortraitComponent, KitBand, KitTape, KitStrip, KitList, KitPocket, KitChalk, KitPick, KitThing],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './club-founding.component.html',
  styleUrl: './club-founding.component.scss',
})
export class ClubFoundingComponent {
  protected readonly kits = ['home', 'away', 'goalkeeper'] as const;
  protected readonly levels: Difficulty[] = ['easy', 'normal', 'hard'];
  protected readonly gs = inject(GameStateService);
  private readonly saves = inject(SaveService);
  private readonly injector = inject(Injector);
  protected readonly i18n = inject(I18nService);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  /** Everything is right. The title founds the club with this and then walks through the gate into its office. */
  readonly begin = output<() => void>();
  /** A career has been read from a file or a backup. */
  readonly arrived = output<void>();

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

  protected readonly shortName = computed(() => (this.clubShort().trim() || this.clubName().replace(/\s/g, '').slice(0, 3) || 'HBC').toUpperCase());
  /** The shirt the men in the gate have on. */
  readonly shownKit = signal<'home' | 'away' | 'goalkeeper'>('home');
  readonly kit = computed(() => this.visuals().kits[this.shownKit()]);
  readonly shirt = computed(() => this.kit().shirt);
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

  constructor() {
    effect(() => {
      const name = this.clubName().trim() || 'Harbour City';
      const short = this.shortName();
      const seed = hash32(`${name}|${short}|${this.primary()}|${this.secondary()}|${this.visualNonce()}`);
      this.visuals.set(createClubVisualIdentity(name, short, this.primary(), this.secondary(), seed));
    });
  }

  focus(): void {
    this.title().nativeElement.focus({ preventScroll: true });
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

  /** A world has a number: whatever else is typed falls through. */
  protected seed(typed: string): void {
    this.worldSeed.set(Number(String(typed).replace(/\D/g, '')));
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
    this.begin.emit(() => this.gs.newGame({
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
    }));
  }

  protected restoreBackup(): void {
    if (this.gs.restoreBackup()) this.arrived.emit();
    else this.error.set(this.i18n.pick('Die Sicherung ließ sich ebenfalls nicht lesen.', 'The backup could not be read either.'));
  }

  protected exportDamaged(): void {
    this.saves.exportCorrupt();
  }

  /** The pocket has asked already; it goes with the note it lay on. */
  protected discardDamaged(): void {
    this.gs.deleteGame();
    afterNextRender(() => this.focus(), { injector: this.injector });
  }

  protected crestLabel(value: string): string {
    return this.i18n.pick(CREST_WORDS[value] ?? value, value.charAt(0).toUpperCase() + value.slice(1));
  }

  protected kitLabel(kit: 'home' | 'away' | 'goalkeeper'): string {
    return { home: this.i18n.pick('Heim', 'Home'), away: this.i18n.pick('Auswärts', 'Away'), goalkeeper: this.i18n.pick('Tor', 'Keeper') }[kit];
  }

  /** Names for the six pots of paint. */
  protected colourLabel(colour: string): string {
    const names: Record<string, [string, string]> = { '#38e07b': ['Grün', 'Green'], '#22d3ee': ['Türkis', 'Turquoise'], '#f5455c': ['Rot', 'Red'], '#f5c542': ['Gelb', 'Yellow'], '#a855f7': ['Violett', 'Purple'], '#2563eb': ['Blau', 'Blue'] };
    return this.i18n.pick(...(names[colour] ?? [colour, colour]));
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
        this.arrived.emit();
      } catch {
        this.error.set(this.i18n.pick('Diese Datei ist kein lesbarer Pitch-Legends-Spielstand.', 'That file could not be read as a Pitch Legends save.'));
      }
    };
    reader.readAsText(file);
  }
}
