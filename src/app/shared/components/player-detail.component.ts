import { attributeName } from '../attribute-name';
import { AppearancePickerComponent } from './appearance-picker.component';
import { PlayerLookSummaryComponent } from './player-look-summary.component';
import { resolvePlayerLook } from '../../core/player-appearance';
import { ATTRIBUTE_USE, conditionText } from '../../data/cond-labels';
import { AttributeSources, attributeSources, matchRoleRating } from '../../core/rpg/stat-block';
import { TalentTreeComponent } from './player-sheet/talent-tree.component';
import { TrainingPanelComponent } from './player-sheet/training-panel.component';
import { PATH_NAMES, PATH_TEXT } from '../../data/evolutions';
import { RARITY_DEFS } from '../../data/rarity';
import { evolveSignature, signatureQuest, signatureTitle } from '../../core/rpg/evolution';
import { getQuirk } from '../../data/quirks';
import { REVEAL_EVERY, careerTotal, quirkQuest, tameState } from '../../core/rpg/quirks';
import { buildBio, chronicleLine } from '../../core/rpg/story';
import { getSignature } from '../../data/signatures';
import { dnaOf } from '../../core/rpg/player-dna';
import { I18nService } from '../../core/services/i18n.service';
import { Player } from '../../models/player.model';
import { Team } from '../../models/team.model';
import { RarityGemComponent } from './rarity-gem.component';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { ModalDirective } from '../modal.directive';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { GameStateService } from '../../core/services/game-state.service';
import { RpgService } from '../../core/services/rpg.service';
import { AttributeKey, ATTRIBUTE_KEYS } from '../../models/enums';
import { attributeUpgradeCost } from '../../core/progression';
import { previewAttributeGrowth } from '../../core/rpg/attribute-growth';
import { RadarChartComponent } from './radar-chart.component';
import { ratingColor, moraleIcon, formatCoins } from '../rating-color';
import { formSymbol } from '../../core/rpg/form';
import { TRAITS, getTrait } from '../../data/traits';
import { CentreBackPath, DevelopmentPlan, RehabPlan, Trait } from '../../models/player.model';
import { TalentNode } from '../../data/talents';
import { PlayerPortraitComponent } from './player-portrait.component';
import { PlayerPaperDollComponent } from './player-paper-doll.component';
import { rehabForecast, returnMinutes } from '../../core/injury-engine';
import { MedicalService } from '../../core/services/medical.service';
import { MetaService } from '../../core/services/meta.service';
import { cosmeticById, isCosmeticUnlocked } from '../../core/meta/legend-path';
import { BOOT_LOOKS, BOOT_TYPES, BootType, bootDef, setBoot, setLook } from '../../core/rpg/equipment';
import { respecCost, respecState, respecTalents } from '../../core/career/respec';
import { SOCIAL_LABEL, socialRole } from '../../core/rpg/social';
import { activeSupplier } from '../../core/career/supplier';
import { ANTICIPATION_TARGET, CENTRE_BACK_PATHS, anticipationUnlocked, canTrainAnticipation, chooseCentreBackPath, isCentreBackPosition } from '../../core/rpg/centre-back-development';
import { getRole } from '../../data/roles';
import { personalGoalLabel, personalGoalProgress } from '../../core/rpg/personal-goal';

export type SheetTab = 'overview' | 'talents' | 'signature' | 'quirks' | 'story' | 'training';

@Component({
  selector: 'app-player-detail',
  imports: [AppearancePickerComponent, PlayerLookSummaryComponent, RadarChartComponent, DecimalPipe, PlayerPortraitComponent, PlayerPaperDollComponent, ModalDirective, RarityGemComponent, TalentTreeComponent, TrainingPanelComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './player-detail.component.html',
  styleUrl: './player-detail.component.scss',
})
export class PlayerDetailComponent {
  protected readonly gs = inject(GameStateService);
  private readonly rpg = inject(RpgService);
  private readonly medical = inject(MedicalService);
  private readonly meta = inject(MetaService);
  private readonly wornMeta = this.meta.state;

  readonly playerId = input<string>('');
  /** A player who is not in the managed squad (market, free agents, Legends cards): the sheet is then read only. */
  readonly external = input<Player | null>(null);
  readonly externalTeam = input<Team>();
  readonly close = output<void>();

  protected readonly tab = signal<SheetTab>('overview');
  protected readonly tabs: { key: SheetTab; de: string; en: string }[] = [
    { key: 'overview', de: 'Überblick', en: 'Overview' },
    { key: 'talents', de: 'Talente', en: 'Talents' },
    { key: 'signature', de: 'Signatur', en: 'Signature' },
    { key: 'quirks', de: 'Eigenheiten', en: 'Quirks' },
    { key: 'story', de: 'Geschichte', en: 'Story' },
    { key: 'training', de: 'Training', en: 'Training' },
  ];

  /** On phones the tabs sit at the bottom of the sheet, so the chosen panel is scrolled into view once it is rendered. */
  protected openTab(key: SheetTab, bar: HTMLElement): void {
    this.tab.set(key);
    if (matchMedia('(max-width: 620px)').matches) requestAnimationFrame(() => bar.scrollIntoView({ block: 'start' }));
  }

  /** Arrow keys move between tabs, Home/End jump to the ends. */
  protected moveTab(event: KeyboardEvent, from: SheetTab): void {
    const keys = this.visibleTabs().map((entry) => entry.key);
    const index = keys.indexOf(from);
    const next = event.key === 'ArrowRight' ? (index + 1) % keys.length
      : event.key === 'ArrowLeft' ? (index + keys.length - 1) % keys.length
        : event.key === 'Home' ? 0 : event.key === 'End' ? keys.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    this.tab.set(keys[next]);
    queueMicrotask(() => document.getElementById('sheet-tab-' + keys[next])?.focus());
  }

  protected readonly attrKeys = ATTRIBUTE_KEYS;
  protected attributeName(key: string): string { return attributeName(key, this.i18n.locale()); }
  protected readonly ratingColor = ratingColor;
  protected readonly moraleIcon = moraleIcon;
  protected readonly formSymbol = formSymbol;
  protected readonly developmentPlans: DevelopmentPlan[] = ['balanced', 'technical', 'physical', 'position'];
  protected readonly centreBackPaths = CENTRE_BACK_PATHS;
  protected readonly anticipationTarget = ANTICIPATION_TARGET;
  protected readonly anticipationUnlocked = anticipationUnlocked;
  protected readonly personalGoalLabel = personalGoalLabel;
  protected readonly personalGoalProgress = personalGoalProgress;
  protected readonly canTrainAnticipation = canTrainAnticipation;

  protected readonly i18n = inject(I18nService);

  protected anticipationRoleFit(player: Player, path: CentreBackPath): number {
    const position = this.gs.playerTeam()?.formation.slots.find((slot) => slot.playerId === player.id)?.position;
    return Math.round(matchRoleRating(player, getRole(path), position && isCentreBackPosition(position) ? position : 'CB'));
  }

  protected chooseAnticipation(path: CentreBackPath): void {
    const id = this.playerId();
    if (!this.editable()) return;
    this.gs.mutate((draft) => {
      const club = draft.teams.find((team) => team.id === draft.clubId);
      const player = club?.players.find((candidate) => candidate.id === id);
      if (player) chooseCentreBackPath(player, path);
    });
  }

  /** Frame colour class of the sheet: Common stays plain. */
  protected frameRarity(player: Player): string {
    return dnaOf(player).rarity;
  }

  /** The signatures of a player as cards: name, what it does, when it wakes up and how strong it is. */
  protected signatureCards(player: Player) {
    return (dnaOf(player).signatures ?? []).map((signature) => {
      const definition = getSignature(signature.id);
      const trigger = definition?.trigger;
      const when = !trigger ? '' : trigger.kind === 'condition'
        ? this.i18n.pick('Situationsabhängig', 'While the situation lasts')
        : this.i18n.pick(`Löst aus: ${signatureEvent(trigger.event, 'de')} · ${trigger.seconds} s · Abklingzeit ${trigger.cooldown} s`, `Wakes on: ${signatureEvent(trigger.event, 'en')} · ${trigger.seconds} s · cooldown ${trigger.cooldown} s`);
      const quest = signatureQuest(player, signature);
      const names = PATH_NAMES[player.archetype];
      return {
        id: signature.id,
        name: signatureTitle(signature, player.archetype, this.i18n.locale() === 'de' ? 'de' : 'en'),
        text: definition ? this.i18n.pick(definition.text[0], definition.text[1]) : '',
        when,
        power: Math.round(signature.power * 100),
        level: signature.level,
        passive: trigger?.kind === 'condition',
        pathText: signature.path ? this.i18n.pick(PATH_TEXT[signature.path][0], PATH_TEXT[signature.path][1]) : '',
        quest: {
          max: !quest.stage,
          points: quest.points,
          target: quest.target,
          percent: quest.target ? Math.min(100, Math.round((quest.points / quest.target) * 100)) : 100,
          level: quest.stage?.playerLevel ?? 0,
          levelOk: quest.levelOk,
          rarityOk: quest.rarityOk,
          rarityNeeded: quest.stage ? this.i18n.pick(RARITY_DEFS[quest.stage.minRarity].label[0], RARITY_DEFS[quest.stage.minRarity].label[1]) : '',
          ready: quest.ready,
          choosePath: quest.stage?.to === 2,
        },
        paths: [
          { key: 'a' as const, name: this.i18n.pick(names.a[0], names.a[1]), text: this.i18n.pick(PATH_TEXT.a[0], PATH_TEXT.a[1]) },
          { key: 'b' as const, name: this.i18n.pick(names.b[0], names.b[1]), text: this.i18n.pick(PATH_TEXT.b[0], PATH_TEXT.b[1]) },
        ],
      };
    });
  }

  /** Quirks as cards; hidden ones show only a "???" until they are discovered. */
  protected quirkCards(player: Player) {
    const quirks = dnaOf(player).quirks ?? [];
    const revealed = quirks.filter((quirk) => quirk.revealed).length;
    const untilNext = Math.max(1, REVEAL_EVERY * (revealed + 1) - careerTotal(player, 'appearances'));
    return quirks.map((quirk) => {
      const definition = quirk.revealed ? getQuirk(quirk.id) : undefined;
      return {
        revealed: quirk.revealed,
        name: definition ? this.i18n.pick(definition.name[0], definition.name[1]) : '???',
        plus: definition ? this.i18n.pick(definition.plus[0], definition.plus[1]) : '',
        minus: definition ? this.i18n.pick(definition.minus[0], definition.minus[1]) : '',
        hint: quirk.revealed ? '' : this.i18n.pick(`Wird nach etwa ${untilNext} Einsätzen entdeckt`, `Discovered in about ${untilNext} appearances`),
        tamed: !!quirk.tamed,
        // The drawback can be trained away through mastery in one attribute; the quirk may also grow into a better one.
        tame: quirk.revealed && !quirk.tamed ? ((state) => (state.open ? { label: this.attributeName(state.attribute), mastery: Math.min(state.mastery, state.target), target: state.target, percent: Math.round(Math.min(state.mastery, state.target) / state.target * 100) } : null))(tameState(player, quirk)) : null,
        quest: ((quest) => (quest && definition?.evolve ? { target: quest.target, progress: quest.progress, percent: quest.percent, to: this.i18n.pick(getQuirk(quest.to)?.name[0] ?? quest.to, getQuirk(quest.to)?.name[1] ?? quest.to) } : null))(quirkQuest(player, quirk)),
      };
    });
  }

  protected bio(player: Player): string {
    const game = this.gs.game();
    return game ? buildBio(player, game, this.i18n.locale() === 'de' ? 'de' : 'en') : '';
  }

  /** The chronicle, newest first, as readable lines with the season and week. */
  protected chronicle(player: Player) {
    const language = this.i18n.locale() === 'de' ? 'de' : 'en';
    return [...(dnaOf(player).chronicle ?? [])].reverse().map((entry) => ({
      when: `S${entry.season} · ${this.i18n.pick('Woche', 'Week')} ${entry.week}`,
      text: chronicleLine(entry, language),
    }));
  }

  /** The breakdown of an attribute is asked for several times per frame by the template: it is kept per player and state. */
  private readonly sourceMemo = new WeakMap<Player, { stamp: string; byKey: Map<AttributeKey, AttributeSources> }>();

  protected sources(player: Player, key: AttributeKey): AttributeSources {
    const stamp = `${player.overall}|${player.level}|${player.form}|${player.morale}|${player.fitness}|${player.traitIds.length}|${JSON.stringify(player.talentRanks)}|${player.equipment?.boot ?? ''}|${player.equipment?.tier ?? ''}`;
    let entry = this.sourceMemo.get(player);
    if (!entry || entry.stamp !== stamp) this.sourceMemo.set(player, (entry = { stamp, byKey: new Map() }));
    let sources = entry.byKey.get(key);
    if (!sources) entry.byKey.set(key, (sources = attributeSources(player, key, player.position)));
    return sources;
  }

  /** Stacked bar of an attribute: base, talents, traits, training, quirks and form/morale. */
  protected segments(player: Player, key: AttributeKey): { cls: string; pct: number; color: string }[] {
    const source = this.sources(player, key);
    const pct = (value: number) => Math.max(0, Math.min(100, (value / 99) * 100));
    const base = source.base + Math.min(0, source.state);
    return [
      { cls: 'base', pct: pct(base), color: ratingColor(source.total) },
      { cls: 'talent', pct: pct(source.talents), color: '#a66bff' },
      { cls: 'trait', pct: pct(source.traits), color: '#ffc83d' },
      { cls: 'training', pct: pct(source.training), color: '#38b6ff' },
      { cls: 'quirk', pct: pct(source.quirks), color: '#ff5fd2' },
      { cls: 'state', pct: pct(Math.max(0, source.state)), color: '#4be39a' },
    ].filter((segment) => segment.pct > 0);
  }

  protected sourceTitle(player: Player, key: AttributeKey): string {
    const s = this.sources(player, key);
    const sign = (value: number) => (value >= 0 ? '+' : '') + Math.round(value * 10) / 10;
    const parts = [`${this.i18n.pick('Basis', 'Base')} ${s.base}`];
    if (s.talents) parts.push(`${this.i18n.pick('Talente', 'Talents')} ${sign(s.talents)}`);
    if (s.traits) parts.push(`Traits ${sign(s.traits)}`);
    if (s.training) parts.push(`${this.i18n.pick('Training', 'Training')} ${sign(s.training)}`);
    if (s.quirks) parts.push(`${this.i18n.pick('Eigenheiten', 'Quirks')} ${sign(s.quirks)}`);
    if (Math.abs(s.state) >= 0.05) parts.push(`${this.i18n.pick('Form/Moral/Position', 'Form/morale/position')} ${sign(s.state)}`);
    return `${parts.join(' · ')} = ${Math.round(s.total * 10) / 10}`;
  }

  protected attributeUse(key: AttributeKey): string {
    const pair = ATTRIBUTE_USE[key];
    return pair ? this.i18n.pick(pair[0], pair[1]) : '';
  }

  /** All situational effects on the attributes, with the situation they need. */
  protected situational(player: Player) {
    const language = this.i18n.locale() === 'de' ? 'de' : 'en';
    return ATTRIBUTE_KEYS.flatMap((key) => this.sources(player, key).conditional.map((effect) => ({
      attribute: this.attributeName(key),
      name: this.i18n.pick(effect.label[0], effect.label[1]),
      value: effect.op === 'add' ? (effect.value >= 0 ? '+' : '') + Math.round(effect.value * 10) / 10 : '×' + Math.round(effect.value * 100) / 100,
      when: conditionText(effect.when, effect.unless, language) || this.i18n.pick('immer', 'always'),
    })));
  }

  protected nickname(player: Player): string | null {
    const nick = dnaOf(player).nickname;
    return nick ? this.i18n.pick(nick[0], nick[1]) : null;
  }

  protected readonly player = computed(() => {
    const external = this.external();
    if (external) return external;
    const id = this.playerId();
    const own = this.gs.squad().find((p) => p.id === id);
    if (own) return own;
    const game = this.gs.game();
    return game?.teams.flatMap((team) => team.players).find((p) => p.id === id) ?? game?.transfers.freeAgents.find((p) => p.id === id) ?? null;
  });
  /** Only players of the managed squad can be changed from the sheet. */
  protected readonly editable = computed(() => !this.external() && this.gs.squad().some((p) => p.id === this.playerId()));
  protected readonly sheetTeam = computed(() => {
    const externalTeam = this.externalTeam();
    if (externalTeam) return externalTeam;
    const id = this.player()?.id;
    return id ? this.gs.game()?.teams.find((team) => team.players.some((p) => p.id === id)) : undefined;
  });
  protected readonly currentKit = computed(() => {
    const kits = this.sheetTeam()?.visuals.kits;
    return (this.player()?.positionGroup === 'GK' ? kits?.goalkeeper : kits?.home) ?? null;
  });
  protected readonly profileLook = computed(() => {
    const player = this.player();
    return player ? resolvePlayerLook(player.visuals, player.appearanceOverride, player.equipment?.look) : null;
  });
  protected readonly visibleTabs = computed(() => (this.editable() ? this.tabs : this.tabs.filter((entry) => entry.key !== 'training')));

  protected readonly xpPercent = computed(() => {
    const p = this.player();
    if (!p) return 0;
    return Math.min(100, Math.round((p.xp / p.xpToNext) * 100));
  });

  protected readonly ownedTraits = computed<Trait[]>(() =>
    (this.player()?.traitIds ?? [])
      .map((id) => getTrait(id))
      .filter((t): t is Trait => !!t),
  );

  protected readonly lockedTraits = computed(() => {
    const p = this.player();
    if (!p) return [];
    return TRAITS.filter((t) => !p.traitIds.includes(t.id));
  });

  protected readonly talents = computed<TalentNode[]>(() => {
    const player = this.player();
    return player ? this.rpg.availableTalents(player) : [];
  });

  protected costFor(attr: AttributeKey): number {
    const p = this.player();
    return p ? attributeUpgradeCost(p.attributes[attr]) : 0;
  }

  protected canUpgrade(attr: AttributeKey): boolean {
    const p = this.player();
    if (!p) return false;
    return p.skillPoints >= this.costFor(attr) && previewAttributeGrowth(p, attr) > 0;
  }

  protected upgrade(attr: AttributeKey): void {
    const id = this.playerId();
    this.gs.mutate((draft) => {
      const club = draft.teams.find((t) => t.id === draft.clubId);
      const target = club?.players.find((p) => p.id === id);
      if (target) this.rpg.upgradeAttribute(target, attr);
    });
  }

  /** Takes the next evolution step of a signature; the branch choice at stage II is final. */
  protected evolve(signatureId: string, path: 'a' | 'b' | null): void {
    const id = this.playerId();
    const before = this.player() ? this.signatureCards(this.player()!).find((card) => card.id === signatureId) : undefined;
    let evolved = false;
    this.gs.mutate((draft) => {
      const target = draft.teams.find((team) => team.id === draft.clubId)?.players.find((candidate) => candidate.id === id);
      if (target) evolved = evolveSignature(target, signatureId, path, { season: draft.league.season, week: draft.league.currentWeek }).ok;
    });
    const player = this.player();
    if (evolved) this.meta.record({ type: 'evolution' });
    const after = player ? this.signatureCards(player).find((card) => card.id === signatureId) : undefined;
    // The ceremony: a before and after of the signature that just grew.
    if (evolved && before && after) {
      this.ceremony.set({ player: `${player!.firstName} ${player!.lastName}`, from: { name: before.name, level: before.level, power: before.power }, to: { name: after.name, level: after.level, power: after.power }, text: after.pathText || after.text });
    }
  }

  /** What the evolution ceremony shows: the signature before and after. */
  protected readonly ceremony = signal<{ player: string; from: { name: string; level: number; power: number }; to: { name: string; level: number; power: number }; text: string } | null>(null);
  protected readonly stageLabels = ['I', 'II', 'III'];

  protected unlockTrait(traitId: string): void {
    const id = this.playerId();
    this.gs.mutate((draft) => {
      const club = draft.teams.find((t) => t.id === draft.clubId);
      const target = club?.players.find((p) => p.id === id);
      if (target) this.rpg.unlockTrait(target, traitId);
    });
  }

  protected canUnlock(traitId: string): boolean {
    const p = this.player();
    const trait = getTrait(traitId);
    if (!p || !trait) return false;
    return p.level >= trait.unlockLevel && p.skillPoints >= 4;
  }

  protected setDevelopmentPlan(plan: DevelopmentPlan): void {
    const id = this.playerId();
    this.gs.mutate((draft) => {
      const player = draft.teams.find((team) => team.id === draft.clubId)?.players.find((candidate) => candidate.id === id);
      if (player) player.developmentPlan = plan;
    });
  }

  protected unlockTalent(talentId: string): void {
    const id = this.playerId();
    this.gs.mutate((draft) => {
      const player = draft.teams.find((team) => team.id === draft.clubId)?.players.find((candidate) => candidate.id === id);
      if (player) this.rpg.unlockTalent(player, talentId);
    });
  }

  /** Boots with a trade-off, the look that does nothing, and the one-time talent reset of the season. */
  protected readonly bootTypes = BOOT_TYPES;
  /** Boot colours with the ones the Legends Path has not opened yet marked as locked. */
  protected readonly bootLooks = computed(() => BOOT_LOOKS.map((look) => {
    const reward = cosmeticById('boots', look.id);
    return { ...look, locked: !!reward && !isCosmeticUnlocked(this.wornMeta(), reward), level: reward?.level ?? 0 };
  }));
  protected readonly boots = computed(() => {
    const player = this.player();
    const game = this.gs.game();
    if (!player || !game) return null;
    const def = bootDef(player.equipment?.boot);
    return { def, look: player.equipment?.look ?? 'classic', supplier: activeSupplier(game) };
  });
  protected readonly respecInfo = computed(() => {
    const player = this.player();
    const game = this.gs.game();
    if (!player || !game) return null;
    return { state: respecState(player, game.league.season), cost: respecCost(game, player) };
  });
  protected readonly social = computed(() => {
    const player = this.player();
    const role = player ? socialRole(player) : null;
    return role ? SOCIAL_LABEL[role] : null;
  });
  protected readonly partner = computed(() => {
    const player = this.player();
    const club = this.gs.playerTeam();
    const link = player ? club?.partners?.[player.id] : undefined;
    const partner = link ? club?.players.find((candidate) => candidate.id === link.partnerId) : undefined;
    return partner && link ? { name: `${partner.firstName} ${partner.lastName}`, strength: Math.round(link.strength * 100) } : null;
  });
  protected readonly sheetMessage = signal('');

  protected chooseBoot(boot: BootType): void {
    const id = this.playerId();
    this.gs.mutate((draft) => {
      const player = draft.teams.find((team) => team.id === draft.clubId)?.players.find((candidate) => candidate.id === id);
      if (player) setBoot(player, boot);
    });
  }

  protected chooseLook(look: string): void {
    const reward = cosmeticById('boots', look);
    if (reward && !isCosmeticUnlocked(this.wornMeta(), reward)) return;
    const id = this.playerId();
    this.gs.mutate((draft) => {
      const player = draft.teams.find((team) => team.id === draft.clubId)?.players.find((candidate) => candidate.id === id);
      if (player) setLook(player, look);
    });
  }

  protected respec(): void {
    const id = this.playerId();
    let text = '';
    this.gs.mutate((draft) => {
      const result = respecTalents(draft, id);
      text = result.ok
        ? this.i18n.pick(`Gespräch geführt: ${result.refunded} Skillpunkte zurück${result.mood === 'grumbles' ? ', er murrt etwas.' : '.'}`, `Talk held: ${result.refunded} skill points back${result.mood === 'grumbles' ? ', he grumbles a little.' : '.'}`)
        : result.error === 'budget' ? this.i18n.pick('Dafür fehlt das Geld.', 'You cannot afford that.')
        : result.error === 'done' ? this.i18n.pick('Dieses Gespräch gab es schon in dieser Saison.', 'That talk already happened this season.')
        : this.i18n.pick('Es gibt nichts zurückzunehmen.', 'There is nothing to take back.');
    });
    this.sheetMessage.set(text);
  }

  protected canUnlockTalent(talent: TalentNode): boolean {
    const player = this.player();
    if (!player) return false;
    return player.level >= talent.unlockLevel && player.skillPoints >= talent.cost && (player.talentRanks[talent.id] ?? 0) < talent.maxRank;
  }

  protected readonly formatCoins = formatCoins;
  protected readonly rehabPlans: readonly RehabPlan[] = ['conservative', 'standard', 'accelerated'];

  protected rehabOptions(injury: NonNullable<Player['medical']['activeInjury']>) {
    const club = this.gs.playerTeam();
    return this.rehabPlans.map((plan) => {
      const forecast = rehabForecast(injury, plan, club?.facilities.medicalCenter ?? 1);
      return { ...forecast, returnFitness: Math.min(100, forecast.returnFitness + Math.max(0, (club?.facilities.medicalCenter ?? 1) - 1) * 3), affordable: (club?.coins ?? 0) >= forecast.cost };
    });
  }

  protected recommendedMinutes(player: Player): number | null {
    const league = this.gs.game()?.league;
    return league ? returnMinutes(player, league.season, league.currentWeek) : null;
  }

  protected rehabLabel(plan: RehabPlan): string {
    return {
      conservative: this.i18n.pick('Schonung', 'Conservative'),
      standard: this.i18n.pick('Standard', 'Standard'),
      accelerated: this.i18n.pick('Schnell-Reha', 'Accelerated'),
    }[plan];
  }

  protected setRehab(plan: RehabPlan): void {
    this.medical.setPlan(this.playerId(), plan);
  }
}

const EVENT_LABELS: Record<string, [string, string]> = {
  ballWon: ['Ballgewinn', 'ball won'],
  ballLost: ['Ballverlust', 'ball lost'],
  passReceived: ['Passannahme', 'pass received'],
  skillWon: ['gewonnenes Dribbling', 'won dribble'],
  shotAgainst: ['Schuss auf das eigene Tor', 'shot at own goal'],
  bigChanceAgainst: ['Großchance des Gegners', 'big chance against'],
};

function signatureEvent(event: string, language: 'de' | 'en'): string {
  const pair = EVENT_LABELS[event];
  return pair ? pair[language === 'de' ? 0 : 1] : event;
}
