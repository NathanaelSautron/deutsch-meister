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
