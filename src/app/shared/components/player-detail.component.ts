import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, input, output, signal } from '@angular/core';
import { returnMinutes } from '../../core/injury-engine';
import { canTrainAnticipation } from '../../core/rpg/centre-back-development';
import { formTrend } from '../../core/rpg/form';
import { personalGoalLabel, personalGoalProgress } from '../../core/rpg/personal-goal';
import { dnaOf } from '../../core/rpg/player-dna';
import { chronicleLine } from '../../core/rpg/story';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { RpgService } from '../../core/services/rpg.service';
import { BIO_PERSONALITY } from '../../data/story';
import { AttributeKey } from '../../models/enums';
import { DevelopmentPlan, Player } from '../../models/player.model';
import { Team } from '../../models/team.model';
import { KIT } from '../kit/kit';
import { StrokeComponent, TallyComponent } from '../kit/progress';
import { RoomComponent } from '../kit/room';
import { KitDialog } from '../kit/sheet';
import { MoneyComponent } from '../kit/small';
import { ModalDirective } from '../modal.directive';
import { ARCHETYPE_NAMES, MOOD_NAMES, PLAN_NAMES, Words, contractWords, fitnessTone, moodOf, moodTone, trendWords } from '../player-condition';
import { countryName, footName, positionName } from '../player-words';
import { IconComponent } from './icon.component';
import { PlayerPaperDollComponent } from './player-paper-doll.component';
import { PlayerPortraitComponent } from './player-portrait.component';
import { AnticipationGoalComponent } from './player-sheet/anticipation-goal.component';
import { changeOwn } from './player-sheet/file-tools';
import { GoalWallComponent } from './player-sheet/goal-wall.component';
import { MedicalCardComponent } from './player-sheet/medical-card.component';
import { PersonCardComponent } from './player-sheet/person-card.component';
import { PitchCardComponent } from './player-sheet/pitch-card.component';
import { TalentTreeComponent } from './player-sheet/talent-tree.component';
import { TrainingPanelComponent } from './player-sheet/training-panel.component';
import { TraitsCardComponent } from './player-sheet/traits-card.component';
import { RarityGemComponent } from './rarity-gem.component';

export type SheetTab = 'overview' | 'person' | 'pitch' | 'talents' | 'training';

/** The file of a player: his open locker with his photo, his index cards and what hangs on the doors. */
@Component({
  selector: 'app-player-detail',
  imports: [KIT, KitDialog, ModalDirective, RoomComponent, DecimalPipe, IconComponent, StrokeComponent, TallyComponent, MoneyComponent, RarityGemComponent, PlayerPortraitComponent, PlayerPaperDollComponent,
    PersonCardComponent, PitchCardComponent, TalentTreeComponent, TraitsCardComponent, TrainingPanelComponent, AnticipationGoalComponent, MedicalCardComponent, GoalWallComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './player-detail.component.html',
  styleUrl: './player-detail.component.scss',
})
export class PlayerDetailComponent {
  private readonly gs = inject(GameStateService);
  private readonly rpg = inject(RpgService);
  protected readonly i18n = inject(I18nService);
  private readonly base = inject(DOCUMENT).baseURI;

  readonly playerId = input<string>('');
  /** A player who is not in the managed squad (market, free agents, Legends cards): the file is then read only. */
  readonly external = input<Player | null>(null);
  readonly externalTeam = input<Team>();
  readonly close = output<void>();

  protected readonly tab = signal<SheetTab>('overview');
  /** First the man, then what he can do, then how he grows. */
  protected readonly tabs: { key: SheetTab; de: string; en: string }[] = [
    { key: 'overview', de: 'Übersicht', en: 'Overview' },
    { key: 'person', de: 'Mensch', en: 'Person' },
    { key: 'pitch', de: 'Auf dem Platz', en: 'On the pitch' },
    { key: 'talents', de: 'Talente', en: 'Talents' },
    { key: 'training', de: 'Training', en: 'Training' },
  ];
  protected readonly visibleTabs = computed(() => (this.editable() ? this.tabs : this.tabs.filter((entry) => entry.key !== 'training')));
  protected readonly pictures = { '--token': this.picture('token-back'), '--token-club': this.picture('token-club') };
  private picture(name: string): string { return `url("${new URL(`assets/menu/rooms/${name}.webp`, this.base).href}")`; }

  protected readonly archetypes = ARCHETYPE_NAMES;
  protected readonly planNames = PLAN_NAMES;
  protected readonly moods = MOOD_NAMES;
  protected readonly moodOf = moodOf;
  protected readonly moodTone = moodTone;
  protected readonly fitnessTone = fitnessTone;
  protected readonly trendWords = trendWords;
  protected readonly contractWords = contractWords;
  protected readonly developmentPlans: DevelopmentPlan[] = ['balanced', 'technical', 'physical', 'position'];
  protected readonly goalLabel = personalGoalLabel;
  protected readonly goalProgress = (...goal: Parameters<typeof personalGoalProgress>) => personalGoalProgress(...goal).replaceAll(' ', '\u00a0');
  protected readonly canTrainAnticipation = canTrainAnticipation;

  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
  protected say(words: Words): string { return this.i18n.pick(words[0], words[1]); }
  protected signed(value: number): string { return (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(Math.round(value * 10) / 10); }
  protected trendSign(player: Player): 'up' | 'down' | '' { return ({ up: 'up', flat: '', down: 'down' } as const)[formTrend(player)]; }

  /** Where the cards lie under the photo, the chosen one comes up to the top edge. */
  protected openTab(key: SheetTab, index: HTMLElement): void {
    this.tab.set(key);
    if (typeof matchMedia === 'function' && matchMedia('(max-width: 620px)').matches) requestAnimationFrame(() => index.scrollIntoView({ block: 'start' }));
  }

  /** Arrow keys move between tabs, Home/End jump to the ends. */
  protected moveTab(event: KeyboardEvent, from: SheetTab): void {
    const keys = this.visibleTabs().map((entry) => entry.key), index = keys.indexOf(from);
    const next = event.key === 'ArrowRight' ? (index + 1) % keys.length : event.key === 'ArrowLeft' ? (index + keys.length - 1) % keys.length : event.key === 'Home' ? 0 : event.key === 'End' ? keys.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    this.tab.set(keys[next]);
    queueMicrotask(() => document.getElementById('sheet-tab-' + keys[next])?.focus());
  }

  protected readonly player = computed(() => {
    const external = this.external();
    if (external) return external;
    const id = this.playerId(), own = this.gs.squad().find((p) => p.id === id);
    if (own) return own;
    const game = this.gs.game();
    return game?.teams.flatMap((team) => team.players).find((p) => p.id === id) ?? game?.transfers.freeAgents.find((p) => p.id === id) ?? null;
  });
  /** Only players of the managed squad can be changed from the file. */
  protected readonly editable = computed(() => !this.external() && this.gs.squad().some((p) => p.id === this.playerId()));
  protected readonly sheetTeam = computed(() => {
    const id = this.player()?.id;
    return this.externalTeam() ?? (id ? this.gs.game()?.teams.find((team) => team.players.some((p) => p.id === id)) : undefined);
  });
  protected readonly currentKit = computed(() => {
    const kits = this.sheetTeam()?.visuals.kits;
    return (this.player()?.positionGroup === 'GK' ? kits?.goalkeeper : kits?.home) ?? null;
  });

  /** "Mittelstürmer, 24 Jahre, rechter Fuß, Deutschland" */
  protected facts(player: Player): string {
    const locale = this.i18n.locale();
    return [positionName(player.position, locale), this.text(`${player.age} Jahre`, `aged ${player.age}`), footName(player.foot, locale), countryName(player.nationality, locale)].join(', ');
  }
  protected nickname(player: Player): string | null {
    const nick = dnaOf(player).nickname;
    return nick ? this.i18n.pick(nick[0], nick[1]) : null;
  }
  protected personality(player: Player): string {
    const line = BIO_PERSONALITY[player.personality];
    return line ? this.i18n.pick(line[0], line[1]) : '';
  }
  protected stamp(player: Player): string {
    return player.injuryWeeks > 0 ? this.text('Verletzt', 'Injured') : player.form >= 3 ? this.text('Top in Form', 'In top form') : player.form <= -3 ? this.text('Außer Form', 'Off form') : '';
  }
  /** The last thing anybody remembers about him. */
  protected latest(player: Player): string {
    const entry = dnaOf(player).chronicle?.at(-1);
    return entry ? chronicleLine(entry, this.i18n.locale()) : '';
  }
  protected season(player: Player): { name: string; value: string }[] {
    const stats = player.seasonStats, mark = stats.appearances ? (stats.ratingSum / stats.appearances).toFixed(1) : '-';
    return [
      [this.text('Spiele', 'Apps'), stats.appearances], [this.text('Tore', 'Goals'), stats.goals], [this.text('Vorlagen', 'Assists'), stats.assists],
      [this.text('Zu null', 'Clean sheets'), stats.cleanSheets], [this.text('Gelb', 'Yellow'), stats.yellowCards], [this.text('Rot', 'Red'), stats.redCards],
      [this.text('Note', 'Rating'), this.i18n.locale() === 'de' ? mark.replace('.', ',') : mark], [this.text('Bester Mann', 'Best man'), stats.motmAwards],
    ].map(([name, value]) => ({ name: String(name), value: String(value) }));
  }
  protected xpPercent(player: Player): number { return Math.min(100, Math.round((player.xp / player.xpToNext) * 100)); }
  protected recommendedMinutes(player: Player): number | null {
    const league = this.gs.game()?.league;
    return league && !this.external() ? returnMinutes(player, league.season, league.currentWeek) : null;
  }

  protected upgrade(attribute: AttributeKey): void { this.change((player) => this.rpg.upgradeAttribute(player, attribute)); }
  protected unlockTalent(id: string): void { this.change((player) => this.rpg.unlockTalent(player, id)); }
  protected setDevelopmentPlan(plan: DevelopmentPlan): void { this.change((player) => { player.developmentPlan = plan; }); }
  private change(change: (player: Player) => void): void { if (this.editable()) changeOwn(this.gs, this.playerId(), change); }
}
