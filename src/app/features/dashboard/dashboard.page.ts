import { ChangeDetectionStrategy, Component, DOCUMENT, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CUP_ROUND_LABELS } from '../../core/career/cup';
import { tierOfTeam } from '../../core/career/finance';
import { rivalryBetween } from '../../core/career/rivalry';
import { weatherFor } from '../../core/football/weather';
import { playerName } from '../../core/ratings';
import { personalGoalLabel } from '../../core/rpg/personal-goal';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { createClubVisualIdentity, hash32 } from '../../core/visual-identity';
import { CupTie } from '../../models/career.model';
import { CareerObjective } from '../../models/game.model';
import { Fixture } from '../../models/league.model';
import { Player } from '../../models/player.model';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { IconComponent } from '../../shared/components/icon.component';
import { MiniKitComponent } from '../../shared/components/mini-kit.component';
import { KIT } from '../../shared/kit/kit';
import { StrokeComponent, TallyComponent } from '../../shared/kit/progress';
import { RoomComponent } from '../../shared/kit/room';
import { KitDialog } from '../../shared/kit/sheet';
import { MoneyComponent } from '../../shared/kit/small';
import { ModalDirective } from '../../shared/modal.directive';
import { objectiveLabel, objectiveProgress } from '../../shared/objective-labels';
import { PennantComponent } from '../../shared/components/pennant.component';
import { PeopleComponent } from './people.component';
import { ALL_DONE, Line, ODDS, PAPERS, SEASON_DONE, SEATS, WEEK_OFF, moodLines, remark, starLine } from './remarks';
import { todosOf } from './todos';

type Result = 'W' | 'D' | 'L';
const WEATHER = { clear: ['trocken', 'dry'], rain: ['Regen', 'rain'], storm: ['Sturm', 'storm'], snow: ['Schnee', 'snow'] } as const satisfies Record<string, Line>;

/** The coach's office: tonight's ticket is the one big thing, everything else is told quietly around it. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, KIT, RoomComponent, StrokeComponent, TallyComponent, MoneyComponent, KitDialog, ModalDirective, IconComponent, ClubCrestComponent, MiniKitComponent, PennantComponent, PeopleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage {
  protected readonly gs = inject(GameStateService);
  protected readonly i18n = inject(I18nService);
  private readonly base = inject(DOCUMENT).baseURI;
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly playerName = playerName;

  /** The same club has the same line of thought every season anew. */
  private readonly seed = computed(() => hash32(`${this.gs.game()?.clubId}|${this.gs.season()}`) % 9973);
  private say(lines: readonly Line[]): string { return this.pick(remark(lines, this.seed(), this.gs.currentWeek())); }
  protected pick(line: Line): string { return this.i18n.pick(line[0], line[1]); }
  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
  /** Not in the style sheet, or it would be fetched ahead with everything else. */
  protected picture(name: string): string { return `url("${new URL(`assets/menu/rooms/${name}.webp`, this.base).href}")`; }

  // ---- the ticket ----
  protected readonly match = computed(() => {
    const game = this.gs.game(), club = this.gs.playerTeam(), fixture = this.gs.nextFixture();
    const other = game && club && fixture ? this.gs.teamById(fixture.homeTeamId === club.id ? fixture.awayTeamId : fixture.homeTeamId) : undefined;
    if (!game || !club || !fixture || !other) return null;
    const home = fixture.homeTeamId === club.id, cup = fixture.competition === 'cup', weather = weatherFor(hash32(`${fixture.id}|weather`) % 10, fixture.week, game.league.totalWeeks);
    const sides = [club, other].map((team) => {
      const rank = this.gs.standings().findIndex((row) => row.teamId === team.id) + 1;
      // The longest word decides how large the name can be painted.
      const longest = Math.max(7, ...team.name.split(/[\s-]+/).map((word) => word.length));
      return { team, longest, form: this.formFor(team.id), rating: strength(team.players), place: rank ? this.text(`Platz ${rank}`, ordinal(rank)) : this.text(`${tierOfTeam(game, team.id)}. Liga`, `Division ${tierOfTeam(game, team.id)}`) };
    });
    const ground = cup ? SEATS.cup : home ? SEATS.home : SEATS.away, sky = weather === 'snow' ? SEATS.snow : weather === 'clear' ? [] : SEATS.rain;
    return {
      fixture, home, cup, sides, other,
      title: cup ? this.cupLabel(fixture as CupTie) : this.text(`${fixture.week}. Spieltag`, `Matchday ${fixture.week}`),
      place: home ? this.text('Heimspiel', 'At home') : this.text('Auswärts', 'Away'),
      weather: this.pick(WEATHER[weather]),
      // The cup is played in the middle of the week, before the league.
      day: cup ? this.text('Mittwoch', 'Wednesday') : this.text('Samstag', 'Saturday'),
      time: kickOff(fixture),
      derby: !!rivalryBetween(game, club.id, other.id),
      seat: this.say(sky.length && this.gs.currentWeek() % 2 ? sky : ground),
    };
  });
  /** No match: either the season is over or only the others play. */
  protected readonly rest = computed(() => (this.gs.seasonOver()
    ? { over: true, title: this.text('Die Saison ist gespielt', 'The season is over'), line: this.say(SEASON_DONE) }
    : { over: false, title: this.text('Spielfrei', 'No match this week'), line: this.say(WEEK_OFF) }));
  protected readonly rank = computed(() => this.gs.standings().findIndex((row) => row.teamId === this.gs.playerTeam()?.id) + 1);

  protected readonly points = computed(() => this.gs.standings()[this.rank() - 1]?.points ?? 0);

  private cupLabel(tie: CupTie): string {
    const cup = this.gs.game()!.cup, key = cup.rounds.find((round) => round.round === tie.round)?.key;
    return key ? `${cup.name}, ${this.text(CUP_ROUND_LABELS[key].de, CUP_ROUND_LABELS[key].en)}` : cup.name;
  }

  // ---- chalk on the wall ----
  /** The own club in the middle; the two outer rows are only for pages with room for five. */
  protected readonly table = computed(() => {
    const rows = this.gs.standings(), own = this.rank() - 1, from = (count: number) => Math.max(0, Math.min(rows.length - count, own - Math.floor(count / 2))), first = from(5), inner = from(3);
    return rows.slice(first, first + 5).map((row, i) => ({ ...row, rank: first + i + 1, own: first + i === own, far: first + i < inner || first + i >= inner + 3 }));
  });
  protected readonly gauges = computed(() => {
    const squad = this.gs.squad(), value = (name: string, number: number) => ({ name, value: Math.round(number), tone: number >= 70 ? 'good' as const : number >= 45 ? 'middle' as const : 'poor' as const });
    return [value(this.text('Fitness', 'Fitness'), average(squad.map((player) => player.fitness))), value(this.text('Moral', 'Morale'), average(squad.map((player) => player.morale))),
      value(this.text('Teamgeist', 'Spirit'), this.gs.game()?.dressingRoom?.spirit ?? 60), value(this.text('Vorstand', 'Board'), this.gs.game()?.board?.confidence ?? 60)];
  });
  protected readonly mood = computed(() => {
    const [fitness, morale, spirit, board] = this.gauges().map((gauge) => gauge.value);
    return this.say(moodLines({ first: this.gs.season() === 1 && !this.gs.game()?.results.length, board, fitness, morale, spirit, injured: this.gs.squad().filter((player) => player.injuryWeeks > 0).length, form: this.formFor(this.gs.playerTeam()?.id ?? '') }));
  });

  // ---- one nail: the star of the team and the paper take turns where there is no room for both ----
  protected readonly star = computed(() => {
    const player = [...this.gs.squad()].sort((a, b) => b.overall + b.form * 1.5 - (a.overall + a.form * 1.5))[0] as Player | undefined;
    if (!player) return null;
    const goal = player.personalGoal;
    // The back of a shirt has room for one word, and nobody counts more than three bundles of strokes.
    const back = (player.lastName || playerName(player)).split(' ').at(-1)!;
    return { player, goal, back, many: goal.target > 15, line: this.pick(starLine(goal, this.seed(), this.gs.currentWeek())), label: `${personalGoalLabel(goal.type, this.i18n.locale())}: ${goal.progress} ${this.text('von', 'of')} ${goal.target}` };
  });
  protected readonly paper = computed(() => this.pick(PAPERS[hash32(`${this.gs.game()?.clubId}|paper`) % PAPERS.length]));
  protected readonly stories = computed(() => {
    const news = this.gs.news().map((item) => ({ week: item.week, title: this.i18n.t(item.titleKey, item.params), text: this.i18n.t(item.bodyKey, item.params), odd: false }));
    const [title, text] = ODDS[(this.seed() + this.gs.currentWeek()) % ODDS.length];
    return [...news, { week: this.gs.currentWeek(), title: this.pick(title), text: this.pick(text), odd: true }];
  });
  protected readonly paged = computed(() => this.stories().length > 1);
  private readonly turned = signal<'star' | 'paper' | null>(null);
  /** Every other week the paper hangs in front. */
  protected readonly front = computed(() => this.turned() ?? (this.gs.news().length > 1 && this.gs.currentWeek() % 2 === 0 ? 'paper' : 'star'));
  private readonly leaf = signal(0);
  protected readonly page = computed(() => Math.min(this.leaf(), this.stories().length - 1));
  protected readonly story = computed(() => this.stories()[this.page()]);
  /** The button goes with the thing it hung on; the one on the other thing takes over the focus. */
  protected show(what: 'star' | 'paper'): void {
    this.turned.set(what);
    afterNextRender(() => this.host.querySelector<HTMLElement>(what === 'star' ? '.star .turn' : '.leaves .turn')?.focus({ preventScroll: true }), { injector: this.injector });
  }
  protected turn(by: number): void { this.turned.set('paper'); this.leaf.set((this.page() + by + this.stories().length) % this.stories().length); }

  // ---- the cork board ----
  protected readonly todos = computed(() => (this.gs.game() ? todosOf(this.gs.game()!) : []));
  protected readonly allTodos = signal(false);
  protected readonly shownTodos = computed(() => (this.allTodos() ? this.todos() : this.todos().slice(0, 3)));
  protected readonly folded = computed(() => this.todos().length > 3);
  protected readonly done = computed(() => this.say(ALL_DONE));
  protected readonly week = computed(() => {
    const game = this.gs.game(), club = this.gs.playerTeam();
    if (!game || !club) return [];
    const now = game.league.currentWeek, next = this.gs.nextFixture(), training = game.trainingWeek, press = game.press?.current;
    const name = (fixture: Fixture) => this.gs.teamById(fixture.homeTeamId === club.id ? fixture.awayTeamId : fixture.homeTeamId)?.name ?? '';
    const league = game.league.fixtures.find((one) => one.week === now && !one.played && (one.homeTeamId === club.id || one.awayTeamId === club.id));
    const days: { day: Line; what: string; done?: boolean; now?: boolean }[] = [];
    if (training && !this.gs.seasonOver()) days.push({ day: ['Mo', 'Mon'], what: `Training ${training.slotsUsed}/${training.maxSlots}`, done: training.slotsUsed >= training.maxSlots });
    if (next?.competition === 'cup') days.push({ day: ['Mi', 'Wed'], what: this.text(`Pokal: ${name(next)}`, `Cup: ${name(next)}`), now: true });
    if (press && press.week === now) days.push({ day: ['Do', 'Thu'], what: this.text('Presse', 'Press'), done: press.answer !== null });
    if (league) days.push({ day: ['Sa', 'Sat'], what: name(league), now: next?.competition !== 'cup' });
    else if (!this.gs.seasonOver()) days.push({ day: ['Sa', 'Sat'], what: this.text('frei', 'day off') });
    return days;
  });
  protected readonly missions = computed(() => (this.gs.game()?.objectives ?? []).map((one) => ({ one, label: this.objective(one), value: objectiveProgress(one, this.rank()) })));
  protected readonly missionsDone = computed(() => this.missions().filter(({ one }) => one.completed).length);
  /** The one that is closest to its reward; what only has to be kept until the end comes last. */
  protected readonly nextMission = computed(() => this.missions().filter(({ one }) => !one.completed).sort((a, b) => (b.value % 100) - (a.value % 100))[0]);
  protected readonly dialog = signal<'' | 'missions' | 'studio'>('');
  private objective(one: CareerObjective): string { return objectiveLabel(one, (de, en) => this.text(de, en)); }

  // ---- crest and shirts ----
  private rolled = 0;
  protected reroll(): void {
    const team = this.gs.playerTeam();
    if (!team) return;
    const visuals = createClubVisualIdentity(team.name, team.shortName, team.kit.primary, team.kit.secondary, hash32(`${team.visuals.seed}|studio|${++this.rolled}`));
    this.gs.mutate((draft) => {
      const club = draft.teams.find((candidate) => candidate.id === draft.clubId);
      if (club) club.visuals = visuals;
    });
  }

  /** Some goals count halves; a stroke is only drawn for a whole one. */
  protected tallied(goal: Player['personalGoal']): number { return Math.min(goal.target, Math.floor(goal.progress)); }
  protected letter(result: Result): string { return { W: this.text('S', 'W'), D: this.text('U', 'D'), L: this.text('N', 'L') }[result]; }
  protected formText(form: readonly Result[]): string {
    const names = { W: this.text('Sieg', 'win'), D: this.text('Unentschieden', 'draw'), L: this.text('Niederlage', 'defeat') };
    return `${this.text('Form', 'Form')}: ${form.map((result) => names[result]).join(', ')}`;
  }

  private formFor(teamId: string): Result[] {
    return (this.gs.game()?.league.fixtures ?? []).filter((one) => one.played && (one.homeTeamId === teamId || one.awayTeamId === teamId)).sort((a, b) => a.week - b.week).slice(-5)
      .map((one) => { const ahead = (one.homeScore! - one.awayScore!) * (one.homeTeamId === teamId ? 1 : -1); return ahead > 0 ? 'W' : ahead < 0 ? 'L' : 'D'; });
  }
}

/** Kick-off is a fixed property of the match, not a clock. */
const kickOff = (fixture: Fixture): string => (fixture.competition === 'cup' ? ['18:30', '20:45'] : ['15:30', '18:30', '20:30', '13:30'])[hash32(fixture.id) % (fixture.competition === 'cup' ? 2 : 4)];
const ordinal = (rank: number): string => `${rank}${rank % 100 > 10 && rank % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][rank % 10] ?? 'th'}`;
const average = (values: number[]): number => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);
const strength = (players: readonly Player[]): number => Math.round(average(players.map((player) => player.overall).sort((a, b) => b - a).slice(0, 11)));
