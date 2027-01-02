import { Aim } from '../../core/football/shootout';
import { ShootoutOutcomeView, ShootoutPanelComponent } from '../../shared/components/shootout-panel.component';
import { ShootoutBoardComponent } from '../../shared/components/shootout-board.component';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  NgZone,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT, DecimalPipe, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { GameStateService } from '../../core/services/game-state.service';
import { SeasonService } from '../../core/services/season.service';
import { MatchEngineService } from '../../core/services/match-engine.service';
import { renameInCheckpoint } from '../../core/career/men-only';
import { MatchCheckpointService } from '../../core/services/match-checkpoint.service';
import {
  AssistPreset,
  EMPTY_MATCH_COMMAND,
  MatchCheckpoint,
  MatchCommand,
  MatchEvent,
  MatchMode,
  MatchPhase,
  MatchRenderState,
  MatchResult,
  MatchViewState,
  MatchWeather,
  MatchSnapshot,
  SignatureReport,
  TeamMatchStats,
} from '../../models/match.model';
import { Team } from '../../models/team.model';
import { Player } from '../../models/player.model';
import { Mentality, PressingIntensity, Width } from '../../models/enums';
import { ratingColor } from '../../shared/rating-color';
import { playerName } from '../../core/ratings';
import { ANTICIPATION_TARGET, centreBackMatchSetup, centreBackPath, isCentreBackPosition } from '../../core/rpg/centre-back-development';
import { centreBackMatchReports, roleMatchReports } from '../../core/rpg/match-development';
import { ROLE_GOALS, ROLE_GOAL_LABELS } from '../../core/rpg/role-contributions';
import { matchRoleRating } from '../../core/rpg/stat-block';
import { getRole } from '../../data/roles';
import { I18nService } from '../../core/services/i18n.service';
import { HitStop, IMPACT_TIME, STOP_RANGE, impactTimeScale } from './impact-time';
import { ImpactWatch } from './impact-watch';
import { CrowdMood } from './crowd-mood';
import { AimMemory, aimFromSticks } from './aim-input';
import { goalEnd, pickReplayShot } from './replay-director';
import { LowerThird, LowerThirdQueue, lowerThirdFor, rivalBanner } from './lower-third';
import { INTRO_SECONDS, INTRO_SECONDS_REDUCED } from './intro-director';
import { resolveMatchKits } from '../../core/kit-visuals';
import { contrastRatio, mixHex } from '../../core/visual-identity';
import { ShotMapComponent } from '../../shared/components/shot-map.component';
import { XgTimelineComponent } from '../../shared/components/xg-timeline.component';
import type { FootballContact, MatchCameraPreset, ShotRecord } from '../../models/match.model';
import { ARCADE_MATCH_TUNING, ArcadeMatch, FIELD_LENGTH, FIELD_WIDTH, MATCH_TICK, ShootoutPrompt } from '../../core/services/arcade-match';
import { AudioService } from '../../core/services/audio.service';
import { GraphicsPrefsService } from '../../core/services/graphics-prefs.service';
import { ControlHelpService } from '../../core/services/control-help.service';
import { LastDeviceService } from '../../core/services/last-device.service';
import { PortraitService } from '../../core/services/portrait.service';
import { BINDABLE_ACTIONS, BUTTON_ACTIONS, ButtonAction, REPEAT_BUTTON, ZOOM_BUTTON, buttonFor, freePickKeys, keysFor, repeatButtonFor, zoomButtonFor, zoomKeyFor } from '../../core/controls/control-prefs';
import { ControlPrefsService } from '../../core/services/control-prefs.service';
import { HumanInputDevice, TouchAction, TouchRole } from '../../data/control-bindings';
import { TouchControlsComponent } from '../../shared/components/touch-controls.component';
import { fixtureWeather } from '../../core/football/weather';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { IconComponent } from '../../shared/components/icon.component';
import { MiniKitComponent } from '../../shared/components/mini-kit.component';
import { ManagerPortraitComponent } from '../../shared/components/manager-portrait.component';
import { TravelService } from '../../core/services/travel.service';
import { BufferedButton, TickInputBuffer } from '../../core/football/tick-input';
import { Impact, eventImpact, impactOf, impactStop } from '../../core/football/impact';
import { holdsBall } from '../../core/football/actions/release';
import { keepsByHand } from '../../core/football/ai/keeper-body';
import { keeperIsNext } from '../../core/football/switching';
import { MatchMetrics } from '../../core/football/match-metrics';
import { createPracticeTeams } from '../../core/football/practice';
import { interpolateThreeReplay, RenderInterpolationScratch } from './three-render-state';
import { replayPlayback } from './replay-playback';
import { SubstitutionPanelComponent, PitchEntry } from '../../shared/components/substitution-panel.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { HeatmapComponent } from '../../shared/components/heatmap.component';
import { STYLE_HINTS, tacticLabel } from '../../shared/tactic-labels';
import { styleName } from '../../core/football/ai/style';
import { CUP_ROUND_LABELS } from '../../core/career/cup';
import { rivalOf } from '../../core/career/people';
import { ExhibitionService } from '../../core/services/exhibition.service';
import { MetaService } from '../../core/services/meta.service';
import { PersistentStore } from '../../core/storage/persistent-store';
import { CHALLENGES, ChallengeController, ChallengeOutcome, loadChallengeRecords, saveChallengeResult, scoreText } from '../../core/football/challenges';
import { DrillController, DrillHud } from '../../core/football/drill';
import { drillState, requestFromState } from '../../core/football/drill-link';
import { LESSONS, Lesson, TutorialController, TutorialProgress, answerTutorialOffer, completeLesson, lessonById, lessonRequest, tutorialWanted } from '../../core/football/tutorial';
import { TrainingController } from '../../core/football/training';
import { connectedGamepad } from '../../core/controls/connected-gamepad';
import type { ThreePitchRenderer } from './three-pitch.renderer';
import { CAMERA_ZOOMS, SAFE_TEAM_COLORS, nextZoom, zoomFactor } from '../../core/hud-prefs';
import { HudPrefsService } from '../../core/services/hud-prefs.service';
import { HapticKind, HapticsService } from '../../core/services/haptics.service';
import { MatchBroadcastComponent } from './broadcast/match-broadcast.component';
import { keyScenes } from './broadcast/key-scenes';
import { hudLayout } from './hud-layout';
import { ComparisonRow, MatchComparisonComponent } from './live/match-comparison.component';
import { HintSituation, SteadyValue, actsOnBall, hintSituation, hintsFor, keeperCanRush } from './live/match-hints';
import { LessonPanelComponent } from './live/lesson-panel.component';
import { LessonResultComponent } from './live/lesson-result.component';
import { TrainingPanelComponent } from './live/training-panel.component';
import { TutorialOfferComponent } from './tutorial-offer.component';
import { MatchHintsComponent } from './live/match-hints.component';
import { MatchPauseMenuComponent, PauseSection, SwitchPolicy } from './live/match-pause-menu.component';
import { MatchScoreComponent } from './live/match-score.component';
import { MatchTacticsComponent, TacticPreset } from './live/match-tactics.component';
import { PressGate } from './live/press-gate';
import { ResultFocusDirective } from './live/result-focus.directive';
import { KitTape } from '../../shared/kit/band';

type PagePhase = 'preview' | 'intro' | 'simulating' | 'match' | 'halftime' | 'result';

/** Leading rows of the comparison that the half-time and full-time graphic shows. */
const BROADCAST_ROWS = 4;

/** A goal stands at least this long (s): whoever still hammers the buttons after his shot does not cut its replay away. */
const REPLAY_GRACE = 1;

interface PageMatchView extends MatchViewState { half: 1 | 2 }

const EMPTY_MATCH_VIEW: PageMatchView = {
  half: 1,
  footballMinute: 0,
  homeScore: 0,
  awayScore: 0,
  phase: 'preMatch',
  rulePhase: 'kickoff',
  momentumHome: 50,
  controlledPlayerId: '',
  controlledFitness: 100,
  controllerMode: 'human',
  eventRevision: 0,
  stoppage: 0,
  stoppageMinute: 0,
  extraTime: false,
  focus: 0,
  hasUltimate: false,
  restartSeconds: 0,
};

@Component({
  selector: 'app-match',
  host: { '[class.practice-mode]': 'practice', '[class.live-match]': "phase() === 'match' || phase() === 'intro'", '[class.high-contrast]': 'hud.prefs().highContrast', '[style.--hud-scale]': 'hud.prefs().scale' },
  imports: [RouterLink, DecimalPipe, ClubCrestComponent, IconComponent, MiniKitComponent, ManagerPortraitComponent, SubstitutionPanelComponent, ConfirmDialogComponent, HeatmapComponent, ShootoutBoardComponent, ShootoutPanelComponent, ShotMapComponent, XgTimelineComponent, TouchControlsComponent, MatchBroadcastComponent, MatchComparisonComponent, LessonPanelComponent, LessonResultComponent, TrainingPanelComponent, TutorialOfferComponent, MatchHintsComponent, MatchPauseMenuComponent, MatchScoreComponent, MatchTacticsComponent, ResultFocusDirective, KitTape],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './match.page.html',
  styleUrls: ['./match.page.scss', './live-match.scss', './mobile-match.scss', './match-development.scss'],
})
export class MatchPage implements OnDestroy {
  protected readonly gs = inject(GameStateService);
  private readonly season = inject(SeasonService);
  private readonly engine = inject(MatchEngineService);
  private readonly checkpoints = inject(MatchCheckpointService);
  private readonly store = inject(PersistentStore);
  private readonly meta = inject(MetaService);
  protected readonly controlPrefs = inject(ControlPrefsService);
  protected readonly hud = inject(HudPrefsService);
  private readonly haptics = inject(HapticsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly practice = this.route.snapshot.routeConfig?.path === 'play';
  private readonly exhibitions = inject(ExhibitionService);
  /** Legends Team, quick match, challenges: a match handed over without a career fixture. After a reload or a step back the history still knows a drill. */
  protected readonly exhibition = this.practice ? this.exhibitions.current() ?? requestFromState(inject(Location).getState(), this.store, (Math.random() * 0xffffffff) >>> 0) : null;
  private readonly practiceTeams = this.practice ? (this.exhibition ? { home: this.exhibition.home, away: this.exhibition.away } : createPracticeTeams()) : null;
  private readonly matchFixture = computed(() => this.practice ? { id: this.exhibition?.id ?? 'practice-20260905', week: 1 } : this.gs.nextFixture());
  protected readonly graphicsLoading = signal(false);
  protected readonly graphicsError = signal('');
  private startingRenderer = false;
  private disposed = false;
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly inputBuffer = new TickInputBuffer();
  private readonly metrics = new MatchMetrics();
  protected readonly i18n = inject(I18nService);
  protected readonly audio = inject(AudioService);
  private readonly graphicsPrefs = inject(GraphicsPrefsService);
  private readonly travel = inject(TravelService);
  protected readonly controlHelp = inject(ControlHelpService);
  private readonly portraits = inject(PortraitService);
  protected readonly ratingColor = ratingColor;
  protected readonly playerName = playerName;
  protected readonly centreBackPath = centreBackPath;
  protected readonly isCentreBackPosition = isCentreBackPosition;
  protected readonly anticipationTarget = ANTICIPATION_TARGET;
  protected readonly anticipationLineup = computed(() => {
    const club = this.gs.playerTeam();
    if (this.practice || this.exhibition || !club) return [];
    return club.players.flatMap((player) => {
      if (!player.centreBackDevelopment) return [];
      const path = centreBackPath(player.centreBackDevelopment.path);
      const setup = centreBackMatchSetup(club, player);
      const fit = setup.slot ? Math.round(matchRoleRating(player, getRole(path.id), setup.slot.position)) : null;
      return [{ player, path, fit, ...setup }];
    });
  });
  protected readonly homeManager = computed(() => this.homeTeam() ? this.gs.managerForTeam(this.homeTeam()!.id) ?? null : null);
  protected readonly awayManager = computed(() => this.awayTeam() ? this.gs.managerForTeam(this.awayTeam()!.id) ?? null : null);

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('pitch');
  protected readonly phase = signal<PagePhase>('preview');
  /** What the player has to decide in an interactive shoot-out, null otherwise. */
  protected readonly shootoutPrompt = signal<ShootoutPrompt | null>(null);
  protected readonly shootoutLast = signal<ShootoutOutcomeView | null>(null);
  protected readonly result = signal<MatchResult | null>(null);
  protected readonly anticipationReport = computed(() => {
    const result = this.result();
    const club = this.gs.playerTeam();
    if (this.practice || this.exhibition || !result || !club) return [];
    return (result.centreBackDevelopment ?? centreBackMatchReports(club, result)).map((entry) => ({
      ...entry,
      name: this.playerNames()[entry.playerId] ?? entry.playerId,
    }));
  });
  protected readonly roleDevelopment = computed(() => {
    const result = this.result();
    const club = this.gs.playerTeam();
    if (this.practice || this.exhibition || !result || !club) return [];
    return (result.roleDevelopment ?? roleMatchReports(club, result)).map((entry) => ({
      ...entry,
      name: this.playerNames()[entry.playerId] ?? entry.playerId,
      actionLabel: ROLE_GOAL_LABELS[ROLE_GOALS[entry.group].type],
    }));
  });
  protected readonly revealed = signal<MatchEvent[]>([]);
  protected readonly selectedMode = signal<MatchMode>('play');
  protected readonly assist = signal<AssistPreset>('balanced');
  protected readonly playerLock = signal(false);
  protected readonly playerLockId = signal('');
  protected readonly resumeOffer = signal<MatchCheckpoint | null>(null);
  /** A saved match that could not be taken up again: the player decides what happens now, nothing starts by itself. */
  protected readonly resumeFailed = signal(false);
  protected readonly playing = signal(true);
  protected readonly speed = signal(1);
  protected readonly flash = signal<string | null>(null);
  /** The broadcast caption on screen (goal, card, substitution, injury), and the ones waiting for their turn. */
  protected readonly lowerThird = signal<LowerThird | null>(null);
  /** What the captions in the picture say, in one line that is always there: a screen reader passes over an element that appears together with its text. */
  protected readonly news = computed(() => {
    const scorer = this.drillHud() ? null : this.flash(), banner = this.phase() === 'match' && this.matchPhase() !== 'goalReplay' ? this.lowerThird() : null;
    if (scorer) return `${this.i18n.pick('Tor!', 'Goal!')} ${scorer}`;
    return banner ? [banner.kicker, banner.title, banner.detail].filter(Boolean).join(', ') : '';
  });
  private readonly lowerThirds = new LowerThirdQueue();
  private lowerThirdEvent = 0;
  protected readonly performanceMessage = signal('');
  private readonly lastDevice = inject(LastDeviceService);
  protected readonly inputDevice = this.lastDevice.device;
  /** The device the career has been told about. */
  private toldDevice: HumanInputDevice | null = null;
  /** The next lesson takes over the screen as it is. */
  private goesOnPlaying = false;
  protected readonly autoEnabled = signal(false);
  protected readonly fullscreenActive = signal(!!inject(DOCUMENT).fullscreenElement);
  /** The step of closeness just chosen by key or controller, for a moment on the screen. */
  protected readonly zoomNote = signal<string | null>(null);
  private zoomNoteTimer = 0;
  private zoomHeld = false;
  protected readonly switchPolicy = signal<SwitchPolicy>('receivers');
  protected readonly matchView = signal<PageMatchView>(EMPTY_MATCH_VIEW);
  protected readonly committing = signal(false);
  protected readonly commitRejected = signal(false);
  /** Quick tactics over the running match. */
  protected readonly showTactics = signal(false);
  private readonly pauseMenu = viewChild(MatchPauseMenuComponent);
  protected readonly pauseSection = signal<PauseSection>('tactics');
  protected readonly confirmAction = signal<'forfeit' | 'simulate' | null>(null);
  protected readonly reportTab = signal<'overview' | 'stats' | 'ratings' | 'development' | 'heatmap' | 'chances' | 'signatures' | 'timeline'>('overview');
  protected readonly heatmapPlayerId = signal('');
  protected readonly reportTabs = computed(() => ([
    { key: 'overview', de: 'Übersicht', en: 'Overview' },
    { key: 'stats', de: 'Statistik', en: 'Stats' },
    { key: 'ratings', de: 'Noten', en: 'Ratings' },
    { key: 'development', de: 'Entwicklung', en: 'Development' },
    { key: 'heatmap', de: 'Heatmap', en: 'Heatmap' },
    { key: 'chances', de: 'Chancen', en: 'Chances' },
    { key: 'signatures', de: 'Signaturen', en: 'Signatures' },
    { key: 'timeline', de: 'Verlauf', en: 'Timeline' },
  ] as const).filter((tab) => tab.key !== 'development' || this.roleDevelopment().length > 0));
  protected readonly modes: { key: MatchMode; label: string; hintDe: string; hintEn: string }[] = [
    { key: 'play', label: 'Play', hintDe: 'Du steuerst die Spieler.', hintEn: 'You control the players.' },
    { key: 'coach', label: 'Coach', hintDe: 'Die KI spielt, du coachst von außen.', hintEn: 'The AI plays, you coach from the touchline.' },
    { key: 'instant', label: 'Sim', hintDe: 'Sofortergebnis.', hintEn: 'Instant result.' },
  ];
  private readonly touchX = signal(0);
  private readonly touchY = signal(0);
  private readonly touchActions = signal<Record<TouchAction, boolean>>({
    sprint: false,
    pass: false,
    through: false,
    lob: false,
    shoot: false,
    skill: false,
    switch: false,
    jockey: false,
    ultimate: false,
    modifier: false,
    request: false,
  });

  private arcade: ArcadeMatch | null = null;
  private renderer: ThreePitchRenderer | null = null;
  private raf = 0;
  private lastTs = 0;
  private fixedAccumulator = 0;
  private lastDrillHudAt = 0;
  private readonly replayScratch: RenderInterpolationScratch = { players: [], owned: [] };
  private celebrationCache: { frame: MatchSnapshot; scorerId: string; mates: Set<string>; out: MatchSnapshot } | null = null;
  private previousRenderState: MatchRenderState | null = null;
  private currentRenderState: MatchRenderState | null = null;
  private lastViewSync = 0;
  private lastSimulationCost = 0;
  private lastMetricsAt = 0;
  private lastDirectPassTick: number | null = null;
  private replayElapsed = 0;
  /** Timestamp of the last big moment (woodwork, flying save) and the events already looked at for one. */
  private impactAt = -Infinity;
  /** How hard the ball was going at the events that make a noise. */
  private readonly impacts = new WeakMap<MatchEvent, Impact>();
  private impactEventCount = 0;
  /** Tackles, shoulders and falls, read off the match before and after every tick, and the short stop a hard one earns. */
  private readonly impactWatch = new ImpactWatch();
  private readonly hitStop = new HitStop();
  /** Milliseconds of stop since the last tick: a button pressed meanwhile is no older for it. */
  private stoodStill = 0;
  private readonly crowdMood = new CrowdMood();
  private prevHome = 0;
  private prevAway = 0;
  private previousRule = '';
  private lastAudioEvent = 0;
  private introTimer: ReturnType<typeof setTimeout> | null = null;
  /** Seconds of the walk-on drawn so far; it only counts once the stadium is ready. */
  private introElapsed = 0;
  private gamepadSeen = false;
  private readonly keys = new Set<string>();
  private readonly edgeKeys = new Set<string>();
  private readonly touchEdges = new Set<TouchAction>();
  /** Direction of a swipe on the switch button that no tick has used yet. */
  private touchPick: readonly [number, number] | null = null;
  /** The same for a tap on the keys that pick a team-mate. */
  private keyPick: readonly [number, number] | null = null;
  protected readonly pausedForHelp = signal(false);
  private readonly padGate = new PressGate();
  private readonly steadyHint = new SteadyValue<HintSituation | null>(null);
  private readonly hintState = signal<{ situation: HintSituation | null; keeper: boolean; ultimate: boolean; locked: boolean }>({ situation: null, keeper: false, ultimate: false, locked: false },
    { equal: (a, b) => a.situation === b.situation && a.keeper === b.keeper && a.ultimate === b.ultimate && a.locked === b.locked });
  /** False while the opponents have the ball, pass it among themselves or take a restart; the touch buttons change their labels with it. */
  protected readonly onBall = signal(true);
  protected readonly keeperRole = signal<TouchRole>('field');
  private previousLearningPass = false;
  private pendingPassAttempt = -1;
  private readonly autoStartRequested = this.route.snapshot.queryParamMap.get('auto') === '1';
  private readonly instantStartRequested = this.route.snapshot.queryParamMap.get('mode') === 'instant';

  protected readonly assists: AssistPreset[] = ['assisted', 'balanced', 'manual'];

  protected readonly homeTeam = computed<Team | null>(() => {
    if (this.practiceTeams) return this.practiceTeams.home;
    const result = this.result();
    const fixture = this.gs.nextFixture();
    return this.gs.teamById(result?.homeTeamId ?? fixture?.homeTeamId ?? '') ?? null;
  });
  protected readonly awayTeam = computed<Team | null>(() => {
    if (this.practiceTeams) return this.practiceTeams.away;
    const result = this.result();
    const fixture = this.gs.nextFixture();
    return this.gs.teamById(result?.awayTeamId ?? fixture?.awayTeamId ?? '') ?? null;
  });
  protected readonly controlledTeam = computed(() => {
    if (!this.practiceTeams) return this.gs.playerTeam();
    return this.exhibition?.controlledTeamId === this.practiceTeams.away.id ? this.practiceTeams.away : this.practiceTeams.home;
  });
  protected readonly opponent = computed(() => {
    const club = this.controlledTeam();
    return this.homeTeam()?.id === club?.id ? this.awayTeam() : this.homeTeam();
  });
  protected readonly opponentStyle = computed(() => {
    const team = this.opponent();
    return team ? styleName(team.tactics, team.formation) : null;
  });
  /** How to play against it, in one sentence. */
  protected readonly opponentHint = computed(() => {
    const style = this.opponentStyle();
    return style ? this.i18n.pick(STYLE_HINTS[style].de, STYLE_HINTS[style].en) : '';
  });
  protected readonly isHome = computed(() => this.homeTeam()?.id === this.controlledTeam()?.id);
  /** Cup ties go to extra time and penalties when level. */
  protected readonly isCupTie = computed(() => {
    const fixture = this.matchFixture();
    return !this.practice && !!fixture && 'competition' in fixture && fixture.competition === 'cup';
  });
  private readonly knockout = computed(() => this.isCupTie() || !!this.exhibition?.knockout);
  /** What is played on top of this match, if anything: a challenge, a lesson of the tutorial or free training. */
  private drill: DrillController | null = null;
  /** The try the buttons belong to (see `placedEpoch`). */
  private heldFor = -1;
  private readonly aimMemory = new AimMemory();
  protected readonly drillHud = signal<DrillHud | null>(null);
  protected readonly repeatable = computed(() => !!(this.drillHud()?.lesson || this.drillHud()?.training));
  protected readonly lessonResult = signal<{ lesson: Lesson; progress: TutorialProgress } | null>(null);
  /** The names a lesson uses for the buttons. A touch screen that has not been touched yet still says `keyboard`. */
  protected readonly lessonDevice = computed(() => {
    const device = this.inputDevice();
    return device === 'keyboard' && this.coarsePointer ? 'touch' : device;
  });
  /** Up on the directional pad starts a try again, unless the player has bound it to something else. */
  protected readonly repeatButton = computed(() => repeatButtonFor(this.controlPrefs.prefs()));
  private repeatHeld = false;
  /** Before the very first match of a career the lessons are offered, once. */
  protected readonly tutorialOffer = signal(false);
  protected readonly challengeResult = signal<{ outcome: ChallengeOutcome; title: { de: string; en: string }; score: { de: string; en: string }; best: { de: string; en: string } | null; newBest: boolean } | null>(null);
  protected readonly cupRoundName = computed(() => {
    const fixture = this.matchFixture();
    const cup = this.gs.game()?.cup;
    if (!this.isCupTie() || !fixture || !cup || !('round' in fixture)) return '';
    const key = cup.rounds.find((round) => round.round === (fixture as { round: number }).round)?.key;
    return key ? this.i18n.pick(CUP_ROUND_LABELS[key].de, CUP_ROUND_LABELS[key].en) : '';
  });
  protected readonly minute = computed(() => this.result() ? (this.result()!.extraTime ? 120 : 90) : this.matchView().footballMinute);
  /** 45+2' style during stoppage time. */
  protected readonly minuteLabel = computed(() => {
    const view = this.matchView();
    return !this.result() && view.stoppageMinute > 0 ? `${view.footballMinute}+${view.stoppageMinute}'` : `${this.minute()}'`;
  });
  protected readonly periodLabel = computed(() => {
    if (this.result() || this.matchPhase() === 'fulltime') return this.i18n.pick('Ende', 'FT');
    if (this.matchView().extraTime) return this.i18n.pick('n. V.', 'ET');
    // Not from the phase: that is a replay, a stoppage or a pause in either half.
    return this.matchView().half === 2 ? this.i18n.pick('2. Hz.', '2H') : this.i18n.pick('1. Hz.', '1H');
  });
  protected readonly homeScore = computed(() => this.result()?.homeScore ?? this.matchView().homeScore);
  protected readonly awayScore = computed(() => this.result()?.awayScore ?? this.matchView().awayScore);
  protected readonly matchPhase = computed(() => this.matchView().phase);
  /** A substitution is shown at the touchline; the match waits for it. */
  protected readonly substitutionShown = signal(false);
  /** Rolling ball or a waiting restart, with nothing lying over the picture. */
  protected readonly livePlay = computed(() => !this.substitutionShown() && this.phase() === 'match' && this.playing() && !this.controlHelp.visible() && !this.graphicsLoading()
    && !this.graphicsError() && !this.shootoutPrompt() && this.matchPhase() !== 'goalReplay');
  protected readonly hints = computed(() => {
    const device = this.inputDevice(), { situation, keeper, ultimate, locked } = this.hintState();
    if (!this.livePlay() || !this.hud.prefs().hints || this.showTactics() || this.autoEnabled() || (this.drillHud() && !this.drillHud()!.training) || device === 'touch'
      || (device === 'keyboard' && this.coarsePointer)) return [];
    return hintsFor(situation, { prefs: this.controlPrefs.prefs(), device, pick: (de, en) => this.i18n.pick(de, en), keeper, ultimate, locked });
  });
  protected readonly leaveUrl = this.exhibition?.returnUrl ?? '/';
  protected readonly leaveLabel = computed(() => this.exhibition ? this.i18n.pick(this.exhibition.returnLabel.de, this.exhibition.returnLabel.en)
    : this.practice ? this.i18n.pick('Zum Menü', 'Main menu') : this.i18n.pick('Zur Karriere', 'Career'));
  protected readonly expectedWeather = computed<MatchWeather>(() => {
    if (this.practice) return this.exhibition?.weather ?? 'clear';
    const fixture = this.gs.nextFixture();
    return fixture ? fixtureWeather(fixture, this.gs.game()?.league.totalWeeks ?? 0) : 'clear';
  });
  protected readonly lineupErrors = computed(() => this.validateLineup(this.controlledTeam()));
  protected readonly starters = computed(() => {
    const team = this.controlledTeam();
    if (!team) return [];
    return team.formation.slots.map((slot) => team.players.find((player) => player.id === slot.playerId)).filter((player): player is Player => !!player);
  });
  protected readonly keyPlayer = computed(() => [...(this.opponent()?.players ?? [])].sort((a, b) => b.overall - a.overall)[0]);
  protected readonly scoutingDetail = computed(() => (this.gs.manager()?.perks.scouting ?? 0) >= 2);
  protected readonly kitConflict = computed(() => {
    const home = this.homeTeam()?.kit.primary;
    const away = this.awayTeam()?.kit.primary;
    return home && away ? this.colorDistance(home, away) < 110 : false;
  });

  private readonly keyDown = (event: KeyboardEvent) => {
    if (this.controlHelp.visible() || this.confirmAction()) return;
    if (this.phase() === 'match' && !this.playing()) {
      // Paused: the menu owns every other key.
      if (event.repeat || (event.code !== 'Escape' && event.code !== 'KeyQ')) return;
      event.preventDefault();
      if (event.code === 'Escape') this.togglePlay();
      else this.pauseMenu()?.show('tactics');
      return;
    }
    if((event.target as HTMLElement | null)?.closest('input,textarea,select,[contenteditable="true"]')) return;
    // Any confirming key, or the pass key that takes the kick-off, cuts the walk-on short.
    if (this.phase() === 'intro' && !event.repeat && (event.code === 'Escape' || this.goesOn(event.code))) {
      event.preventDefault();
      this.skipIntro();
      return;
    }
    if (this.substitutionShown() && !event.repeat && this.goesOn(event.code)) {
      event.preventDefault();
      this.skipSubstitution();
      return;
    }
    if (this.phase() === 'match' && this.arcade?.phase === 'goalReplay' && !event.repeat && this.goesOn(event.code)) {
      // On the button itself the key presses the button.
      if ((event.target as HTMLElement | null)?.closest('button, a')) return;
      event.preventDefault();
      if (this.replayElapsed > REPLAY_GRACE) this.skipReplay();
      return;
    }
    if (this.phase() !== 'match' && this.phase() !== 'intro') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    // Freely bound keys such as / or ' must not open the browser's quick find mid-match.
    else if (this.phase() === 'match' && !event.ctrlKey && !event.metaKey && BINDABLE_ACTIONS.some((action) => keysFor(this.controlPrefs.prefs(), action).includes(event.code))) event.preventDefault();
    if (event.code === 'Escape' && this.phase() === 'match' && !event.repeat) {
      event.preventDefault();
      this.togglePlay();
      return;
    }
    if (event.code === 'Backspace' && this.drill?.repeat) {
      event.preventDefault();
      if (!event.repeat) this.repeatDrill();
      return;
    }
    if (this.livePlay() && !event.repeat && !event.ctrlKey && !event.metaKey && event.code === zoomKeyFor(this.controlPrefs.prefs())) this.stepZoom();
    if (event.code === 'KeyQ' && this.livePlay() && !event.repeat && !this.drillHud()?.lesson) this.showTactics.update((value) => !value);
    if (!event.repeat) this.edgeKeys.add(event.code);
    this.keys.add(event.code);
    this.captureKeyboard(event.code, true);
  };
  private readonly keyUp = (event: KeyboardEvent) => { this.keys.delete(event.code); this.captureKeyboard(event.code, false); };
  private readonly visibilityChange = () => {
    if (!document.hidden) return;
    if (this.phase() === 'halftime') { this.saveCheckpoint(); this.flushCheckpoint(); }
    else this.pauseFor(this.i18n.pick('Match automatisch pausiert: Browser-Tab verlassen.', 'Match paused automatically: browser tab left.'));
  };
  private readonly flushCheckpoint = () => { void this.checkpoints.flush(); };
  private readonly blur = () => {
    this.resetInputs();
    if (this.phase() === 'match') this.pauseFor(this.i18n.pick('Match automatisch pausiert: Fokus verloren.', 'Match paused automatically: focus lost.'));
  };
  private readonly gamepadDisconnected = () => {
    if (this.gamepadSeen && this.phase() === 'match') this.pauseFor(this.i18n.pick('Controller getrennt. Bitte Eingabegerät prüfen.', 'Controller disconnected. Please check your input device.'));
  };
  private readonly fullscreenChange = () => this.fullscreenActive.set(!!this.document.fullscreenElement);

  constructor() {
    const settings = this.gs.game()?.settings;
    this.assist.set(settings?.assistPreset ?? 'balanced');
    if (this.instantStartRequested) this.selectedMode.set('instant');
    else if (this.autoStartRequested) this.selectedMode.set('play');
    this.tutorialOffer.set(this.firstCareerMatch() && !this.autoStartRequested && !this.instantStartRequested && tutorialWanted(this.store));
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.blur);
    window.addEventListener('gamepaddisconnected', this.gamepadDisconnected);
    document.addEventListener('visibilitychange', this.visibilityChange);
    window.addEventListener('pagehide', this.flushCheckpoint);
    document.addEventListener('fullscreenchange', this.fullscreenChange);
    effect(() => {
      this.document.body.classList.toggle('match-immersive', this.phase() === 'match' || this.phase() === 'intro');
      this.meta.quiet.set(this.phase() === 'intro' || (this.phase() === 'match' && this.playing()));
      if(this.phase()==='match' && this.playing()) this.audio.startCrowd();
      else this.audio.stopCrowd();
    });
    effect(() => {
      const fixture = this.gs.nextFixture();
      if (!this.practice) this.resumeOffer.set(fixture ? this.checkpoints.load(fixture.id) : null);
    });
    effect(() => {
      const canvas = this.canvasRef();
      // The stadium is built during the walk-on already, so the match starts without a loading pause.
      if ((this.phase() === 'match' || this.phase() === 'intro') && canvas && !this.renderer && this.arcade) void this.startAnimation(canvas.nativeElement);
    });
    effect(() => {
      const helpVisible = this.controlHelp.visible();
      if (this.phase() !== 'match' || !this.arcade) return;
      if (helpVisible && this.playing()) {
        this.resetInputs();
        this.fixedAccumulator = 0;
        this.pausedForHelp.set(true);
        this.playing.set(false);
        this.arcade.setPaused(true);
      } else if (!helpVisible && this.pausedForHelp()) {
        this.pausedForHelp.set(false);
        this.padGate.close();
        this.playing.set(true);
        this.arcade.setPaused(false);
      }
    });
    effect(() => {
      this.playing();
      this.showTactics();
      this.hud.prefs();
      this.applyHud();
    });
    effect(() => {
      const reducedMotion = this.reducedMotion();
      if (this.arcade) this.arcade.config.camera.reducedMotion = reducedMotion;
    });
    effect(() => {
      this.hud.prefs();
      this.applyCamera();
    });
    effect(() => {
      const byHand = this.hud.prefs().keeperByHand;
      if (this.arcade) this.arcade.config.keeperControl = byHand ? 'manual' : 'auto';
    });
    const practiceAutoStart = this.practice && (!this.exhibition || this.exhibition.autoStart);
    if (this.autoStartRequested || this.instantStartRequested || practiceAutoStart) queueMicrotask(() => {
      if (this.exhibition?.resume) { this.resumeOffer.set(this.exhibition.resume); this.resumeMatch(); if (this.phase() !== 'preview' || this.resumeFailed()) return; }
      this.kickOff();
      if (this.practice && !this.exhibition?.walkOn) this.skipIntro();
    });
  }

  /** Cuts a scene short: the keys that confirm, and whichever one plays a pass. */
  private goesOn(code: string): boolean {
    return ['Enter', 'NumpadEnter', 'Space'].includes(code) || keysFor(this.controlPrefs.prefs(), 'pass').includes(code);
  }

  private firstCareerMatch(): boolean {
    const game = this.gs.game(), club = this.gs.playerTeam()?.id;
    return !this.practice && !!game && this.gs.season() === 1 && !game.league.fixtures.some((fixture) => fixture.played && (fixture.homeTeamId === club || fixture.awayTeamId === club));
  }

  protected dismissTutorial(): void {
    if (!this.tutorialOffer()) return;
    this.tutorialOffer.set(false);
    answerTutorialOffer(this.store);
  }

  /** The lessons lead back here, where the match still waits. */
  protected async openTutorial(): Promise<void> {
    this.dismissTutorial();
    const request = lessonRequest(LESSONS[0], { returnUrl: '/match', returnLabel: { de: 'Zum ersten Spiel', en: 'To the first match' } });
    this.exhibitions.start(request);
    await this.router.navigateByUrl('/play', { state: drillState(request) });
  }

  protected teamRating(team: Team | null): number {
    if (!team) return 0;
    const top = [...team.players].sort((a, b) => b.overall - a.overall).slice(0, 11);
    return top.length ? Math.round(top.reduce((sum, player) => sum + player.overall, 0) / top.length) : 0;
  }

  protected form(teamId: string | undefined): ('W' | 'D' | 'L')[] {
    const game = this.gs.game();
    if (!game || !teamId) return [];
    return game.league.fixtures
      .filter((fixture) => fixture.played && (fixture.homeTeamId === teamId || fixture.awayTeamId === teamId))
      .sort((a, b) => a.week - b.week)
      .slice(-5)
      .map((fixture) => {
        const scored = fixture.homeTeamId === teamId ? fixture.homeScore! : fixture.awayScore!;
        const conceded = fixture.homeTeamId === teamId ? fixture.awayScore! : fixture.homeScore!;
        return scored > conceded ? 'W' : scored < conceded ? 'L' : 'D';
      });
  }

  protected prediction(): { home: number; draw: number; away: number } {
    const homeRating = this.teamRating(this.homeTeam()) + 3;
    const awayRating = this.teamRating(this.awayTeam());
    const diff = homeRating - awayRating;
    const homeBase = 1 / (1 + Math.pow(10, -diff / 12));
    const draw = 0.26 - Math.min(0.14, Math.abs(diff) / 110);
    const home = homeBase * (1 - draw);
    const away = (1 - homeBase) * (1 - draw);
    return { home: Math.round(home * 100), draw: Math.round(draw * 100), away: Math.round(away * 100) };
  }

  protected tacticLabel(value: string | undefined | null): string {
    return tacticLabel(value, this.i18n.locale());
  }

  protected assistLabel(preset: AssistPreset): string {
    return preset === 'assisted' ? this.i18n.pick('Stark', 'Assisted') : preset === 'manual' ? this.i18n.pick('Manuell', 'Manual') : this.i18n.pick('Ausgewogen', 'Balanced');
  }

  protected formLetter(entry: 'W' | 'D' | 'L'): string {
    return this.i18n.locale() === 'de' ? ({ W: 'S', D: 'U', L: 'N' } as const)[entry] : entry;
  }

  protected arcadeInExtraTime(): boolean {
    return !!this.arcade?.inExtraTime;
  }

  /** Free training of a set piece, and the lesson about them: the panel has the word already. */
  private readonly restartNamed = ['corner', 'freeKick', 'penalty'].includes(this.exhibition?.training?.situation ?? '') || this.exhibition?.lessonId === 'setpiece';

  private applyHud(): void {
    const { scale, minimap, safeColors, highContrast, passTarget, shotCone, switchMarks } = this.hud.prefs();
    this.renderer?.setHud({ scale, minimap, safeColors, highContrast, passTarget, shotCone, switchMarks, thumbs: this.controlPrefs.prefs().touch, named: this.restartNamed, quiet: !this.playing() || this.showTactics() });
  }

  protected askConfirm(action: 'forfeit' | 'simulate'): void {
    this.confirmAction.set(action);
  }

  protected runConfirmed(): void {
    const action = this.confirmAction();
    this.confirmAction.set(null);
    if (action === 'forfeit') this.forfeit();
    else if (action === 'simulate') this.simulateRemainder();
  }

  protected applyTacticPreset(preset: TacticPreset): void {
    if (preset === 'attack') { this.setMentality('attacking'); this.setPressing('high'); this.setWidth('wide'); }
    else if (preset === 'defend') { this.setMentality('ultra-defensive'); this.setPressing('low'); this.setWidth('narrow'); }
    else if (preset === 'press') { this.setPressing('gegenpress'); this.setMentality('attacking'); }
    else { this.setMentality('balanced'); this.setPressing('medium'); this.setWidth('balanced'); }
  }

  protected onPitchEntries(): PitchEntry[] {
    const match = this.arcade;
    if (!match) return [];
    return match.actors.filter(actor => actor.active && actor.side === match.controlledSide)
      .map(actor => ({ player: actor.player, fitness: actor.stamina, injured: match.isInjured(actor.player.id), card: actor.card }));
  }

  protected doSubstitute(change: { outId: string; inId: string }): void {
    if (!this.arcade) return;
    if (this.arcade.makeSub(change.outId, change.inId)) this.saveCheckpoint();
  }

  protected statRows(h: TeamMatchStats, a: TeamMatchStats): ComparisonRow[] {
    // The first BROADCAST_ROWS are the figures of the half-time and full-time graphic.
    return [
      { label: 'xG', home: h.xG, away: a.xG },
      { label: this.i18n.pick('Schüsse', 'Shots'), home: h.shots, away: a.shots },
      { label: this.i18n.pick('Aufs Tor', 'On target'), home: h.shotsOnTarget, away: a.shotsOnTarget },
      { label: this.i18n.pick('Ballbesitz %', 'Possession %'), home: h.possession, away: a.possession },
      { label: this.i18n.pick('Passquote %', 'Pass accuracy %'), home: h.passAccuracy, away: a.passAccuracy },
      { label: this.i18n.pick('Tacklings', 'Tackles won'), home: h.tacklesWon, away: a.tacklesWon },
      { label: this.i18n.pick('Geblockt', 'Blocks'), home: h.blocks ?? 0, away: a.blocks ?? 0 },
      { label: this.i18n.pick('Paraden', 'Saves'), home: h.saves, away: a.saves },
      { label: this.i18n.pick('Ecken', 'Corners'), home: h.corners, away: a.corners },
      { label: this.i18n.pick('Fouls', 'Fouls'), home: h.fouls, away: a.fouls, fewerIsBetter: true },
      { label: this.i18n.pick('Karten', 'Cards'), home: h.yellows + h.reds, away: a.yellows + a.reds, fewerIsBetter: true },
    ];
  }

  /** Everything the graphic above the report tabs does not show yet. */
  protected reportRows(report: MatchResult): ComparisonRow[] {
    return this.statRows(report.homeStats, report.awayStats).slice(BROADCAST_ROWS);
  }

  /** Both sides so far, for the pause menu. */
  protected liveRows(): ComparisonRow[] {
    return this.arcade ? this.statRows(this.arcade.homeStats, this.arcade.awayStats) : [];
  }

  /** Cards, substitutions and injuries: what the full-time graphic leaves out. */
  protected sideEvents(report: MatchResult): MatchEvent[] {
    return report.events.filter(event => event.type === 'yellow' || event.type === 'injury' || event.messageKey === 'match.sub');
  }

  /** The four figures of the half-time and full-time graphic. */
  protected readonly broadcastRows = computed<ComparisonRow[]>(() => {
    this.revealed();
    const report = this.result();
    const home = report?.homeStats ?? this.arcade?.homeStats, away = report?.awayStats ?? this.arcade?.awayStats;
    if (this.phase() === 'match' || !home || !away) return [];
    const rows = this.statRows(home, away);
    return [rows[1], rows[2], rows[0], rows[3]];
  });
  protected readonly scenes = computed(() => this.phase() === 'match' ? [] : keyScenes(
    { events: this.revealed(), shots: this.result()?.shots ?? this.arcade?.shotLog ?? [], names: this.playerNames() }, (de, en) => this.i18n.pick(de, en)));
  protected readonly finalKicker = computed(() => this.i18n.pick('Abpfiff', 'Full time') + (this.result()?.extraTime ? ` · ${this.i18n.pick('nach Verlängerung', 'after extra time')}` : ''));
  protected readonly finalNote = computed(() => {
    const result = this.result();
    return result ? `${this.i18n.pick('Bester Spieler', 'Player of the match')}: ${this.motmName()} · ${this.tacticLabel(result.weather ?? this.expectedWeather())}` : '';
  });

  protected heatmapPoints(report: MatchResult): { x: number; y: number; weight: number }[] {
    const id = this.heatmapPlayerId() || this.playerRatings()[0]?.player.id;
    return (id && report.heatmaps?.[id]) || [];
  }

  /** Names of everyone who could take a penalty, for the shoot-out board. */
  protected readonly playerNames = computed<Record<string, string>>(() => {
    const names: Record<string, string> = {};
    for (const team of [this.homeTeam(), this.awayTeam()]) for (const player of team?.players ?? []) names[player.id] = playerName(player);
    return names;
  });
  protected readonly reducedMotion = computed(() => this.hud.prefs().reducedMotion || !!this.gs.game()?.settings.reducedMotion || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches));

  /** Signature entries of the report, busiest first. */
  protected signatureRows(report: MatchResult): SignatureReport[] {
    return [...(report.signatures ?? [])].sort((a, b) => b.activations - a.activations || b.goals - a.goals);
  }

  /** Arrow keys move between report tabs (WAI-ARIA tabs pattern). */
  protected moveReportTab(event: KeyboardEvent, from: string = this.reportTab()): void {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const keys = this.reportTabs().map(tab => tab.key);
    const index = Math.max(0, keys.indexOf(from as (typeof keys)[number]));
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? keys.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + keys.length) % keys.length;
    this.reportTab.set(keys[next]);
    (this.document.getElementById(`report-tab-${keys[next]}`) as HTMLElement | null)?.focus();
  }

  protected weakness(team: Team | null): string {
    if (!team) return this.i18n.pick('Unbekannt', 'Unknown');
    const groups = ['DEF', 'MID', 'ATT'] as const;
    const weakest = groups
      .map((group) => ({ group, value: team.players.filter((player) => player.positionGroup === group).reduce((sum, player, _, list) => sum + player.overall / Math.max(1, list.length), 0) }))
      .sort((a, b) => a.value - b.value)[0]?.group;
    return weakest === 'DEF' ? this.i18n.pick('Raum hinter der Abwehr', 'Space behind the defence') : weakest === 'MID' ? this.i18n.pick('Aufbau unter Druck', 'Build-up under pressure') : this.i18n.pick('Abschlussqualität', 'Finishing quality');
  }

  protected kickOff(): void {
    const home = this.homeTeam();
    const away = this.awayTeam();
    const fixture = this.matchFixture();
    const settings = this.gs.game()?.settings;
    if (!home || !away || !fixture || this.lineupErrors().length) return;
    this.dismissTutorial();
    this.resumeFailed.set(false);
    if (!this.practice) this.travel.resolveSafeForFixture(fixture.id);
    if (this.selectedMode() === 'instant') {
      this.phase.set('simulating');
      void this.engine.simulateAsync(home, away, fixture.week, this.exhibition?.seed ?? this.stableSeed(fixture.id), fixture.id, this.knockout(), !!this.exhibition?.smallSided, this.managerPerk(this.controlledTeam()?.id ?? home.id)).then((result) => {
        this.result.set(result);
        this.revealed.set([...result.events]);
        this.phase.set('result');
      });
      return;
    }
    void this.enterImmersiveMode(false);
    const lockId = this.playerLock() ? this.playerLockId() || this.starters().find((player) => player.positionGroup !== 'GK')?.id || null : null;
    this.arcade = this.engine.createSession(home, away, {
      mode: this.selectedMode(),
      controllerMode: this.selectedMode() === 'coach' || this.autoStartRequested ? 'auto' : 'human',
      fixtureId: fixture.id,
      controlledTeamId: this.controlledTeam()?.id ?? home.id,
      halfMinutes: this.exhibition?.halfMinutes ?? settings?.matchDuration ?? 3,
      seed: this.exhibition?.seed ?? this.stableSeed(fixture.id),
      difficulty: this.exhibition?.difficulty ?? settings?.difficulty ?? 'normal',
      teammateAi: settings?.teammateAi ?? 'normal',
      // Without any help a keyboard cannot do the lessons: eight directions miss the man and the corner of the goal.
      assist: this.exhibition?.lessonId && this.assist() === 'manual' ? 'balanced' : this.assist(),
      autoSwitch: this.switchPolicy(),
      keeperControl: this.hud.prefs().keeperByHand ? 'manual' : 'auto',
      playerLockId: lockId,
      weather: this.practice ? this.exhibition?.weather ?? 'clear' : this.expectedWeather(),
      inputDevice: this.selectedMode() === 'coach' ? 'ai' : this.inputDevice(),
      camera: { ...this.cameraChoice(), lookAhead: 0.18, shake: settings?.cameraShake ?? true, reducedMotion: this.reducedMotion() },
      knockout: this.knockout(),
      smallSided: !!this.exhibition?.smallSided,
      auras: settings?.auras ?? 'on',
      derby: !!home.rivalTeamIds?.includes(away.id),
      bigMatch: this.knockout(),
    }, this.managerPerk(this.controlledTeam()?.id ?? home.id)?.tacticsRank);
    this.autoEnabled.set(this.arcade.controllerMode === 'auto');
    this.drill = this.createDrill(this.arcade);
    this.drill?.start();
    this.drillHud.set(this.drill?.hud() ?? null);
    this.lessonResult.set(null);
    this.lastDirectPassTick = null;
    this.challengeResult.set(null);
    this.prevHome = this.arcade.homeScore;
    this.prevAway = this.arcade.awayScore;
    this.revealed.set([...this.arcade.events]);
    this.lastAudioEvent = this.arcade.events.length;
    this.resetLowerThirds();
    // A man of the other side we know from before, only in the career and only at a real kick-off.
    const career = this.practice ? null : this.gs.game(), them = home.id === career?.clubId ? away : home, known = career && rivalOf(career, them.id);
    if (known) this.lowerThirds.push(rivalBanner(known.rival.name, known.text, them === home ? 'home' : 'away', (de, en) => this.i18n.pick(de, en)));
    this.initializeMatchProjection();
    this.saveCheckpoint();
    this.phase.set('intro');
    this.audio.startMusic();
    // The walk-on ends itself once it has been shown (see loop); this is only the way out when the 3D view never starts.
    this.introElapsed = 0;
    this.introTimer = setTimeout(() => this.skipIntro(), 30_000);
  }

  private createDrill(match: ArcadeMatch): DrillController | null {
    if (this.exhibition?.training) return new TrainingController(this.exhibition.training, match);
    const lesson = lessonById(this.exhibition?.lessonId);
    if (lesson) return new TutorialController(lesson, match);
    const definition = CHALLENGES.find((candidate) => candidate.id === this.exhibition?.challengeId);
    return definition ? new ChallengeController(definition, match) : null;
  }

  protected resumeMatch(): void {
    const checkpoint = this.resumeOffer();
    const home = this.homeTeam();
    const away = this.awayTeam();
    if (!checkpoint || !home || !away) return;
    this.arcade = this.engine.createSession(home, away, checkpoint.config, this.practice ? 0 : this.gs.manager()?.perks.tactics ?? 0);
    this.arcade.config.camera.reducedMotion = this.reducedMotion();
    this.arcade.config.camera.shake = this.gs.game()?.settings.cameraShake ?? true;
    this.applyCamera();
    renameInCheckpoint(checkpoint, [...home.players, ...away.players]);
    if (!this.arcade.restore(checkpoint)) {
      // The checkpoint of the career is not ours to drop.
      if (!this.practice) this.checkpoints.clear();
      this.resumeOffer.set(null);
      this.resumeFailed.set(true);
      // Leaving the page saves the match it holds, and this one is an empty 0:0.
      this.arcade = null;
      return;
    }
    this.selectedMode.set(this.arcade.config.mode);
    this.autoEnabled.set(this.arcade.controllerMode === 'auto');
    this.prevHome = this.arcade.homeScore;
    this.prevAway = this.arcade.awayScore;
    this.revealed.set([...this.arcade.events]);
    this.lastAudioEvent = this.arcade.events.length;
    this.resetLowerThirds();
    this.initializeMatchProjection();
    if (this.arcade.phase === 'halftime') {
      this.phase.set('halftime');
    } else {
      this.arcade.setPaused(false);
      this.phase.set('match');
      this.playing.set(true);
    }
  }

  protected discardCheckpoint(): void {
    this.checkpoints.clear();
    this.resumeOffer.set(null);
  }

  protected skipIntro(): void {
    if (this.phase() !== 'intro') return;
    if (this.introTimer) clearTimeout(this.introTimer);
    this.introTimer = null;
    this.audio.stopMusic();
    this.audio.whistle();
    if (navigator.userActivation?.isActive) void this.enterImmersiveMode(false);
    this.padGate.close();
    this.phase.set('match');
    this.playing.set(true);
    if (!this.practice && this.selectedMode() === 'play' && !this.autoEnabled() && !this.gs.game()?.settings.controlLearning.introSeen) this.openControls();
  }

  protected openControls(event?: MouseEvent): void {
    const trigger = event?.currentTarget;
    if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    const device = this.lessonDevice();
    this.controlHelp.open('basics', device === 'keyboard' ? undefined : device);
  }

  protected async toggleImmersive(): Promise<void> {
    if (this.document.fullscreenElement) {
      await this.exitImmersiveMode();
      return;
    }
    await this.enterImmersiveMode(true);
  }

  private async startAnimation(canvas: HTMLCanvasElement): Promise<void> {
    if (!this.arcade || this.startingRenderer || this.disposed) return;
    this.startingRenderer = true;
    const match = this.arcade;
    this.graphicsLoading.set(true);
    try {
      await this.portraits.releaseGraphics();
      const { ThreePitchRenderer } = await import('./three-pitch.renderer');
      if (this.disposed || this.arcade !== match || !canvas.isConnected) return;
      const renderer = this.zone.runOutsideAngular(() => new ThreePitchRenderer(canvas, this.graphicsPrefs.prefs()));
      this.renderer = renderer;
      canvas.addEventListener('webglcontextlost', () => this.pauseFor(this.i18n.pick('Grafik unterbrochen. Nach der Wiederherstellung kannst du weiterspielen.', 'Graphics interrupted. You can continue once they are restored.')), { once: true });
      renderer.setCosmetics(this.meta.worn());
      this.applyHud();
      await this.zone.runOutsideAngular(() => renderer.prepare(match, this.phase() === 'intro'));
      if (this.disposed || this.arcade !== match || this.renderer !== renderer) return;
    } catch {
      // A match that is no longer there has nothing to report.
      if (this.disposed || this.arcade !== match) return;
      this.graphicsError.set(this.i18n.locale() === 'de' ? 'Die 3D-Grafik konnte nicht gestartet werden. Aktiviere Hardwarebeschleunigung und versuche es erneut.' : 'Could not start 3D graphics. Enable hardware acceleration and try again.');
      this.renderer?.destroy(); this.renderer = null;
      return;
    } finally {
      this.startingRenderer = false;
      this.graphicsLoading.set(false);
      this.startWaitingMatch(match, canvas);
    }
    this.lastTs = 0;
    this.fixedAccumulator = 0;
    if (!this.currentRenderState) this.initializeMatchProjection();
    this.zone.runOutsideAngular(() => { this.raf = requestAnimationFrame((time) => this.loop(time)); });
  }

  /** A match that took the place of another one while its graphics were loading was turned away then; now it is its turn. */
  private startWaitingMatch(served: ArcadeMatch, canvas: HTMLCanvasElement): void {
    const current = this.canvasRef()?.nativeElement;
    if (this.disposed || this.renderer || !current || (this.arcade === served && current === canvas)) return;
    if (this.phase() === 'match' || this.phase() === 'intro') void this.startAnimation(current);
  }

  private loop(timestamp: number): void {
    if (!this.arcade || (this.phase() !== 'match' && this.phase() !== 'intro')) return;
    if (!this.lastTs) this.lastTs = timestamp;
    const rawDelta = Math.max(0, (timestamp - this.lastTs) / 1000);
    const renderDelta = Math.min(rawDelta, 0.05);
    this.lastTs = timestamp;
    if (this.turnMe?.matches) {
      // The notice to turn the phone covers the pitch: nobody plays on unseen, and no clock runs.
      this.settleInputs();
      this.raf = requestAnimationFrame((time) => this.loop(time));
      return;
    }
    if (this.phase() === 'intro') {
      // The walk-on: nothing is simulated, the renderer stages the teams; at its end the referee blows for kick-off.
      this.introElapsed += renderDelta;
      this.renderer?.renderIntro(this.arcade, this.introElapsed, renderDelta);
      const length = this.arcade.config.camera.reducedMotion ? INTRO_SECONDS_REDUCED : INTRO_SECONDS;
      if (this.introElapsed >= length) this.zone.run(() => this.skipIntro());
      this.raf = requestAnimationFrame((time) => this.loop(time));
      return;
    }
    if (this.arcade.phase === 'goalReplay') {
      this.replayElapsed += renderDelta;
      const pad = connectedGamepad();
      this.padGate.poll(pad?.buttons);
      if (pad?.buttons[0]?.pressed && this.padGate.open(0)) {
        // Neither the button still down from the shot nor the one that cuts the replay short takes the kick-off as well.
        this.padGate.hold(0);
        if (this.replayElapsed > REPLAY_GRACE) {
          this.skipReplay();
          this.raf = requestAnimationFrame((time) => this.loop(time));
          return;
        }
      }
      const frames = this.arcade.replaySnapshots();
      const reduced = this.arcade.config.camera.reducedMotion;
      // First the scorer celebrates in close-up, then the replay slows down towards the finish.
      const celebrate = reduced || !frames.length ? 0 : 2.4;
      // Hit-stop: the frame the ball crossed the line stands for a moment before anything else happens.
      const hitStop = reduced ? 0 : IMPACT_TIME.goalFreeze;
      if (this.replayElapsed < hitStop && this.currentRenderState) {
        // By now the simulation has lined everybody up for the kick-off; the last frame of the replay still has the goal.
        const goal = frames.at(-1), still = goal ? { ...this.currentRenderState, tick: goal.tick, players: goal.players, ball: goal.ball, attackDirection: goal.attackDirection } : this.currentRenderState;
        this.renderer?.render(this.arcade, { previous: still, current: still, alpha: 1, deltaSeconds: renderDelta });
        this.raf = requestAnimationFrame((time) => this.loop(time));
        return;
      }
      const replayElapsed = this.replayElapsed - hitStop;
      const scorer = this.celebrationScorer(frames.at(-1));
      if (replayElapsed < celebrate && scorer && this.renderer) {
        this.renderer.renderCelebration(this.arcade, this.celebrationFrame(frames.at(-1)!, scorer, replayElapsed), scorer, replayElapsed, renderDelta);
        this.raf = requestAnimationFrame((time) => this.loop(time));
        return;
      }
      const playback = replayPlayback(frames.length, Math.max(0, replayElapsed - celebrate), reduced);
      const current = this.currentRenderState ?? this.arcade.renderState();
      const index = Math.max(0, Math.floor(playback.cursor));
      const replay = frames.length ? interpolateThreeReplay(frames[index], frames[Math.min(frames.length - 1, index + 1)], playback.cursor - index, this.replayScratch) : undefined;
      this.renderer?.render(this.arcade, { previous: current, current, alpha: 1, deltaSeconds: renderDelta }, replay);
      if (playback.done) this.skipReplay();
      this.raf = requestAnimationFrame((time) => this.loop(time));
      return;
    }
    if (this.substitutionShown()) {
      // Play is stopped and stays so for these seconds: only the picture goes on.
      const state = this.currentRenderState ?? this.arcade.renderState(), gamepad = connectedGamepad();
      this.padGate.poll(gamepad?.buttons);
      if (!this.playing() || gamepad?.buttons[0]?.pressed && this.padGate.open(0)) this.skipSubstitution();
      this.settleInputs();
      this.syncMatch(timestamp);
      this.renderer?.render(this.arcade, { previous: state, current: state, alpha: 1, deltaSeconds: renderDelta });
      if (!this.renderer?.showsSubstitution) this.skipSubstitution();
      this.raf = requestAnimationFrame((time) => this.loop(time));
      return;
    }
    let steps = 0, discardedMs = 0, inputAt = Infinity, inputToTick = NaN;
    if (this.playing()) {
      const simulationStarted = performance.now();
      const tacticalTimeScale = this.showTactics() ? 0.15 : 1;
      const simulationSpeed = this.selectedMode() === 'coach' && this.autoEnabled() ? this.speed() : 1;
      // A big moment freezes and slows the picture for the player; never in coach fast-forward, drills or with reduced motion.
      const impactScale = simulationSpeed === 1 && !this.drill && !this.arcade.config.camera.reducedMotion ? impactTimeScale((timestamp - this.impactAt) / 1000) : 1;
      const passed = Math.min(rawDelta, 0.5), moving = this.hitStop.take(passed);
      this.stoodStill += (passed - moving) * 1000;
      this.fixedAccumulator += moving * simulationSpeed * tacticalTimeScale * impactScale;
      const mayStop = simulationSpeed === 1 && tacticalTimeScale === 1 && impactScale === 1 && !this.arcade.config.camera.reducedMotion;
      const input = this.arcade.controllerMode === 'human' ? this.readInput() : EMPTY_MATCH_COMMAND;
      while (this.fixedAccumulator >= MATCH_TICK && steps < ARCADE_MATCH_TUNING.maxCatchUpSteps) {
        // Two alternating frames: the one no longer displayed is rewritten in place.
        const spare = this.previousRenderState !== this.currentRenderState ? this.previousRenderState ?? undefined : undefined;
        this.previousRenderState = this.currentRenderState ?? this.arcade.renderState();
        // A new try: a button still down from the last one would kick, slide or trick again at once.
        if (this.drill && this.heldFor !== this.arcade.placedEpoch) this.holdBack();
        const command = this.inputBuffer.consume(input, timestamp - this.stoodStill);
        const eventAt = this.inputBuffer.takeConsumedAt();
        if (eventAt !== null && eventAt < inputAt) {
          inputAt = eventAt;
          inputToTick = Math.max(0, performance.now() - eventAt);
        }
        const before = this.arcade.ball, speedBefore = Math.hypot(before.vx, before.vy, before.vz);
        const eventsBefore = this.arcade.events.length, striker = this.arcade.selectedPlayerId;
        this.impactWatch.before(this.arcade);
        this.arcade.step(MATCH_TICK, command);
        this.impactWatch.after(this.arcade);
        this.touchPick = this.keyPick = null;
        let stop = this.feelBodies(striker);
        // How hard the ball came decides how a save, the woodwork, a block or a goal sounds and feels.
        for (let index = eventsBefore; index < this.arcade.events.length; index++) {
          const kind = eventImpact(this.arcade.events[index]);
          if (!kind) continue;
          const impact = impactOf(kind, speedBefore);
          this.impacts.set(this.arcade.events[index], impact);
          this.renderer?.impact(impact);
          stop = Math.max(stop, impactStop(impact));
        }
        this.drill?.afterStep();
        this.currentRenderState = this.arcade.renderState(spare);
        const ball = this.arcade.ball;
        let lastContact: FootballContact | undefined;
        for (const actor of this.arcade.actors) {
          if (actor.contact?.tick !== this.arcade.tick) continue;
          if (actor.contact.directPass) this.lastDirectPassTick = this.arcade.tick;
          if (!lastContact || actor.player.id === ball.lastTouchPlayerId) lastContact = actor.contact;
        }
        if (lastContact) {
          // When two players touch the ball in a tick, the final contact controls the audible outcome.
          const speed = Math.hypot(ball.vx, ball.vy);
          this.audio.contact(lastContact, speed, this.panAt(lastContact.x));
          // Struck, not just touched. A pass hands the control to its receiver in the same tick, so the player before the step counts.
          if (!lastContact.dribble && speed > 6 && ball.ownerId === null) {
            const shot = this.arcade.activeShot?.releasedTick === this.arcade.tick && !this.arcade.activeShot.deflectedBy;
            const impact = impactOf(shot ? 'shot' : 'pass', speed);
            if (shot) this.renderer?.impact(impact);
            if (ball.lastTouchPlayerId === striker) this.vibrate(shot ? 'shot' : 'kick', impact.strength);
          }
        }
        this.fixedAccumulator -= MATCH_TICK;
        steps++;
        // The picture stands on the tick of the hit; what is left of the frame is played after it.
        if (this.drill?.done || mayStop && this.hitStop.hit(stop)) break;
      }
      if (steps) this.stoodStill = 0;
      this.watchImpacts(timestamp);
      if (this.fixedAccumulator > 0.25) {
        // A delayed GPU frame must not strand the player in a pause menu.
        // Discard wall-clock debt, keeping every simulated tick at exactly 60 Hz.
        const remainder = this.fixedAccumulator % MATCH_TICK;
        discardedMs = (this.fixedAccumulator - remainder) * 1000;
        this.fixedAccumulator = remainder;
        this.renderer?.stepDownQuality();
      }
      if (steps && simulationSpeed === 1 && !this.drill && !this.showTactics() && !this.arcade.config.camera.reducedMotion && this.renderer?.startSubstitution?.()) {
        this.substitutionShown.set(true);
        this.padGate.close();
        this.fixedAccumulator = 0;
      }
      this.syncMatch(timestamp);
      this.lastSimulationCost = performance.now() - simulationStarted;
      if (this.drill) {
        // hud() builds a new object; setting it every frame would run change detection at 60 Hz.
        if (timestamp - this.lastDrillHudAt >= 100 || this.drill.done) { this.lastDrillHudAt = timestamp; this.drillHud.set(this.drill.hud()); }
        this.renderer?.setMarkers(this.drill.markers());
        if (this.drill.done) { this.finishDrill(); return; }
      }
    }
    if((this.arcade.phase as MatchPhase)==='goalReplay') {
      this.settleInputs();
      this.raf=requestAnimationFrame(time=>this.loop(time));
      return;
    }
    const current = this.currentRenderState ?? this.arcade.renderState();
    const previous = this.previousRenderState ?? current;
    const renderStarted = performance.now();
    this.renderer?.render(this.arcade, {
      previous,
      current,
      alpha: Math.max(0, Math.min(1, this.fixedAccumulator / MATCH_TICK)),
      deltaSeconds: renderDelta,
    });
    const presentedAt = performance.now();
    if (this.playing() && rawDelta > 0) this.metrics.record(rawDelta * 1000, this.lastSimulationCost, presentedAt - renderStarted,
      inputAt === Infinity ? NaN : Math.max(0, presentedAt - inputAt), inputToTick, steps, discardedMs);
    if (timestamp - this.lastMetricsAt > 1000) {
      this.lastMetricsAt = timestamp;
      const canvas = this.canvasRef()?.nativeElement;
      if (canvas) {
        canvas.dataset['performance'] = JSON.stringify(this.metrics.summary());
        const actor = this.arcade.actors.find(player => player.player.id === this.arcade!.selectedPlayerId);
        canvas.dataset['matchState'] = JSON.stringify({ tick: this.arcade.tick, attackDirection: this.arcade.currentAttackDirection, rule: this.arcade.rule.phase, controlledId: actor?.player.id, x: actor?.x, y: actor?.y, vx: actor?.vx, vy: actor?.vy, facingX: actor?.facingX, facingY: actor?.facingY, activePlayers: this.arcade.actors.filter(player => player.active).length, lastDirectPassTick: this.lastDirectPassTick, completedPasses: this.arcade.passCompletions[this.arcade.controlledSide] });
        if (this.renderer && 'diagnostics' in this.renderer) canvas.dataset['graphics'] = JSON.stringify(this.renderer.diagnostics());
      }
    }
    if (this.arcade.phase === 'halftime') {
      this.enterHalftime();
      return;
    }
    if (this.arcade.finished) {
      this.finish();
      return;
    }
    if (this.arcade.shootoutPrompt) {
      // The match waits for the player's penalties; the panel drives it from here.
      this.shootoutPrompt.set(this.arcade.shootoutPrompt);
      return;
    }
    this.raf = requestAnimationFrame((time) => this.loop(time));
  }

  protected arcadeHomeName(): string { return this.arcade?.home.shortName ?? ''; }
  protected arcadeAwayName(): string { return this.arcade?.away.shortName ?? ''; }

  /** One penalty: the player's choice goes into the match, the next prompt (or the result) follows. */
  protected takeShootoutKick(choice: { aim?: Aim; power?: boolean; dive?: Aim; timing?: number }): void {
    const arcade = this.arcade;
    if (!arcade) return;
    const outcome = arcade.playShootoutKick(choice);
    if (outcome) {
      const taker = [...arcade.home.players, ...arcade.away.players].find((player) => player.id === outcome.takerId);
      this.shootoutLast.set({ scored: outcome.scored, saved: outcome.saved, offTarget: outcome.offTarget, player: taker ? `${taker.firstName} ${taker.lastName}` : '' });
      this.audio.matchEvent(arcade.events[arcade.events.length - 1]);
    }
    if (arcade.finished) {
      this.shootoutPrompt.set(null);
      this.finish();
    } else this.shootoutPrompt.set(arcade.shootoutPrompt);
  }

  private managerPerk(teamId: string): { teamId: string; tacticsRank: number } | undefined {
    const tacticsRank = this.gs.manager()?.perks.tactics ?? 0;
    return tacticsRank > 0 && !this.practice ? { teamId, tacticsRank } : undefined;
  }

  private syncMatch(timestamp: number, forceView = false): void {
    if (!this.arcade) return;
    this.audio.setCrowdIntensity(this.arcade.phase === 'goalReplay' ? 1 : this.crowdMood.level(this.arcade));
    this.audio.setChant(this.arcade.homeScore > this.arcade.awayScore && this.arcade.phase !== 'goalReplay');
    const eventChanged = this.arcade.events.length !== this.matchView().eventRevision;
    if (eventChanged) this.revealed.set([...this.arcade.events]);
    for (let index = this.lastAudioEvent; index < this.arcade.events.length; index++) {
      const event = this.arcade.events[index];
      const strength = this.impacts.get(event)?.strength;
      this.audio.matchEvent(event, strength);
      this.crowdMood.note(event);
      if (event.side !== this.arcade.controlledSide) continue;
      if (event.type === 'goal') this.vibrate('goal', strength);
      else if (event.type === 'save') this.vibrate('save', strength);
      else if (event.messageKey === 'match.post') this.vibrate('post', strength);
      else if (event.type === 'foul' && event.messageKey !== 'match.offside') this.vibrate('foul');
      else if (event.playerId === this.arcade.selectedPlayerId && eventImpact(event) === 'block') this.vibrate('tackle', strength);
    }
    this.lastAudioEvent = this.arcade.events.length;
    this.queueLowerThirds(timestamp);
    const controlledStats = this.arcade.controlledSide === 'home' ? this.arcade.homeStats : this.arcade.awayStats;
    if (this.pendingPassAttempt >= 0 && controlledStats.passesAttempted > this.pendingPassAttempt) {
      if (!this.practice) this.controlHelp.complete('pass');
      this.pendingPassAttempt = -1;
    }
    if (this.arcade.homeScore > this.prevHome) {
      this.celebrate('home');
      this.prevHome = this.arcade.homeScore;
    }
    if (this.arcade.awayScore > this.prevAway) {
      this.celebrate('away');
      this.prevAway = this.arcade.awayScore;
    }
    const safeRules = ['kickoff', 'throwIn', 'corner', 'goalKick', 'freeKick', 'penalty'];
    if (this.arcade.rule.phase !== this.previousRule && safeRules.includes(this.arcade.rule.phase)) {
      this.saveCheckpoint();
      this.previousRule = this.arcade.rule.phase;
    } else if (this.arcade.rule.phase === 'playing') {
      this.previousRule = 'playing';
    }
    const currentView = this.matchView();
    const immediate = eventChanged || this.arcade.homeScore !== currentView.homeScore || this.arcade.awayScore !== currentView.awayScore || this.arcade.phase !== currentView.phase || this.arcade.rule.phase !== currentView.rulePhase || this.arcade.controllerMode !== currentView.controllerMode;
    if (forceView || immediate || timestamp - this.lastViewSync >= 100) {
      this.matchView.set(this.projectMatchView());
      this.syncHints(timestamp);
      this.lastViewSync = timestamp;
    }
  }

  private syncHints(timestamp: number): void {
    const match = this.arcade!;
    const actor = match.actors.find((candidate) => candidate.player.id === match.selectedPlayerId);
    const owner = match.actors.find((candidate) => candidate.player.id === match.ball.ownerId);
    const side = match.controlledSide, forward = match.currentAttackDirection > 0;
    const ball = { rule: match.rule.phase, restartSide: match.rule.restartSide, side, ballSide: owner?.side ?? null, lastTouch: match.ball.lastTouch };
    const inGoal = !!actor && keepsByHand(match, actor), inHands = !!actor && holdsBall(match, actor), nextInGoal = !inHands && !!keeperIsNext(match);
    const situation = actor ? hintSituation({
      ...ball, indirect: match.rule.indirect, carrying: owner === actor,
      ballDistance: Math.hypot(actor.x - match.ball.x, actor.y - match.ball.y),
      goalDistance: Math.hypot((forward ? FIELD_LENGTH : 0) - actor.x, FIELD_WIDTH / 2 - actor.y), ballHeight: match.ball.z, inGoal: inGoal || nextInGoal, inHands,
    }) : null;
    this.hintState.set({
      situation: this.steadyHint.next(situation, timestamp),
      keeper: keeperCanRush(forward ? match.ball.x : FIELD_LENGTH - match.ball.x),
      ultimate: match.canTriggerUltimate(side),
      locked: !!match.config.playerLockId,
    });
    this.onBall.set(actsOnBall(ball));
    this.keeperRole.set(inHands ? 'hands' : inGoal ? 'goal' : 'field');
  }

  /**
   * Tackles, shoulders, falls and a shot that goes just past, as the last tick left them: camera, turf, ears and hands. Returns the
   * seconds the hardest of them stops the picture for; what happens far from the ball stops nothing. `selected` was steered before the tick.
   */
  private feelBodies(selected: string): number {
    const match = this.arcade!, { hits, nearMiss } = this.impactWatch;
    let stop = 0;
    for (const hit of hits) {
      this.renderer?.impact(hit);
      this.audio.thud(hit.landing ? 'landing' : hit.kind, hit.strength, this.panAt(hit.x), Math.max(0.2, 1 - Math.max(0, hit.ballDistance - STOP_RANGE) / 30));
      if (hit.actorId === selected || hit.victimId === selected || hit.victimId === match.selectedPlayerId) this.vibrate(hit.landing ? 'fall' : hit.kind, hit.landing ? 1 / 3 : hit.strength);
      if (!hit.landing && hit.ballDistance <= STOP_RANGE) stop = Math.max(stop, impactStop(hit));
    }
    if (nearMiss) this.audio.crowdGroan(nearMiss.closeness, nearMiss.side === 'home');
    return stop;
  }

  /** Where a sound lies between the speakers: as the camera sees the pitch. */
  private panAt(x: number): number {
    return Math.max(-0.7, Math.min(0.7, (x - FIELD_LENGTH / 2) / (FIELD_LENGTH / 2) * this.arcade!.currentAttackDirection * 0.7));
  }

  /** Vibration for what the player does himself, on the device he plays with. */
  private vibrate(kind: HapticKind, strength?: number): void {
    if (this.arcade?.controllerMode === 'human') this.haptics.pulse(kind, this.inputDevice(), strength, this.arcade.config.camera.reducedMotion);
  }

  private initializeMatchProjection(): void {
    this.audio.resetContacts();
    this.hitStop.reset();
    this.stoodStill = 0;
    this.crowdMood.reset(this.arcade?.tick);
    this.switchPolicy.set(this.arcade?.config.autoSwitch ?? 'receivers');
    if (!this.arcade) return;
    // A resumed match goes by what is chosen on this device now.
    this.arcade.config.keeperControl = this.hud.prefs().keeperByHand ? 'manual' : 'auto';
    const state = this.arcade.renderState();
    this.previousRenderState = state;
    this.currentRenderState = state;
    this.lastViewSync = 0;
    this.steadyHint.reset(null);
    this.matchView.set(this.projectMatchView());
  }

  private projectMatchView(): PageMatchView {
    if (!this.arcade) return EMPTY_MATCH_VIEW;
    const selected = this.arcade.actors.find((actor) => actor.player.id === this.arcade!.selectedPlayerId);
    return {
      footballMinute: this.arcade.footballMinute,
      homeScore: this.arcade.homeScore,
      awayScore: this.arcade.awayScore,
      phase: this.arcade.phase,
      half: this.arcade.half,
      rulePhase: this.arcade.rule.phase,
      momentumHome: Math.round(this.arcade.ball.x / FIELD_LENGTH * 100),
      controlledPlayerId: this.arcade.selectedPlayerId,
      controlledFitness: selected?.stamina ?? 100,
      controllerMode: this.arcade.controllerMode,
      eventRevision: this.arcade.events.length,
      stoppage: this.arcade.scenarioActive ? 0 : this.arcade.stoppageMinute > 0 || this.arcade.footballMinute >= (this.arcade.half === 1 ? 45 : 90) ? this.arcade.announcedStoppage : 0,
      stoppageMinute: this.arcade.stoppageMinute,
      extraTime: this.arcade.inExtraTime,
      focus: Math.round(this.arcade.focus[this.arcade.controlledSide]),
      hasUltimate: this.arcade.hasUltimate(this.arcade.controlledSide),
      restartSeconds: this.arcade.restartCountdown,
    };
  }

  /** Woodwork and flying saves start the freeze and slow motion, at most once per cooldown. */
  private watchImpacts(timestamp: number): void {
    const events = this.arcade!.events;
    if (events.length < this.impactEventCount) this.impactEventCount = 0;
    for (let index = this.impactEventCount; index < events.length; index++) {
      const event = events[index];
      const flyingSave = event.type === 'save' && this.arcade!.actors.some((actor) => actor.player.id === event.playerId && actor.action === 'keeper-dive');
      if ((event.messageKey === 'match.post' || flyingSave) && timestamp - this.impactAt > IMPACT_TIME.cooldown * 1000) this.impactAt = timestamp;
    }
    this.impactEventCount = events.length;
  }

  private resetLowerThirds(): void {
    this.lowerThirds.clear();
    this.lowerThirdEvent = this.arcade?.events.length ?? 0;
    this.lowerThird.set(null);
  }

  /**
   * Goals, cards, substitutions, injuries and an opponent who adapts are queued as captions. Signature activations get a brief caption
   * when the picture is otherwise clear. The scorer's caption waits until the goal replay is over.
   */
  private queueLowerThirds(timestamp: number): void {
    const match = this.arcade;
    if (!match || this.drill) return;
    for (let index = this.lowerThirdEvent; index < match.events.length; index++) {
      const banner = lowerThirdFor(match.events[index], {
        pick: (de, en) => this.i18n.pick(de, en),
        teamName: (side) => (side === 'home' ? match.home : match.away).shortName,
        score: `${match.homeScore}:${match.awayScore}`,
        shots: match.shotLog,
      });
      if (banner) this.lowerThirds.push(banner);
    }
    this.lowerThirdEvent = match.events.length;
    // A goal turns into its replay in the same frame: the scorer's caption waits until play resumes, so it is seen in full.
    if (this.lowerThirds.advance(timestamp, match.phase === 'goalReplay')) this.lowerThird.set(this.lowerThirds.current);
  }

  /** Red cards of a side so far, for the marks on the scoreboard. */
  protected redCards(side: 'home' | 'away'): number {
    return this.matchStats(side)?.reds ?? 0;
  }

  /** The caption hangs where the drawn HUD left room for it. */
  protected captionStyle(): Record<string, string> {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas?.clientWidth) return {};
    const width = canvas.clientWidth, height = canvas.clientHeight, touch = this.coarsePointer;
    const { x, y, w, h } = hudLayout({ width, height, pixelRatio: 1, touch, mapAspect: FIELD_WIDTH / FIELD_LENGTH }, this.hud.prefs()).caption;
    return { left: `${x}px`, 'max-width': `${w}px`, ...(touch ? { top: `${y}px` } : { bottom: `${height - y - h}px` }) };
  }

  private celebrate(side: 'home' | 'away'): void {
    const scorer = [...(this.arcade?.events ?? [])].reverse().find((event) => event.type === 'goal' && event.side === side);
    const name = scorer?.ownGoal ? this.i18n.pick('Eigentor', 'Own goal') : scorer?.playerName ?? 'GOAL';
    const by = scorer?.params?.['by'], deflected = by ? ` · ${this.i18n.pick('abgefälscht von', 'deflected off')} ${by}` : '';
    this.flash.set(scorer ? `${name} · ${scorer.minute}'${deflected}` : name);
    const frames = this.arcade?.replaySnapshots() ?? [], { length, width } = this.arcade?.pitch ?? { length: FIELD_LENGTH, width: FIELD_WIDTH };
    this.renderer?.triggerGoal(goalEnd(frames, length));
    // The replay camera follows the goal: a long-range strike, a header, a solo run and a tap-in are each shown differently.
    this.renderer?.setReplayShot(pickReplayShot(frames, scorer?.ownGoal ? null : scorer?.playerId ?? null, length, width));
    this.replayElapsed = 0;
    setTimeout(() => this.flash.set(null), 1500);
  }

  protected skipReplay(): void {
    if (!this.arcade || this.arcade.phase !== 'goalReplay') return;
    this.arcade.endReplay();
    this.replayElapsed = 0;
    this.initializeMatchProjection();
  }

  protected skipSubstitution(): void {
    if (!this.substitutionShown()) return;
    this.renderer?.skipSubstitution();
    this.padGate.close();
    this.settleInputs();
    this.substitutionShown.set(false);
  }

  private enterHalftime(): void {
    if (!this.arcade) return;
    this.controlHelp.flushProgress();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.saveCheckpoint();
    this.phase.set('halftime');
    this.audio.whistle();
  }

  protected resumeSecondHalf(): void {
    if (!this.arcade) return;
    if (this.playerLock() && this.playerLockId()) {
      this.arcade.config.playerLockId = this.playerLockId();
      this.arcade.selectedPlayerId = this.playerLockId();
    }
    this.arcade.resumeSecondHalf();
    this.performanceMessage.set('');
    this.initializeMatchProjection();
    this.padGate.close();
    this.phase.set('match');
    this.playing.set(true);
    // The renderer survives half-time; without one the canvas effect starts it.
    if (this.renderer && !this.raf) {
      this.lastTs = 0;
      this.fixedAccumulator = 0;
      this.zone.runOutsideAngular(() => { this.raf = requestAnimationFrame((time) => this.loop(time)); });
    }
  }

  protected togglePlay(): void {
    if (!this.arcade || this.arcade.phase === 'goalReplay' || this.shootoutPrompt()) return;
    this.playing.update((value) => !value);
    this.pauseSection.set('tactics');
    this.showTactics.set(false);
    if (this.playing()) this.padGate.close();
    this.fixedAccumulator = 0;
    this.lastTs = 0;
    this.settleInputs();
    this.arcade.setPaused(!this.playing());
    this.matchView.set(this.projectMatchView());
    if (!this.playing()) { this.controlHelp.flushProgress(); this.saveCheckpoint(); }
    else this.performanceMessage.set('');
  }

  private pauseFor(message: string): void {
    this.controlHelp.flushProgress();
    this.resetInputs();
    // Walk-on and half-time stand still anyway; pausing the engine there would lose its phase.
    if (!this.arcade || this.phase() !== 'match') return;
    this.fixedAccumulator = 0;
    this.lastTs = 0;
    this.playing.set(false);
    this.arcade.setPaused(true);
    this.matchView.set(this.projectMatchView());
    this.performanceMessage.set(message);
    this.saveCheckpoint();
  }

  protected openSubs(): void {
    this.togglePlay();
    this.pauseSection.set('subs');
  }

  /** View and closeness belong to the device: every match starts with them, a continued one too. */
  private cameraChoice(): { preset: MatchCameraPreset; zoom: number } {
    const { cameraView, cameraZoom } = this.hud.prefs();
    return { preset: cameraView === 'ARCADE' ? 'arcade' : cameraView === 'TV' ? 'tv' : cameraView === 'TAKTIK' ? 'tactic' : 'player', zoom: zoomFactor(cameraZoom) };
  }

  private applyCamera(): void {
    if (this.arcade) Object.assign(this.arcade.config.camera, this.cameraChoice());
  }

  private stepZoom(): void {
    const zoom = nextZoom(this.hud.prefs().cameraZoom), step = CAMERA_ZOOMS.find((entry) => entry.key === zoom)!;
    this.hud.update({ cameraZoom: zoom });
    this.zoomNote.set(this.i18n.pick(`Kamera: ${step.de}`, `Camera: ${step.en}`));
    clearTimeout(this.zoomNoteTimer);
    this.zoomNoteTimer = window.setTimeout(() => this.zoomNote.set(null), 1400);
  }

  /** Scorer of the latest goal, or for an own goal the nearest attacker of the scoring side. */
  private celebrationScorer(frame: MatchSnapshot | undefined): string | null {
    if (!this.arcade || !frame) return null;
    const goal = [...this.arcade.events].reverse().find(event => event.type === 'goal');
    if (!goal) return null;
    if (goal.playerId && !goal.ownGoal) return goal.playerId;
    return frame.players.filter(player => player.active && player.side === goal.side)
      .sort((a, b) => Math.hypot(a.x - frame.ball.x, a.y - frame.ball.y) - Math.hypot(b.x - frame.ball.x, b.y - frame.ball.y))[0]?.id ?? null;
  }

  /** The goal moment with the scorer running off to celebrate and the nearest team-mates joining in. */
  private celebrationFrame(frame: MatchSnapshot, scorerId: string, elapsed: number): MatchSnapshot {
    const scorer = frame.players.find(player => player.id === scorerId);
    if (!scorer) return frame;
    // Team-mates and the output frame are chosen once per goal; each call only rewrites the pooled players.
    let cache = this.celebrationCache;
    if (!cache || cache.frame !== frame || cache.scorerId !== scorerId) {
      const mates = new Set(frame.players.filter(player => player.active && player.side === scorer.side && player.id !== scorerId && player.action !== 'keeper-ready')
        .sort((a, b) => Math.hypot(a.x - scorer.x, a.y - scorer.y) - Math.hypot(b.x - scorer.x, b.y - scorer.y)).slice(0, 4).map(player => player.id));
      const players = frame.players.map(player => ({ ...player }));
      cache = this.celebrationCache = { frame, scorerId, mates, out: { ...frame, ball: { ...frame.ball, vx: 0, vy: 0, vz: 0 }, players } };
    }
    const cornerX = scorer.x > 52.5 ? 103 : 2, cornerY = scorer.y > 34 ? 66 : 2;
    const run = Math.min(1, elapsed / 1.6);
    const sx = scorer.x + (cornerX - scorer.x) * run * 0.35, sy = scorer.y + (cornerY - scorer.y) * run * 0.35;
    // A fractional tick keeps poses smooth on 120/144 Hz displays.
    cache.out.tick = frame.tick + elapsed * 60;
    for (let index = 0; index < frame.players.length; index++) {
      const player = frame.players[index];
      const target = Object.assign(cache.out.players[index], player);
      if (player.id === scorerId) {
        Object.assign(target, { x: sx, y: sy, vx: (cornerX - scorer.x) * 0.2 * (1 - run), vy: (cornerY - scorer.y) * 0.2 * (1 - run), facingX: Math.sign(cornerX - scorer.x) || 1, facingY: 0, action: 'celebrate', actionStartedTick: frame.tick + 30 });
        // Legs follow the ground covered; the stride phase used to stay frozen while the scorer glided.
        target.animationDistance = (player.animationDistance ?? 0) + Math.hypot(sx - player.x, sy - player.y);
      } else if (cache.mates.has(player.id)) {
        const mx = player.x + (sx - player.x) * run * 0.6, my = player.y + (sy - player.y) * run * 0.6;
        Object.assign(target, { x: mx, y: my, action: run > 0.7 ? 'celebrate' : 'sprint', actionStartedTick: frame.tick + 60 });
        target.animationDistance = (player.animationDistance ?? 0) + Math.hypot(mx - player.x, my - player.y);
      } else Object.assign(target, { vx: 0, vy: 0, action: 'idle' });
    }
    return cache.out;
  }

  protected cycleSpeed(): void {
    if (this.selectedMode() !== 'coach' || !this.autoEnabled()) return;
    this.speed.update((value) => value === 1 ? 2 : value === 2 ? 4 : 1);
  }

  protected toggleAuto(): void {
    if (!this.arcade || this.arcade.config.mode === 'instant') return;
    const mode = this.arcade.controllerMode === 'auto' ? 'human' : 'auto';
    this.resetInputs();
    this.arcade.setControllerMode(mode);
    this.autoEnabled.set(mode === 'auto');
    this.matchView.set(this.projectMatchView());
    if (mode === 'human') this.speed.set(1);
    this.saveCheckpoint();
  }

  private simulateRemainder(): void {
    if (!this.arcade) return;
    cancelAnimationFrame(this.raf);
    this.arcade.config.mode = 'instant';
    this.arcade.setPaused(false);
    this.arcade.simulateToEnd();
    this.finish();
  }

  private forfeit(): void {
    if (!this.arcade) return;
    cancelAnimationFrame(this.raf);
    this.result.set(this.arcade.forfeitControlled());
    this.revealed.set([...this.result()!.events]);
    this.phase.set('result');
    this.reportAtWhistle();
    this.destroyRenderer();
  }

  private reportAtWhistle(): void {
    const result = this.result();
    if (result && this.exhibition?.reportAtWhistle) this.exhibitions.report(result);
  }

  private finish(): void {
    if (!this.arcade) return;
    this.controlHelp.flushProgress();
    cancelAnimationFrame(this.raf);
    const result = this.arcade.result();
    result.week = this.gs.nextFixture()?.week ?? result.week;
    this.result.set(result);
    this.revealed.set([...result.events]);
    this.phase.set('result');
    this.reportAtWhistle();
    this.destroyRenderer();
    this.audio.whistle();
  }

  private finishDrill(): void {
    const drill = this.drill;
    if (drill instanceof ChallengeController) this.finishChallenge(drill);
    else if (drill instanceof TutorialController) this.lessonResult.set({ lesson: drill.lesson, progress: completeLesson(this.store, drill.lesson.id) });
    else return;
    cancelAnimationFrame(this.raf);
    this.drill = null;
    this.drillHud.set(null);
    this.phase.set('result');
    this.destroyRenderer();
    this.audio.whistle();
  }

  /** Medals and records are a matter of the challenges alone. */
  private finishChallenge(challenge: ChallengeController): void {
    const outcome = challenge.outcome();
    const newBest = saveChallengeResult(this.store, outcome);
    this.meta.record({ type: 'challenge', id: outcome.id, medal: outcome.medal });
    const { definition } = challenge, best = loadChallengeRecords(this.store)[outcome.id]?.best;
    this.challengeResult.set({ outcome, newBest, title: { de: definition.de, en: definition.en }, score: scoreText(definition, outcome.score), best: best === undefined ? null : scoreText(definition, best) });
  }

  /** Another lesson is another match: the page is opened afresh for it. */
  protected async playLesson(lesson: Lesson): Promise<void> {
    const { returnUrl = '/tutorial', returnLabel = { de: 'Alle Lektionen', en: 'All lessons' } } = this.exhibition ?? {};
    const request = lessonRequest(lesson, { returnUrl, returnLabel });
    this.goesOnPlaying = true;
    this.exhibitions.start(request);
    await this.router.navigateByUrl('/tutorial', { skipLocationChange: true });
    await this.router.navigateByUrl('/play', { state: drillState(request) });
  }

  /** Places the running try again at once, where the drill knows such a thing. */
  protected repeatDrill(): void {
    if (!this.drill?.repeat || !this.livePlay()) return;
    this.drill.repeat();
    this.holdBack();
  }

  /** The same from the pause menu: play goes on with it. */
  protected repeatFromMenu(): void {
    this.togglePlay();
    this.repeatDrill();
  }

  protected retryDrill(): void {
    this.challengeResult.set(null);
    this.reset();
    this.kickOff();
    this.skipIntro();
  }

  protected async confirm(playerId?: string): Promise<void> {
    const result = this.result();
    if (!result || this.committing()) return;
    if (this.practice && this.exhibition && !this.exhibition.rematch) {
      // A quick match counts for the meta layer; Legends matches are counted by the Legends service.
      if (!this.exhibition.id.startsWith('legends-') && !this.exhibition.id.startsWith('draft-')) {
        const home = this.exhibition.controlledTeamId === result.homeTeamId;
        this.meta.record({ type: 'exhibition-match', goalsFor: home ? result.homeScore : result.awayScore, goalsAgainst: home ? result.awayScore : result.homeScore });
      }
      this.exhibitions.report(result);
      this.reset();
      await this.router.navigateByUrl(this.exhibition.returnUrl);
      return;
    }
    if (this.practice) { this.reset(); this.kickOff(); this.skipIntro(); return; }
    this.committing.set(true);
    this.commitRejected.set(false);
    const checkpoints = this.checkpoints;
    const fixtureId = result.fixtureId;
    const committed = await this.season.commitWeek(result, () => checkpoints.takeClearOperations(fixtureId));
    if (!committed) {
      this.committing.set(false);
      this.commitRejected.set(true);
      return;
    }
    this.reset();
    if (playerId && this.gs.squad().some((player) => player.id === playerId)) {
      await this.router.navigate(['/squad'], { queryParams: { player: playerId } });
    } else await this.router.navigateByUrl(this.gs.seasonOver() ? '/season-review' : '/');
  }

  protected currentMentality(): Mentality | undefined { return this.arcade?.controlledTeam.tactics.mentality; }
  protected currentPressing(): PressingIntensity | undefined { return this.arcade?.controlledTeam.tactics.pressing; }
  protected currentWidth(): Width | undefined { return this.arcade?.controlledTeam.tactics.width; }
  protected currentCounter(): boolean { return !!this.arcade?.controlledTeam.tactics.counterAttack; }
  protected setMentality(value: Mentality): void { this.arcade?.setMentality(value); }
  protected setPressing(value: PressingIntensity): void { this.arcade?.setPressing(value); }
  protected setWidth(value: Width): void { this.arcade?.setWidth(value); }
  protected toggleCounter(): void { this.arcade?.toggleCounter(); }

  protected onPitchPlayers(): Player[] {
    return this.arcade?.actors.filter((actor) => actor.active && actor.side === this.arcade!.controlledSide).map((actor) => actor.player) ?? [];
  }
  protected benchPlayers(): Player[] { return this.arcade?.bench() ?? []; }
  protected subsRemaining(): number { return this.arcade ? Math.max(0, 5 - this.arcade.subsUsed) : 0; }
  protected matchStats(side: 'home' | 'away') { return side === 'home' ? this.arcade?.homeStats : this.arcade?.awayStats; }
  /** Shots of the match so far, for the half-time charts. */
  protected shotsSoFar(): readonly ShotRecord[] { return this.arcade?.shotLog ?? []; }
  /** The shirts of both sides as chart colours; a shirt that would vanish on the dark panel is lightened. */
  protected readonly chartColors = computed(() => {
    const home = this.homeTeam(), away = this.awayTeam();
    if (this.hud.prefs().safeColors || !home || !away) return SAFE_TEAM_COLORS;
    const kits = resolveMatchKits(home, away);
    const readable = (kit: typeof kits.home) => contrastRatio(kit.shirt, '#0d222b') >= 3 ? kit.shirt : contrastRatio(kit.secondary, '#0d222b') >= 3 ? kit.secondary : mixHex(kit.shirt, '#f3f6ec', 0.6);
    const homeColor = readable(kits.home);
    // Dark kits may both fall back to the same trim colour; the graphics still need two sides.
    const alike = (color: string) => [1, 3, 5].reduce((sum, at) => sum + Math.abs(parseInt(color.slice(at, at + 2), 16) - parseInt(homeColor.slice(at, at + 2), 16)), 0) < 120;
    const awayColor = [readable(kits.away), kits.away.secondary, '#f3f6ec', SAFE_TEAM_COLORS.away].find((color) => contrastRatio(color, '#0d222b') >= 3 && !alike(color));
    return { home: homeColor, away: awayColor ?? SAFE_TEAM_COLORS.away };
  });

  protected motmName(): string {
    const result = this.result();
    if (!result?.manOfTheMatchId) return '—';
    const player = [this.homeTeam(), this.awayTeam()].flatMap((team) => team?.players ?? []).find((candidate) => candidate.id === result.manOfTheMatchId);
    return player ? playerName(player) : '—';
  }

  protected playerRatings() {
    const result = this.result();
    const club = this.controlledTeam();
    if (!result || !club) return [];
    return club.players
      .filter((player) => result.ratings[player.id] !== undefined)
      .map((player) => ({ player, rating: result.ratings[player.id], contribution: result.contributions[player.id], motm: player.id === result.manOfTheMatchId }))
      .sort((a, b) => b.rating - a.rating);
  }

  protected setTouchAction(action: TouchAction, active: boolean): void {
    this.inputBuffer.set(`touch-${action}`, action === 'switch' ? 'switchPlayer' : action, active, performance.now());
    if (active) {
      this.touchEdges.add(action);
      this.updateInputDevice('touch');
    }
    this.touchActions.update((current) => ({ ...current, [action]: active }));
  }

  protected moveTouch([x, y]: readonly [number, number]): void {
    if (x !== this.touchX() || y !== this.touchY()) this.inputBuffer.noteDirection(performance.now());
    this.touchX.set(x);
    this.touchY.set(y);
    if (x || y) this.updateInputDevice('touch');
  }

  /** A swipe on the switch button is the flick of a right stick: it stays until a tick has seen it. */
  protected pickByTouch(direction: readonly [number, number]): void {
    this.touchPick = direction;
    this.updateInputDevice('touch');
  }

  private readInput(): MatchCommand {
    const gamepad = connectedGamepad();
    this.padGate.poll(gamepad?.buttons);
    const down = (button: number) => !!gamepad?.buttons[button]?.pressed && this.padGate.open(button);
    const again = this.repeatButton() !== null && down(REPEAT_BUTTON);
    if (again && !this.repeatHeld) this.repeatDrill();
    this.repeatHeld = again;
    const closer = zoomButtonFor(this.controlPrefs.prefs()) !== null && down(ZOOM_BUTTON);
    if (closer && !this.zoomHeld) this.stepZoom();
    this.zoomHeld = closer;
    const [axisX, axisY] = radialAxes(gamepad?.axes[0] ?? 0, gamepad?.axes[1] ?? 0);
    const [pickX, pickY] = radialAxes(gamepad?.axes[2] ?? 0, gamepad?.axes[3] ?? 0);
    // Keyboard: T/G/V/B pick the team-mate up/down/left/right, the same as a flick of the right stick.
    const pickHeld = (key: string | undefined) => (key && (this.keys.has(key) || this.edgeKeys.has(key)) ? 1 : 0);
    const prefs = this.controlPrefs.prefs(), pickKeys = freePickKeys(prefs);
    const pickKeyX = pickHeld(pickKeys.right) - pickHeld(pickKeys.left);
    const pickKeyY = pickHeld(pickKeys.down) - pickHeld(pickKeys.up);
    if (pickKeyX || pickKeyY) this.keyPick = [pickKeyX, pickKeyY];
    const held = (direction: 'up' | 'down' | 'left' | 'right') => keysFor(prefs, `move-${direction}`).some((key) => this.keys.has(key)) ? 1 : 0;
    const keyboardX = held('right') - held('left');
    const keyboardY = held('down') - held('up');
    const touches = this.touchActions();
    const gamepadActive = !!gamepad && (Math.abs(axisX) + Math.abs(axisY) > 0 || gamepad.buttons.some((button) => button.pressed));
    if (gamepadActive) {
      this.gamepadSeen = true;
      this.updateInputDevice('gamepad');
    } else if (this.touchX() || this.touchY() || Object.values(touches).some(Boolean)) this.updateInputDevice('touch');
    else if (this.keys.size) this.updateInputDevice('keyboard');
    const moveX = clampInput(keyboardX + axisX + this.touchX());
    const moveY = clampInput(keyboardY + axisY + this.touchY());
    const pressed = (action: ButtonAction): boolean => {
      const button = buttonFor(prefs, action);
      this.inputBuffer.set(`gamepad-${action}`, action === 'switch' ? 'switchPlayer' : action, down(button), performance.now());
      return keysFor(prefs, action).some((key) => this.keys.has(key) || this.edgeKeys.has(key)) || down(button) || touches[action] || this.touchEdges.has(action as TouchAction);
    };
    const pass = pressed('pass');
    const arcade = this.arcade;
    if (pass && !this.previousLearningPass && arcade && arcade.ball.ownerId === arcade.selectedPlayerId) {
      const stats = arcade.controlledSide === 'home' ? arcade.homeStats : arcade.awayStats;
      this.pendingPassAttempt = stats.passesAttempted;
    }
    this.previousLearningPass = pass;
    const sprint = pressed('sprint'), through = pressed('through'), lob = pressed('lob'), shoot = pressed('shoot');
    // While a kick is charged the right stick aims it (and the left one bends it); otherwise it picks a team-mate.
    const previous = arcade?.previousInput;
    const charging = pass || through || lob || shoot || !!(previous?.pass || previous?.through || previous?.lob || previous?.shoot);
    const aim = this.aimMemory.hold(charging, aimFromSticks(charging, pickX, pickY, moveX, moveY), performance.now());
    const command: MatchCommand = {
      moveX,
      moveY,
      aimX: aim.aimX,
      aimY: aim.aimY,
      curl: aim.curl,
      sprint,
      pass,
      through,
      lob,
      shoot,
      skill: pressed('skill'),
      switchPlayer: pressed('switch'),
      keeperRush: pressed('through'),
      jockey: pressed('jockey'),
      ultimate: pressed('ultimate'),
      modifier: pressed('modifier'),
      request: pressed('request'),
      pickX: this.touchPick?.[0] ?? this.keyPick?.[0] ?? (aim.aiming ? 0 : pickX),
      pickY: this.touchPick?.[1] ?? this.keyPick?.[1] ?? (aim.aiming ? 0 : pickY),
      tacticX: 0,
      tacticY: 0,
      pause: false,
      device: this.inputDevice(),
    };
    this.edgeKeys.clear();
    this.touchEdges.clear();
    return command;
  }

  private captureKeyboard(code: string, active: boolean): void {
    const prefs = this.controlPrefs.prefs();
    const at = performance.now();
    if (BINDABLE_ACTIONS.some(action => action.startsWith('move-') && keysFor(prefs, action).includes(code))) this.inputBuffer.noteDirection(at);
    for (const action of BUTTON_ACTIONS) {
      if (keysFor(prefs, action).includes(code)) this.inputBuffer.set(`key-${code}`, (action === 'switch' ? 'switchPlayer' : action) as BufferedButton, active, at);
    }
  }

  private updateInputDevice(device: HumanInputDevice): void {
    this.lastDevice.note(device);
    if (this.practice || this.toldDevice === device) return;
    this.toldDevice = device;
    this.controlHelp.setDevice(device);
  }

  private validateLineup(team: Team | null): string[] {
    if (!team) return [this.i18n.pick('Kein Team zum Steuern gefunden.', 'There is no team for you to control.')];
    const ids = team.formation.slots.map((slot) => slot.playerId).filter((id): id is string => !!id);
    const players = ids.map((id) => team.players.find((player) => player.id === id)).filter((player): player is Player => !!player);
    const errors: string[] = [];
    // Five-a-side lines up five, every other match eleven.
    const size = this.exhibition?.smallSided ? 5 : 11;
    if (ids.length !== size || players.length !== size) errors.push(size === 11 ? this.i18n.pick('Die Startelf muss exakt elf gültige Spieler enthalten.', 'The starting line-up needs exactly eleven valid players.')
      : this.i18n.pick('Fünf gegen fünf braucht genau fünf gültige Spieler.', 'Five-a-side needs exactly five valid players.'));
    if (new Set(ids).size !== ids.length) errors.push(this.i18n.pick('Ein Spieler ist mehrfach aufgestellt.', 'A player has been picked more than once.'));
    if (players.filter((player) => player.positionGroup === 'GK').length !== 1) errors.push(this.i18n.pick('Die Startelf benötigt genau einen Torwart.', 'The starting line-up needs exactly one goalkeeper.'));
    if (players.some((player) => player.injuryWeeks > 0)) errors.push(this.i18n.pick('Verletzte Spieler müssen aus der Startelf entfernt werden.', 'Injured players have to leave the starting line-up.'));
    return errors;
  }

  /** The state is captured now; serialisation and storage wait for idle time outside the frame. */
  private saveCheckpoint(): void {
    if (!this.arcade) return;
    if (!this.practice) this.checkpoints.saveWhenIdle(this.arcade.checkpoint());
    else if (this.phase() !== 'result') this.exhibition?.onCheckpoint?.(this.arcade.checkpoint());
  }

  /** A new try: a press from the one before no longer counts, but whoever is running runs on. Keys, sticks and thumbs stay where they are. */
  private holdBack(): void {
    this.heldFor = this.arcade?.placedEpoch ?? -1;
    this.inputBuffer.holdBack();
    this.aimMemory.clear();
    this.edgeKeys.clear();
    this.touchEdges.clear();
    this.touchPick = this.keyPick = null;
    this.previousLearningPass = false;
    this.pendingPassAttempt = -1;
  }

  /** Before and after a pause, a replay or a substitution: the keys that are still down go on steering, for the browser will not report them again. */
  private settleInputs(): void {
    const down = [...this.keys];
    this.resetInputs();
    for (const code of down) { this.keys.add(code); this.captureKeyboard(code, true); }
    this.inputBuffer.holdBack();
  }

  private resetInputs(): void {
    this.inputBuffer.clear();
    this.aimMemory.clear();
    this.keys.clear();
    this.edgeKeys.clear();
    this.touchEdges.clear();
    this.touchPick = this.keyPick = null;
    this.previousLearningPass = false;
    this.pendingPassAttempt = -1;
    this.touchX.set(0);
    this.touchY.set(0);
    this.touchActions.set({ sprint: false, pass: false, through: false, lob: false, shoot: false, skill: false, switch: false, jockey: false, ultimate: false, modifier: false, request: false });
  }

  private async enterImmersiveMode(force: boolean): Promise<void> {
    if (!this.isTouchDevice()) return;
    if (!force && !this.isInstalledApp()) return;

    const root = this.document.documentElement;
    try {
      if (!this.document.fullscreenElement && root.requestFullscreen) {
        await root.requestFullscreen({ navigationUI: 'hide' });
      }
    } catch {
      // Installed PWAs and iOS can already be immersive without exposing the API.
    }

    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape') => Promise<void>;
    };
    try {
      await orientation.lock?.('landscape');
    } catch {
      // Orientation locking is optional and browser-dependent.
    }
  }

  private async exitImmersiveMode(): Promise<void> {
    const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
    try {
      orientation.unlock?.();
    } catch {
      // No-op on browsers that keep the installed-app orientation.
    }
    try {
      if (this.document.fullscreenElement && this.document.exitFullscreen) await this.document.exitFullscreen();
    } catch {
      // The operating system can own fullscreen state after an app switch.
    }
  }

  private isInstalledApp(): boolean {
    const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
    return navigatorWithStandalone.standalone === true
      || matchMedia('(display-mode: fullscreen)').matches
      || matchMedia('(display-mode: standalone)').matches;
  }

  /** Same question the stylesheets ask: thumbs on the picture or a mouse in front of it. */
  protected readonly coarsePointer = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  /** The question with which mobile-match.scss shows `.rotate-notice`. */
  private readonly turnMe = typeof matchMedia === 'function' ? matchMedia('(orientation: portrait) and (pointer: coarse)') : null;

  private isTouchDevice(): boolean {
    return navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  }

  private reset(): void {
    if (this.introTimer) clearTimeout(this.introTimer);
    cancelAnimationFrame(this.raf);
    this.destroyRenderer();
    this.arcade = null;
    this.previousRenderState = null;
    this.currentRenderState = null;
    this.matchView.set(EMPTY_MATCH_VIEW);
    this.autoEnabled.set(false);
    this.result.set(null);
    this.revealed.set([]);
    this.committing.set(false);
    this.commitRejected.set(false);
    this.phase.set('preview');
    this.audio.stopMusic();
    this.audio.stopCrowd();
  }

  private destroyRenderer(): void {
    this.renderer?.destroy();
    this.renderer = null;
    this.raf = 0;
  }

  private stableSeed(value: string): number {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index++) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  private colorDistance(first: string, second: string): number {
    const parse = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    const a = parse(first);
    const b = parse(second);
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }

  ngOnDestroy(): void {
    this.controlHelp.flushProgress();
    this.checkpoints.flush();
    window.removeEventListener('pagehide', this.flushCheckpoint);
    this.disposed = true;
    // Otherwise "Play now" in the main menu would bring this lesson or challenge back instead of a match.
    if (this.exhibition && this.exhibitions.current() === this.exhibition) this.exhibitions.clear();
    if (this.introTimer) clearTimeout(this.introTimer);
    cancelAnimationFrame(this.raf);
    this.destroyRenderer();
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
    window.removeEventListener('blur', this.blur);
    window.removeEventListener('gamepaddisconnected', this.gamepadDisconnected);
    document.removeEventListener('visibilitychange', this.visibilityChange);
    document.removeEventListener('fullscreenchange', this.fullscreenChange);
    this.document.body.classList.remove('match-immersive');
    this.meta.quiet.set(false);
    if (!this.goesOnPlaying) void this.exitImmersiveMode();
    this.audio.stopMusic();
    this.audio.stopCrowd();
  }

  protected setSwitchPolicy(policy: SwitchPolicy): void {
    this.switchPolicy.set(policy);
    if (this.arcade) this.arcade.config.autoSwitch = policy;
  }
}

function clampInput(value: number): number {
  return Math.max(-1, Math.min(1, value));
}

function radialAxes(x: number, y: number): [number, number] {
  const deadzone = 0.18;
  const magnitude = Math.hypot(x, y);
  if (magnitude <= deadzone) return [0, 0];
  const normalized = Math.min(1, (magnitude - deadzone) / (1 - deadzone));
  const curved = Math.pow(normalized, 1.12);
  return [x / magnitude * curved, y / magnitude * curved];
}

