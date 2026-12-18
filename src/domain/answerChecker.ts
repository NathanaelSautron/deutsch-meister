/**
 * Correcteur de réponses en allemand :
 * - accepte plusieurs bonnes réponses (synonymes, ordre des mots)
 * - accepte ae/oe/ue/ss à la place de ä/ö/ü/ß en le signalant
 * - vérifie la majuscule des noms selon le réglage strict ou souple
 */

export type CapitalizationMode = 'strict' | 'souple';

export interface AnswerCheckResult {
  isCorrect: boolean;
  matchedAnswer?: string;
  usedAsciiFallback: boolean;
  capitalizationWarning: boolean;
  capitalizationError: boolean;
  feedbackFr: string;
}

function cleanSpacesAndPunctuation(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/g, '')
    .trim();
}

export function foldGermanAscii(input: string): string {
  return input
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss');
}

function hasCapitalizationMismatch(userClean: string, targetClean: string): boolean {
  const uWords = userClean.split(' ');
  const tWords = targetClean.split(' ');
  if (uWords.length !== tWords.length) {
    return userClean !== targetClean && userClean.toLowerCase() === targetClean.toLowerCase();
  }
  for (let i = 0; i < tWords.length; i++) {
    const tw = tWords[i];
    const uw = uWords[i];
    // Si le mot attendu commence par une majuscule (nom ou début de phrase) et pas la réponse
    if (/^[A-ZÄÖÜ]/.test(tw) && !/^[A-ZÄÖÜ]/.test(uw)) {
      return true;
    }
  }
  return false;
}

export function checkGermanAnswer(
  userInput: string,
  acceptedAnswers: string[],
  capitalizationMode: CapitalizationMode = 'strict'
): AnswerCheckResult {
  const userClean = cleanSpacesAndPunctuation(userInput);
  if (!userClean) {
    return {
      isCorrect: false,
      usedAsciiFallback: false,
      capitalizationWarning: false,
      capitalizationError: false,
      feedbackFr: 'Écris une réponse avant de valider.',
    };
  }

  // 1. Correspondance exacte (casse + umlauts)
  for (const ans of acceptedAnswers) {
    const target = cleanSpacesAndPunctuation(ans);
    if (userClean === target) {
      return {
        isCorrect: true,
        matchedAnswer: ans,
        usedAsciiFallback: false,
        capitalizationWarning: false,
        capitalizationError: false,
        feedbackFr: 'Exact !',
      };
    }
  }

  // 2. Correspondance avec repli ASCII (ae/oe/ue/ss) et casse exacte
  const userAscii = foldGermanAscii(userClean);
  for (const ans of acceptedAnswers) {
    const target = cleanSpacesAndPunctuation(ans);
    const targetAscii = foldGermanAscii(target);
    if (userAscii === targetAscii) {
      return {
        isCorrect: true,
        matchedAnswer: ans,
        usedAsciiFallback: true,
        capitalizationWarning: false,
        capitalizationError: false,
        feedbackFr: `Accepté ! Pense à utiliser les caractères allemands : « ${ans} ».`,
      };
    }
  }

  // 3. Correspondance insensible à la casse (avec ou sans repli ASCII)
  const userLower = userClean.toLowerCase();
  const userAsciiLower = userAscii.toLowerCase();
  for (const ans of acceptedAnswers) {
    const target = cleanSpacesAndPunctuation(ans);
    const targetLower = target.toLowerCase();
    const targetAsciiLower = foldGermanAscii(target).toLowerCase();

    if (userLower === targetLower || userAsciiLower === targetAsciiLower) {
      const usedAscii = userLower !== targetLower;
      const capMismatch = hasCapitalizationMismatch(userAscii, foldGermanAscii(target));

      if (capMismatch && capitalizationMode === 'strict') {
        return {
          isCorrect: false,
          matchedAnswer: ans,
          usedAsciiFallback: usedAscii,
          capitalizationWarning: false,
          capitalizationError: true,
          feedbackFr: `Attention à la majuscule (en allemand, tous les noms prennent une majuscule) : « ${ans} ».`,
        };
      }

      return {
        isCorrect: true,
        matchedAnswer: ans,
        usedAsciiFallback: usedAscii,
        capitalizationWarning: capMismatch,
        capitalizationError: false,
        feedbackFr: capMismatch
          ? `Accepté en mode souple, mais pense à la majuscule : « ${ans} ».`
          : usedAscii
          ? `Accepté ! Pense aux caractères allemands : « ${ans} ».`
          : 'Exact !',
      };
    }
  }

  return {
    isCorrect: false,
    usedAsciiFallback: false,
    capitalizationWarning: false,
    capitalizationError: false,
    feedbackFr: `Pas tout à fait. Réponse attendue : « ${acceptedAnswers[0]} ».`,
  };
}
