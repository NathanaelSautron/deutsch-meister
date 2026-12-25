import type { Lexeme } from './schemas';

/**
 * Sens arbitrés : « stoßen » (pousser) prend haben, mais « stoßen auf » (se heurter à), le sens
 * enseigné ici, prend sein.
 */
const AUXILIARY_BY_SENSE: Record<string, 'haben' | 'sein'> = { 'stoßen auf + Akk': 'sein' };

export function auxiliaryOf(lex: Lexeme): 'haben' | 'sein' {
  const v = lex.verb;
  return AUXILIARY_BY_SENSE[v?.fixedPreposition ?? ''] ?? (v?.auxiliary === 'sein' ? 'sein' : 'haben');
}

export interface ConjugatedRow {
  pronoun: string;
  stem: string;
  ending: string;
  suffix?: string; // pour particule séparable (ex. "auf")
}

function splitVerbForm(form: string, endingHint: string): { stem: string; ending: string; suffix?: string } {
  const parts = form.trim().split(' ');
  const main = parts[0];
  const suffix = parts.length > 1 ? parts.slice(1).join(' ') : undefined;
  if (endingHint && main.endsWith(endingHint) && main.length > endingHint.length) {
    return {
      stem: main.slice(0, main.length - endingHint.length),
      ending: endingHint,
      suffix,
    };
  }
  return { stem: main, ending: '', suffix };
}

/**
 * Construit les 6 formes du présent pour le Niveau 2 des flashcards verbes,
 * avec mise en évidence de la terminaison.
 */
export function buildPresentRows(lex: Lexeme): ConjugatedRow[] {
  const v = lex.verb;
  if (!v) return [];

  const inf = lex.lemma;
  if (inf === 'sein') {
    return [
      { pronoun: 'ich', stem: 'bin', ending: '' },
      { pronoun: 'du', stem: 'bi', ending: 'st' },
      { pronoun: 'er / sie / es', stem: 'is', ending: 't' },
      { pronoun: 'wir', stem: 'sind', ending: '' },
      { pronoun: 'ihr', stem: 'sei', ending: 'd' },
      { pronoun: 'sie / Sie', stem: 'sind', ending: '' },
    ];
  }

  const sep = v.separablePrefix;
  const baseInf = sep && inf.startsWith(sep) ? inf.slice(sep.length) : inf;
  const ihrBase =
    inf === 'haben'
      ? 'habt'
      : inf === 'können'
      ? 'könnt'
      : inf === 'wollen'
      ? 'wollt'
      : inf === 'müssen'
      ? 'müsst'
      : inf === 'mögen'
      ? 'mögt'
      : baseInf.endsWith('ten') || baseInf.endsWith('den')
      ? `${baseInf.slice(0, -2)}et`
      : baseInf.endsWith('en')
      ? `${baseInf.slice(0, -2)}t`
      : `${baseInf.slice(0, -1)}t`;

  const ihrFull = sep ? `${ihrBase} ${sep}` : ihrBase;
  const wirFull = sep ? `${baseInf} ${sep}` : inf;

  const ich = splitVerbForm(v.praesensIch, 'e');
  const du = splitVerbForm(v.praesensDu, v.praesensDu.split(' ')[0].endsWith('est') ? 'est' : v.praesensDu.split(' ')[0].endsWith('st') ? 'st' : 't');
  const er = splitVerbForm(v.praesensEr, v.praesensEr.split(' ')[0].endsWith('et') ? 'et' : v.praesensEr.split(' ')[0].endsWith('t') ? 't' : '');
  const wir = splitVerbForm(wirFull, 'en');
  const ihr = splitVerbForm(ihrFull, ihrBase.endsWith('et') ? 'et' : 't');
  const sie = splitVerbForm(wirFull, 'en');

  return [
    { pronoun: 'ich', ...ich },
    { pronoun: 'du', ...du },
    { pronoun: 'er / sie / es', ...er },
    { pronoun: 'wir', ...wir },
    { pronoun: 'ihr', ...ihr },
    { pronoun: 'sie / Sie', ...sie },
  ];
}

export function buildTenseExamples(lex: Lexeme) {
  const v = lex.verb;
  if (!v) return null;
  const auxIch = auxiliaryOf(lex) === 'sein' ? 'bin' : 'habe';
  const isOralPraet = lex.lemma === 'sein' || lex.lemma === 'haben';

  return {
    perfekt: {
      form: `ich ${auxIch} ${v.partizipII}`,
      note: 'Le passé le plus courant à l’oral.',
      exampleDe: `Gestern ${auxIch} ich ${v.partizipII}.`,
      exampleFr: `Hier, j’ai / je suis (${lex.translationsFr[0]}).`,
    },
    praeteritum: {
      form: `ich ${v.praeteritumIch}`,
      note: isOralPraet
        ? 'Très courant aussi à l’oral (war / hatte).'
        : 'Surtout utilisé à l’écrit (récits, articles).',
      exampleDe: `Früher ${v.praeteritumIch} ich oft.`,
      exampleFr: `Autrefois, je (${lex.translationsFr[0]} — passé écrit).`,
    },
    futur: {
      form: `ich werde ${lex.lemma}`,
      note: `Souvent, le présent suffit : « Morgen ${v.praesensIch} ich… »`,
      exampleDe: `Morgen werde ich ${lex.lemma}.`,
      exampleFr: `Demain, je vais ${lex.translationsFr[0]}.`,
    },
  };
}
