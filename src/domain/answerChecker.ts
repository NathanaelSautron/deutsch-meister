/**
 * Correcteur de réponses en allemand (3 niveaux : exact, almost, wrong) :
 * - ignore la ponctuation interne et finale
 * - accepte plusieurs bonnes réponses (synonymes, ordre des mots)
 * - distingue article manquant (« presque ») et erreur de genre (« faux »)
 * - distingue majuscule de début de phrase, majuscule sur un nom, et majuscules en trop
 * - accepte ae/oe/ue/ss à la place de ä/ö/ü/ß en le signalant
 * - compare des mots entiers pour les réponses en français (DE → FR)
 */

export type CapitalizationMode = 'strict' | 'souple';
export type UmlautMode = 'tolerant' | 'strict';
export type AnswerStatus = 'exact' | 'almost' | 'wrong';

export interface AnswerCheckOptions {
  pos?: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase';
  umlautMode?: UmlautMode;
}

export interface AnswerCheckResult {
  status: AnswerStatus;
  /** Vrai si exact (ou accepté en mode souple/ASCII sans erreur bloquante). */
  isCorrect: boolean;
  /** Vrai si exact ou presque (ne bloque pas la progression, mais la carte revient plus tôt si almost). */
  isAccepted: boolean;
  matchedAnswer?: string;
  usedAsciiFallback: boolean;
  capitalizationWarning: boolean;
  capitalizationError: boolean;
  feedbackFr: string;
}

const GERMAN_ARTICLES = new Set([
  'der',
  'die',
  'das',
  'den',
  'dem',
  'des',
  'ein',
  'eine',
  'einen',
  'einem',
  'einer',
  'eines',
  'kein',
  'keine',
  'keinen',
  'keinem',
  'keiner',
  'keines',
]);

function normalizePunctuationAndSpaces(input: string): string {
  return input
    .trim()
    .replace(/[.,!?;:«»"()„“]/g, ' ')
    .replace(/\s+/g, ' ')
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

function analyzeCapitalization(
  userWords: string[],
  targetWords: string[],
  options?: AnswerCheckOptions
): {
  missingSentenceStartCap: boolean;
  missingNounCap: boolean;
  extraCaps: boolean;
} {
  let missingSentenceStartCap = false;
  let missingNounCap = false;
  let extraCaps = false;

  const len = Math.min(userWords.length, targetWords.length);
  for (let i = 0; i < len; i++) {
    const uw = userWords[i];
    const tw = targetWords[i];
    const uUpper = /^[A-ZÄÖÜ]/.test(uw);
    const tUpper = /^[A-ZÄÖÜ]/.test(tw);

    if (tUpper && !uUpper) {
      if (i === 0 && (options?.pos === 'verb' || options?.pos === 'phrase' || targetWords.length === 1 && options?.pos !== 'noun')) {
        missingSentenceStartCap = true;
      } else if (i === 0 && targetWords.length > 1 && ['ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'heute', 'morgen', 'guten', 'wie', 'wo', 'woher', 'hast', 'kommst', 'trinkst'].includes(tw.toLowerCase())) {
        missingSentenceStartCap = true;
      } else {
        missingNounCap = true;
      }
    } else if (!tUpper && uUpper) {
      extraCaps = true;
    }
  }

  return { missingSentenceStartCap, missingNounCap, extraCaps };
}

/** Mots que l'orthographe officielle permet d'écrire en un ou en deux mots. */
const SPELLING_VARIANTS: Array<[RegExp, string]> = [
  [/\bzu Hause\b/g, 'zuhause'],
  [/\bin Frage\b/g, 'infrage'],
];

/** Ajoute les autres graphies à la fin : la première réponse reste le modèle affiché. */
function withSpellingVariants(answers: string[]): string[] {
  const variants = answers.flatMap((a) => SPELLING_VARIANTS.filter(([re]) => a.search(re) >= 0).map(([re, one]) => a.replace(re, one)));
  return variants.length > 0 ? [...answers, ...variants] : answers;
}

export function checkGermanAnswer(
  userInput: string,
  acceptedAnswers: string[],
  capitalizationMode: CapitalizationMode = 'strict',
  options?: AnswerCheckOptions
): AnswerCheckResult {
  acceptedAnswers = withSpellingVariants(acceptedAnswers);
  const userClean = normalizePunctuationAndSpaces(userInput);
  if (!userClean) {
    return {
      status: 'wrong',
      isCorrect: false,
      isAccepted: false,
      usedAsciiFallback: false,
      capitalizationWarning: false,
      capitalizationError: false,
      feedbackFr: 'Écris une réponse avant de valider.',
    };
  }

  // 1. Correspondance exacte (ponctuation ignorée, casse + umlauts identiques)
  for (const ans of acceptedAnswers) {
    const target = normalizePunctuationAndSpaces(ans);
    if (userClean === target) {
      return {
        status: 'exact',
        isCorrect: true,
        isAccepted: true,
        matchedAnswer: ans,
        usedAsciiFallback: false,
        capitalizationWarning: false,
        capitalizationError: false,
        feedbackFr: 'Exact !',
      };
    }
  }

  const strictUmlaut = options?.umlautMode === 'strict';

  // 2. Correspondance avec repli ASCII (ae/oe/ue/ss) et casse exacte
  const userAscii = foldGermanAscii(userClean);
  for (const ans of acceptedAnswers) {
    const target = normalizePunctuationAndSpaces(ans);
    if (userAscii === foldGermanAscii(target)) {
      if (strictUmlaut) {
        return {
          status: 'almost',
          isCorrect: false,
          isAccepted: true,
          matchedAnswer: ans,
          usedAsciiFallback: true,
          capitalizationWarning: false,
          capitalizationError: false,
          feedbackFr: `Presque ! En mode strict, écris bien les lettres allemandes (ä, ö, ü, ß) : « ${ans} ».`,
        };
      }
      return {
        status: 'exact',
        isCorrect: true,
        isAccepted: true,
        matchedAnswer: ans,
        usedAsciiFallback: true,
        capitalizationWarning: false,
        capitalizationError: false,
        feedbackFr: `Exact ! Pense aux caractères allemands : « ${ans} ».`,
      };
    }
  }

  // 3. Correspondance insensible à la casse (avec ou sans repli ASCII)
  const userAsciiLower = userAscii.toLowerCase();
  for (const ans of acceptedAnswers) {
    const target = normalizePunctuationAndSpaces(ans);
    const targetAscii = foldGermanAscii(target);

    if (userAsciiLower === targetAscii.toLowerCase()) {
      const usedAscii = userClean.toLowerCase() !== target.toLowerCase();
      const { missingSentenceStartCap, missingNounCap, extraCaps } = analyzeCapitalization(
        userAscii.split(' '),
        targetAscii.split(' '),
        options
      );

      // Verbe ou mot en début de phrase sans majuscule (ex. hast -> Hast) : exact avec rappel début de phrase
      if (missingSentenceStartCap && !missingNounCap && !extraCaps) {
        if (usedAscii && strictUmlaut) {
          return {
            status: 'almost',
            isCorrect: false,
            isAccepted: true,
            matchedAnswer: ans,
            usedAsciiFallback: true,
            capitalizationWarning: true,
            capitalizationError: false,
            feedbackFr: `Presque ! Pense aux lettres allemandes (ä, ö, ü, ß) et à la majuscule : « ${ans} ».`,
          };
        }
        return {
          status: 'exact',
          isCorrect: true,
          isAccepted: true,
          matchedAnswer: ans,
          usedAsciiFallback: usedAscii,
          capitalizationWarning: true,
          capitalizationError: false,
          feedbackFr: `Exact ! Pense à la majuscule en début de phrase : « ${ans} ».`,
        };
      }

      // Majuscules en trop (ex. Ich Verstehe Das Wort Nicht)
      if (extraCaps) {
        return {
          status: 'almost',
          isCorrect: false,
          isAccepted: true,
          matchedAnswer: ans,
          usedAsciiFallback: usedAscii,
          capitalizationWarning: true,
          capitalizationError: false,
          feedbackFr: `Presque ! Il y a des majuscules en trop : « ${ans} ».`,
        };
      }

      // Nom en minuscule dans une phrase (ex. kaffee -> Kaffee) ou nom isolé (der tisch -> der Tisch)
      if (missingNounCap) {
        const isSingleNounPrompt = target.split(' ').length <= 2 && GERMAN_ARTICLES.has(target.split(' ')[0].toLowerCase());
        if (capitalizationMode === 'strict' && isSingleNounPrompt) {
          return {
            status: 'almost',
            isCorrect: false,
            isAccepted: true,
            matchedAnswer: ans,
            usedAsciiFallback: usedAscii,
            capitalizationWarning: true,
            capitalizationError: true,
            feedbackFr: `Presque ! En allemand, tous les noms prennent une majuscule : « ${ans} ».`,
          };
        }
        return {
          status: 'almost',
          isCorrect: capitalizationMode === 'souple' && !(usedAscii && strictUmlaut),
          isAccepted: true,
          matchedAnswer: ans,
          usedAsciiFallback: usedAscii,
          capitalizationWarning: true,
          capitalizationError: false,
          feedbackFr: `Presque ! Les noms prennent une majuscule : « ${ans} ».`,
        };
      }

      if (usedAscii && strictUmlaut) {
        return {
          status: 'almost',
          isCorrect: false,
          isAccepted: true,
          matchedAnswer: ans,
          usedAsciiFallback: true,
          capitalizationWarning: false,
          capitalizationError: false,
          feedbackFr: `Presque ! En mode strict, écris bien les lettres allemandes (ä, ö, ü, ß) : « ${ans} ».`,
        };
      }

      return {
        status: 'exact',
        isCorrect: true,
        isAccepted: true,
        matchedAnswer: ans,
        usedAsciiFallback: usedAscii,
        capitalizationWarning: false,
        capitalizationError: false,
        feedbackFr: usedAscii
          ? `Exact ! Pense aux caractères allemands : « ${ans} ».`
          : 'Exact !',
      };
    }
  }

  // 4. Vérifier article manquant (ex. "Kaffee" pour "der Kaffee") ou erreur de genre ("die Kaffee" pour "der Kaffee")
  const userWords = userClean.split(' ');
  for (const ans of acceptedAnswers) {
    const target = normalizePunctuationAndSpaces(ans);
    const targetWords = target.split(' ');
    if (targetWords.length === 2 && GERMAN_ARTICLES.has(targetWords[0].toLowerCase())) {
      const [expectedArt, expectedNoun] = targetWords;

      // Article manquant : "Kaffee" au lieu de "der Kaffee"
      if (
        userWords.length === 1 &&
        foldGermanAscii(userWords[0]).toLowerCase() === foldGermanAscii(expectedNoun).toLowerCase()
      ) {
        return {
          status: 'almost',
          isCorrect: false,
          isAccepted: true,
          matchedAnswer: ans,
          usedAsciiFallback: false,
          capitalizationWarning: false,
          capitalizationError: false,
          feedbackFr: `Presque ! Il manque l'article : « ${expectedArt} ${expectedNoun} ».`,
        };
      }

      // Erreur de genre : "die Kaffee" au lieu de "der Kaffee"
      if (
        userWords.length === 2 &&
        GERMAN_ARTICLES.has(userWords[0].toLowerCase()) &&
        foldGermanAscii(userWords[1]).toLowerCase() === foldGermanAscii(expectedNoun).toLowerCase() &&
        userWords[0].toLowerCase() !== expectedArt.toLowerCase()
      ) {
        return {
          status: 'wrong',
          isCorrect: false,
          isAccepted: false,
          matchedAnswer: ans,
          usedAsciiFallback: false,
          capitalizationWarning: false,
          capitalizationError: false,
          feedbackFr: `Erreur de genre : on dit « ${expectedArt} ${expectedNoun} », pas « ${userWords[0]} ${expectedNoun} ».`,
        };
      }
    }
  }

  return {
    status: 'wrong',
    isCorrect: false,
    isAccepted: false,
    usedAsciiFallback: false,
    capitalizationWarning: false,
    capitalizationError: false,
    feedbackFr: `Pas tout à fait. Réponse attendue : « ${acceptedAnswers[0]} ».`,
  };
}

function tokenizeFrench(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

const FR_STOPWORDS = new Set([
  'le',
  'la',
  'les',
  'un',
  'une',
  'des',
  'du',
  'de',
  'd',
  'l',
  'se',
  's',
  'a',
  'au',
  'aux',
  'en',
  'dans',
  'sur',
]);

/**
 * Compare des mots entiers pour la direction Allemand → Français
 * (empêche « famille » d'être accepté pour « ami »).
 */
export function checkFrenchMeaning(userInput: string, translationsFr: string[]): boolean {
  const userTokens = tokenizeFrench(userInput).filter((t) => !FR_STOPWORDS.has(t));
  if (userTokens.length === 0) return false;
  const userSet = new Set(userTokens);

  for (const tr of translationsFr) {
    // Retirer les précisions entre parenthèses ex. "prénom (dans l'usage courant)"
    const mainTr = tr.replace(/\([^)]*\)/g, '').trim();
    const targetTokens = tokenizeFrench(mainTr).filter((t) => !FR_STOPWORDS.has(t));
    if (targetTokens.length === 0) continue;

    // Tous les mots significatifs d'une traduction attendue sont présents en mots entiers,
    // ou correspondance exacte d'un mot-clé complet (sans faux positif par sous-chaîne)
    const allMatch = targetTokens.every((tok) => userSet.has(tok));
    if (allMatch) return true;
  }

  return false;
}

const FR_SENTENCE_STOPWORDS = new Set([
  ...FR_STOPWORDS,
  'je',
  'tu',
  'il',
  'elle',
  'on',
  'nous',
  'vous',
  'ils',
  'elles',
  'me',
  'te',
  'se',
  'mon',
  'ma',
  'mes',
  'ton',
  'ta',
  'tes',
  'son',
  'sa',
  'ses',
  'notre',
  'votre',
  'leur',
  'ce',
  'cette',
  'ces',
  'cet',
  'est',
  'sont',
  'et',
  'ou',
  'mais',
  'que',
  'qui',
  'pour',
  'avec',
  'par',
  'pas',
  'ne',
  'n',
  'c',
  'j',
  'y',
]);

/**
 * Évalue la traduction complète d'une phrase allemande en français.
 * Accepte les formulations naturelles si l'essentiel du sens est bien rendu
 * (évite le piège de demander un infinitif isolé à la place du sens de la phrase).
 */
export function checkFrenchSentenceTranslation(
  userInput: string,
  expectedSentenceFr: string,
  keywordTranslationsFr: string[]
): { status: AnswerStatus; feedbackFr: string } {
  const userAllTokens = tokenizeFrench(userInput);
  if (userAllTokens.length === 0) {
    return { status: 'wrong', feedbackFr: 'Écris ta traduction de la phrase en français.' };
  }

  const targetAllTokens = tokenizeFrench(expectedSentenceFr);
  if (userAllTokens.join(' ') === targetAllTokens.join(' ')) {
    return { status: 'exact', feedbackFr: 'Exact ! Traduction impeccable.' };
  }

  const userContent = new Set(userAllTokens.filter((t) => !FR_SENTENCE_STOPWORDS.has(t)));
  const targetContent = targetAllTokens.filter((t) => !FR_SENTENCE_STOPWORDS.has(t));

  if (targetContent.length === 0) {
    const ok = checkFrenchMeaning(userInput, keywordTranslationsFr);
    return ok
      ? { status: 'exact', feedbackFr: 'Exact !' }
      : { status: 'wrong', feedbackFr: `Traduction attendue : « ${expectedSentenceFr} ».` };
  }

  const matched = targetContent.filter((tok) => {
    if (userContent.has(tok)) return true;
    // Tolère les variations singulier/pluriel ou conjugaison sur racine >= 4 lettres
    if (tok.length >= 4) {
      const stem = tok.slice(0, Math.min(5, tok.length - 1));
      for (const u of userContent) {
        if (u.length >= 4 && u.startsWith(stem)) return true;
      }
    }
    return false;
  });

  const ratio = matched.length / targetContent.length;
  const hasKeyword = checkFrenchMeaning(userInput, keywordTranslationsFr);

  if (ratio >= 0.65 || (ratio >= 0.5 && hasKeyword && userAllTokens.length >= 2)) {
    return {
      status: 'exact',
      feedbackFr: `Bien traduit ! Formule modèle : « ${expectedSentenceFr} ».`,
    };
  }

  if (ratio >= 0.4 || (hasKeyword && userAllTokens.length >= 2)) {
    return {
      status: 'almost',
      feedbackFr: `Presque ! Compare avec la traduction complète : « ${expectedSentenceFr} ».`,
    };
  }

  return {
    status: 'wrong',
    feedbackFr: `Pas tout à fait. Traduction attendue : « ${expectedSentenceFr} ».`,
  };
}

