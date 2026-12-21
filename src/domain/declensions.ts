import type { GrammaticalCase } from './schemas';

export type DeclensionGender = 'M' | 'F' | 'N' | 'Pl';

export interface DeclensionTable {
  id: string;
  title: string;
  subtitle: string;
  rows: Record<GrammaticalCase, Record<DeclensionGender, string>>;
}

/**
 * Tableaux alignés sur sources/grammaire/memo_grammaire_A1_B1.md
 */
export const DECLENSION_TABLES: DeclensionTable[] = [
  {
    id: 'definite',
    title: 'Article défini (der, die, das)',
    subtitle: 'Même modèle : dieser, jeder, welcher, mancher',
    rows: {
      Nominativ: { M: 'der', F: 'die', N: 'das', Pl: 'die' },
      Akkusativ: { M: 'den', F: 'die', N: 'das', Pl: 'die' },
      Dativ: { M: 'dem', F: 'der', N: 'dem', Pl: 'den (+ -n)' },
      Genitiv: { M: 'des (+ -s/-es)', F: 'der', N: 'des (+ -s/-es)', Pl: 'der' },
    },
  },
  {
    id: 'indefinite',
    title: 'Article indéfini, kein et possessifs (ein, kein, mein)',
    subtitle: '« ein » n’a pas de pluriel ; au pluriel on utilise kein / mein',
    rows: {
      Nominativ: { M: 'ein / kein', F: 'eine / keine', N: 'ein / kein', Pl: 'keine' },
      Akkusativ: { M: 'einen / keinen', F: 'eine / keine', N: 'ein / kein', Pl: 'keine' },
      Dativ: { M: 'einem / keinem', F: 'einer / keiner', N: 'einem / keinem', Pl: 'keinen' },
      Genitiv: { M: 'eines / keines', F: 'einer / keiner', N: 'eines / keines', Pl: 'keiner' },
    },
  },
  {
    id: 'adj_weak',
    title: 'Adjectif épithète — déclinaison faible (après der, dieser)',
    subtitle: 'L’article porte déjà la marque du genre et du cas',
    rows: {
      Nominativ: { M: '-e', F: '-e', N: '-e', Pl: '-en' },
      Akkusativ: { M: '-en', F: '-e', N: '-e', Pl: '-en' },
      Dativ: { M: '-en', F: '-en', N: '-en', Pl: '-en' },
      Genitiv: { M: '-en', F: '-en', N: '-en', Pl: '-en' },
    },
  },
  {
    id: 'adj_mixed',
    title: 'Adjectif épithète — déclinaison mixte (après ein, kein, mein)',
    subtitle: 'L’adjectif porte la marque là où ein/kein n’en a pas',
    rows: {
      Nominativ: { M: '-er', F: '-e', N: '-es', Pl: '-en' },
      Akkusativ: { M: '-en', F: '-e', N: '-es', Pl: '-en' },
      Dativ: { M: '-en', F: '-en', N: '-en', Pl: '-en' },
      Genitiv: { M: '-en', F: '-en', N: '-en', Pl: '-en' },
    },
  },
  {
    id: 'adj_strong',
    title: 'Adjectif épithète — déclinaison forte (sans article)',
    subtitle: 'L’adjectif prend la terminaison de l’article défini (sauf génitif masc./neutre en -en)',
    rows: {
      Nominativ: { M: '-er', F: '-e', N: '-es', Pl: '-e' },
      Akkusativ: { M: '-en', F: '-e', N: '-es', Pl: '-e' },
      Dativ: { M: '-em', F: '-er', N: '-em', Pl: '-en' },
      Genitiv: { M: '-en', F: '-er', N: '-en', Pl: '-er' },
    },
  },
];

export const PERSONAL_PRONOUNS = [
  { nom: 'ich', akk: 'mich', dat: 'mir' },
  { nom: 'du', akk: 'dich', dat: 'dir' },
  { nom: 'er', akk: 'ihn', dat: 'ihm' },
  { nom: 'sie (elle)', akk: 'sie', dat: 'ihr' },
  { nom: 'es', akk: 'es', dat: 'ihm' },
  { nom: 'wir', akk: 'uns', dat: 'uns' },
  { nom: 'ihr', akk: 'euch', dat: 'euch' },
  { nom: 'sie (ils/elles)', akk: 'sie', dat: 'ihnen' },
  { nom: 'Sie (politesse)', akk: 'Sie', dat: 'Ihnen' },
];

export interface DeclensionDrill {
  id: string;
  level: 'A1' | 'A2' | 'B1';
  sentenceWithBlank: string;
  translationFr: string;
  nounLemma: string;
  articleType: 'definite' | 'indefinite' | 'negative';
  expectedGender: DeclensionGender;
  expectedFunction: 'sujet' | 'attribut_sein' | 'cod' | 'coi';
  expectedCase: GrammaticalCase;
  expectedArticle: string;
  explanationFr: string;
}

export function getExpectedArticle(
  articleType: 'definite' | 'indefinite' | 'negative',
  grammaticalCase: GrammaticalCase,
  gender: DeclensionGender
): string {
  const def: Record<GrammaticalCase, Record<DeclensionGender, string>> = {
    Nominativ: { M: 'der', F: 'die', N: 'das', Pl: 'die' },
    Akkusativ: { M: 'den', F: 'die', N: 'das', Pl: 'die' },
    Dativ: { M: 'dem', F: 'der', N: 'dem', Pl: 'den' },
    Genitiv: { M: 'des', F: 'der', N: 'des', Pl: 'der' },
  };
  const indef: Record<GrammaticalCase, Record<DeclensionGender, string>> = {
    Nominativ: { M: 'ein', F: 'eine', N: 'ein', Pl: '—' },
    Akkusativ: { M: 'einen', F: 'eine', N: 'ein', Pl: '—' },
    Dativ: { M: 'einem', F: 'einer', N: 'einem', Pl: '—' },
    Genitiv: { M: 'eines', F: 'einer', N: 'eines', Pl: '—' },
  };
  const neg: Record<GrammaticalCase, Record<DeclensionGender, string>> = {
    Nominativ: { M: 'kein', F: 'keine', N: 'kein', Pl: 'keine' },
    Akkusativ: { M: 'keinen', F: 'keine', N: 'kein', Pl: 'keine' },
    Dativ: { M: 'keinem', F: 'keiner', N: 'keinem', Pl: 'keinen' },
    Genitiv: { M: 'keines', F: 'keiner', N: 'keines', Pl: 'keiner' },
  };

  if (articleType === 'definite') return def[grammaticalCase][gender];
  if (articleType === 'indefinite') return indef[grammaticalCase][gender];
  return neg[grammaticalCase][gender];
}

export const A1_WEEK1_DECLENSION_DRILLS: DeclensionDrill[] = [
  {
    id: 'decl-1',
    level: 'A1',
    sentenceWithBlank: '___ Tisch ist groß.',
    translationFr: 'La table est grande.',
    nounLemma: 'Tisch (der)',
    articleType: 'definite',
    expectedGender: 'M',
    expectedFunction: 'sujet',
    expectedCase: 'Nominativ',
    expectedArticle: 'der',
    explanationFr: '« Tisch » est masculin (der) et sujet de la phrase → Nominatif masculin = der.',
  },
  {
    id: 'decl-2',
    level: 'A1',
    sentenceWithBlank: 'Ich trinke ___ Kaffee.',
    translationFr: 'Je bois un café.',
    nounLemma: 'Kaffee (der)',
    articleType: 'indefinite',
    expectedGender: 'M',
    expectedFunction: 'cod',
    expectedCase: 'Akkusativ',
    expectedArticle: 'einen',
    explanationFr: '« Kaffee » est masculin (der) et COD du verbe « trinken » → Accusatif masculin = einen.',
  },
  {
    id: 'decl-3',
    level: 'A1',
    sentenceWithBlank: 'Ich lerne ___ Sprache.',
    translationFr: "J'apprends une langue.",
    nounLemma: 'Sprache (die)',
    articleType: 'indefinite',
    expectedGender: 'F',
    expectedFunction: 'cod',
    expectedCase: 'Akkusativ',
    expectedArticle: 'eine',
    explanationFr: '« Sprache » est féminin (die) et COD → Accusatif féminin = eine.',
  },
  {
    id: 'decl-4',
    level: 'A1',
    sentenceWithBlank: 'Ich verstehe ___ Wort nicht.',
    translationFr: 'Je ne comprends pas le mot.',
    nounLemma: 'Wort (das)',
    articleType: 'definite',
    expectedGender: 'N',
    expectedFunction: 'cod',
    expectedCase: 'Akkusativ',
    expectedArticle: 'das',
    explanationFr: '« Wort » est neutre (das) et COD → Accusatif neutre = das (identique au nominatif).',
  },
  {
    id: 'decl-5',
    level: 'A1',
    sentenceWithBlank: 'Das ist ___ Buch.',
    translationFr: "C'est un livre.",
    nounLemma: 'Buch (das)',
    articleType: 'indefinite',
    expectedGender: 'N',
    expectedFunction: 'attribut_sein',
    expectedCase: 'Nominativ',
    expectedArticle: 'ein',
    explanationFr: 'Après « sein » (ist), on utilise toujours le Nominatif ! « Buch » est neutre → ein.',
  },
  {
    id: 'decl-6',
    level: 'A1',
    sentenceWithBlank: 'Ich habe ___ Zeit.',
    translationFr: "Je n'ai pas le temps.",
    nounLemma: 'Zeit (die)',
    articleType: 'negative',
    expectedGender: 'F',
    expectedFunction: 'cod',
    expectedCase: 'Akkusativ',
    expectedArticle: 'keine',
    explanationFr: '« Zeit » est féminin (die) et COD de « haben » → Accusatif féminin négatif = keine.',
  },
  {
    id: 'decl-7',
    level: 'A1',
    sentenceWithBlank: 'Ich habe ___ Freund in Berlin.',
    translationFr: "J'ai un ami à Berlin.",
    nounLemma: 'Freund (der)',
    articleType: 'indefinite',
    expectedGender: 'M',
    expectedFunction: 'cod',
    expectedCase: 'Akkusativ',
    expectedArticle: 'einen',
    explanationFr: '« Freund » est masculin (der) et COD de « haben » → Accusatif masculin = einen.',
  },
  {
    id: 'decl-8',
    level: 'A1',
    sentenceWithBlank: '___ Haustür ist offen.',
    translationFr: "La porte d'entrée est ouverte.",
    nounLemma: 'Haustür (die)',
    articleType: 'definite',
    expectedGender: 'F',
    expectedFunction: 'sujet',
    expectedCase: 'Nominativ',
    expectedArticle: 'die',
    explanationFr: 'Dans un mot composé (Haus + Tür), le dernier élément donne le genre : die Tür → die Haustür (sujet = Nominatif).',
  },
];
