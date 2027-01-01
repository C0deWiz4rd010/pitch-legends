import type { ExhibitionRequest } from '../services/exhibition.service';
import { CHALLENGES, type ChallengeId, type RecordStore, challengeRequest } from './challenges';
import { loadTraining, trainingRequest } from './training';
import { type LessonId, lessonById, lessonRequest } from './tutorial';

/**
 * A lesson, free training or a challenge as its entry in the browser history remembers it. The match itself is handed over in memory, so a
 * reload or the back button would otherwise start a match of eleven against eleven in its place.
 */
interface DrillLink {
  lesson?: LessonId;
  challenge?: ChallengeId;
  training?: true;
  returnUrl: string;
  returnLabel: { de: string; en: string };
}

/** The `state` for the way to /play. */
export function drillState({ lessonId, challengeId, training, returnUrl, returnLabel }: ExhibitionRequest): { drill: DrillLink } {
  const what = lessonId ? { lesson: lessonId as LessonId } : challengeId ? { challenge: challengeId as ChallengeId } : training ? { training: true as const } : {};
  return { drill: { ...what, returnUrl: String(returnUrl), returnLabel } };
}

/** The same drill from the start, or nothing if the entry knows of none. */
export function requestFromState(state: unknown, store: RecordStore, seed: number): ExhibitionRequest | null {
  const link = (state as { drill?: Partial<DrillLink> } | null)?.drill;
  if (!link || typeof link !== 'object') return null;
  const lesson = lessonById(link.lesson), challenge = CHALLENGES.find((entry) => entry.id === link.challenge);
  const request = lesson ? lessonRequest(lesson) : challenge ? challengeRequest(challenge) : link.training === true ? trainingRequest(loadTraining(store), seed) : null;
  const { returnUrl, returnLabel } = link;
  if (!request || typeof returnUrl !== 'string' || !/^\/(?!\/)/.test(returnUrl) || typeof returnLabel?.de !== 'string' || typeof returnLabel.en !== 'string') return request;
  return { ...request, returnUrl, returnLabel: { de: returnLabel.de, en: returnLabel.en } };
}
