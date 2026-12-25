import type { CardDirection, FsrsCard } from './fsrs';
import type { Gender, Lexeme } from './schemas';

export type UserWordKind = 'noun' | 'verb' | 'other';

/** Un mot que l'apprenant ajoute lui-même, par exemple depuis son manuel. */
export interface UserWordRecord {
  id: string;
  kind: UserWordKind;
  /** Uniquement pour un nom, tel que saisi. */
  article?: Gender;
  lemma: string;
  /** Pluriel tel que saisi ; absent = non renseigné (jamais deviné). */
  plural?: string;
  /** Traductions séparées par des virgules. */
  translation: string;
  sentenceDe?: string;
  sentenceFr?: string;
  /** Mot de la phrase à retrouver, sous sa forme exacte. */
  clozeTarget?: string;
  chapter?: string;
  createdAt: number;
  updatedAt: number;
}

export interface UserWordDraft {
  kind: UserWordKind;
  article: Gender | null;
  lemma: string;
  plural: string;
  translation: string;
  sentenceDe: string;
  sentenceFr: string;
  clozeTarget: string;
  chapter: string;
}

export const EMPTY_DRAFT: UserWordDraft = {
  kind: 'noun',
  article: null,
  lemma: '',
  plural: '',
  translation: '',
  sentenceDe: '',
  sentenceFr: '',
  clozeTarget: '',
  chapter: '',
};

/** Pluriel que l'apprenant n'a pas indiqué. */
export const UNKNOWN_PLURAL = '?';
const USER_ID_PREFIX = 'my-';

export const isUserLexemeId = (id: string) => id.startsWith(USER_ID_PREFIX);
export const newUserWordId = () => `${USER_ID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const tidy = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();

/** « der Tisch » → article et nom séparés. */
export function splitArticle(text: string): { article: Gender; lemma: string } | null {
  const m = /^\s*(der|die|das)\s+(\S.*)$/i.exec(text);
  return m ? { article: m[1].toLowerCase() as Gender, lemma: m[2] } : null;
}

export function draftFromWord(w: UserWordRecord): UserWordDraft {
  return {
    kind: w.kind,
    article: w.article ?? null,
    lemma: w.lemma,
    plural: w.plural ?? '',
    translation: w.translation,
    sentenceDe: w.sentenceDe ?? '',
    sentenceFr: w.sentenceFr ?? '',
    clozeTarget: w.clozeTarget ?? '',
    chapter: w.chapter ?? '',
  };
}

/** Mots de la phrase que l'on peut masquer sans ambiguïté. */
export function clozeChoices(sentence: string): string[] {
  const clean = tidy(sentence);
  const out: string[] = [];
  for (const m of clean.matchAll(/[\p{L}\d]+(?:-[\p{L}\d]+)*/gu)) {
    // Le masquage remplace la première occurrence du texte : ce doit être ce mot-là.
    if (clean.indexOf(m[0]) === m.index && !out.includes(m[0])) out.push(m[0]);
  }
  return out;
}

/** Le mot saisi (ou son pluriel) tel qu'il figure dans la phrase, sinon rien. */
export function suggestCloze(draft: Pick<UserWordDraft, 'lemma' | 'plural' | 'sentenceDe'>): string {
  const wanted = [draft.lemma, draft.plural.replace(/^die\s+/i, '')].map((w) => tidy(w).toLowerCase()).filter(Boolean);
  return clozeChoices(draft.sentenceDe).find((w) => wanted.includes(w.toLowerCase())) ?? '';
}

export type DraftErrors = Partial<Record<'article' | 'lemma' | 'plural' | 'translation' | 'sentenceDe', string>>;
type UserWordFields = Omit<UserWordRecord, 'id' | 'createdAt' | 'updatedAt'>;

export function parseDraft(draft: UserWordDraft): { fields: UserWordFields } | { errors: DraftErrors } {
  const errors: DraftErrors = {};
  const split = draft.kind === 'noun' ? splitArticle(draft.lemma) : null;
  const article = draft.article ?? split?.article ?? null;
  let lemma = tidy(split?.lemma ?? draft.lemma);
  const plural = tidy(draft.plural).replace(/^die\s+/i, '');
  const translation = tidy(draft.translation);
  const sentenceDe = tidy(draft.sentenceDe);
  const sentenceFr = tidy(draft.sentenceFr);

  if (!/\p{L}/u.test(lemma)) errors.lemma = 'Écris le mot allemand.';
  if (splitTranslations(translation).length === 0) errors.translation = 'Écris sa traduction en français.';
  if (draft.kind === 'noun') {
    if (!article) errors.article = 'Choisis der, die ou das.';
    else if (split && split.article !== article) errors.article = `Tu as écrit « ${split.article} » et choisi « ${article} ».`;
    lemma = lemma.charAt(0).toUpperCase() + lemma.slice(1);
    if (plural && !/^\p{Lu}[\p{L}\s-]*$/u.test(plural)) {
      errors.plural = 'Écris le pluriel en entier, avec sa majuscule (par exemple « Tische »).';
    }
  }
  if (sentenceFr && !sentenceDe) errors.sentenceDe = 'Ajoute aussi la phrase allemande.';
  if (Object.keys(errors).length > 0) return { errors };

  const cloze = clozeChoices(sentenceDe).includes(draft.clozeTarget) ? draft.clozeTarget : '';
  const chapter = tidy(draft.chapter);
  return {
    fields: {
      kind: draft.kind,
      lemma,
      translation,
      ...(draft.kind === 'noun' && article ? { article } : {}),
      ...(draft.kind === 'noun' && plural ? { plural } : {}),
      ...(sentenceDe ? { sentenceDe } : {}),
      ...(sentenceDe && sentenceFr ? { sentenceFr } : {}),
      ...(cloze ? { clozeTarget: cloze } : {}),
      ...(chapter ? { chapter } : {}),
    },
  };
}

/** Virgule, point-virgule ou barre, sauf à l'intérieur d'une parenthèse. */
function splitTranslations(text: string): string[] {
  return text
    .split(/[,;/](?![^(]*\))/)
    .map((t) => t.trim())
    .filter((t) => /\p{L}/u.test(t));
}

export const wordLabel = (w: Pick<UserWordRecord, 'article' | 'lemma'>) => (w.article ? `${w.article} ${w.lemma}` : w.lemma);

/** Fiche complète : la phrase de l'apprenant sert d'exemple ; à défaut, le mot lui-même. */
export function userWordToLexeme(w: UserWordRecord): Lexeme {
  const translationsFr = splitTranslations(w.translation);
  return {
    id: w.id,
    lemma: w.lemma,
    level: 'A1', // exigé par le format ; jamais affiché (voir levelLabel)
    unit: 'mes-mots',
    pos: w.kind === 'other' ? 'phrase' : w.kind,
    translationsFr,
    exampleDe: w.sentenceDe ?? wordLabel(w),
    exampleFr: w.sentenceDe ? w.sentenceFr ?? translationsFr.join(', ') : translationsFr.join(', '),
    clozeTarget: w.clozeTarget ?? '',
    collocations: [],
    wordFamily: [],
    source: { origin: 'user', ...(w.chapter ? { note: w.chapter } : {}) },
    ...(w.article
      ? { noun: { gender: w.article, plural: w.plural ?? UNKNOWN_PLURAL, genitiveSg: '', accusativeSg: '', dativeSg: '', dativePl: '' } }
      : {}),
  };
}

/** La phrase ne sert qu'au mot manquant : les autres cartes portent sur le mot, avec son article. */
export function userWordForCard(w: UserWordRecord, direction: CardDirection): Lexeme {
  return userWordToLexeme(direction === 'cloze' ? w : { ...w, sentenceDe: undefined, sentenceFr: undefined });
}

export function lexemeForCard(
  card: Pick<FsrsCard, 'lexemeId' | 'direction'>,
  lexicon: Map<string, Lexeme>,
  userWords: UserWordRecord[]
): Lexeme | undefined {
  const own = isUserLexemeId(card.lexemeId) ? userWords.find((w) => w.id === card.lexemeId) : undefined;
  return own ? userWordForCard(own, card.direction) : lexicon.get(card.lexemeId);
}

/** Vrai si la carte porte sur un mot seul, sans phrase. */
export const isWordOnly = (lex: Lexeme) => lex.source.origin === 'user' && lex.exampleDe === wordLabel({ article: lex.noun?.gender, lemma: lex.lemma });

/** Un mot sans phrase à trou n'a pas de carte « mot manquant ». */
export function cardDirections(lex: Pick<Lexeme, 'clozeTarget'>): CardDirection[] {
  return lex.clozeTarget ? ['de_to_fr', 'cloze', 'audio_to_de', 'fr_to_de'] : ['de_to_fr', 'audio_to_de', 'fr_to_de'];
}

export const levelLabel = (lex: Lexeme): string => (lex.source.origin === 'user' ? 'Mon mot' : lex.level);

/** Les cas ne sont connus que pour les noms vérifiés. */
export const hasCaseForms = (lex: Lexeme) => Boolean(lex.noun?.genitiveSg);

export function pluralText(plural: string): string {
  if (plural === UNKNOWN_PLURAL) return 'non renseigné';
  return !plural || plural === '—' ? 'pas de pluriel courant' : `die ${plural}`;
}

/** Même mot déjà ajouté (un homonyme avec un autre article reste permis). */
export function findDuplicate(fields: Pick<UserWordRecord, 'kind' | 'article' | 'lemma'>, words: UserWordRecord[], exceptId?: string) {
  return words.find(
    (w) => w.id !== exceptId && w.lemma.toLowerCase() === fields.lemma.toLowerCase() && w.kind === fields.kind && w.article === fields.article
  );
}

/** Le mot existe déjà dans l'application : mieux vaut réviser sa fiche vérifiée. */
export function findInLexicon(draft: Pick<UserWordDraft, 'kind' | 'lemma'>, lexicon: Lexeme[]): Lexeme | undefined {
  const lemma = tidy((draft.kind === 'noun' && splitArticle(draft.lemma)?.lemma) || draft.lemma).toLowerCase();
  if (!lemma) return undefined;
  return lexicon.find(
    (l) => l.lemma.toLowerCase() === lemma && (draft.kind === 'noun' ? l.pos === 'noun' : draft.kind === 'verb' ? l.pos === 'verb' : l.pos !== 'noun' && l.pos !== 'verb')
  );
}

/** Contrôle minimal d'un mot lu dans une sauvegarde. */
export function isUserWordRecord(value: unknown): value is UserWordRecord {
  const w = value as Partial<UserWordRecord> | null;
  return Boolean(
    w &&
      typeof w.id === 'string' &&
      isUserLexemeId(w.id) &&
      typeof w.lemma === 'string' &&
      w.lemma &&
      typeof w.translation === 'string' &&
      splitTranslations(w.translation).length > 0 &&
      (w.kind === 'verb' || w.kind === 'other' || (w.kind === 'noun' && ['der', 'die', 'das'].includes(w.article ?? '')))
  );
}
