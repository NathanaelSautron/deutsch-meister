/** Copie mélangée ; `random` est remplaçable dans les tests. */
export function shuffled<T>(arr: T[], random: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Mélange des blocs de mots en garantissant de ne jamais tomber
 * sur une réponse déjà correcte (si au moins 2 mots distincts).
 */
export function shuffleTokensNotAccepted(
  tokens: string[],
  acceptedAnswers: string[]
): string[] {
  if (tokens.length < 2) return [...tokens];
  const uniqueCount = new Set(tokens).size;
  if (uniqueCount < 2) return [...tokens];

  const normalizedAccepted = new Set(
    acceptedAnswers.map((a) => a.trim().replace(/\s+/g, ' ').toLowerCase())
  );

  const isAccepted = (arr: string[]) =>
    normalizedAccepted.has(arr.join(' ').trim().replace(/\s+/g, ' ').toLowerCase());

  for (let attempt = 0; attempt < 25; attempt++) {
    const copy = [...tokens];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (!isAccepted(copy)) return copy;
  }

  // Repli déterministe garanti : rotation jusqu'à sortir des réponses acceptées
  const fallback = [...tokens];
  for (let shift = 1; shift < fallback.length; shift++) {
    const rotated = [...fallback.slice(shift), ...fallback.slice(0, shift)];
    if (!isAccepted(rotated)) return rotated;
  }
  return [...tokens].reverse();
}
