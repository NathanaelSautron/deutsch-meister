import { shuffled } from './shuffle';

/**
 * Meilleur score de compréhension. Il est rangé avec les résumés de lecture, sous un identifiant
 * distinct (comme les brouillons) : la structure des données enregistrées ne change pas.
 */
export const scoreId = (textId: string): string => `score-${textId}`;

export interface ReadingScore {
  right: number;
  total: number;
}

export const formatScore = (s: ReadingScore): string => `${s.right}/${s.total}`;

export function parseScore(raw: string | undefined): ReadingScore | null {
  const m = /^(\d+)\/(\d+)$/.exec(raw ?? '');
  if (!m) return null;
  const score = { right: Number(m[1]), total: Number(m[2]) };
  return score.total > 0 && score.right <= score.total ? score : null;
}

export function bestScore(previous: ReadingScore | null, next: ReadingScore): ReadingScore {
  return previous && previous.right / previous.total > next.right / next.total ? previous : next;
}

/** Mélange les réponses d'une question en gardant la trace de la bonne. */
export function shuffleOptions<Q extends { options: string[]; correctIndex: number }>(
  q: Q,
  random: () => number = Math.random
): Q {
  const order = shuffled(q.options.map((_, i) => i), random);
  return { ...q, options: order.map((i) => q.options[i]), correctIndex: order.indexOf(q.correctIndex) };
}

/** Découpe un paragraphe en phrases, pour une lecture à voix haute qui ne se coupe pas. */
export function splitSentences(paragraph: string): string[] {
  return paragraph.split(/(?<=[.!?]“?)\s+(?=[„A-ZÄÖÜ])/).filter(Boolean);
}
