import type { Gender, Level, Lexeme } from './schemas';
import { shuffled } from './shuffle';
import type { UserWordRecord } from './userWords';

export const CHALLENGE_SECONDS = 60;
/** Durée d'affichage de la bonne réponse : une erreur coûte ce temps. */
export const CORRECTION_MS = 1500;
/** Un nom raté revient après quelques autres. */
const RETRY_AFTER = 4;

const LEVEL_ORDER: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
/** Noms employés sans article : la question n'aurait pas de sens. */
const WITHOUT_ARTICLE = new Set(['Deutschland']);

export interface ChallengeNoun {
  id: string;
  lemma: string;
  gender: Gender;
  /** Départage aussi deux noms identiques de genres différents. */
  fr: string;
}

/** Noms vérifiés jusqu'au niveau de l'apprenant, plus les siens. */
export function challengeNouns(lexicon: Lexeme[], userWords: UserWordRecord[], level: Level): ChallengeNoun[] {
  const max = LEVEL_ORDER.indexOf(level);
  const verified = new Set(lexicon.flatMap((l) => (l.noun ? [l.lemma.toLowerCase()] : [])));
  return [
    ...lexicon.flatMap((l) =>
      l.noun && LEVEL_ORDER.indexOf(l.level) <= max && !WITHOUT_ARTICLE.has(l.lemma)
        ? [{ id: l.id, lemma: l.lemma, gender: l.noun.gender, fr: l.translationsFr.join(', ') }]
        : []
    ),
    // Pour un nom déjà vérifié, c'est le genre vérifié qui compte.
    ...userWords.flatMap((w) =>
      w.article && !verified.has(w.lemma.toLowerCase()) ? [{ id: w.id, lemma: w.lemma, gender: w.article, fr: w.translation }] : []
    ),
  ];
}

export interface Round {
  pool: ChallengeNoun[];
  queue: ChallengeNoun[];
  /** Vrai pour le défi : les noms ne s'épuisent pas. Faux pour la reprise des noms ratés. */
  endless: boolean;
  answered: number;
  correct: number;
  missed: ChallengeNoun[];
  /** Réponse fausse en cours de correction. */
  wrongPick: Gender | null;
}

function refill(round: Round, last: ChallengeNoun | undefined, random: () => number): Round {
  if (!round.endless || round.queue.length > RETRY_AFTER) return round;
  const more = shuffled(round.pool, random);
  const previous = round.queue.at(-1) ?? last;
  // Jamais deux fois le même nom de suite.
  if (more.length > 1 && more[0].id === previous?.id) more.push(more.shift()!);
  return { ...round, queue: [...round.queue, ...more] };
}

export function startRound(pool: ChallengeNoun[], endless: boolean, random: () => number = Math.random): Round {
  return { pool, queue: shuffled(pool, random), endless, answered: 0, correct: 0, missed: [], wrongPick: null };
}

export function answerRound(round: Round, pick: Gender, random: () => number = Math.random): Round {
  const [noun, ...rest] = round.queue;
  if (!noun || round.wrongPick) return round;
  if (pick === noun.gender) {
    return refill({ ...round, queue: rest, answered: round.answered + 1, correct: round.correct + 1 }, noun, random);
  }
  return {
    ...round,
    answered: round.answered + 1,
    missed: round.missed.some((m) => m.id === noun.id) ? round.missed : [...round.missed, noun],
    wrongPick: pick,
  };
}

/** Après la correction : le nom raté est remis un peu plus loin. */
export function continueRound(round: Round, random: () => number = Math.random): Round {
  const [noun, ...rest] = round.queue;
  if (!noun || !round.wrongPick) return round;
  const filled = refill({ ...round, queue: rest, wrongPick: null }, noun, random);
  const queue = [...filled.queue];
  // Quelques noms plus loin, et jamais à côté de lui-même.
  let at = Math.min(RETRY_AFTER, queue.length);
  while (at < queue.length && (queue[at].id === noun.id || queue[at - 1]?.id === noun.id)) at++;
  // Déjà prévu en fin de file : inutile de l'ajouter.
  if (queue[at - 1]?.id === noun.id) return filled;
  queue.splice(at, 0, noun);
  return { ...filled, queue };
}

const ENDINGS: Array<[RegExp, Gender, string]> = [
  [/.(chen|lein)$/, 'das', '-chen et -lein'],
  [/.ung$/, 'die', '-ung'],
  [/.heit$/, 'die', '-heit'],
  [/.keit$/, 'die', '-keit'],
  [/.schaft$/, 'die', '-schaft'],
  [/.ion$/, 'die', '-ion'],
];

/** Indice fiable tiré de la terminaison, seulement s'il donne le bon genre. */
export function endingHint(noun: Pick<ChallengeNoun, 'lemma' | 'gender'>): string | null {
  const rule = ENDINGS.find(([re, gender]) => gender === noun.gender && re.test(noun.lemma));
  return rule ? `La plupart des noms en ${rule[2]} prennent « ${rule[1]} ».` : null;
}

export interface GenderBest {
  score: number;
  date: string;
}

/** Nouveau record à enregistrer, ou `null` s'il n'est pas battu. */
export function improvedBest(previous: GenderBest | undefined, score: number, date: string): GenderBest | null {
  return score > (previous?.score ?? 0) ? { score, date } : null;
}
