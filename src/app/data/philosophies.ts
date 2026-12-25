import type { TacticalPhilosophy } from '../models/game.model';
import type { Tactics } from '../models/tactics.model';

/** What a way of playing changes in the balanced default tactics: for the clubs of a new world, the player's own club and the presets on the tactics page. */
export const PHILOSOPHY_TACTICS: Record<TacticalPhilosophy, Partial<Tactics>> = {
  balanced: {},
  possession: { mentality: 'balanced', pressing: 'medium', tempo: 'slow', buildUp: 'play-out-of-defence', passing: 'short', counterAttack: false },
  gegenpress: { mentality: 'attacking', pressing: 'gegenpress', tempo: 'fast', defensiveLine: 'high', counterAttack: true },
  counter: { mentality: 'defensive', pressing: 'medium', tempo: 'fast', defensiveLine: 'deep', buildUp: 'long-ball', passing: 'direct', counterAttack: true },
  'low-block': { mentality: 'ultra-defensive', pressing: 'low', tempo: 'slow', defensiveLine: 'deep', width: 'narrow', counterAttack: false },
};
