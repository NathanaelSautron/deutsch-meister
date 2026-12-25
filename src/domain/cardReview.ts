import {
  checkFrenchSentenceTranslation,
  checkGermanAnswer,
  type AnswerStatus,
  type CapitalizationMode,
  type UmlautMode,
} from './answerChecker';
import type { CardDirection, FsrsRating } from './fsrs';
import type { ErrorCategory, Lexeme } from './schemas';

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

export function gradeCard(
  direction: CardDirection,
  lexeme: Lexeme,
  answer: string,
  capitalizationMode: CapitalizationMode,
  umlautMode: UmlautMode
): CardResult {
  const expected = expectedCardAnswer(direction, lexeme);
  if (direction === 'de_to_fr') {
    const res = checkFrenchSentenceTranslation(answer, lexeme.exampleFr, lexeme.translationsFr);
    return { status: res.status, text: res.feedbackFr, expected };
  }
  const res = checkGermanAnswer(answer, [expected], capitalizationMode, {
    pos: direction === 'cloze' ? lexeme.pos : undefined,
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
