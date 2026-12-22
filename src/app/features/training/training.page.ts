import { attributeName } from '../../shared/attribute-name';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ANTICIPATION_DRILL, anticipationUnlocked, centreBackFocus } from '../../core/rpg/centre-back-development';
import {
  PRACTICE_ROUNDS,
  PracticeLane,
  practiceFor,
  practiceGrade,
  practiceMultiplier,
  practiceRounds,
} from '../../core/rpg/optional-training';
import { acuteChronicRatio, loadZone, LoadZone } from '../../core/rpg/training-rules';
import { TrainingTemplate } from '../../core/rpg/weekly-training';
import { playerName } from '../../core/ratings';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import {
  TRAINING_DRILLS,
  TrainingDrill,
  TrainingExecutionResult,
  TrainingPlayerPreview,
  TrainingService,
} from '../../core/services/training.service';
import { PositionGroup } from '../../models/enums';
import {
  TrainingIntensity,
  TrainingScope,
  TrainingPlayerResult,
  TrainingSessionPlan,
  TrainingSessionResult,
} from '../../models/game.model';
import { Player } from '../../models/player.model';
import { PlayerPortraitComponent } from '../../shared/components/player-portrait.component';
import { ModalDirective } from '../../shared/modal.directive';
import { ratingColor } from '../../shared/rating-color';

type TrainingTab = 'programs' | 'schedule' | 'players';
type PlayerFilter = 'ALL' | PositionGroup;

@Component({
  selector: 'app-training',
  imports: [ModalDirective, PlayerPortraitComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './training.page.html',
  styleUrl: './training.page.scss',
})
export class TrainingPage {
  protected attributeName(key: string): string { return attributeName(key, this.i18n.locale()); }

  protected readonly gs = inject(GameStateService);
  private readonly training = inject(TrainingService);
  private readonly i18n = inject(I18nService);
  private readonly requestedPlayerId = inject(ActivatedRoute).snapshot.queryParamMap.get('player');
  protected readonly ratingColor = ratingColor;
  protected readonly drills = TRAINING_DRILLS;
  protected readonly intensities: TrainingIntensity[] = ['light', 'normal', 'intense'];
  protected readonly filters: PlayerFilter[] = ['ALL', 'GK', 'DEF', 'MID', 'ATT'];
  protected readonly weekSlots = [0, 1, 2] as const;
  protected readonly playerName = playerName;

  protected readonly mobileTab = signal<TrainingTab>('schedule');
  protected readonly activeDrillId = signal(TRAINING_DRILLS[0].id);
  protected readonly plans = signal<TrainingSessionPlan[]>([]);
  protected readonly selectedSlot = signal<0 | 1 | 2>(0);
  protected readonly playerFilter = signal<PlayerFilter>('ALL');
  protected readonly feedback = signal('');
  /** Players whose result card has been turned over. */
  protected readonly revealedIds = signal<ReadonlySet<string>>(new Set());
  protected readonly dragging = signal<string | null>(null);
  protected readonly practiceFor = practiceFor;
  protected readonly practiceGrade = practiceGrade;
  protected readonly practiceLanes = [0, 1, 2] as const;
  protected readonly practiceLaneNames = [
    ['Links', 'Left'],
    ['Mitte', 'Centre'],
    ['Rechts', 'Right'],
  ] as const;
  protected readonly practiceCount = PRACTICE_ROUNDS;
  protected readonly practice = signal<{
    plan: TrainingSessionPlan;
    seed: number;
    exercise: NonNullable<ReturnType<typeof practiceFor>>;
    rounds: ReturnType<typeof practiceRounds>;
  } | null>(null);
  protected readonly practiceStep = signal(0);
  protected readonly practiceScore = signal(0);
  protected readonly practiceAnswer = signal<PracticeLane | null>(null);

  protected readonly team = computed(() => this.gs.playerTeam());
  protected readonly trainingGround = computed(() => this.team()?.facilities.trainingGround ?? 1);
  protected readonly selectedPlan = computed(() => this.plans().find((plan) => plan.slot === this.selectedSlot()) ?? null);
  protected readonly activeDrill = computed(() => this.drill(this.activeDrillId()) ?? TRAINING_DRILLS[0]);
  /** Where the trained attribute shows up in a match. */
  protected readonly matchEffect = computed(() => {
    const effects: Record<string, [string, string]> = {
      pace: ['Sprintduelle, Steilpässe erlaufen, Rückwärtslaufen', 'Sprint duels, chasing through balls, tracking back'],
      shooting: ['Abschlussqualität, Distanzschüsse, Elfmeter', 'Finishing, long shots, penalties'],
      passing: ['Passgenauigkeit, Steilpässe, Flanken', 'Pass accuracy, through balls, crosses'],
      dribbling: ['Ballkontrolle, Skill-Moves, enge Räume', 'Ball control, skill moves, tight spaces'],
      defending: ['Tacklings, Stellungsspiel, Abfangen', 'Tackles, positioning, interceptions'],
      physical: ['Zweikämpfe, Kopfbälle, Abschirmen', 'Duels, headers, shielding'],
      stamina: ['Sprintdauer und Leistung in der Schlussphase', 'Sprint duration and late-game sharpness'],
      goalkeeping: ['Paraden, Hechtsprünge, Strafraumbeherrschung', 'Saves, dives, command of the box'],
      recovery: ['Fitness für den nächsten Spieltag', 'Fitness for the next matchday'],
    };
    const [de, en] = effects[this.activeDrill().focus] ?? ['', ''];
    return this.text(de, en);
  });
  protected readonly preview = computed(() => {
    const state = this.gs.game();
    return state ? this.training.preview(state, this.plans()) : { valid: false, errors: ['game-missing'], sessions: [] };
  });
  protected readonly campView = computed(() => {
    const state = this.gs.game();
    return state ? this.training.campEvent(state) : null;
  });
  protected readonly completed = computed(() => this.gs.game()?.trainingWeek.completedSessions ?? []);
  protected readonly anticipationTraining = computed(() => {
    const state = this.gs.game();
    const players = this.gs.squad();
    const player = this.requestedPlayerId ? players.find((candidate) => candidate.id === this.requestedPlayerId)
      : centreBackFocus(players);
    const goal = player?.centreBackDevelopment;
    if (!state || !player || !goal) return null;
    const slot = this.nextOpenSlot();
    const options = ([ANTICIPATION_DRILL, 'recovery'] as const).map((id) => {
      const drill = this.drill(id)!;
      const plan = slot === undefined ? null : this.sessionPlan(slot, drill, [player.id]);
      const preview = plan ? this.training.preview(state, [...this.plans(), plan]) : null;
      const session = preview?.sessions.find((candidate) => candidate.plan.slot === slot);
      return {
        id, drill, plan,
        forecast: session?.players[0],
        error: session?.errors[0] ?? (plan ? undefined : 'slots-exceeded'),
      };
    });
    return { player, goal, options, unlocked: anticipationUnlocked(goal) };
  });
  protected readonly squad = computed(() => {
    const filter = this.playerFilter();
    return [...this.gs.squad()]
      .filter((player) => filter === 'ALL' || player.positionGroup === filter)
      .sort((a, b) => b.overall - a.overall || b.potential - a.potential);
  });
  protected readonly targetGroup = computed<PositionGroup | null>(() => {
    const plan = this.selectedPlan();
    if (!plan || plan.scope !== 'unit' || !plan.targetIds.length) return null;
    return this.playerById(plan.targetIds[0])?.positionGroup ?? null;
  });

  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }

  protected pair(value: readonly [string, string]): string { return this.i18n.pick(value[0], value[1]); }

  protected campBody(): string {
    const view = this.campView();
    return view ? this.pair(view.event.body).replace('{city}', view.city) : '';
  }

  protected canAffordCamp(option: number): boolean {
    const state = this.gs.game();
    return !!state && this.training.canAffordOption(state, option === 1 ? 1 : 0);
  }

  protected chooseCamp(option: number): void {
    let outcome: { ok: boolean; error?: string } = { ok: false };
    this.gs.mutate((draft) => outcome = this.training.resolveCampEvent(draft, option === 1 ? 1 : 0));
    this.feedback.set(outcome.ok ? this.text('Entscheidung getroffen.', 'Decision made.') : this.text('Das kannst du dir gerade nicht leisten.', 'You cannot afford that right now.'));
  }

  /** Traffic light of the current weekly load of a player (nothing planned). */
  protected zoneOf(player: Player): LoadZone {
    return loadZone(acuteChronicRatio(player));
  }

  protected zoneLabel(zone: LoadZone): string {
    return ({ green: this.text('Belastung ok', 'Load fine'), yellow: this.text('Belastung hoch', 'Load high'), red: this.text('Überlastung', 'Overload') })[zone];
  }

  protected firstPlayerPreview(plan: TrainingSessionPlan): TrainingPlayerPreview | undefined {
    return this.sessionPreview(plan)?.players[0];
  }

  /** Short badges for the standout moments of a session result. */
  protected highlights(result: TrainingPlayerResult): string[] {
    const badges: string[] = [];
    if (result.breakthrough) badges.push(this.text('Durchbruch +2', 'Breakthrough +2'));
    if (result.masteryTrait) badges.push(this.text('Trait freigeschaltet', 'Trait unlocked'));
    else if (result.masteryMilestone === 50) badges.push(this.text('Meisterschaft 50: +1 SP', 'Mastery 50: +1 SP'));
    else if (result.masteryMilestone === 25) badges.push(this.text('Meisterschaft 25: +50 XP', 'Mastery 25: +50 XP'));
    if (result.mentored) badges.push(this.text('Mentor', 'Mentored'));
    if (result.inheritedQuirk) badges.push(this.text('Eigenheit gelernt', 'Quirk learned'));
    return badges;
  }

  protected buffText(drill: TrainingDrill): string {
    return drill.buff ? this.pair(drill.buff.label) : '';
  }

  protected drill(id: string): TrainingDrill | undefined {
    return this.training.drill(id);
  }

  protected selectDrill(drill: TrainingDrill): void {
    this.activeDrillId.set(drill.id);
    const selected = this.selectedPlan();
    if (selected) {
      this.updatePlan(selected.slot, (plan) => ({ ...plan, drillId: drill.id, intensity: drill.focus === 'recovery' ? 'light' : plan.intensity }));
    }
  }

  protected applyTemplate(template: TrainingTemplate): void {
    const state = this.gs.game();
    if (!state) return;
    const { advice, plans } = this.training.template(state, template, this.plans());
    if (!plans.length) {
      this.feedback.set(this.text('Kein freier Slot für eine passende Einheit.', 'No open slot for a suitable session.'));
      return;
    }
    this.plans.update((draft) => [...draft, ...plans].sort((a, b) => a.slot - b.slot));
    this.chooseSlot(plans[0].slot);
    const labels = {
      congestion: this.text('Zwei Spiele diese Woche. Die Vorlage schont belastete Spieler.', 'Two fixtures this week. The template protects players with a high workload.'),
      pressing: this.text('Der Gegner presst hoch. Die Vorlage setzt auf Ballkontrolle.', 'The opponent presses high. The template prioritises ball control.'),
      development: this.text('Die Vorlage gibt jungen Spielern Vorrang.', 'The template prioritises young players.'),
      preparation: this.text('Die Vorlage gibt der Startelf Vorrang.', 'The template prioritises the starting eleven.'),
      recovery: this.text('Die Vorlage gibt Spielern mit Erholungsbedarf Vorrang.', 'The template prioritises players who need recovery.'),
    };
    this.feedback.set(labels[advice]);
  }

  protected addSession(): void {
    const slot = this.nextOpenSlot();
    if (slot === undefined) {
      this.feedback.set(this.text('Alle drei Einheiten sind bereits belegt.', 'All three sessions are already occupied.'));
      return;
    }
    this.addPlan(this.sessionPlan(slot, this.activeDrill()), 'players');
  }

  protected addAnticipationTraining(plan: TrainingSessionPlan): void {
    this.activeDrillId.set(plan.drillId);
    this.addPlan(plan, 'schedule');
  }

  private nextOpenSlot(): 0 | 1 | 2 | undefined {
    if (this.plans().length >= this.gs.trainingSlotsRemaining()) return undefined;
    const completedSlots = new Set(this.completed().map((session) => session.plan.slot));
    const plannedSlots = new Set(this.plans().map((plan) => plan.slot));
    return this.weekSlots.find((candidate) => !completedSlots.has(candidate) && !plannedSlots.has(candidate));
  }

  private sessionPlan(slot: 0 | 1 | 2, drill: TrainingDrill, targetIds: string[] = []): TrainingSessionPlan {
    const state = this.gs.game();
    return {
      id: `training-${state?.league.season ?? 1}-${state?.league.currentWeek ?? 1}-${slot}`,
      slot,
      drillId: drill.id,
      scope: 'individual',
      intensity: drill.focus === 'recovery' ? 'light' : 'normal',
      targetIds,
    };
  }

  private addPlan(plan: TrainingSessionPlan, tab: TrainingTab): void {
    this.plans.update((plans) => [...plans, plan].sort((a, b) => a.slot - b.slot));
    this.selectedSlot.set(plan.slot);
    this.mobileTab.set(tab);
    this.feedback.set('');
  }

  /** Drag and drop: a program card dropped on a session slot fills or changes that slot. */
  protected startDrag(event: DragEvent, drill: TrainingDrill): void {
    event.dataTransfer?.setData('text/plain', drill.id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
    this.dragging.set(drill.id);
  }

  protected endDrag(): void {
    this.dragging.set(null);
  }

  protected allowDrop(event: DragEvent): void {
    if (this.dragging()) event.preventDefault();
  }

  protected dropOnSlot(event: DragEvent, slot: 0 | 1 | 2): void {
    event.preventDefault();
    const drillId = event.dataTransfer?.getData('text/plain') || this.dragging();
    this.dragging.set(null);
    const drill = drillId ? this.drill(drillId) : undefined;
    if (!drill || this.completed().some((session) => session.plan.slot === slot)) return;
    this.activeDrillId.set(drill.id);
    if (this.plans().some((plan) => plan.slot === slot)) {
      this.updatePlan(slot, (plan) => ({ ...plan, drillId: drill.id, intensity: drill.focus === 'recovery' ? 'light' : plan.intensity }));
    } else {
      const state = this.gs.game();
      this.plans.update((plans) => [...plans, {
        id: `training-${state?.league.season ?? 1}-${state?.league.currentWeek ?? 1}-${slot}`,
        slot, drillId: drill.id, scope: 'individual' as TrainingScope,
        intensity: (drill.focus === 'recovery' ? 'light' : 'normal') as TrainingIntensity, targetIds: [],
      }].sort((a, b) => a.slot - b.slot));
    }
    this.selectedSlot.set(slot);
    this.mobileTab.set('players');
    this.feedback.set('');
  }

  protected reveal(playerId: string): void {
    this.revealedIds.update((ids) => new Set([...ids, playerId]));
  }

  protected isRevealed(playerId: string): boolean {
    return this.revealedIds().has(playerId);
  }

  protected chooseSlot(slot: 0 | 1 | 2): void {
    this.selectedSlot.set(slot);
    const plan = this.plans().find((candidate) => candidate.slot === slot);
    if (plan) this.activeDrillId.set(plan.drillId);
  }

  protected removePlan(slot: 0 | 1 | 2): void {
    this.plans.update((plans) => plans.filter((plan) => plan.slot !== slot));
    this.feedback.set('');
  }

  protected setScope(scope: TrainingScope): void {
    const plan = this.selectedPlan();
    if (!plan) return;
    this.updatePlan(plan.slot, (current) => ({ ...current, scope, targetIds: scope === 'individual' ? current.targetIds.slice(0, 1) : current.targetIds }));
  }

  protected setIntensity(intensity: TrainingIntensity): void {
    const plan = this.selectedPlan();
    if (plan) this.updatePlan(plan.slot, (current) => ({ ...current, intensity }));
  }

  protected toggleTarget(player: Player): void {
    const plan = this.selectedPlan();
    if (!plan || !this.canTarget(player)) return;
    this.updatePlan(plan.slot, (current) => {
      if (current.scope === 'individual') return { ...current, targetIds: [player.id] };
      const exists = current.targetIds.includes(player.id);
      const targetIds = exists ? current.targetIds.filter((id) => id !== player.id) : [...current.targetIds, player.id].slice(0, 5);
      return { ...current, targetIds };
    });
  }

  protected canTarget(player: Player): boolean {
    const plan = this.selectedPlan();
    if (!plan) return false;
    const drill = this.drill(plan.drillId);
    if (player.injuryWeeks > 0 && drill?.focus !== 'recovery') return false;
    const group = this.targetGroup();
    return plan.scope !== 'unit' || !group || group === player.positionGroup || plan.targetIds.includes(player.id);
  }

  protected isTarget(playerId: string): boolean {
    return this.selectedPlan()?.targetIds.includes(playerId) ?? false;
  }

  protected startPractice(plan: TrainingSessionPlan): void {
    const exercise = practiceFor(plan);
    const session = this.sessionPreview(plan);
    if (!exercise || !session?.valid) return;
    this.practiceStep.set(0);
    this.practiceScore.set(0);
    this.practiceAnswer.set(null);
    this.practice.set({ plan, seed: session.seed, exercise, rounds: practiceRounds(exercise, session.seed, plan.targetIds[0]) });
  }

  protected answerPractice(lane: PracticeLane): void {
    const round = this.practice()?.rounds[this.practiceStep()];
    if (!round || this.practiceAnswer() !== null) return;
    this.practiceAnswer.set(lane);
    if (lane === round.best) this.practiceScore.update((score) => score + 1);
  }

  protected nextPracticeRound(): void {
    if (this.practiceAnswer() === null) return;
    this.practiceStep.update((step) => step + 1);
    this.practiceAnswer.set(null);
  }

  protected closePractice(): void {
    this.practice.set(null);
  }

  protected applyPractice(): void {
    const practice = this.practice();
    if (!practice || this.practiceStep() !== PRACTICE_ROUNDS) return;
    const plan = this.planFor(practice.plan.slot);
    const session = plan ? this.sessionPreview(plan) : undefined;
    if (plan === practice.plan && session?.valid && session.seed === practice.seed) {
      const practiceScore = Math.max(this.practiceScore(), plan.practiceScore ?? 0);
      this.updatePlan(plan.slot, (current) => ({ ...current, practiceScore }));
    }
    this.closePractice();
  }

  protected practiceBonus(plan: TrainingSessionPlan, practiceScore = plan.practiceScore): number {
    return Math.round((practiceMultiplier({ ...plan, practiceScore }) - 1) * 100);
  }

  protected execute(): void {
    const currentPreview = this.preview();
    if (!currentPreview.valid) {
      this.feedback.set(this.errorLabel(currentPreview.errors[0] ?? 'plan-invalid'));
      return;
    }
    let result: TrainingExecutionResult = { ok: false, errors: ['plan-invalid'], sessions: [] };
    this.gs.mutate((draft) => result = this.training.executePlan(draft, this.plans()));
    if (result.ok) {
      const state = this.gs.game()!;
      for (const session of result.sessions) {
        this.gs.queueProgress({
          events: [{ type: 'training' }],
          receipt: `career:${state.world.seed}:${state.createdAt}:${state.trainingWeek.season}:training:${state.trainingWeek.week}:${session.plan.slot}`,
        });
      }
      this.plans.set([]);
      this.revealedIds.set(new Set());
      this.feedback.set(this.text('Wochenplan erfolgreich ausgeführt.', 'Weekly plan completed successfully.'));
      this.mobileTab.set('schedule');
    } else {
      this.feedback.set(this.errorLabel(result.errors[0] ?? 'plan-invalid'));
    }
  }

  protected planFor(slot: number): TrainingSessionPlan | undefined {
    return this.plans().find((plan) => plan.slot === slot);
  }

  protected completedFor(slot: number): TrainingSessionResult | undefined {
    return this.completed().find((session) => session.plan.slot === slot);
  }

  protected sessionPreview(plan: TrainingSessionPlan) {
    return this.preview().sessions.find((session) => session.plan.id === plan.id);
  }

  protected playerById(id: string): Player | undefined {
    return this.gs.squad().find((player) => player.id === id);
  }

  protected xpPercent(player: Player): number {
    return Math.min(100, Math.round((player.xp / player.xpToNext) * 100));
  }

  protected drillName(drill: TrainingDrill): string {
    const labels: Record<string, [string, string]> = {
      finishing: ['Abschluss', 'Finishing'], vision: ['Spielübersicht', 'Vision'], control: ['Ballkontrolle', 'Close control'],
      tackling: ['Zweikampf', 'Tackling'], sprints: ['Sprints', 'Sprints'], strength: ['Kraft', 'Strength'],
      endurance: ['Ausdauer', 'Endurance'], handling: ['Torwarttraining', 'Shot stopping'], recovery: ['Regeneration', 'Recovery'],
      rondo: ['Rondo', 'Rondo'], setpieces: ['Standardsituationen', 'Set pieces'], pressing: ['Pressing-Jagd', 'Pressing hunt'],
      headers: ['Kopfballpendel', 'Aerial duels'], reflexwall: ['Reflexwand', 'Reflex wall'], video: ['Videoanalyse', 'Video analysis'],
    };
    const label = labels[drill.id] ?? [drill.name, drill.name];
    return this.text(label[0], label[1]);
  }

  protected drillDescription(drill: TrainingDrill): string {
    const labels: Record<string, [string, string]> = {
      finishing: ['Abschlüsse unter Druck und saubere Schusstechnik.', drill.description], vision: ['Passwinkel, Timing und Spielverlagerungen.', drill.description],
      control: ['Erster Kontakt, enge Führung und Ballbehauptung.', drill.description], tackling: ['Stellungsspiel, Timing und Balleroberung.', drill.description],
      sprints: ['Antritt, Höchsttempo und explosive Läufe.', drill.description], strength: ['Robustheit, Balance und Kopfballduelle.', drill.description],
      endurance: ['Belastbarkeit für intensive Spielphasen.', drill.description], handling: ['Reflexe, Fangsicherheit und Stellungsspiel.', drill.description],
      recovery: ['Aktive Erholung: +30 Fitness, ohne XP oder Risiko.', drill.description],
      rondo: ['Ein-Kontakt-Passspiel auf engem Raum.', drill.description], setpieces: ['Freistöße, Ecken und Elfmeter im Wiederholungsmodus.', drill.description],
      pressing: ['Ballverlust sofort in Ballgewinn verwandeln.', drill.description], headers: ['Kopfbälle nach Flanken und Ecken, vorn und hinten.', drill.description],
      reflexwall: ['Schüsse aus kurzer Distanz für Torhüter.', drill.description], video: ['Gegner und eigene Fehler analysieren, ohne körperliche Last.', drill.description],
    };
    const label = labels[drill.id] ?? [drill.description, drill.description];
    return this.text(label[0], label[1]);
  }

  protected intensityLabel(value: TrainingIntensity): string {
    return ({ light: this.text('Leicht', 'Light'), normal: this.text('Normal', 'Normal'), intense: this.text('Intensiv', 'Intense') })[value];
  }

  protected errorLabel(code: string): string {
    const plain = code.split(':')[0];
    const labels: Record<string, [string, string]> = {
      'plan-empty': ['Füge mindestens eine Einheit zum Wochenplan hinzu.', 'Add at least one session to the weekly plan.'],
      'slots-exceeded': ['Es sind nicht genügend Trainingsslots frei.', 'Not enough training slots remain.'],
      'slot-occupied': ['Mindestens eine Einheit wurde bereits abgeschlossen.', 'At least one session slot is already completed.'],
      'individual-count': ['Individualtraining benötigt genau einen Spieler.', 'Individual training needs exactly one player.'],
      'unit-count': ['Eine Gruppe benötigt drei bis fünf Spieler.', 'A unit needs three to five players.'],
      'unit-group': ['Alle Gruppenspieler müssen derselben Positionsgruppe angehören.', 'All unit players must share a position group.'],
      injured: ['Verletzte Spieler dürfen nur regenerieren.', 'Injured players may only recover.'],
      'already-recovered': ['Dieser Spieler hat bereits regeneriert.', 'This player has already had a recovery session.'],
      'already-trained': ['Ein Spieler darf nur eine Entwicklungseinheit pro Woche erhalten.', 'A player may only take one development session per week.'],
      fitness: ['Für intensives Training sind mindestens 55 Fitness nötig.', 'Intense training requires at least 55 fitness.'],
      'target-invalid': ['Mindestens ein Zielspieler ist nicht mehr verfügbar.', 'At least one target player is no longer available.'],
      'plan-invalid': ['Der Wochenplan ist noch nicht vollständig.', 'The weekly plan is not complete yet.'],
    };
    const label = labels[plain] ?? ['Prüfe den Trainingsplan.', 'Review the training plan.'];
    return this.text(label[0], label[1]);
  }

  private updatePlan(slot: number, update: (plan: TrainingSessionPlan) => TrainingSessionPlan): void {
    this.plans.update((plans) => plans.map((plan) => {
      if (plan.slot !== slot) return plan;
      const next = update(plan);
      if (next.drillId !== plan.drillId || next.scope !== plan.scope || next.intensity !== plan.intensity ||
          next.targetIds.length !== plan.targetIds.length || next.targetIds.some((id, index) => id !== plan.targetIds[index])) {
        delete next.practiceScore;
      }
      return next;
    }));
    this.feedback.set('');
  }
}
