import { foldGermanAscii } from './answerChecker';

function words(sentence: string): string[] {
  return sentence.replace(/[.,!?;:«»"()„“]/g, ' ').split(/\s+/).filter(Boolean);
}

/**
 * Indique, pour chaque mot attendu, s'il est présent au bon endroit dans la réponse.
 * Fondé sur la plus longue suite commune : un seul mot oublié ne décale pas toute la phrase.
 */
export function matchedExpectedWords(
  user: string[],
  expected: string[],
  same: (a: string, b: string) => boolean = (a, b) => a === b
): boolean[] {
  const n = user.length;
  const m = expected.length;
  const len = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      len[i][j] = same(user[i], expected[j]) ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
    }
  }
  const ok = new Array<boolean>(m).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (same(user[i], expected[j])) {
      ok[j] = true;
      i++;
      j++;
    } else if (len[i + 1][j] >= len[i][j + 1]) i++;
    else j++;
  }
  return ok;
}

/** Variante acceptée la plus proche de ce que l'apprenant a écrit. */
export function closestAccepted(user: string, accepted: string[]): string {
  const u = words(foldGermanAscii(user).toLowerCase());
  let best = accepted[0];
  let bestScore = -Infinity;
  for (const candidate of accepted) {
    const c = words(foldGermanAscii(candidate).toLowerCase());
    const common = matchedExpectedWords(u, c).filter(Boolean).length;
    const score = 2 * common - u.length - c.length;
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

/** Explique en une phrase simple ce qui sépare la réponse de la phrase attendue. */
export function describeSentenceGap(user: string, expected: string): string {
  const u = words(foldGermanAscii(user).toLowerCase());
  const e = words(foldGermanAscii(expected).toLowerCase());
  if ([...u].sort().join(' ') === [...e].sort().join(' ')) {
    return 'Tous les mots sont là, mais pas dans le bon ordre.';
  }
  const wrong = matchedExpectedWords(u, e).filter((ok) => !ok).length;
  if (wrong === 0) return 'Il y a un ou plusieurs mots en trop.';
  if (wrong === 1) return 'Tu y es presque : un seul mot est à revoir.';
  return 'Compare ta phrase avec le modèle.';
}

/** Indices progressifs : d'abord le début de la phrase, puis tous les mots dans le désordre. */
export function productionHints(model: string): string[] {
  const list = words(model);
  const startCount = Math.min(list.length - 1, Math.max(2, Math.ceil(list.length * 0.4)));
  const shuffledWords = [...list].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase(), 'de'));
  return [
    `La phrase commence ainsi : ${list.slice(0, startCount).join(' ')} …`,
    `Les mots, dans le désordre : ${shuffledWords.join(' · ')}`,
  ];
}
