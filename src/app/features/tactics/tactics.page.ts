import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { isPlayerAvailable, returnMinutes } from '../../core/injury-engine';
import { playerName } from '../../core/ratings';
import { matchRoleRating } from '../../core/rpg/stat-block';
import { MenuDirection, nearestInDirection } from '../../core/services/gamepad-menu.service';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { TacticPresetId, analyzeTactics, applyTacticPreset, detectTacticPreset, rankSetPieceTakers, setPieceScore } from '../../core/tactics-analysis';
import { FORMATION_TEMPLATES, createFormation } from '../../data/formations';
import { autoFillLineup } from '../../data/generators';
import { getRole, rolesForPosition } from '../../data/roles';
import { AttributeKey } from '../../models/enums';
import { Player } from '../../models/player.model';
import { FormationSlot, PlayerInstruction, Tactics } from '../../models/tactics.model';
import { Team } from '../../models/team.model';
import { attributeName } from '../../shared/attribute-name';
import { IconComponent } from '../../shared/components/icon.component';
import { PlayerPortraitComponent } from '../../shared/components/player-portrait.component';
import { KIT, KIT_FORMS } from '../../shared/kit/kit';
import { StrokeComponent } from '../../shared/kit/progress';
import { RoomComponent } from '../../shared/kit/room';
import { SheetComponent } from '../../shared/kit/sheet';
import { CareComponent, EmptyComponent, RateComponent } from '../../shared/kit/small';
import { positionName } from '../../shared/player-words';
import { arrow, box, cross, line } from './chalk';
import { Drop, MagnetDrag } from './magnet-drag';
import { Phase, Spot, movementOf } from './movement';
import { Held, moveSlot, putOn, takeOff, zoneOf } from './shape';
import { BIASES, COUNTER, DUTIES, GAUGES, LEVERS, Lever, MARKINGS, RUNS, TAKERS, TRAP, Words, briefOf, presetWords, roleWords } from './words';

type Tab = 'lineup' | 'idea' | 'roles' | 'setpieces';
type Snapshot = Pick<Team, 'formation' | 'tactics'>;
/** Steps of one key or one lever that follow each other this quickly are taken back together. */
const ONE_GO = 1200, TIRED = 60;
const ARROWS: Record<string, MenuDirection> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

@Component({
  selector: 'app-tactics',
  imports: [KIT, KIT_FORMS, RoomComponent, SheetComponent, RateComponent, CareComponent, EmptyComponent, StrokeComponent, IconComponent, PlayerPortraitComponent, MagnetDrag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tactics.page.html',
  styleUrl: './tactics.page.scss',
  host: { '(keydown.escape)': 'putBack($event)' },
})
export class TacticsPage {
  protected readonly gs = inject(GameStateService);
  private readonly i18n = inject(I18nService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly pitch = viewChild<ElementRef<HTMLElement>>('pitch');

  protected readonly formations = FORMATION_TEMPLATES;
  protected readonly tabs: readonly (readonly [Tab, Words])[] = [['lineup', ['Aufstellung', 'Line-up']], ['idea', ['Spielidee', 'Game plan']], ['roles', ['Rollen', 'Roles']], ['setpieces', ['Standards', 'Set pieces']]];
  protected readonly phases: readonly (readonly [Phase, Words])[] = [['order', ['Ordnung', 'Shape']], ['ball', ['Mit Ball', 'On the ball']], ['against', ['Ohne Ball', 'Off the ball']]];
  protected readonly presets: readonly Exclude<TacticPresetId, 'custom'>[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block'];
  protected readonly gauges = Object.entries(GAUGES) as [keyof typeof GAUGES, Words][];
  protected readonly levers = LEVERS;
  protected readonly duties = DUTIES;
  protected readonly runs = RUNS;
  protected readonly markings = MARKINGS;
  protected readonly biases = BIASES;
  protected readonly counter = COUNTER;
  protected readonly trap = TRAP;

  protected readonly tab = signal<Tab>('lineup');
  protected readonly phase = signal<Phase>('ball');
  protected readonly selectedId = signal<string | null>(null);
  protected readonly held = signal<Held | null>(null);
  /** What the pointer pushes right now; the page then shows where it may go. */
  protected readonly pushed = signal<Held | null>(null);
  protected readonly shapeEdit = signal(false);
  protected readonly before = signal<Snapshot | null>(null);
  protected readonly said = signal('');
  /** The pitch in CSS pixels. Higher than wide it stands upright, with the own goal at the lower end. */
  protected readonly size = signal({ width: 720, height: 460 });
  protected readonly upright = computed(() => this.size().height > this.size().width);
  private lastStep = { key: '', at: 0 };

  protected readonly team = computed(() => this.gs.playerTeam());
  protected readonly tactics = computed<Tactics | null>(() => this.team()?.tactics ?? null);
  private readonly men = computed(() => new Map((this.team()?.players ?? []).map((player) => [player.id, player])));
  /** Every change copies the whole career. Only what a face is made of may start a new picture, or all of them would blink at every press. */
  protected readonly shirt = computed(() => this.team(), { equal: (a, b) => !!a && !!b && a.id === b.id && JSON.stringify([a.kit, a.visuals]) === JSON.stringify([b.kit, b.visuals]) });
  private readonly faces = new Map<string, { looks: string; player: Player }>();
  protected readonly preset = computed<TacticPresetId>(() => { const tactics = this.tactics(); return tactics ? detectTacticPreset(tactics) : 'custom'; });
  protected readonly analysis = computed(() => { const team = this.team(); return team ? analyzeTactics(team) : null; });

  protected readonly places = computed(() => (this.team()?.formation.slots ?? []).map((slot) => {
    const player = slot.playerId ? this.men().get(slot.playerId) : undefined;
    return { slot, player, fit: player ? this.fitOf(player, slot) : 0, risk: player ? this.riskOf(player) : '', tired: !!player && this.isTired(player), ...this.seen(slot) };
  }));
  protected readonly starters = computed(() => this.places().flatMap((place) => (place.player ? [place.player] : [])));
  protected readonly teamFit = computed(() => { const fits = this.places().map((place) => place.fit).filter(Boolean); return fits.length ? Math.round(fits.reduce((sum, fit) => sum + fit, 0) / fits.length) : 0; });
  /** The line of the physio: the tired ones together, everybody else with his reason. */
  protected readonly warned = computed(() => {
    const hurt = this.places().filter((place) => place.risk), tired = hurt.filter((place) => place.tired);
    return { count: hurt.length, text: [...hurt.filter((place) => !place.tired).map((place) => `${place.player!.lastName}: ${place.risk}`), ...(tired.length ? [`${this.text('müde sind', 'tired')}: ${tired.map((place) => `${place.player!.lastName} ${Math.round(place.player!.fitness)}`).join(', ')}`] : [])].join(' · ') };
  });
  protected readonly chosen = computed(() => this.places().find((place) => place.slot.id === this.selectedId()) ?? null);
  /** The bench; with a place chosen by how well they fit there, otherwise as strong as they are. */
  protected readonly bench = computed(() => {
    const team = this.team(), slot = this.chosen()?.slot, playing = new Set(team?.formation.slots.map((one) => one.playerId));
    return (team?.players ?? []).filter((player) => !playing.has(player.id)).map((player) => ({ player, risk: this.riskOf(player), rate: slot ? this.fitOf(player, slot) : player.overall })).sort((a, b) => b.rate - a.rate);
  });
  protected readonly inHand = computed(() => {
    const held = this.held();
    if (!held) return null;
    const player = 'player' in held ? this.men().get(held.player) : this.places().find((place) => place.slot.id === held.slot)?.player;
    return player ?? null;
  });

  // ---- what is drawn on the board ----
  private readonly movement = computed(() => { const team = this.team(); return team ? movementOf(team, this.phase()) : null; });
  protected readonly field = computed(() => {
    const { width, height } = this.size(), up = this.upright(), long = up ? height : width, wide = up ? width : height, unit = Math.min(long / 105, wide / 68);
    const point = (x: number, y: number) => this.toBoard({ x, y });
    const area = (depth: number, half: number) => [0, 1].map((end) => box(point(end, 0.5 - half / 68), point(end ? 1 - depth / 105 : depth / 105, 0.5 + half / 68)));
    return {
      lines: [box(point(0, 0), point(1, 1)), line(point(0.5, 0), point(0.5, 1)), ...area(16.5, 20.2), ...area(5.5, 9.2)].join(''),
      goals: [0, 1].map((end) => { const a = point(end, 0.5 - 3.7 / 68), b = point(end, 0.5 + 3.7 / 68), out = (end ? 1 : -1) * 7; return up ? `M${a.x} ${a.y}v${-out}H${b.x}v${out}` : `M${a.x} ${a.y}h${out}V${b.y}h${-out}`; }).join(''),
      centre: point(0.5, 0.5), circle: 9.15 * unit,
    };
  });
  protected readonly chalk = computed(() => {
    const move = this.movement(), { width, height } = this.size(), disc = Math.min(width, height) < 420 ? 22 : 30;
    if (!move || this.shapeEdit()) return null;
    const order = this.phase() === 'order';
    const arrows = order ? [] : this.places().flatMap(({ slot }, index) => {
      const to = move.goes[slot.id];
      if (!to || slot.id === move.carrier) return [];
      const d = arrow(this.toBoard(slot), this.toBoard(to), disc, index + 1, width < 420 ? 10 : 14);
      return d ? [{ id: slot.id, d, hunts: move.hunters.includes(slot.id) }] : [];
    });
    const at = move.line === null ? null : [this.toBoard({ x: move.line, y: 0.02 }), this.toBoard({ x: move.line, y: 0.98 })];
    return {
      arrows, foes: move.foes.map((foe, index) => cross(this.toBoard(foe), width < 420 ? 6 : 8, index)).join(''),
      ball: order ? null : this.toBoard({ x: move.ball.x + 0.022, y: move.ball.y + 0.03 }),
      line: at ? line(at[0], at[1]) : '', metres: Math.round((move.line ?? 0) * 105),
      wide: move.wide ? Math.round((move.wide[1] - move.wide[0]) * 68) : 0, hunters: move.hunters.length,
    };
  });
  /** The part of the pitch the place in the hand may be moved to. */
  protected readonly zone = computed(() => {
    const pushed = this.pushed(), id = pushed && 'slot' in pushed ? pushed.slot : this.selectedId(), slot = this.shapeEdit() ? this.places().find((place) => place.slot.id === id)?.slot : undefined;
    if (!slot) return null;
    const zone = zoneOf(slot);
    return box(this.toBoard({ x: zone.from, y: zone.left }), this.toBoard({ x: zone.to, y: zone.right }));
  });

  // ---- the man whose orders are open ----
  protected readonly orders = computed(() => {
    const place = this.chosen();
    if (!place) return null;
    const { slot, player } = place, role = getRole(slot.roleId), all = rolesForPosition(slot.position);
    return {
      ...place, role, roles: all.includes(role) ? all : [role, ...all], keeper: slot.position === 'GK', brief: briefOf(slot.roleId, slot.instruction, slot.position === 'GK'),
      counts: (Object.entries(role.attributeWeights) as [AttributeKey, number][]).sort((a, b) => b[1] - a[1]).map(([key, weight]) => ({ name: attributeName(key, this.i18n.locale()), share: Math.round(weight * 100), value: player ? Math.round(player.attributes[key]) : null })),
    };
  });
  protected readonly takers = computed(() => TAKERS.map((taker) => {
    const ranked = rankSetPieceTakers(this.starters(), taker.type), points = (player: Player) => Math.round(setPieceScore(player, taker.type)), id = this.tactics()?.[taker.key] ?? null, chosen = id ? this.men().get(id) : undefined;
    return { ...taker, ranked: ranked.map((player) => ({ player, score: points(player) })), id: chosen ? id : null, chosen, away: !!chosen && !ranked.includes(chosen), best: !!chosen && ranked.includes(chosen) && points(chosen) === points(ranked[0]) };
  }));

  constructor() {
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      const pitch = this.pitch()?.nativeElement;
      if (!pitch || typeof ResizeObserver === 'undefined') return;
      const measure = () => { if (pitch.clientWidth && pitch.clientHeight) this.size.set({ width: pitch.clientWidth, height: pitch.clientHeight }); };
      const watch = new ResizeObserver(measure);
      watch.observe(pitch);
      destroyed.onDestroy(() => watch.disconnect());
      measure();
    });
  }

  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
  protected say(words: Words): string { return this.i18n.pick(...words); }
  protected readonly nameOf = playerName;
  protected readonly presetWords = presetWords;
  protected readonly roleWords = roleWords;
  protected placeName(slot: FormationSlot): string { return positionName(slot.position, this.i18n.locale()); }
  protected leverOf(key: Lever) { const lever = LEVERS.find((one) => one.key === key)!; return lever.cards.find((one) => one.value === this.tactics()?.[key]) ?? lever.cards[0]; }

  protected faceOf(player: Player): Player {
    const looks = JSON.stringify([player.visuals, player.appearanceOverride, player.equipment, player.kitNumber, player.lastName]), known = this.faces.get(player.id);
    if (known?.looks === looks) return known.player;
    this.faces.set(player.id, { looks, player });
    return player;
  }

  private fitOf(player: Player, slot: FormationSlot): number { return Math.round(matchRoleRating(player, getRole(slot.roleId), slot.position)); }

  /** What the physio has to say: tired, just back, or not fit to play at all. */
  private riskOf(player: Player): string {
    const game = this.gs.game(), week = this.gs.currentWeek();
    if (!isPlayerAvailable(player)) return this.text('verletzt, im Spiel springt ein anderer ein', 'injured, somebody else steps in for the match');
    const minutes = game ? returnMinutes(player, game.league.season, week) : null;
    if (minutes) return this.text(`gerade zurück, höchstens ${minutes} Minuten`, `just back, ${minutes} minutes at most`);
    if ((player.medical?.recurrenceUntilWeek ?? 0) >= week) return this.text('die Verletzung kann wieder aufbrechen', 'the injury may flare up again');
    return player.fitness < TIRED ? this.text(`müde, Fitness ${Math.round(player.fitness)}`, `tired, fitness ${Math.round(player.fitness)}`) : '';
  }
  private isTired(player: Player): boolean { return player.fitness < TIRED && /^(müde|tired)/.test(this.riskOf(player)); }

  /** From the pitch to the board, in CSS pixels; the touchlines lie a little inside its edge. */
  private toBoard({ x, y }: Spot): Spot {
    const { width, height } = this.size(), { left, top } = this.seen({ x, y });
    return { x: +((left / 100) * width).toFixed(1), y: +((top / 100) * height).toFixed(1) };
  }
  /** In per cent from the upper left corner. */
  private seen({ x, y }: Spot): { left: number; top: number } {
    const inner = (share: number) => +(3 + share * 94).toFixed(2);
    return this.upright() ? { left: inner(y), top: inner(1 - x) } : { left: inner(x), top: inner(y) };
  }

  // ---- taking, pushing, putting down ----
  protected isHeld(slot: string): boolean { const held = this.held(); return !!held && 'slot' in held && held.slot === slot; }
  protected isInHand(player: string): boolean { const held = this.held(); return !!held && 'player' in held && held.player === player; }

  /** The first press chooses, the second takes him in the hand, the third puts him down. */
  protected press(slot: FormationSlot): void {
    const held = this.held(), again = this.selectedId() === slot.id;
    if (held && !this.shapeEdit() && !this.isHeld(slot.id)) { this.put(held, slot.id); return; }
    this.held.set(again && !held && (slot.playerId || this.shapeEdit()) ? { slot: slot.id } : null);
    this.selectedId.set(slot.id);
    if (this.held()) this.tell(this.shapeEdit() ? this.text('Platz in der Hand, mit den Pfeilen schieben', 'Place in hand, move it with the arrows') : this.text('In der Hand. Wähle, mit wem er tauscht.', 'In hand. Choose who he swaps with.'));
  }

  protected pressBench(player: Player): void {
    const held = this.held(), slot = held && 'slot' in held ? held.slot : held ? null : this.selectedId();
    if (slot) { this.put({ player: player.id }, slot); return; }
    this.held.set(this.isInHand(player.id) ? null : { player: player.id });
    if (this.held()) this.tell(this.text('In der Hand. Wähle einen Platz auf dem Feld.', 'In hand. Choose a place on the pitch.'));
  }

  protected lift(): void { const id = this.selectedId(); if (id) this.held.set(this.held() ? null : { slot: id }); }

  protected putBack(event: Event): void {
    if (!this.held() && !this.selectedId()) return;
    event.preventDefault();
    event.stopPropagation();
    if (this.held()) { this.held.set(null); this.tell(this.text('Zurückgelegt', 'Put back')); } else this.selectedId.set(null);
  }

  private put(held: Held, slot: string): void {
    this.change((club) => putOn(club, held, slot));
    this.held.set(null);
    this.selectedId.set(slot);
    const place = this.places().find((one) => one.slot.id === slot);
    if (place?.player) this.tell(`${playerName(place.player)}: ${this.placeName(place.slot)}, ${this.text('Eignung', 'fit')} ${place.fit}`);
    this.keepFocus(slot);
  }

  protected takeOff(): void {
    const place = this.chosen();
    if (!place) return;
    this.change((club) => takeOff(club, place.slot.id));
    this.held.set(null);
    this.tell(this.text(`${this.placeName(place.slot)} ist frei`, `${this.placeName(place.slot)} is open`));
    this.keepFocus(place.slot.id);
  }

  protected dropped(drop: Drop): void {
    const { held, slot, bench, at } = drop, own = 'slot' in held ? held.slot : null;
    this.held.set(null);
    if (own && this.shapeEdit()) { if (at) { this.selectedId.set(own); this.moveTo(own, at.left * 100, at.top * 100); } return; }
    if (slot && slot !== own) this.put(held, slot);
    else if (bench && own) { this.selectedId.set(own); this.takeOff(); }
  }

  /** The button that was pressed is gone when its man has left the bench. */
  private keepFocus(slot: string): void {
    afterNextRender(() => { if (!document.activeElement || document.activeElement === document.body) this.host.querySelector<HTMLElement>(`[data-slot="${slot}"]`)?.focus({ preventScroll: true }); }, { injector: this.injector });
  }

  protected steer(slot: FormationSlot, event: KeyboardEvent): void {
    const direction = ARROWS[event.key];
    if (!direction) return;
    event.preventDefault();
    if (this.shapeEdit()) {
      const step = (event.shiftKey ? 0.06 : 0.02) * (direction === 'left' || direction === 'up' ? -1 : 1), along = direction === 'left' || direction === 'right';
      const [x, y] = this.upright() ? (along ? [0, step] : [-step, 0]) : along ? [step, 0] : [0, step];
      this.selectedId.set(slot.id);
      this.change((club) => moveSlot(club, slot.id, slot.x + x, slot.y + y), `move ${slot.id}`);
      return;
    }
    const all = [...this.host.querySelectorAll<HTMLElement>('[data-slot]')], others = all.filter((one) => one !== event.currentTarget);
    others[nearestInDirection((event.currentTarget as HTMLElement).getBoundingClientRect(), others.map((one) => one.getBoundingClientRect()), direction)]?.focus();
  }

  private moveTo(slot: string, left: number, top: number): void {
    const inner = (share: number) => (share - 3) / 94;
    this.change((club) => (this.upright() ? moveSlot(club, slot, 1 - inner(top), inner(left)) : moveSlot(club, slot, inner(left), inner(top))));
  }

  // ---- the plan ----
  protected toggleShape(): void { this.shapeEdit.update((on) => !on); this.held.set(null); }

  protected changeFormation(id: string): void {
    this.change((club) => { club.formation = createFormation(id); this.fill(club); });
    this.selectedId.set(null);
    this.held.set(null);
  }
  protected autoFill(): void {
    this.change((club) => this.fill(club));
    this.held.set(null);
    this.tell(this.text('Die beste Elf steht', 'The best eleven is up'));
  }
  /** Nobody who is injured, as long as there are eleven others. */
  private fill(club: Team): void {
    const fit = club.players.filter(isPlayerAvailable);
    autoFillLineup(fit.length >= club.formation.slots.length ? { ...club, players: fit } : club);
  }
  protected resetFormation(): void {
    this.change((club) => {
      const reset = createFormation(club.formation.id);
      reset.slots.forEach((slot, index) => (slot.playerId = club.formation.slots[index]?.playerId ?? null));
      club.formation = reset;
    });
    this.selectedId.set(null);
    this.held.set(null);
  }
  protected applyPreset(id: Exclude<TacticPresetId, 'custom'>): void { this.change((club) => (club.tactics = applyTacticPreset(club.tactics, id))); }
  protected setTactic<K extends keyof Tactics>(key: K, value: Tactics[K]): void { this.change((club) => (club.tactics[key] = value), `tactic ${key}`); }

  protected setRole(id: string): void {
    this.onChosen((slot) => { slot.roleId = id; slot.instruction.duty = getRole(id).defaultDuty; });
  }
  protected order<K extends keyof PlayerInstruction>(key: K, value: PlayerInstruction[K]): void { this.onChosen((slot) => (slot.instruction[key] = value)); }
  private onChosen(how: (slot: FormationSlot) => void): void {
    const id = this.selectedId();
    this.change((club) => { const slot = club.formation.slots.find((one) => one.id === id); if (slot) how(slot); });
  }
  /** To the next or the last man, from the keeper to the striker and round again. */
  protected turnTo(step: 1 | -1): void {
    const all = this.places(), at = all.findIndex((place) => place.slot.id === this.selectedId());
    this.held.set(null);
    this.selectedId.set(all[at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length]?.slot.id ?? null);
  }

  protected undo(): void {
    const snapshot = this.before();
    if (!snapshot) return;
    this.gs.mutate((draft) => {
      const club = draft.teams.find((team) => team.id === draft.clubId);
      if (club) Object.assign(club, structuredClone(snapshot));
    });
    this.before.set(null);
    this.held.set(null);
    this.lastStep = { key: '', at: 0 };
    this.tell(this.text('Rückgängig gemacht', 'Undone'));
  }

  private change(how: (club: Team) => void, key = ''): void {
    const team = this.team(), now = Date.now(), same = !!key && key === this.lastStep.key && now - this.lastStep.at < ONE_GO && !!this.before();
    if (!team) return;
    this.lastStep = { key, at: now };
    if (!same) this.before.set({ formation: structuredClone(team.formation), tactics: structuredClone(team.tactics) });
    this.gs.mutate((draft) => { const club = draft.teams.find((one) => one.id === draft.clubId); if (club) how(club); });
  }

  private tell(text: string): void { this.said.set(text); }
}
