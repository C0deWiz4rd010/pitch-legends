/**
 * Buttons that were down when play resumed count as released until they really were:
 * the A that pressed "resume" must not play a pass.
 */
export class PressGate {
  private closed = false;
  private readonly blocked = new Set<number>();

  /** Called whenever play starts again; the buttons held at the next poll are blocked. */
  close(): void {
    this.closed = true;
  }

  /** This one button counts as released until it really was; the others stay as they are. */
  hold(index: number): void {
    this.blocked.add(index);
  }

  poll(buttons: readonly { pressed: boolean }[] | undefined): void {
    if (this.closed) {
      this.closed = false;
      this.blocked.clear();
      buttons?.forEach((button, index) => { if (button.pressed) this.blocked.add(index); });
      return;
    }
    for (const index of this.blocked) if (!buttons?.[index]?.pressed) this.blocked.delete(index);
  }

  open(index: number): boolean {
    return !this.blocked.has(index);
  }
}
