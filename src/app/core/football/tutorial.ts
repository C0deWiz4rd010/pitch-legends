import type { ArcadeMatch } from '../services/arcade-match';
import type { ExhibitionRequest } from '../services/exhibition.service';
import type { Team } from '../../models/team.model';
import type { RecordStore } from './challenges';
import type { DrillController, DrillHud, DrillMarker } from './drill';
import { ArcadeActor, FULL_PITCH, distance, len2 } from './match-types';
import { createPracticeTeams, fixStrength } from './practice';
import { ScenarioSetup, setupScenario } from './scenario';

export const LESSON_IDS = ['move', 'pass', 'shoot', 'dribble', 'defend', 'setpiece'] as const;
export type LessonId = (typeof LESSON_IDS)[number];
type Text = { de: string; en: string };

// Always the full pitch: the current one may still be the small one of the last match.
const L = FULL_PITCH.length, MID = FULL_PITCH.width / 2, HALF_GOAL = FULL_PITCH.goalWidth / 2;
const TRICKS: ReadonlySet<string> = new Set(['body-feint', 'ball-roll', 'drag-back', 'knock-on', 'step-over', 'roulette', 'nutmeg', 'flick-up']);
const RESTART_KICKS: Partial<Record<string, 'pass' | 'through' | 'lob'>> = { pass: 'pass', 'through-pass': 'through', lob: 'lob' };
/** Places in the formation of the practice teams. */
const KEEPER = 0, BACK = 2, OTHER_BACK = 3, WIDE_BACK = 1, PASSER = 5, MATE = 6, OTHER_MATE = 7, STRIKER = 9;

/** What has happened since the last placement; the steps look at it and never touch the match. */
export class LessonWatch {
  /** The man the player controls, and the one he controlled a tick ago. */
  me: ArcadeActor | undefined;
  before: ArcadeActor | undefined;
  owner: ArcadeActor | undefined;
  /** Who began with the ball, or takes the restart. */
  starter: ArcadeActor | undefined;
  ticks = 0;
  /** Ticks since the player first moved. */
  running = 0;
  sprinting = 0;
  /** Ticks a thing has been kept up. */
  held = 0;
  /** The last kick of the player: which button and with how much power. */
  kick: { type: 'pass' | 'through' | 'lob' | 'shoot'; power: number } | null = null;
  kickedAt = -1;
  /** Somebody of the own side has headed the ball. */
  headed: ArcadeActor | undefined;
  tackled = false;
  trickAt = -1;
  /** The ball a tick ago: after a goal it already lies on the centre spot. */
  ball = { x: 0, y: 0, vx: 0, vy: 0 };
  scored = false;
  readonly reached = new Set<number>();
  private goals: number;

  constructor(readonly match: ArcadeMatch, readonly round: number) {
    this.goals = match.homeScore;
    this.look();
    this.starter = this.owner ?? this.me;
  }

  get sinceKick(): number { return this.kickedAt < 0 ? 0 : this.match.tick - this.kickedAt; }
  get live(): boolean { return this.match.rule.phase === 'playing' || this.match.rule.phase === 'advantage'; }

  actor(side: 'home' | 'away', index: number): ArcadeActor {
    return this.match.actors.filter((candidate) => candidate.side === side)[index];
  }

  inside(zone: { x: number; y: number; radius: number }, from: { x: number; y: number } | undefined = this.me): boolean {
    return !!from && len2(from.x - zone.x, from.y - zone.y) <= zone.radius;
  }

  step(): void {
    const { match } = this;
    this.ticks++;
    this.scored = match.homeScore > this.goals;
    if (this.scored) return;
    this.look();
    const { me } = this;
    if (me && (this.running || len2(me.vx, me.vy) > 0.5)) this.running++;
    if (me?.action === 'sprint' || (me && match.previousInput.sprint && len2(me.vx, me.vy) > 5)) this.sprinting++;
    const pending = match.football.pendingKick;
    if (pending && (pending.type === 'pass' || pending.type === 'cross' || pending.type === 'shoot')) {
      this.kick = { type: pending.type === 'shoot' ? 'shoot' : pending.through ? 'through' : pending.type === 'cross' || pending.lob ? 'lob' : 'pass', power: pending.power };
      this.kickedAt = match.tick;
    }
    // The taker is chosen with the first step, and the ball leaves a restart without a wind-up that could be seen.
    if (!this.live) this.starter = me;
    const { starter } = this;
    if (!this.kick && starter && RESTART_KICKS[starter.action]) {
      this.kick = { type: RESTART_KICKS[starter.action]!, power: 0 };
      this.kickedAt = match.tick;
    }
    for (const actor of match.actors) {
      if (actor.side === 'home' && actor.contact?.tick === match.tick && actor.contact.kind === 'head') this.headed = actor;
    }
    if (me && (me.action === 'standing-tackle' || me.action === 'slide' || match.football.shoulderDuel?.actorId === me.player.id)) this.tackled = true;
  }

  private look(): void {
    const { match } = this, { x, y, vx, vy } = match.ball;
    this.before = this.me;
    this.me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId);
    this.owner = match.actors.find((actor) => actor.player.id === match.ball.ownerId);
    this.ball = { x, y, vx, vy };
  }
}

interface LessonStep {
  /** One sentence with the player's own keys (see `instructionParts`). */
  text: Text;
  /** How often it has to work. */
  goals: number;
  /** Everything within one placement (circles to run through) instead of a new one for each time. */
  onePlacement?: boolean;
  /** Seconds for a try; it starts again after that. */
  limit?: number;
  setup(round: number): ScenarioSetup;
  markers(watch: LessonWatch): DrillMarker[];
  /** `true` when it has worked, a sentence when the try is over, nothing while it goes on. */
  check(watch: LessonWatch): boolean | Text | undefined;
  progress?(watch: LessonWatch): number;
}

export interface Lesson {
  id: LessonId;
  title: Text;
  /** What is learned, for the list of lessons. */
  summary: Text;
  seed: number;
  steps: LessonStep[];
}

const LOST: Text = { de: 'Ball weg, gleich noch mal', en: 'Lost it, straight back in' };
const WIDE: Text = { de: 'Daneben, gleich noch mal', en: 'Off target, go again' };
const LATE: Text = { de: 'Zeit vorbei, gleich noch mal', en: 'Out of time, go again' };

const zone = (x: number, y: number, radius: number, done = false): DrillMarker & { radius: number } => ({ kind: 'zone', x, y, radius, done });
const man = (actor: ArcadeActor | undefined): DrillMarker[] => actor?.active ? [{ kind: 'man', x: actor.x, y: actor.y, radius: 1.3, done: false }] : [];
/** One man with the ball at his foot, looking up the pitch. */
const carrier = (index: number, x: number, y: number) => ({ home: [{ index, x, y }], ball: { x: x + 0.6, y, owner: { side: 'home' as const, index } } });
const lost = (watch: LessonWatch) => !watch.live || watch.owner?.side === 'away';

/** Circles to run through in order. `counts` says whether being there counts. */
function circles(places: readonly (readonly [number, number, number])[], counts: (watch: LessonWatch) => boolean = () => true): Pick<LessonStep, 'goals' | 'onePlacement' | 'markers' | 'check'> {
  const next = (watch: LessonWatch) => places.findIndex((_, index) => !watch.reached.has(index));
  return {
    goals: places.length, onePlacement: true,
    markers: (watch) => places.map(([x, y, radius], index) => zone(x, y, radius, watch.reached.has(index))),
    check: (watch) => {
      if (lost(watch)) return LOST;
      const index = next(watch), place = places[index];
      if (!place || !counts(watch) || !watch.inside({ x: place[0], y: place[1], radius: place[2] })) return undefined;
      watch.reached.add(index);
      return true;
    },
  };
}

/** A try at goal: over when it has gone in, wide or into somebody's hands. */
function shotCheck(goal: (watch: LessonWatch) => true | Text) {
  return (watch: LessonWatch): boolean | Text | undefined => {
    if (watch.scored) return goal(watch);
    if (!watch.live || watch.owner?.side === 'away') return WIDE;
    // A shot that has come to rest, or one that nobody wants any more.
    return watch.kick?.type === 'shoot' && watch.sinceKick > 90 && !watch.owner && len2(watch.ball.vx, watch.ball.vy) < 1.5 ? WIDE : undefined;
  };
}

const PASS_SPOTS = [[62, MID - 9], [60, MID + 10], [44, MID - 13]] as const;
const PASS_OTHERS = [[60, MID + 11], [61, MID - 11], [63, MID + 4]] as const;
const runZone = (round: number) => zone(60, MID + (round % 2 ? 1 : -1) * 9, 4.5);
const SPRINT_ZONE = zone(66, MID, 2.5), STOP_ZONE = zone(58, MID, 2.4), BEHIND_ZONE = zone(76, MID, 5);

export const LESSONS: readonly Lesson[] = [
  {
    id: 'move', seed: 80101, title: { de: 'Laufen und anhalten', en: 'Run and stop' },
    summary: { de: 'Laufen, sprinten und auf dem Punkt stehen bleiben.', en: 'Run, sprint and stop on the spot.' },
    steps: [
      {
        text: { de: 'Laufe {move} durch die drei Kreise.', en: 'Run {move} through the three circles.' },
        setup: () => ({ ...carrier(STRIKER, 40, MID), away: [] }),
        ...circles([[50, MID - 8, 2.2], [60, MID + 7, 2.2], [70, MID, 2.2]]),
      },
      {
        text: { de: '{Hold:sprint} und lauf in den Kreis, bevor die Zeit um ist.', en: '{Hold:sprint} and run into the circle before time is up.' },
        goals: 1, limit: 6,
        setup: () => ({ ...carrier(STRIKER, 32, MID), away: [] }),
        markers: () => [SPRINT_ZONE],
        check: (watch) => lost(watch) ? LOST : !watch.inside(SPRINT_ZONE) ? undefined
          : watch.sprinting > 60 || { de: 'Da fehlte der Sprint', en: 'That was without a sprint' },
      },
      {
        text: { de: 'Sprinte los, lass vor dem Kreis alles los und bleib darin stehen.', en: 'Sprint, let go of everything before the circle and stop inside it.' },
        goals: 1,
        setup: () => ({ ...carrier(STRIKER, 36, MID), away: [] }),
        markers: () => [STOP_ZONE],
        check: (watch) => {
          if (lost(watch)) return LOST;
          const { me } = watch;
          if (!me) return undefined;
          if (me.x > STOP_ZONE.x + 7) return { de: 'Zu weit, lass früher los', en: 'Too far, let go earlier' };
          watch.held = watch.inside(STOP_ZONE) && len2(me.vx, me.vy) < 0.6 ? watch.held + 1 : 0;
          return watch.held < 24 ? undefined : watch.sprinting > 30 || { de: 'Jetzt noch mit Sprint', en: 'Now with a sprint' };
        },
      },
    ],
  },
  {
    id: 'pass', seed: 80102, title: { de: 'Pass und Steilpass', en: 'Pass and through ball' },
    summary: { de: 'Den richtigen Mitspieler finden und ihn in den Lauf schicken.', en: 'Find the right team-mate and send him into space.' },
    steps: [
      {
        text: { de: 'Lenke {move} zum markierten Mitspieler und {press:pass}.', en: 'Steer {move} towards the marked team-mate and {press:pass}.' },
        goals: 3,
        setup: (round) => ({
          home: [{ index: PASSER, x: 48, y: MID }, { index: MATE, x: PASS_SPOTS[round % 3][0], y: PASS_SPOTS[round % 3][1] }, { index: OTHER_MATE, x: PASS_OTHERS[round % 3][0], y: PASS_OTHERS[round % 3][1] }],
          away: [], ball: { x: 48.6, y: MID, owner: { side: 'home', index: PASSER } },
        }),
        markers: (watch) => man(watch.actor('home', MATE)),
        check: (watch) => {
          if (lost(watch)) return LOST;
          const { owner, starter } = watch;
          if (owner === watch.actor('home', MATE)) return true;
          return owner && owner !== starter ? { de: 'Das war der andere Mann', en: 'That was the other man' } : undefined;
        },
      },
      {
        text: { de: 'Spiel in seinen Lauf, in den Kreis: Lenke zu ihm und {press:through}.', en: 'Play it ahead of him, into the circle: steer towards him and {press:through}.' },
        goals: 2,
        setup: (round) => {
          const side = round % 2 ? 1 : -1;
          return {
            home: [{ index: PASSER, x: 36, y: MID }, { index: STRIKER, x: 45, y: MID + side * 9 }],
            // They stand deep, so that nobody is offside however long the player waits.
            away: [{ index: KEEPER, x: L - 2, y: MID }, { index: BACK, x: L - 10, y: MID - 6 }, { index: OTHER_BACK, x: L - 10, y: MID + 6 }],
            ball: { x: 36.6, y: MID, owner: { side: 'home', index: PASSER } },
          };
        },
        markers: (watch) => [runZone(watch.round), ...man(watch.actor('home', STRIKER))],
        check: (watch) => {
          if (lost(watch)) return LOST;
          const { ball, kick, owner } = watch, received = owner === watch.actor('home', STRIKER);
          // The ball counts, not who runs after it: with manual switching the player is still the passer.
          if (kick?.type === 'through' && !owner && watch.inside(runZone(watch.round), ball)) return true;
          if (ball.x > 80) return { de: 'Zu weit, drücke kürzer', en: 'Too far, press for a shorter time' };
          return !received ? undefined : kick?.type === 'through' || { de: 'Das war ein kurzer Pass, spiel ihn steil', en: 'That was a short pass, play it through' };
        },
      },
    ],
  },
  {
    id: 'shoot', seed: 80103, title: { de: 'Schuss', en: 'Shooting' },
    summary: { de: 'Schusskraft dosieren, die Ecke wählen und den Torwart schlagen.', en: 'Charge the shot, pick a corner and beat the keeper.' },
    steps: [
      {
        text: { de: '{Hold:shoot}, bis der Ring etwa halb voll ist, und lass los.', en: '{Hold:shoot} until the ring is about half full, then let go.' },
        goals: 1,
        setup: () => ({ ...carrier(STRIKER, L - 20, MID), away: [] }),
        markers: () => [{ kind: 'goal', x: L, y: MID, radius: HALF_GOAL, done: false }],
        check: shotCheck((watch) => watch.kick?.type !== 'shoot' ? { de: 'Bitte schießen, nicht hineinlaufen', en: 'Shoot it, do not walk it in' }
          : watch.kick.power >= 0.45 || { de: 'Drin, aber halte länger', en: 'In, but hold it longer' }),
      },
      {
        text: { de: 'Lenke beim Schießen {move} in die markierte Ecke.', en: 'As you shoot, steer {move} to the marked corner.' },
        goals: 2,
        setup: () => ({ ...carrier(STRIKER, L - 17, MID), away: [] }),
        markers: (watch) => [{ kind: 'goal', x: L, y: MID + (watch.round % 2 ? 1 : -1) * (HALF_GOAL / 2 + 0.2), radius: HALF_GOAL / 2 - 0.2, done: false }],
        check: shotCheck((watch) => {
          if (watch.kick?.type !== 'shoot') return { de: 'Bitte schießen, nicht hineinlaufen', en: 'Shoot it, do not walk it in' };
          const { x, y, vx, vy } = watch.ball, across = y + (vx > 1 ? vy / vx * (L - x) : 0) - MID;
          return across * (watch.round % 2 ? 1 : -1) > 0.4 || { de: 'Drin, aber in der anderen Ecke', en: 'In, but in the other corner' };
        }),
      },
      {
        text: { de: 'Lauf näher heran und schieß am Torwart vorbei.', en: 'Get closer and shoot past the keeper.' },
        goals: 2,
        setup: (round) => ({ ...carrier(STRIKER, L - 22, MID + (round % 2 ? 5 : -5)), away: [{ index: KEEPER, x: L - 1.2, y: MID }] }),
        markers: () => [{ kind: 'goal', x: L, y: MID, radius: HALF_GOAL, done: false }],
        check: shotCheck(() => true),
      },
    ],
  },
  {
    id: 'dribble', seed: 80104, title: { de: 'Dribbling und Trick', en: 'Dribbling and a trick' },
    summary: { de: 'Den Ball eng führen, einen Trick zeigen und am Gegner vorbeigehen.', en: 'Keep the ball close, show a trick and go past your man.' },
    steps: [
      {
        text: { de: '{Hold:jockey} und führe den Ball eng durch die drei Kreise.', en: '{Hold:jockey} and keep the ball close through the three circles.' },
        setup: () => ({ ...carrier(STRIKER, 46, MID), away: [] }),
        ...circles([[52, MID - 4, 1.5], [58, MID + 4, 1.5], [64, MID, 1.5]], (watch) => watch.me?.action === 'close-control' || watch.match.previousInput.jockey),
      },
      {
        text: { de: 'Warte, bis der Gegner kurz vor dir steht, und {press:skill}.', en: 'Wait until the opponent is right in front of you, then {press:skill}.' },
        goals: 2,
        setup: () => ({ ...carrier(STRIKER, 56, MID), away: [{ index: BACK, x: 66, y: MID }] }),
        markers: (watch) => man(watch.actor('away', BACK)),
        check: (watch) => {
          if (lost(watch)) return LOST;
          const { me, match } = watch, rival = watch.actor('away', BACK);
          if (me && watch.owner === me && TRICKS.has(me.action) && me.actionStartedTick === match.tick) {
            if (distance(me, rival) > 4.5) return { de: 'Zu früh, lass ihn näher kommen', en: 'Too early, let him come closer' };
            watch.trickAt = match.tick;
          }
          return watch.trickAt >= 0 && match.tick - watch.trickAt > 30 && watch.owner === me ? true : undefined;
        },
      },
      {
        text: { de: 'Geh am Gegner vorbei und bring den Ball in den Kreis.', en: 'Go past your opponent and take the ball into the circle.' },
        goals: 1,
        setup: () => ({ ...carrier(STRIKER, 54, MID), away: [{ index: BACK, x: 65, y: MID }] }),
        markers: () => [BEHIND_ZONE],
        check: (watch) => lost(watch) ? LOST : (watch.owner?.side === 'home' && watch.inside(BEHIND_ZONE)) || undefined,
      },
    ],
  },
  {
    id: 'defend', seed: 80105, title: { de: 'Verteidigen', en: 'Defending' },
    summary: { de: 'Den richtigen Mann nehmen, den Gegner stellen und ihm den Ball abnehmen.', en: 'Take the right man, hold the opponent up and win the ball.' },
    steps: [
      {
        text: { de: '{Press:switch} und übernimm einen Mann, der näher am Ball ist.', en: '{Press:switch} and take over a man closer to the ball.' },
        goals: 2,
        setup: (round) => {
          const side = round % 2 ? 1 : -1;
          return {
            home: [{ index: KEEPER, x: 2, y: MID }, { index: WIDE_BACK, x: 30, y: MID - side * 20 }, { index: BACK, x: 26, y: MID + side * 5 }, { index: OTHER_BACK, x: 24, y: MID - side * 6 }],
            away: [{ index: STRIKER, x: 46, y: MID + side * 8 }],
            ball: { x: 45.4, y: MID + side * 8, owner: { side: 'away', index: STRIKER } },
          };
        },
        markers: (watch) => man(watch.owner),
        check: (watch) => {
          const { previousInput: input } = watch.match;
          if (watch.me !== watch.before && watch.me && (input.switchPlayer || input.pickX || input.pickY)) return true;
          return !watch.live || watch.match.ball.x < 14 || watch.owner?.side === 'home' ? { de: 'Noch mal, diesmal früher wechseln', en: 'Again, switch earlier this time' } : undefined;
        },
      },
      {
        text: { de: '{Hold:jockey:off} und bleib zwischen Gegner und Tor.', en: '{Hold:jockey:off} and stay between your opponent and the goal.' },
        goals: 1, onePlacement: true,
        setup: () => ({
          home: [{ index: KEEPER, x: 2, y: MID }, { index: BACK, x: 34, y: MID }], away: [{ index: STRIKER, x: 46, y: MID }],
          ball: { x: 45.4, y: MID, owner: { side: 'away', index: STRIKER } },
        }),
        markers: (watch) => man(watch.owner),
        progress: (watch) => Math.min(1, watch.held / JOCKEY_TICKS),
        check: (watch) => {
          const { me, owner, match } = watch;
          if (!watch.live || match.ball.x < 6 || (me && owner && owner.x < me.x - 4)) return { de: 'Er ist vorbei, gleich noch mal', en: 'He got past, go again' };
          if (me && owner?.side === 'away' && match.previousInput.jockey && distance(me, owner) < 7 && me.x < owner.x) watch.held++;
          // Whoever wins the ball meanwhile has understood it as well.
          return watch.held >= JOCKEY_TICKS || (owner?.side === 'home' && watch.held > JOCKEY_TICKS / 3) || (owner?.side === 'home' ? { de: 'Ball gewonnen, jetzt erst stellen', en: 'You won it, now hold him up first' } : undefined);
        },
      },
      {
        text: { de: 'Geh nah heran und {press:pass:off}, um den Ball zu erobern.', en: 'Get close and {press:pass:off} to win the ball.' },
        goals: 2,
        setup: () => ({
          home: [{ index: KEEPER, x: 2, y: MID }, { index: BACK, x: 36, y: MID }], away: [{ index: STRIKER, x: 46, y: MID }],
          ball: { x: 45.4, y: MID, owner: { side: 'away', index: STRIKER } },
        }),
        markers: (watch) => man(watch.owner?.side === 'away' ? watch.owner : undefined),
        check: (watch) => {
          const { me, owner, match } = watch;
          if (!watch.live) return match.rule.phase === 'freeKick' ? { de: 'Foul, gleich noch mal', en: 'Foul, go again' } : LOST;
          if (watch.tackled && owner && owner.side === 'home') return true;
          if (owner?.side === 'home' || match.ball.x < 5) return { de: 'Er ist vorbei, gleich noch mal', en: 'He got past, go again' };
          return me && owner && owner.x < me.x - 9 ? { de: 'Er ist vorbei, gleich noch mal', en: 'He got past, go again' } : undefined;
        },
      },
    ],
  },
  {
    id: 'setpiece', seed: 80106, title: { de: 'Standard und Kopfball', en: 'Set piece and header' },
    summary: { de: 'Eine Ecke hoch vor das Tor bringen und mit dem Kopf treffen.', en: 'Swing in a high corner and score with a header.' },
    steps: [
      {
        text: { de: 'Ecke: {Hold:lob} kurz und bring den Ball vor das Tor.', en: 'Corner: {hold:lob} briefly and send the ball in front of goal.' },
        goals: 2,
        setup: (round) => ({
          home: [{ index: OTHER_MATE, x: L - 1, y: 1 }, { index: STRIKER, x: L - 9, y: MID }, { index: BACK, x: L - 8, y: MID + 4 }, { index: MATE, x: L - 12, y: MID - 3 }],
          away: [{ index: KEEPER, x: L - 1.2, y: MID }], ball: { x: L, y: round % 2 ? FULL_PITCH.width : 0 }, restart: { phase: 'corner', side: 'home' },
        }),
        markers: (watch) => watch.kick ? [] : [zone(L - 8, MID, 5)],
        check: (watch) => {
          if (!watch.kick) return undefined;
          if (watch.scored) return true;
          if (watch.kick.type !== 'lob') return watch.sinceKick > 40 ? { de: 'Diesmal hoch vor das Tor', en: 'High in front of goal this time' } : undefined;
          const met = watch.headed ?? (watch.owner?.side === 'home' && watch.owner !== watch.starter ? watch.owner : undefined);
          if (met && watch.inside({ x: L - 8, y: MID, radius: 14 }, met)) return true;
          return (watch.sinceKick > 10 && !watch.live) || watch.owner?.side === 'away' || watch.sinceKick > 300 ? { de: 'Keiner kam ran, gleich noch mal', en: 'Nobody got there, go again' } : undefined;
        },
      },
      {
        text: { de: 'Lauf unter den hohen Ball und {press:shoot}, kurz bevor er da ist.', en: 'Get under the high ball and {press:shoot} just before it arrives.' },
        goals: 1,
        setup: () => ({
          home: [{ index: STRIKER, x: L - 11, y: MID + 2 }], away: [],
          ball: { x: L - 8, y: 6, z: 0.5, flight: { vx: 0, vy: 13.6, vz: 10.2 } },
        }),
        markers: (watch) => watch.headed ? [] : [zone(L - 8, MID - 1, 1.6)],
        check: (watch) => {
          if (watch.scored) return !!watch.headed || { de: 'Drin, jetzt noch mit dem Kopf', en: 'In, now with your head' };
          return !watch.live || watch.ticks > 330 ? { de: 'Der nächste Ball kommt schon', en: 'The next ball is on its way' } : undefined;
        },
      },
    ],
  },
];

/** How long an opponent has to be held up (ticks). */
const JOCKEY_TICKS = 100;
/** After a success the scene goes on for a moment; a failed try starts again at once. */
const LINGER_TICKS = 45;
const FLASH_TICKS = 100;

export function lessonById(id: string | undefined): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.id === id);
}

export function lessonTeams(lesson: Lesson): { home: Team; away: Team } {
  const teams = createPracticeTeams(lesson.seed);
  fixStrength(teams.home, STRIKER, lesson.id === 'dribble' ? 'dribbling' : 'shooting', 84);
  fixStrength(teams.away, KEEPER, 'goalkeeping', 45);
  if (lesson.id === 'dribble') fixStrength(teams.away, BACK, 'defending', 50);
  return teams;
}

/** What the match page needs to play a lesson. Whoever offers one from somewhere else says where the player goes afterwards. */
export function lessonRequest(lesson: Lesson, back: Pick<ExhibitionRequest, 'returnUrl' | 'returnLabel'> = { returnUrl: '/tutorial', returnLabel: { de: 'Alle Lektionen', en: 'All lessons' } }): ExhibitionRequest {
  const { home, away } = lessonTeams(lesson);
  return {
    id: `lesson-${lesson.id}`, home, away, controlledTeamId: home.id, seed: lesson.seed, title: lesson.title, ...back,
    difficulty: 'easy', halfMinutes: 8, autoStart: true, rematch: true, lessonId: lesson.id,
  };
}

/** Runs one lesson: places every try, watches it and goes on once it has worked. Nobody can lose here, a failed try simply starts again. */
export class TutorialController implements DrillController {
  done = false;
  private step = 0;
  private count = 0;
  private watch!: LessonWatch;
  private flash: DrillHud['flash'] = null;
  private flashUntil = 0;
  /** The scene plays on until then; 0 while a try is running. */
  private lingerUntil = 0;

  constructor(readonly lesson: Lesson, private readonly match: ArcadeMatch) {}

  private get current(): LessonStep { return this.lesson.steps[this.step]; }

  start(): void {
    this.place();
  }

  repeat(): void {
    if (this.done || this.lingerUntil) return;
    this.flash = null;
    this.place();
  }

  private place(): void {
    if (this.current.onePlacement) this.count = 0;
    this.lingerUntil = 0;
    setupScenario(this.match, this.current.setup(this.count));
    this.watch = new LessonWatch(this.match, this.count);
  }

  afterStep(): void {
    if (this.done) return;
    const { match, watch, current } = this;
    if (this.flash && match.tick > this.flashUntil) this.flash = null;
    if (this.lingerUntil) {
      if (match.tick >= this.lingerUntil || match.phase === 'goalReplay') this.next();
      return;
    }
    watch.step();
    const result = current.check(watch);
    if (result === true) this.succeed();
    else if (result) this.fail(result);
    else if (current.limit && watch.running / 60 > current.limit) this.fail(LATE);
  }

  private succeed(): void {
    this.count++;
    const all = this.count >= this.current.goals;
    this.say(all ? { de: 'Geschafft!', en: 'Done!', good: true } : { de: 'Gut so!', en: 'Good!', good: true });
    if (!all && this.current.onePlacement) return;
    if (this.match.phase === 'goalReplay') this.next();
    else this.lingerUntil = this.match.tick + LINGER_TICKS;
  }

  private fail(reason: Text): void {
    this.say(reason);
    this.place();
  }

  private next(): void {
    if (this.count >= this.current.goals) {
      if (this.step === this.lesson.steps.length - 1) { this.done = true; return; }
      this.step++;
      this.count = 0;
    }
    this.place();
  }

  private say(flash: NonNullable<DrillHud['flash']>): void {
    this.flash = flash;
    this.flashUntil = this.match.tick + FLASH_TICKS;
  }

  hud(): DrillHud {
    const { current, lesson, watch } = this, left = current.limit ? Math.max(0, current.limit - watch.running / 60) : 0;
    return {
      attempt: 1, attempts: 1, score: 0, seconds: Math.round(left * 10) / 10, flash: this.flash,
      lesson: {
        title: lesson.title, step: this.step + 1, steps: lesson.steps.length, text: current.text, count: this.count, goals: current.goals,
        ...(current.progress && { progress: this.lingerUntil ? 1 : current.progress(watch) }),
      },
    };
  }

  markers(): DrillMarker[] {
    const markers = this.current.markers(this.watch);
    return this.lingerUntil && this.count >= this.current.goals ? markers.map((marker) => ({ ...marker, done: true })) : markers;
  }
}

const PROGRESS_KEY = 'pitch-legends:tutorial:v1';

/** Which lessons have been finished, on this device and apart from any career. */
export type TutorialProgress = Partial<Record<LessonId, true>>;

export function loadTutorialProgress(store: RecordStore): TutorialProgress {
  try {
    const saved = (JSON.parse(store.get(PROGRESS_KEY) ?? '{}') ?? {}) as Record<string, unknown>;
    return Object.fromEntries(LESSON_IDS.filter((id) => saved[id] === true).map((id) => [id, true]));
  } catch { return {}; }
}

export function completeLesson(store: RecordStore, id: LessonId): TutorialProgress {
  const progress = { ...loadTutorialProgress(store), [id]: true as const };
  void store.set(PROGRESS_KEY, JSON.stringify(progress));
  return progress;
}

const OFFER_KEY = 'pitch-legends:tutorial-offer:v1';

/** Whether the first match of a career should offer the lessons: only to somebody who has played none and has not been asked yet. */
export function tutorialWanted(store: RecordStore): boolean {
  return store.get(OFFER_KEY) === null && !Object.keys(loadTutorialProgress(store)).length;
}

/** The question is asked once on this device, whatever the answer. */
export function answerTutorialOffer(store: RecordStore): void {
  void store.set(OFFER_KEY, 'true');
}

/** The first lesson that is still open, or nothing once all are done. */
export function nextLesson(progress: TutorialProgress): Lesson | undefined {
  return LESSONS.find((lesson) => !progress[lesson.id]);
}
