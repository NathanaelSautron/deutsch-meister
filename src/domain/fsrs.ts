/**
 * Moteur de révision espacée inspiré de FSRS-4.5 (Free Spaced Repetition Scheduler).
 * Calcule stabilité (S), difficulté (D), probabilité de rappel (R), prochaine échéance,
 * et construit une file ordonnée et mélangée sans doublon consécutif.
 */

export type FsrsRating = 1 | 2 | 3 | 4; // 1=À revoir, 2=Difficile, 3=Bien, 4=Facile
export type FsrsState = 'new' | 'learning' | 'review' | 'relearning';
export type CardDirection = 'de_to_fr' | 'audio_to_de' | 'cloze' | 'fr_to_de';

export interface FsrsCard {
  id: string;
  lexemeId: string;
  direction: CardDirection;
  state: FsrsState;
  stability: number; // en jours
  difficulty: number; // 1 à 10
  reps: number;
  lapses: number;
  lastReview: number | null; // timestamp ms
  due: number; // timestamp ms
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DIRECTION_ORDER: CardDirection[] = ['de_to_fr', 'audio_to_de', 'cloze', 'fr_to_de'];

const INITIAL_STABILITY: Record<FsrsRating, number> = {
  1: 0.25,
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
  direction: CardDirection,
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

  const deltaD = -(rating - 3) * 0.7;
  const nextDifficulty = clamp(0.9 * (card.difficulty + deltaD) + 0.1 * 5.0, 1.0, 10.0);

  let nextStability: number;
  let nextState: FsrsState;
  let nextLapses = card.lapses;

  if (rating === 1) {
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

  const intervalDays =
    rating === 1
      ? 0.01
      : Math.max(1, Math.round(nextStability * 9 * (1 / desiredRetention - 1)));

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

/**
 * Construit la file du jour en respectant :
 * - limite stricte sur les nouveaux MOTS (pas les cartes), persistée par jour
 * - ouverture progressive des types : reconnaître (de_to_fr) -> écouter -> trous -> produire
 * - espacement d'au moins 5 cartes entre deux cartes du même mot quand c'est possible
 */
export function buildReviewQueue(
  allCards: FsrsCard[],
  newLexemeIdsToday: string[],
  dailyNewWordsLimit: number,
  now = Date.now()
): FsrsCard[] {
  const dueReviews = allCards
    .filter((c) => c.state !== 'new' && c.due <= now)
    .sort((a, b) => a.due - b.due);

  const remainingNewWords = Math.max(0, dailyNewWordsLimit - new Set(newLexemeIdsToday).size);
  const newCardsToAdd: FsrsCard[] = [];

  if (remainingNewWords > 0) {
    // Regrouper par lexemeId
    const byLexeme = new Map<string, FsrsCard[]>();
    for (const c of allCards) {
      if (!byLexeme.has(c.lexemeId)) byLexeme.set(c.lexemeId, []);
      byLexeme.get(c.lexemeId)!.push(c);
    }

    const alreadyStartedToday = new Set(newLexemeIdsToday);
    let addedLexemes = 0;

    for (const [lexemeId, lexCards] of byLexeme.entries()) {
      if (addedLexemes >= remainingNewWords) break;
      if (alreadyStartedToday.has(lexemeId)) continue;

      // Trouver la première étape non encore ouverte dans l'ordre progressif
      const ordered = [...lexCards].sort(
        (a, b) => DIRECTION_ORDER.indexOf(a.direction) - DIRECTION_ORDER.indexOf(b.direction)
      );
      const nextNew = ordered.find((c) => c.state === 'new');
      if (!nextNew) continue;

      // N'ouvrir une étape avancée que si l'étape précédente a déjà été vue au moins une fois
      const nextIdx = DIRECTION_ORDER.indexOf(nextNew.direction);
      const prevCleared =
        nextIdx === 0 ||
        ordered
          .slice(0, nextIdx)
          .every((prev) => prev.reps >= 1);

      if (prevCleared) {
        newCardsToAdd.push(nextNew);
        addedLexemes++;
      }
    }
  }

  return interleaveByLexeme([...dueReviews, ...newCardsToAdd], 5);
}

/**
 * Réordonne une liste de cartes pour éviter deux fois le même mot à la suite
 * (vise un écart minimal de `minGap` cartes quand le nombre de mots le permet).
 */
export function interleaveByLexeme(cards: FsrsCard[], minGap = 5): FsrsCard[] {
  const pool = [...cards];
  const result: FsrsCard[] = [];

  while (pool.length > 0) {
    const recentLexemes = new Set(
      result.slice(-minGap).map((c) => c.lexemeId)
    );
    let pickIdx = pool.findIndex((c) => !recentLexemes.has(c.lexemeId));
    if (pickIdx === -1) {
      // Si impossible avec minGap, éviter au moins le doublon immédiat
      const lastLexeme = result[result.length - 1]?.lexemeId;
      pickIdx = pool.findIndex((c) => c.lexemeId !== lastLexeme);
      if (pickIdx === -1) pickIdx = 0;
    }
    result.push(pool.splice(pickIdx, 1)[0]);
  }

  return result;
}

export function formatIntervalFr(msFromNow: number): string {
  const minutes = Math.max(1, Math.round(msFromNow / (60 * 1000)));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.max(1, Math.round(msFromNow / DAY_MS));
  if (days < 30) return `${days} j`;
  const months = Math.round(days / 30);
  return `${months} mois`;
}

/**
 * Calcule l'intervalle réel de prochaine révision pour chaque note FSRS (1..4)
 * afin d'afficher concrètement le fonctionnement de la répétition espacée.
 */
export function previewNextIntervals(
  card: FsrsCard,
  now = Date.now()
): Record<FsrsRating, string> {
  return {
    1: formatIntervalFr(reviewFsrsCard(card, 1, now).due - now),
    2: formatIntervalFr(reviewFsrsCard(card, 2, now).due - now),
    3: formatIntervalFr(reviewFsrsCard(card, 3, now).due - now),
    4: formatIntervalFr(reviewFsrsCard(card, 4, now).due - now),
  };
}

