/** Boss phases: what a guardian's ace does once it drops to half HP. */
export type BossScriptId = 'fury' | 'snare' | 'storm' | 'bastion' | 'renew';

export interface BossState {
  readonly script: BossScriptId;
  fired: boolean;
  /** The announced heavy attack; `turn` is the turn it lands. */
  strike: { moveIndex: number; turn: number } | null;
}
