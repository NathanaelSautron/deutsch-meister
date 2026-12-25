import {
  checkFrenchMeaning,
  checkFrenchSentenceTranslation,
  checkGermanAnswer,
  type AnswerStatus,
  type CapitalizationMode,
  type UmlautMode,
} from './answerChecker';
import type { CardDirection, FsrsRating } from './fsrs';
import type { ErrorCategory, Lexeme } from './schemas';
import { isWordOnly } from './userWords';

export interface CardResult {
  status: AnswerStatus;
  text: string;
  expected: string;
}

/** Ce que la carte attend : une phrase française, le mot manquant ou la phrase allemande. */
export function expectedCardAnswer(direction: CardDirection, lexeme: Lexeme): string {
  if (direction === 'de_to_fr') return lexeme.exampleFr;
  return direction === 'cloze' ? lexeme.clozeTarget : lexeme.exampleDe;
}

function sameFrench(a: string, b: string): boolean {
  const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").replace(/[.!?]/g, '').trim();
  return norm(a) === norm(b);
}

/** Consigne de la carte : un mot seul ou une phrase entière. */
export function cardTask(direction: CardDirection, lexeme: Lexeme): string {
  const what = isWordOnly(lexeme) ? 'le mot' : 'la phrase';
  if (direction === 'cloze') return 'Écris le mot manquant, sous sa forme exacte :';
  if (direction === 'de_to_fr') return `Traduis ${what} en français :`;
  if (direction === 'audio_to_de') return `Écoute, puis écris ${what} en allemand${withArticle(lexeme)} :`;
  return `Traduis ${what} en allemand${withArticle(lexeme)} :`;
}

const withArticle = (lexeme: Lexeme) => (isWordOnly(lexeme) && lexeme.noun ? ', avec son article' : '');

export function gradeCard(
  direction: CardDirection,
  lexeme: Lexeme,
  answer: string,
  capitalizationMode: CapitalizationMode,
  umlautMode: UmlautMode
): CardResult {
  const expected = expectedCardAnswer(direction, lexeme);
  if (direction === 'de_to_fr' && isWordOnly(lexeme)) {
    // Un mot seul : une de ses traductions suffit.
    const ok = lexeme.translationsFr.some((t) => sameFrench(t, answer)) || checkFrenchMeaning(answer, lexeme.translationsFr);
    return { status: ok ? 'exact' : 'wrong', text: ok ? 'Exact !' : `Réponse attendue : « ${expected} ».`, expected };
  }
  if (direction === 'de_to_fr') {
    const res = checkFrenchSentenceTranslation(answer, lexeme.exampleFr, lexeme.translationsFr);
    return { status: res.status, text: res.feedbackFr, expected };
  }
  const res = checkGermanAnswer(answer, [expected], capitalizationMode, {
    pos: direction === 'cloze' || isWordOnly(lexeme) ? lexeme.pos : undefined,
    umlautMode,
  });
  return { status: res.status, text: res.feedbackFr, expected };
}

export function ratingForStatus(status: AnswerStatus): FsrsRating {
  return status === 'exact' ? 3 : status === 'almost' ? 2 : 1;
}

/** Entrée du carnet d'erreurs ; les traductions vers le français n'y vont pas. */
export function cardErrorEntry(
  direction: CardDirection,
  lexeme: Lexeme,
  answer: string
): { category: ErrorCategory; prompt: string; expected: string; actual: string; explanation: string } | null {
  if (direction === 'de_to_fr') return null;
  return {
    category: lexeme.pos === 'noun' ? 'genre' : lexeme.pos === 'verb' ? 'verbe' : 'vocabulaire',
    prompt:
      direction === 'cloze'
        ? `${lexeme.exampleDe.replace(lexeme.clozeTarget, '_____')} (${lexeme.exampleFr})`
        : `Traduis en allemand : « ${lexeme.exampleFr} »`,
    expected: expectedCardAnswer(direction, lexeme),
    actual: answer || '(vide)',
    explanation: `${lexeme.exampleDe} — ${lexeme.exampleFr}`,
  };
}
