import { describe, expect, it } from 'vitest';
import { checkGermanAnswer, checkFrenchMeaning } from '../domain/answerChecker';
import {
  buildReviewQueue,
  createNewFsrsCard,
} from '../domain/fsrs';
import {
  computeMasteryStatus,
  migrateLegacyMasteryRecord,
  recordMasteryAttempt,
} from '../domain/mastery';
import { shuffleTokensNotAccepted } from '../domain/shuffle';
import { toLocalDateIso, recordErrorSuccess, isErrorResolved } from '../storage/helpers';
import { A1_UNIT1, A1_WEEK1_LEXICON } from '../content/loader';

describe('Phase 1 TDD — Correcteur de réponses (3 niveaux : exact / almost / wrong)', () => {
  it('renvoie almost si l’article manque devant un nom (Kaffee vs der Kaffee)', () => {
    const res = checkGermanAnswer('Kaffee', ['der Kaffee'], 'strict');
    expect(res.status).toBe('almost');
    expect(res.feedbackFr.toLowerCase()).toContain('article');
    expect(res.feedbackFr).toContain('der');
  });

  it('renvoie wrong avec explication d’erreur de genre (die Kaffee vs der Kaffee)', () => {
    const res = checkGermanAnswer('die Kaffee', ['der Kaffee'], 'strict');
    expect(res.status).toBe('wrong');
    expect(res.feedbackFr.toLowerCase()).toContain('genre');
  });

  it('renvoie almost si des majuscules en trop (Ich Verstehe Das Wort Nicht)', () => {
    const res = checkGermanAnswer(
      'Ich Verstehe Das Wort Nicht',
      ['Ich verstehe das Wort nicht'],
      'strict'
    );
    expect(res.status).toBe('almost');
    expect(res.feedbackFr.toLowerCase()).toContain('majuscule');
  });

  it('accepte hast pour Hast en début de phrase (verbe) comme exact avec rappel début de phrase, sans parler des noms', () => {
    const res = checkGermanAnswer('hast', ['Hast'], 'strict', { pos: 'verb' });
    expect(res.status).toBe('exact');
    expect(res.feedbackFr.toLowerCase()).toContain('début de phrase');
    expect(res.feedbackFr.toLowerCase()).not.toContain('nom');
  });

  it('renvoie almost pour un nom en minuscule dans une phrase (kaffee -> Kaffee)', () => {
    const res = checkGermanAnswer(
      'Ich trinke einen kaffee',
      ['Ich trinke einen Kaffee'],
      'strict'
    );
    expect(res.status).toBe('almost');
    expect(res.feedbackFr.toLowerCase()).toContain('nom');
  });

  it('ignore la ponctuation interne et finale (Guten Morgen. vs Guten Morgen!)', () => {
    const res = checkGermanAnswer(
      'Guten Morgen. Ich wohne in München.',
      ['Guten Morgen! Ich wohne in München.'],
      'strict'
    );
    expect(res.status).toBe('exact');
  });

  it('accepte les ordres de mots valides alternatifs dans les exercices A1', () => {
    const ex16 = A1_UNIT1.exercises.find((e) => e.id === 'ex-a1-16');
    expect(ex16?.acceptedAnswers).toContain('Das Wort verstehe ich nicht');

    const ex09 = A1_UNIT1.exercises.find((e) => e.id === 'ex-a1-09');
    expect(ex09?.acceptedAnswers).toContain('Ins Café gehe ich heute');
  });

  it('compare des mots entiers en Allemand → Français (refuse famille pour ami)', () => {
    expect(checkFrenchMeaning('famille', ['ami', 'petit ami'])).toBe(false);
    expect(checkFrenchMeaning('ami', ['ami', 'petit ami'])).toBe(true);
    expect(checkFrenchMeaning('un ami', ['ami', 'petit ami'])).toBe(true);
  });
});

describe('Phase 1 TDD — Bugs 3, 4, 5, 6, 7, 9, 10', () => {
  it('Bug 3 & 4 : limite stricte à 10 mots nouveaux par jour, progression douce (pas de dictée d’abord) et pas deux fois le même mot à la suite', () => {
    const now = Date.now();
    const cards = A1_WEEK1_LEXICON.slice(0, 15).flatMap((lex) => [
      createNewFsrsCard(`${lex.id}::audio_to_de`, lex.id, 'audio_to_de', now),
      createNewFsrsCard(`${lex.id}::de_to_fr`, lex.id, 'de_to_fr', now),
      createNewFsrsCard(`${lex.id}::cloze`, lex.id, 'cloze', now),
      createNewFsrsCard(`${lex.id}::fr_to_de`, lex.id, 'fr_to_de', now),
    ]);

    // 10 mots déjà découverts aujourd'hui -> aucun nouveau mot ajouté
    const alreadyTen = A1_WEEK1_LEXICON.slice(0, 10).map((l) => l.id);
    const emptyQueue = buildReviewQueue(cards, alreadyTen, 10, now);
    expect(emptyQueue.length).toBe(0);

    // 0 mot découvert -> au maximum 10 mots nouveaux, premier type = de_to_fr (pas audio_to_de), jamais deux fois le même mot à la suite
    const freshQueue = buildReviewQueue(cards, [], 10, now);
    const uniqueLexemes = new Set(freshQueue.map((c) => c.lexemeId));
    expect(uniqueLexemes.size).toBeLessThanOrEqual(10);
    expect(freshQueue[0].direction).toBe('de_to_fr');
    for (let i = 1; i < freshQueue.length; i++) {
      expect(freshQueue[i].lexemeId).not.toBe(freshQueue[i - 1].lexemeId);
    }
  });

  it('Bug 5 : chaque entrée du lexique a un clozeTarget présent dans exampleDe et masquable', () => {
    for (const lex of A1_WEEK1_LEXICON) {
      expect(lex.clozeTarget, `clozeTarget manquant pour ${lex.lemma}`).toBeTruthy();
      expect(
        lex.exampleDe.includes(lex.clozeTarget!),
        `« ${lex.clozeTarget} » introuvable dans « ${lex.exampleDe} » (${lex.lemma})`
      ).toBe(true);
    }
  });

  it('Bug 6 : shuffleTokensNotAccepted ne retourne jamais une réponse déjà dans l’ordre', () => {
    const tokens = ['Heute', 'gehe', 'ich', 'ins', 'Café'];
    const accepted = ['Heute gehe ich ins Café', 'Ich gehe heute ins Café', 'Ins Café gehe ich heute'];
    for (let i = 0; i < 20; i++) {
      const shuffled = shuffleTokensNotAccepted(tokens, accepted);
      expect(accepted).not.toContain(shuffled.join(' '));
      expect([...shuffled].sort()).toEqual([...tokens].sort());
    }
  });

  it('Bug 7 : maîtrise regroupée par jour (>= 5 réponses), exige >= 85% sur les 2 dernières séances espacées de >= 7j et peut se perdre', () => {
    let rec = recordMasteryAttempt(undefined, 'gram-a1-v2', true, '2026-12-01');
    // Seulement 1 réponse -> pas encore une séance valide
    expect(computeMasteryStatus(rec)).toBe('vu');

    // Compléter 5 réponses à 100% le 2026-12-01
    for (let i = 0; i < 4; i++) {
      rec = recordMasteryAttempt(rec, 'gram-a1-v2', true, '2026-12-01');
    }
    expect(computeMasteryStatus(rec)).toBe('en_cours');

    // 5 réponses à 100% le 2026-12-09 (8 jours plus tard) -> maîtrisé
    for (let i = 0; i < 5; i++) {
      rec = recordMasteryAttempt(rec, 'gram-a1-v2', true, '2026-12-09');
    }
    expect(computeMasteryStatus(rec)).toBe('maitrise');

    // Séance ratée (2/5 = 40%) le 2026-12-12 -> la maîtrise se perd !
    for (let i = 0; i < 5; i++) {
      rec = recordMasteryAttempt(rec, 'gram-a1-v2', i < 2, '2026-12-12');
    }
    expect(computeMasteryStatus(rec)).toBe('en_cours');
  });

  it('Bug 7 (migration) : regroupe les anciennes données v1 par jour local sans perte', () => {
    const legacy = {
      conceptId: 'gram-a1-present',
      sessions: [
        { timestamp: new Date(2026, 11, 1, 10, 0).getTime(), scorePercent: 100 },
        { timestamp: new Date(2026, 11, 1, 10, 5).getTime(), scorePercent: 40 },
        { timestamp: new Date(2026, 11, 1, 10, 10).getTime(), scorePercent: 100 },
      ],
      lastUpdated: Date.now(),
    };
    const migrated = migrateLegacyMasteryRecord(legacy);
    expect(migrated.dailySessions).toHaveLength(1);
    expect(migrated.dailySessions[0].date).toBe('2026-12-01');
    expect(migrated.dailySessions[0].total).toBe(3);
    expect(migrated.dailySessions[0].correct).toBe(2);
  });

  it('Bug 9 : toLocalDateIso utilise la date locale (pas UTC)', () => {
    const d = new Date(2026, 11, 18, 0, 30, 0); // 18 déc 2026 à 00:30 heure locale
    expect(toLocalDateIso(d)).toBe('2026-12-18');
  });

  it('Bug 10 : une erreur n’est résolue qu’après 2 réussites à des jours différents', () => {
    let dates: string[] = [];
    dates = recordErrorSuccess(dates, '2026-12-18');
    expect(isErrorResolved(dates)).toBe(false);
    // Même jour -> toujours pas résolue
    dates = recordErrorSuccess(dates, '2026-12-18');
    expect(isErrorResolved(dates)).toBe(false);
    // Un autre jour -> résolue !
    dates = recordErrorSuccess(dates, '2026-12-19');
    expect(isErrorResolved(dates)).toBe(true);
  });

  it('Contenu : Folge 1 utilise « Kannst du bitte langsam sprechen? »', () => {
    const joined = A1_UNIT1.storyEpisode.paragraphs.map((p) => p.de).join(' ');
    expect(joined).toContain('Kannst du bitte langsam sprechen?');
    expect(joined).not.toContain('Sprichst du langsam?');
  });
});
