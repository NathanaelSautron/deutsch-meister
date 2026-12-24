/** Temps accordé par question en mode chrono (écrire prend plus de temps que choisir). */
export const CHOICE_SECONDS = 15;
export const TYPING_SECONDS = 25;
export const SENTENCE_SECONDS = 60;

export type QuestionKind = 'choice' | 'word' | 'sentence';

export function secondsForQuestion(kind: QuestionKind): number {
  if (kind === 'choice') return CHOICE_SECONDS;
  return kind === 'word' ? TYPING_SECONDS : SENTENCE_SECONDS;
}

/**
 * Secondes restantes calculées à partir de l'heure de fin, et non en décomptant des « tics » :
 * le compte reste juste si le navigateur ralentit les minuteries (onglet en arrière-plan).
 */
export function secondsLeft(deadlineMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}
