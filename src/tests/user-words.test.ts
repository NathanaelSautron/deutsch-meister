import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { ALL_LEXICON, LEXICON_BY_ID } from '../content/loader';
import { cardErrorEntry, cardTask, gradeCard } from '../domain/cardReview';
import { lookupGermanWord, searchDictionary } from '../domain/dictionary';
import { createNewFsrsCard, reviewFsrsCard } from '../domain/fsrs';
import {
  cardDirections,
  clozeChoices,
  EMPTY_DRAFT,
  findDuplicate,
  findInLexicon,
  hasCaseForms,
  isWordOnly,
  lexemeForCard,
  parseDraft,
  pluralText,
  suggestCloze,
  userWordToLexeme,
  type UserWordDraft,
  type UserWordRecord,
} from '../domain/userWords';
import {
  db,
  DEFAULT_PROFILE,
  DeutschMeisterDB,
  deleteUserWord,
  exportAllProgress,
  importAllProgress,
  saveUserWord,
  type ExportBundle,
} from '../storage/db';

const draft = (patch: Partial<UserWordDraft>): UserWordDraft => ({ ...EMPTY_DRAFT, ...patch });
const errorsOf = (patch: Partial<UserWordDraft>) => {
  const res = parseDraft(draft(patch));
  return 'errors' in res ? Object.keys(res.errors) : [];
};
const word = (patch: Partial<UserWordRecord> = {}): UserWordRecord => ({
  id: 'my-1',
  kind: 'noun',
  article: 'der',
  lemma: 'Löffel',
  translation: 'la cuillère, la cuiller',
  createdAt: 1,
  updatedAt: 1,
  ...patch,
});
const withSentence = word({ sentenceDe: 'Ich brauche zwei Löffel.', sentenceFr: 'J’ai besoin de deux cuillères.', clozeTarget: 'Löffel' });

describe('Mes mots : saisie', () => {
  it('sépare l’article, met la majuscule et ne devine rien', () => {
    expect(parseDraft(draft({ lemma: ' der  löffel ', translation: 'la cuillère' }))).toEqual({
      fields: { kind: 'noun', article: 'der', lemma: 'Löffel', translation: 'la cuillère' },
    });
    expect(pluralText(userWordToLexeme(word()).noun!.plural)).toBe('non renseigné');
    expect(hasCaseForms(userWordToLexeme(word()))).toBe(false);
  });

  it('refuse une saisie incomplète ou contradictoire', () => {
    expect(errorsOf({})).toEqual(['lemma', 'translation', 'article']);
    expect(errorsOf({ lemma: 'die Gabel', article: 'der', translation: 'la fourchette' })).toEqual(['article']);
    expect(errorsOf({ lemma: 'Gabel', article: 'die', plural: '-n', translation: 'la fourchette' })).toEqual(['plural']);
    expect(errorsOf({ kind: 'verb', lemma: 'rühren', translation: ' , ' })).toEqual(['translation']);
    expect(errorsOf({ kind: 'verb', lemma: 'rühren', translation: 'remuer', sentenceFr: 'Remue.' })).toEqual(['sentenceDe']);
  });

  it('repère un doublon, mais permet un homonyme', () => {
    const band = word({ article: 'der', lemma: 'Band' });
    expect(findDuplicate({ kind: 'noun', article: 'der', lemma: 'Band' }, [band])).toBe(band);
    expect(findDuplicate({ kind: 'noun', article: 'das', lemma: 'Band' }, [band])).toBeUndefined();
    expect(findDuplicate({ kind: 'noun', article: 'der', lemma: 'Band' }, [band], band.id)).toBeUndefined();
    expect(findInLexicon({ kind: 'noun', lemma: 'der Tisch' }, ALL_LEXICON)?.noun?.gender).toBe('der');
    expect(findInLexicon({ kind: 'noun', lemma: 'Löffel' }, ALL_LEXICON)).toBeUndefined();
  });

  it('ne propose que des mots que l’on peut masquer sans ambiguïté', () => {
    // « an » figure d'abord dans « kann » : le masquer trouerait le mauvais mot.
    expect(clozeChoices('Er kann an der Tür warten.')).toEqual(['Er', 'kann', 'der', 'Tür', 'warten']);
    expect(suggestCloze({ lemma: 'Löffel', plural: '', sentenceDe: withSentence.sentenceDe! })).toBe('Löffel');
    expect(suggestCloze({ lemma: 'rühren', plural: '', sentenceDe: 'Sie rührt die Suppe.' })).toBe('');
  });
});

describe('Mes mots : cartes', () => {
  const card = (w: UserWordRecord, direction: 'de_to_fr' | 'cloze' | 'fr_to_de') =>
    lexemeForCard({ lexemeId: w.id, direction }, LEXICON_BY_ID, [w])!;

  it('interroge le mot avec son article, et la phrase seulement pour le mot manquant', () => {
    expect(card(withSentence, 'fr_to_de')).toMatchObject({ exampleDe: 'der Löffel', exampleFr: 'la cuillère, la cuiller' });
    expect(card(withSentence, 'cloze')).toMatchObject({ exampleDe: 'Ich brauche zwei Löffel.', clozeTarget: 'Löffel' });
    expect(cardTask('fr_to_de', card(withSentence, 'fr_to_de'))).toBe('Traduis le mot en allemand, avec son article :');
    expect(cardDirections(userWordToLexeme(word()))).not.toContain('cloze');
    expect(cardDirections(userWordToLexeme(withSentence))).toContain('cloze');
  });

  it('exige le bon article et accepte une seule des traductions', () => {
    const de = card(word(), 'fr_to_de');
    const grade = (a: string) => gradeCard('fr_to_de', de, a, 'strict', 'tolerant').status;
    expect(grade('der Löffel')).toBe('exact');
    expect(grade('die Löffel')).toBe('wrong');
    expect(grade('Löffel')).toBe('almost');
    const fr = (w: UserWordRecord, a: string) => gradeCard('de_to_fr', card(w, 'de_to_fr'), a, 'strict', 'tolerant').status;
    expect(fr(word(), 'cuiller')).toBe('exact');
    expect(fr(word(), 'la fourchette')).toBe('wrong');
    // Une traduction faite d'un petit mot reste vérifiable.
    expect(fr(word({ kind: 'other', article: undefined, lemma: 'in', translation: 'dans, en' }), 'dans')).toBe('exact');
    expect(cardErrorEntry('fr_to_de', de, 'die Löffel')).toMatchObject({ category: 'genre', expected: 'der Löffel' });
  });

  it('ne change rien aux cartes du lexique', () => {
    const tisch = ALL_LEXICON.find((l) => l.lemma === 'Tisch')!;
    expect(ALL_LEXICON.filter(isWordOnly)).toEqual([]);
    expect(ALL_LEXICON.every((l) => cardDirections(l).length === 4)).toBe(true);
    expect(cardTask('de_to_fr', tisch)).toBe('Traduis la phrase en français :');
  });

  it('se retrouve dans le dictionnaire', () => {
    const pool = [...ALL_LEXICON, userWordToLexeme(word({ plural: 'Löffel' }))];
    expect(lookupGermanWord('Löffel', pool)?.id).toBe('my-1');
    expect(searchDictionary('cuillère', pool)[0].id).toBe('my-1');
  });
});

describe('Mes mots : enregistrement', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });
  const cardIds = async () => (await db.fsrsCards.toArray()).map((c) => c.id).sort();

  it('crée les cartes, garde leur progression à la modification, puis supprime tout', async () => {
    await saveUserWord(withSentence);
    expect(await cardIds()).toEqual(['my-1::audio_to_de', 'my-1::cloze', 'my-1::de_to_fr', 'my-1::fr_to_de']);
    expect((await db.profile.get('default'))?.presentedLexemeIds).toContain('my-1');

    const reviewed = reviewFsrsCard((await db.fsrsCards.get('my-1::de_to_fr'))!, 3);
    await db.fsrsCards.put(reviewed);
    await saveUserWord(word({ translation: 'la cuillère' }));
    expect(await db.fsrsCards.get('my-1::de_to_fr')).toEqual(reviewed);
    expect(await cardIds()).not.toContain('my-1::cloze');

    const other = createNewFsrsCard('lex-x::de_to_fr', 'lex-x', 'de_to_fr', 1);
    await db.fsrsCards.put(other);
    await deleteUserWord('my-1');
    expect(await cardIds()).toEqual(['lex-x::de_to_fr']);
    expect(await db.userWords.count()).toBe(0);
  });

  it('entre dans la sauvegarde, et une ancienne sauvegarde reste lisible', async () => {
    await saveUserWord(withSentence);
    const bundle = JSON.parse(JSON.stringify(await exportAllProgress())) as ExportBundle;
    expect(bundle.schemaVersion).toBe(4);
    await db.delete();
    await db.open();
    await importAllProgress(bundle);
    expect(await db.userWords.toArray()).toEqual([withSentence]);
    expect(await db.fsrsCards.count()).toBe(4);

    // Une sauvegarde d'avant n'efface pas les mots déjà présents ; un mot illisible est ignoré.
    const { userWords: _, ...old } = bundle;
    await importAllProgress({ ...old, schemaVersion: 3 });
    expect(await db.userWords.count()).toBe(1);
    await importAllProgress({ ...bundle, userWords: [{ id: 'x' } as UserWordRecord] });
    expect(await db.userWords.count()).toBe(1);
    await expect(importAllProgress({ ...bundle, schemaVersion: 9 as 4 })).rejects.toThrow();
  });

  it('met à jour une base remplie en version 3 sans rien perdre', async () => {
    await db.delete();
    const old = new Dexie('DeutschMeisterDB');
    old.version(3).stores({
      profile: 'id',
      fsrsCards: 'id, lexemeId, due, state',
      mastery: 'conceptId',
      errors: 'id, date, category, resolved',
      recordings: 'id, date, promptId',
      journal: 'id, date',
      goetheAttempts: 'id, level, module, date',
      dailyLogs: 'date',
      storyChoices: 'episodeId',
      readingSummaries: 'readingId',
      lessonProgress: 'lessonId',
    });
    const rows: Record<string, object> = {
      profile: { ...DEFAULT_PROFILE, points: 420, streakDays: 7, presentedLexemeIds: ['lex-a'] },
      fsrsCards: reviewFsrsCard(createNewFsrsCard('lex-a::cloze', 'lex-a', 'cloze', 1), 3),
      mastery: { conceptId: 'decl-a1-genre', dailySessions: [{ date: '2026-12-01', correct: 9, total: 10 }] },
      errors: { id: 'e1', date: 5, category: 'genre', prompt: 'p', expected: 'der', actual: 'die', explanation: 'x', resolved: false, successDates: ['2026-12-02'] },
      recordings: { id: 'r1', date: 5, promptId: 'p1', promptTitle: 't', durationSec: 3, audioDataUrl: 'data:,' },
      journal: { id: 'j1', date: '2026-12-01', textDe: 'Hallo', wordCount: 1 },
      goetheAttempts: { id: 'g1', level: 'A1', module: 'lesen', date: 5 },
      dailyLogs: { date: '2026-12-01', speakingSeconds: 60 },
      storyChoices: { episodeId: 's1', choiceId: 'c1', date: 5 },
      readingSummaries: { readingId: 'score-a1', textDe: '4/5', updatedAt: 5 },
      lessonProgress: { lessonId: 's1-l1', stepIndex: 2, itemIndex: 1, updatedAt: 5 },
    };
    for (const [table, row] of Object.entries(rows)) await old.table(table).put(row);
    old.close();

    const upgraded = new DeutschMeisterDB();
    await upgraded.open();
    expect(upgraded.verno).toBe(4);
    expect(upgraded.tables.map((t) => t.name).sort()).toEqual([...Object.keys(rows), 'userWords'].sort());
    for (const [table, row] of Object.entries(rows)) expect(await upgraded.table(table).toArray(), table).toEqual([row]);
    expect(await upgraded.userWords.count()).toBe(0);
    upgraded.close();
  });
});
