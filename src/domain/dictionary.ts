import { ALL_LEXICON } from '../content/loader';
import type { Lexeme } from './schemas';
import { foldGermanAscii } from './answerChecker';

function normalizeFrenchSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function normalizeGermanSearch(text: string): string {
  return foldGermanAscii(text).toLowerCase().trim();
}

function cleanGermanToken(raw: string): string {
  return raw.replace(/^[^A-Za-zÄÖÜäöüß]+|[^A-Za-zÄÖÜäöüß]+$/g, '');
}

/** Collecte toutes les formes fléchies connues d'un lexème (noms + verbes). */
function collectInflectedForms(lex: Lexeme): string[] {
  const forms: string[] = [lex.lemma];
  if (lex.clozeTarget) forms.push(lex.clozeTarget);
  if (lex.noun) {
    for (const f of [
      lex.noun.plural,
      lex.noun.accusativeSg,
      lex.noun.dativeSg,
      lex.noun.genitiveSg,
      lex.noun.dativePl,
    ]) {
      if (f && f !== '—' && f !== '?') forms.push(f);
    }
  }
  if (lex.verb) {
    for (const f of [
      lex.verb.praesensIch,
      lex.verb.praesensDu,
      lex.verb.praesensEr,
      lex.verb.praeteritumIch,
      lex.verb.partizipII,
      lex.verb.konjunktivII,
    ]) {
      if (f) forms.push(f);
    }
  }
  return forms;
}

/**
 * Retrouve un lexème du catalogue à partir d'un mot allemand cliqué dans une phrase
 * (gère les formes conjuguées, pluriels, cas, terminaisons d'adjectif et ponctuation).
 */
export function lookupGermanWord(
  rawToken: string,
  lexicon: Lexeme[] = ALL_LEXICON
): Lexeme | null {
  const token = cleanGermanToken(rawToken);
  if (token.length < 2) return null;
  const lower = token.toLowerCase();
  const ascii = normalizeGermanSearch(token);

  // 1. Correspondance exacte sur le lemme
  const exactLemma = lexicon.find((l) => l.lemma.toLowerCase() === lower);
  if (exactLemma) return exactLemma;

  // 2. Correspondance exacte sur une forme fléchie (pluriel, cas, conjugaison, cloze)
  const exactForm = lexicon.find((l) =>
    collectInflectedForms(l).some((f) => f.toLowerCase() === lower)
  );
  if (exactForm) return exactForm;

  // 3. Repli ASCII (ex. hoeren -> hören)
  const asciiMatch = lexicon.find((l) =>
    collectInflectedForms(l).some((f) => normalizeGermanSearch(f) === ascii)
  );
  if (asciiMatch) return asciiMatch;

  // 4. Terminaisons courantes d'adjectifs / noms déclinés (ex. frisches -> frisch, guten -> gut, morgendlichen)
  for (const suffix of ['en', 'er', 'es', 'em', 'e', 's', 'n', 'st', 't']) {
    if (lower.length > suffix.length + 2 && lower.endsWith(suffix)) {
      const stem = lower.slice(0, -suffix.length);
      const stemMatch = lexicon.find((l) => l.lemma.toLowerCase() === stem);
      if (stemMatch) return stemMatch;
    }
  }

  return null;
}

/**
 * Recherche bidirectionnelle FR ↔ DE instantanée (hors ligne) dans tout le lexique.
 * Tolère les accents oubliés en français et ae/oe/ue/ss en allemand.
 */
export function searchDictionary(
  query: string,
  lexicon: Lexeme[] = ALL_LEXICON,
  limit = 25
): Lexeme[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return lexicon.slice(0, limit);
  }

  const qFr = normalizeFrenchSearch(trimmed);
  const qDe = normalizeGermanSearch(trimmed);
  const qLower = trimmed.toLowerCase();

  const scored: Array<{ lex: Lexeme; score: number }> = [];

  for (const lex of lexicon) {
    const lemmaLower = lex.lemma.toLowerCase();
    const lemmaDe = normalizeGermanSearch(lex.lemma);
    const articleLemma = lex.noun ? `${lex.noun.gender} ${lemmaLower}` : lemmaLower;
    const frNorms = lex.translationsFr.map(normalizeFrenchSearch);
    const inflected = collectInflectedForms(lex).map((f) => normalizeGermanSearch(f));

    let score = 0;

    if (lemmaLower === qLower || lemmaDe === qDe || articleLemma === qLower) {
      score = 100;
    } else if (frNorms.some((t) => t === qFr)) {
      score = 95;
    } else if (inflected.some((f) => f === qDe)) {
      score = 90;
    } else if (lemmaDe.startsWith(qDe) || frNorms.some((t) => t.startsWith(qFr))) {
      score = 75;
    } else if (
      lemmaDe.includes(qDe) ||
      frNorms.some((t) => t.includes(qFr)) ||
      inflected.some((f) => f.includes(qDe))
    ) {
      score = 55;
    } else if (
      normalizeGermanSearch(lex.exampleDe).includes(qDe) ||
      normalizeFrenchSearch(lex.exampleFr).includes(qFr)
    ) {
      score = 30;
    }

    if (score > 0) {
      scored.push({ lex, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.lex.lemma.localeCompare(b.lex.lemma, 'de'));
  return scored.slice(0, limit).map((s) => s.lex);
}
