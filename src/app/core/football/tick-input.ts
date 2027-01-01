import { MatchCommand } from '../../models/match.model';

export type BufferedButton = 'pass' | 'through' | 'lob' | 'shoot' | 'skill' | 'switchPlayer' | 'sprint' | 'jockey' | 'ultimate' | 'modifier' | 'request';
const BUTTONS: readonly BufferedButton[] = ['pass', 'through', 'lob', 'shoot', 'skill', 'switchPlayer', 'sprint', 'jockey', 'ultimate', 'modifier', 'request'];

/** These go on over a new try: they belong to the running, not to a kick, a trick or a tackle. */
const KEPT: ReadonlySet<BufferedButton> = new Set(['sprint', 'jockey', 'modifier']);

/** Events survive render frames with no simulation tick, including a whole tap between two frames. */
export class TickInputBuffer {
  private readonly sources = new Map<string, { button: BufferedButton; active: boolean }>();
  private readonly queues = new Map<BufferedButton, { active: boolean; at: number }[]>();
  private readonly consumed = new Map<BufferedButton, boolean>();
  private readonly blocked = new Set<BufferedButton>();
  /** The same for the direction that picks a team-mate: it counts again once stick and keys have been at rest. */
  private pickBlocked = false;
  private consumedAt = Infinity;
  private directionAt = Infinity;
  private moveX = 0;
  private moveY = 0;

  noteDirection(at: number): void {
    this.directionAt = Math.min(this.directionAt, at);
  }

  set(source: string, button: BufferedButton, active: boolean, at: number): void {
    const before = this.held(button);
    if (active) this.sources.set(source, { button, active });
    else this.sources.delete(source);
    const after = this.held(button);
    if (this.blocked.has(button)) {
      if (!after) this.blocked.delete(button);
      return;
    }
    if (before === after) return;
    const queue = this.queues.get(button) ?? [];
    queue.push({ active: after, at });
    if (queue.length > 16) queue.splice(0, queue.length - 16);
    this.queues.set(button, queue);
  }

  consume(base: MatchCommand, now: number): MatchCommand {
    const command = { ...base };
    if (this.directionAt !== Infinity && now - this.directionAt <= 120 && (base.moveX !== this.moveX || base.moveY !== this.moveY)) {
      this.consumedAt = Math.min(this.consumedAt, this.directionAt);
    }
    this.moveX = base.moveX;
    this.moveY = base.moveY;
    this.directionAt = Infinity;
    for (const button of BUTTONS) {
      const queue = this.queues.get(button);
      while (queue?.length && now - queue[0].at > 120) {
        this.consumed.set(button, queue.shift()!.active);
      }
      const edge = queue?.shift();
      if (edge) { this.consumed.set(button, edge.active); this.consumedAt = Math.min(this.consumedAt, edge.at); }
      else if (!queue?.length) this.consumed.set(button, this.held(button));
      command[button] = !this.blocked.has(button) && (this.consumed.get(button) ?? false);
    }
    command.keeperRush = command.through;
    if (this.pickBlocked) {
      if (base.pickX || base.pickY) command.pickX = command.pickY = 0;
      else this.pickBlocked = false;
    }
    return command;
  }

  /** A new try has been placed: what is pressed now was meant for the one before and counts again once it has been let go. */
  holdBack(): void {
    this.pickBlocked = true;
    for (const button of BUTTONS) {
      if (KEPT.has(button)) continue;
      this.queues.delete(button);
      this.consumed.delete(button);
      if (this.held(button)) this.blocked.add(button);
    }
  }

  /** Timestamp of the oldest action or observed direction consumed since the last call. */
  takeConsumedAt(): number | null {
    const at = this.consumedAt;
    this.consumedAt = Infinity;
    return at === Infinity ? null : at;
  }

  clear(): void {
    this.sources.clear();
    this.queues.clear();
    this.consumed.clear();
    this.blocked.clear();
    this.pickBlocked = false;
    this.consumedAt = this.directionAt = Infinity;
    this.moveX = this.moveY = 0;
  }
  private held(button: BufferedButton): boolean {
    return [...this.sources.values()].some((source) => source.button === button && source.active);
  }
}
