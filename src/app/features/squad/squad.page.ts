import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { playerName } from '../../core/ratings';
import { formTrend } from '../../core/rpg/form';
import { dnaOf } from '../../core/rpg/player-dna';
import { LoadZone, acuteChronicRatio, loadZone } from '../../core/rpg/training-rules';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { Rarity, atLeast, rarityRank } from '../../data/rarity';
import { ATTRIBUTE_KEYS, PositionGroup } from '../../models/enums';
import { Player } from '../../models/player.model';
import { KitDesign } from '../../models/visual.model';
import { attributeName } from '../../shared/attribute-name';
import { IconComponent } from '../../shared/components/icon.component';
import { MiniKitComponent } from '../../shared/components/mini-kit.component';
import { PlayerDetailComponent } from '../../shared/components/player-detail.component';
import { PlayerPortraitComponent } from '../../shared/components/player-portrait.component';
import { RarityGemComponent } from '../../shared/components/rarity-gem.component';
import { KIT, KIT_FORMS } from '../../shared/kit/kit';
import { StrokeComponent, TallyComponent } from '../../shared/kit/progress';
import { RoomComponent } from '../../shared/kit/room';
import { SheetComponent } from '../../shared/kit/sheet';
import { CareComponent, EmptyComponent, MoneyComponent, RateComponent } from '../../shared/kit/small';
import { MOOD_NAMES, Words, contractWords, fitnessTone, moodOf, moodTone, trendWords, weeksWords } from '../../shared/player-condition';
import { positionName } from '../../shared/player-words';

type Filter = 'ALL' | PositionGroup;
type Sort = 'overall' | 'potential' | 'position' | 'lineup' | 'fitness' | 'contract' | 'level' | 'value' | 'rarity';
type RarityFilter = 'all' | 'rare' | 'epic' | 'legendary';

/** The dressing room: everybody has his peg with his shirt on it, and a press opens his locker. */
@Component({
  selector: 'app-squad',
  imports: [DecimalPipe, FormsModule, KIT, KIT_FORMS, RoomComponent, SheetComponent, StrokeComponent, TallyComponent, MoneyComponent, RateComponent, EmptyComponent, CareComponent, IconComponent, MiniKitComponent, PlayerDetailComponent, PlayerPortraitComponent, RarityGemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './squad.page.html',
  styleUrl: './squad.page.scss',
})
export class SquadPage {
  protected readonly gs = inject(GameStateService);
  protected readonly i18n = inject(I18nService);
  private readonly injector = inject(Injector);
  private readonly board = viewChild('board', { read: ElementRef<HTMLElement> });
  protected readonly playerName = playerName;
  protected readonly positionName = positionName;
  protected readonly moods = MOOD_NAMES;
  protected readonly moodOf = moodOf;
  protected readonly moodTone = moodTone;
  protected readonly fitnessTone = fitnessTone;
  protected readonly trendWords = trendWords;
  protected readonly contractWords = contractWords;
  protected readonly weeksWords = weeksWords;
  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
  protected say(words: Words): string { return this.i18n.pick(words[0], words[1]); }

  protected readonly filter = signal<Filter>('ALL');
  protected readonly sort = signal<Sort>('overall');
  protected readonly search = signal('');
  protected readonly selectedId = signal(this.requestedPlayer());

  private requestedPlayer(): string | null {
    const id = inject(ActivatedRoute).snapshot.queryParamMap.get('player');
    return id && this.gs.squad().some((player) => player.id === id) ? id : null;
  }

  protected readonly filters: { key: Filter; de: string; en: string }[] = [
    { key: 'ALL', de: 'Alle', en: 'All' },
    { key: 'GK', de: 'Tor', en: 'Keepers' },
    { key: 'DEF', de: 'Abwehr', en: 'Defence' },
    { key: 'MID', de: 'Mitte', en: 'Midfield' },
    { key: 'ATT', de: 'Angriff', en: 'Attack' },
  ];
  protected readonly sorts: { key: Sort; de: string; en: string }[] = [
    { key: 'overall', de: 'Nach Stärke', en: 'By rating' },
    { key: 'lineup', de: 'Startelf zuerst', en: 'Line-up first' },
    { key: 'position', de: 'Nach Position', en: 'By position' },
    { key: 'fitness', de: 'Müde zuerst', en: 'Tired first' },
    { key: 'contract', de: 'Kurze Verträge', en: 'Short contracts' },
    { key: 'potential', de: 'Nach Potenzial', en: 'By potential' },
    { key: 'level', de: 'Nach Level', en: 'By level' },
    { key: 'value', de: 'Nach Marktwert', en: 'By value' },
    { key: 'rarity', de: 'Nach Seltenheit', en: 'By rarity' },
  ];
  protected readonly rarityFilter = signal<RarityFilter>('all');
  protected readonly rarityFilters: { key: RarityFilter; de: string; en: string }[] = [
    { key: 'all', de: 'Alle Seltenheiten', en: 'All rarities' },
    { key: 'rare', de: 'Selten und besser', en: 'Rare and better' },
    { key: 'epic', de: 'Episch und besser', en: 'Epic and better' },
    { key: 'legendary', de: 'Legendär und besser', en: 'Legendary and better' },
  ];
  protected readonly comparing = signal(false);
  protected readonly compareIds = signal<string[]>([]);
  protected readonly compared = computed(() => this.compareIds().map(id => this.gs.squad().find(player => player.id === id)).filter((player): player is Player => !!player));
  protected readonly pair = computed(() => { const both = this.compared(); return both.length === 2 ? both : null; });
  protected readonly compareRows = computed(() => {
    const [a, b] = this.compared();
    if (!a || !b) return [];
    const scorer = Math.max(1, a.seasonStats.goals, b.seasonStats.goals);
    return [
      { key: 'overall', label: this.text('Stärke', 'Overall'), a: a.overall, b: b.overall, max: 99 },
      { key: 'potential', label: this.text('Potenzial', 'Potential'), a: a.potential, b: b.potential, max: 99 },
      ...ATTRIBUTE_KEYS.map(key => ({ key, label: attributeName(key, this.i18n.locale()), a: a.attributes[key], b: b.attributes[key], max: 99 })),
      { key: 'goals', label: this.text('Saisontore', 'Season goals'), a: a.seasonStats.goals, b: b.seasonStats.goals, max: scorer },
    ];
  });
  protected readonly wageBill = computed(() => this.gs.squad().reduce((sum, player) => sum + player.salary, 0));

  protected readonly counts = computed<Record<Filter, number>>(() => {
    const squad = this.gs.squad();
    return {
      ALL: squad.length,
      GK: squad.filter((p) => p.positionGroup === 'GK').length,
      DEF: squad.filter((p) => p.positionGroup === 'DEF').length,
      MID: squad.filter((p) => p.positionGroup === 'MID').length,
      ATT: squad.filter((p) => p.positionGroup === 'ATT').length,
    };
  });

  protected readonly players = computed<Player[]>(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    const minimum = this.rarityFilter();
    let list = this.gs.squad().filter((p) => (f === 'ALL' || p.positionGroup === f) && (minimum === 'all' || atLeast(dnaOf(p).rarity, minimum)));
    if (q) {
      list = list.filter((p) =>
        `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) || p.position.toLowerCase().includes(q),
      );
    }
    const s = this.sort();
    const order: Record<PositionGroup, number> = { GK: 0, DEF: 1, MID: 2, ATT: 3 };
    return [...list].sort((a, b) => {
      switch (s) {
        case 'lineup':
          return Number(this.eleven().has(b.id)) - Number(this.eleven().has(a.id)) || order[a.positionGroup] - order[b.positionGroup] || b.overall - a.overall;
        case 'fitness':
          return a.fitness - b.fitness;
        case 'contract':
          return a.contractWeeks - b.contractWeeks;
        case 'level':
          return b.level - a.level || b.overall - a.overall;
        case 'value':
          return b.marketValue - a.marketValue;
        case 'potential':
          return b.potential - a.potential || b.overall - a.overall;
        case 'rarity':
          return rarityRank(dnaOf(b).rarity) - rarityRank(dnaOf(a).rarity) || b.overall - a.overall;
        case 'position':
          return order[a.positionGroup] - order[b.positionGroup] || b.overall - a.overall;
        default:
          return b.overall - a.overall;
      }
    });
  });

  /** Who hangs in front. */
  protected readonly eleven = computed(() => new Set(this.gs.playerTeam()?.formation.slots.map((slot) => slot.playerId)));

  protected shirt(p: Player): KitDesign | null {
    const kits = this.gs.playerTeam()?.visuals?.kits;
    return (p.positionGroup === 'GK' ? kits?.goalkeeper : kits?.home) ?? null;
  }

  protected readonly squadRating = computed(() => {
    const top = [...this.gs.squad()].sort((a, b) => b.overall - a.overall).slice(0, 11);
    return top.length ? Math.round(top.reduce((s, p) => s + p.overall, 0) / top.length) : 0;
  });

  protected readonly totalSkillPoints = computed(() =>
    this.gs.squad().reduce((s, p) => s + p.skillPoints, 0),
  );

  /** Traffic light of the weekly training load, for the load dot in the list. */
  protected zone(p: Player): LoadZone {
    return loadZone(acuteChronicRatio(p));
  }

  protected signatureCount(p: Player): number {
    return dnaOf(p).signatures?.length ?? 0;
  }

  protected rarityOf(p: Player): Rarity {
    return dnaOf(p).rarity;
  }

  protected signed(form: number): string {
    const value = Math.round(form);
    return value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0';
  }

  protected trendSign(p: Player): 'up' | 'down' | 'minus' {
    const trend = formTrend(p);
    return trend === 'flat' ? 'minus' : trend;
  }

  protected showAll(): void {
    this.search.set('');
    this.filter.set('ALL');
    this.rarityFilter.set('all');
  }

  protected select(id: string): void {
    if (!this.comparing()) { this.selectedId.set(id); return; }
    // Comparison keeps the two most recent picks; clicking a picked player removes it.
    this.compareIds.update(ids => ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id].slice(-2));
    // The board hangs above the list; whoever picked the second man further down wants to see it.
    if (this.pair()) afterNextRender(() => this.board()?.nativeElement.scrollIntoView({ block: 'start' }), { injector: this.injector });
  }

  protected toggleCompare(): void {
    this.comparing.update(value => !value);
    this.compareIds.set([]);
  }

  protected averageRating(player: Player): string {
    const { appearances, ratingSum } = player.seasonStats;
    return appearances ? (ratingSum / appearances).toLocaleString(this.i18n.locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '–';
  }
}
