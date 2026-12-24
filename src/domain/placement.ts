import type { Level } from './schemas';

export const PLACEMENT_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const;
export type PlacementLevel = (typeof PLACEMENT_LEVELS)[number];

export interface PlacementQuestion {
  id: string;
  level: PlacementLevel;
  instruction: string;
  textDe?: string;
  options: string[];
  correctIndex: number;
}

export interface PlacementAnswer {
  question: PlacementQuestion;
  /** Index choisi, ou null pour « Je ne sais pas ». */
  picked: number | null;
}

export const MAX_QUESTIONS = 20;
const MIN_QUESTIONS = 15;
/** Un débutant n'a pas à échouer à 15 questions : on s'arrête dès que c'est très clair. */
const MIN_QUESTIONS_BEGINNER = 8;
const CONFIDENT = 0.9;
const VERY_CONFIDENT = 0.95;

/** Niveaux de départ possibles : le premier niveau pas encore acquis (C2 si C1 est acquis). */
const START_LEVELS: Level[] = [...PLACEMENT_LEVELS, 'C2'];

/**
 * Probabilité de répondre juste, selon le nombre de niveaux acquis et le niveau de la question :
 * presque sûr sur un niveau acquis, partiel sur le niveau en cours, au hasard au-delà.
 */
function pCorrect(acquired: number, questionLevel: number): number {
  if (questionLevel < acquired) return 0.9;
  return questionLevel === acquired ? 0.4 : 0.2;
}

function normalize(weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / sum);
}

function update(beliefs: number[], questionLevel: number, correct: boolean): number[] {
  return normalize(
    beliefs.map((b, acquired) => {
      const p = pCorrect(acquired, questionLevel);
      return b * (correct ? p : 1 - p);
    })
  );
}

function entropy(beliefs: number[]): number {
  return -beliefs.reduce((acc, b) => (b > 0 ? acc + b * Math.log2(b) : acc), 0);
}

export function isAnswerCorrect(a: PlacementAnswer): boolean {
  return a.picked === a.question.correctIndex;
}

/** Vraisemblance de chaque niveau de départ (A1 … C2) au vu des réponses. */
export function placementBeliefs(answers: PlacementAnswer[]): number[] {
  return answers.reduce(
    (beliefs, a) => update(beliefs, PLACEMENT_LEVELS.indexOf(a.question.level), isAnswerCorrect(a)),
    normalize(START_LEVELS.map(() => 1))
  );
}

export function recommendedLevel(answers: PlacementAnswer[]): Level {
  const beliefs = placementBeliefs(answers);
  // En cas d'égalité, le niveau le plus bas l'emporte.
  return START_LEVELS[beliefs.indexOf(Math.max(...beliefs))];
}

/**
 * Question suivante : celle du niveau qui renseigne le plus sur l'apprenant.
 * Fonction pure (la banque est mélangée une fois au départ), donc on peut annuler une réponse.
 * Renvoie null quand le test est terminé.
 */
export function nextPlacementQuestion(
  bank: PlacementQuestion[],
  answers: PlacementAnswer[]
): PlacementQuestion | null {
  if (answers.length >= MAX_QUESTIONS) return null;
  const beliefs = placementBeliefs(answers);
  if (answers.length >= MIN_QUESTIONS && Math.max(...beliefs) >= CONFIDENT) return null;
  if (answers.length >= MIN_QUESTIONS_BEGINNER && beliefs[0] >= VERY_CONFIDENT) return null;

  const used = new Set(answers.map((a) => a.question.id));
  let best: PlacementQuestion | null = null;
  let bestEntropy = Infinity;
  PLACEMENT_LEVELS.forEach((level, idx) => {
    const candidate = bank.find((q) => q.level === level && !used.has(q.id));
    if (!candidate) return;
    const p = beliefs.reduce((acc, b, acquired) => acc + b * pCorrect(acquired, idx), 0);
    const expected = p * entropy(update(beliefs, idx, true)) + (1 - p) * entropy(update(beliefs, idx, false));
    if (expected < bestEntropy) {
      best = candidate;
      bestEntropy = expected;
    }
  });
  return best;
}

function shuffled<T>(arr: T[], random: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Mélange les questions et leurs options, en suivant la bonne réponse. */
export function shufflePlacementBank(bank: PlacementQuestion[], random: () => number = Math.random): PlacementQuestion[] {
  return shuffled(bank, random).map((q) => {
    const order = shuffled(q.options.map((_, i) => i), random);
    return { ...q, options: order.map((i) => q.options[i]), correctIndex: order.indexOf(q.correctIndex) };
  });
}
