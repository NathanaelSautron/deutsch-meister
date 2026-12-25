import { ALL_LEXICON } from '../../content/loader';

/** Noms propres, formes figées et formes de politesse : pas des noms à vérifier. */
const NOT_NOUNS = new Set(['Sie', 'Berlin', 'Frankreich', 'Deutsch', 'Clara', 'Lukas', 'Paul', 'Claire', 'Lyon', 'Französisch', 'Englisch', 'Hause', 'Grüße', 'Aufwandes']);

const NOUN_FORMS = new Set(
  ALL_LEXICON.flatMap((l) =>
    l.noun
      ? [l.lemma, l.noun.plural, l.noun.genitiveSg, l.noun.accusativeSg, l.noun.dativeSg, l.noun.dativePl].flatMap((f) => f.replace(/-/g, '').split(/[\s/]+/))
      : []
  )
);

/** Mots en majuscule ailleurs qu'en début de phrase : en allemand, ce sont des noms. */
export function unknownNouns(text: string): string[] {
  return text
    .replace(/– /g, '')
    .split(/(?<=[.!?:])\s*|\n|„/)
    .flatMap((sentence) => sentence.trim().split(/\s+/).slice(1))
    .map((w) => w.replace(/[^A-Za-zÄÖÜäöüß]/g, ''))
    .filter((w) => /^[A-ZÄÖÜ]/.test(w) && !NOUN_FORMS.has(w) && !NOT_NOUNS.has(w));
}
