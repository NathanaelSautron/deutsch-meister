/**
 * Moteur de révision espacée inspiré de FSRS-4.5 (Free Spaced Repetition Scheduler).
 * Calcule stabilité (S), difficulté (D), probabilité de rappel (R) et prochaine échéance.
 */

export type FsrsRating = 1 | 2 | 3 | 4; // 1=À revoir, 2=Difficile, 3=Bien, 4=Facile
export type FsrsState = 'new' | 'learning' | 'review' | 'relearning';

export interface FsrsCard {
  id: string;
  lexemeId: string;
  direction: 'de_to_fr' | 'fr_to_de' | 'audio_to_de' | 'cloze';
  state: FsrsState;
  stability: number; // en jours
  difficulty: number; // 1 à 10
  reps: number;
  lapses: number;
  lastReview: number | null; // timestamp ms
  due: number; // timestamp ms
}

const DAY_MS = 24 * 60 * 60 * 1000;
const INITIAL_STABILITY: Record<FsrsRating, number> = {
  1: 0.25, // 6 heures
  2: 1.0,
  3: 2.5,
  4: 5.5,
};

const INITIAL_DIFFICULTY: Record<FsrsRating, number> = {
  1: 7.2,
  2: 6.1,
  3: 5.0,
  4: 3.4,
};

export function createNewFsrsCard(
  id: string,
  lexemeId: string,
  direction: FsrsCard['direction'],
  now = Date.now()
): FsrsCard {
  return {
    id,
    lexemeId,
    direction,
    state: 'new',
    stability: 0,
    difficulty: 5.0,
    reps: 0,
    lapses: 0,
    lastReview: null,
    due: now,
  };
}

export function computeRetrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  const factor = 19 / 81;
  return Math.pow(1 + factor * (elapsedDays / stability), -0.5);
}

export function reviewFsrsCard(
  card: FsrsCard,
  rating: FsrsRating,
  now = Date.now(),
  desiredRetention = 0.9
): FsrsCard {
  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

  if (card.state === 'new' || card.lastReview === null) {
    const stability = INITIAL_STABILITY[rating];
    const difficulty = INITIAL_DIFFICULTY[rating];
    const intervalDays = rating === 1 ? 0.01 : Math.max(1, Math.round(stability));
    return {
      ...card,
      state: rating === 1 ? 'learning' : 'review',
      stability,
      difficulty,
      reps: card.reps + 1,
      lapses: rating === 1 ? card.lapses + 1 : card.lapses,
      lastReview: now,
      due: now + Math.round(intervalDays * DAY_MS),
    };
  }

  const elapsedDays = Math.max(0.01, (now - card.lastReview) / DAY_MS);
  const retrievability = computeRetrievability(elapsedDays, card.stability);

  // Mise à jour de la difficulté (mean reversion vers 5.0)
  const deltaD = -(rating - 3) * 0.7;
  const nextDifficulty = clamp(0.9 * (card.difficulty + deltaD) + 0.1 * 5.0, 1.0, 10.0);

  let nextStability: number;
  let nextState: FsrsState;
  let nextLapses = card.lapses;

  if (rating === 1) {
    // Oubli : la stabilité baisse fortement mais garde une trace de l'historique
    nextStability = Math.max(0.4, 0.35 * Math.pow(card.stability, 0.5));
    nextState = 'relearning';
    nextLapses += 1;
  } else {
    const hardPenalty = rating === 2 ? 0.75 : 1.0;
    const easyBonus = rating === 4 ? 1.35 : 1.0;
    const growth =
      1 +
      Math.exp(0.9) *
        (11 - nextDifficulty) *
        Math.pow(card.stability, -0.15) *
        (Math.exp((1 - retrievability) * 1.4) - 1) *
        hardPenalty *
        easyBonus;
    nextStability = clamp(card.stability * Math.max(1.15, growth), 0.5, 3650);
    nextState = 'review';
  }

  // Intervalle pour atteindre la rétention cible (0.9 par défaut)
  const intervalDays =
    rating === 1
      ? 0.01 // ~15 minutes
      : Math.max(
          1,
          Math.round(nextStability * 9 * (1 / desiredRetention - 1))
        );

  return {
    ...card,
    state: nextState,
    stability: Number(nextStability.toFixed(2)),
    difficulty: Number(nextDifficulty.toFixed(2)),
    reps: card.reps + 1,
    lapses: nextLapses,
    lastReview: now,
    due: now + Math.round(intervalDays * DAY_MS),
  };
}

/**
 * Calcule le nombre maximal de nouveaux mots aujourd'hui :
 * 10 par défaut, réduit automatiquement si les révisions dues s'accumulent.
 */
export function computeDailyNewCardLimit(
  dueReviewsCount: number,
  baseLimit = 10
): number {
  if (dueReviewsCount >= 40) return 0;
  if (dueReviewsCount >= 25) return Math.min(3, baseLimit);
  if (dueReviewsCount >= 15) return Math.min(5, baseLimit);
  return baseLimit;
}
