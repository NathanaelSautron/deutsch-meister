import { describe, expect, it } from 'vitest';
import { checkGermanAnswer } from '../domain/answerChecker';
import {
  A1_WEEK1_DECLENSION_DRILLS,
  getExpectedArticle,
} from '../domain/declensions';
import {
  computeDailyNewCardLimit,
  createNewFsrsCard,
  reviewFsrsCard,
} from '../domain/fsrs';
import {
  computeMasteryStatus,
  evaluateGoetheReadiness,
} from '../domain/mastery';
import { A1_UNIT1, A1_WEEK1_LEXICON } from '../content/loader';

describe('Correcteur de réponses allemandes (answerChecker)', () => {
  it('accepte une réponse exacte et plusieurs bonnes réponses (ordre des mots)', () => {
    const res = checkGermanAnswer(
      'Ich gehe heute ins Café',
      ['Heute gehe ich ins Café', 'Ich gehe heute ins Café'],
      'strict'
    );
    expect(res.isCorrect).toBe(true);
    expect(res.usedAsciiFallback).toBe(false);
  });

  it('accepte ae/oe/ue/ss en le signalant', () => {
    const res = checkGermanAnswer('Wie heisst du?', ['Wie heißt du?'], 'strict');
    expect(res.isCorrect).toBe(true);
    expect(res.usedAsciiFallback).toBe(true);
    expect(res.feedbackFr).toContain('heißt');
  });

  it('applique le réglage strict vs souple sur les majuscules des noms', () => {
    const strict = checkGermanAnswer('der tisch', ['der Tisch'], 'strict');
    expect(strict.isCorrect).toBe(false);
    expect(strict.capitalizationError).toBe(true);

    const souple = checkGermanAnswer('der tisch', ['der Tisch'], 'souple');
    expect(souple.isCorrect).toBe(true);
    expect(souple.capitalizationWarning).toBe(true);
  });
});

describe('Atelier des déclinaisons', () => {
  it('retourne les bons articles définis, indéfinis et négatifs', () => {
    expect(getExpectedArticle('definite', 'Nominativ', 'M')).toBe('der');
    expect(getExpectedArticle('definite', 'Akkusativ', 'M')).toBe('den');
    expect(getExpectedArticle('indefinite', 'Akkusativ', 'M')).toBe('einen');
    expect(getExpectedArticle('negative', 'Akkusativ', 'F')).toBe('keine');
    expect(getExpectedArticle('definite', 'Dativ', 'Pl')).toBe('den');
  });

  it('vérifie la cohérence de tous les exercices A1 Semaine 1', () => {
    for (const d of A1_WEEK1_DECLENSION_DRILLS) {
      expect(getExpectedArticle(d.articleType, d.expectedCase, d.expectedGender)).toBe(
        d.expectedArticle
      );
    }
  });
});

describe('Révision espacée FSRS', () => {
  it('augmente la stabilité sur Bien/Facile et la réduit sur À revoir', () => {
    const t0 = 1_700_000_000_000;
    const card = createNewFsrsCard('c1', 'lex-a1-tisch', 'fr_to_de', t0);
    const afterGood = reviewFsrsCard(card, 3, t0);
    expect(afterGood.state).toBe('review');
    expect(afterGood.stability).toBeGreaterThan(2);
    expect(afterGood.due).toBeGreaterThan(t0);

    const t1 = afterGood.due;
    const afterGood2 = reviewFsrsCard(afterGood, 3, t1);
    expect(afterGood2.stability).toBeGreaterThan(afterGood.stability);

    const afterAgain = reviewFsrsCard(afterGood2, 1, afterGood2.due);
    expect(afterAgain.state).toBe('relearning');
    expect(afterAgain.lapses).toBe(1);
    expect(afterAgain.stability).toBeLessThan(afterGood2.stability);
  });

  it('réduit automatiquement les nouveaux mots si les révisions s’accumulent', () => {
    expect(computeDailyNewCardLimit(0, 10)).toBe(10);
    expect(computeDailyNewCardLimit(18, 10)).toBe(5);
    expect(computeDailyNewCardLimit(30, 10)).toBe(3);
    expect(computeDailyNewCardLimit(45, 10)).toBe(0);
  });
});

describe('Maîtrise honnête et indicateur Goethe', () => {
  it('n’accorde « maîtrisé » qu’après >= 85 % sur 2 séances espacées de >= 7 jours', () => {
    const day = 24 * 60 * 60 * 1000;
    const t0 = 1_700_000_000_000;

    // 2 séances espacées de 2 jours seulement -> encore en_cours
    expect(
      computeMasteryStatus({
        conceptId: 'g1',
        sessions: [
          { timestamp: t0, scorePercent: 90 },
          { timestamp: t0 + 2 * day, scorePercent: 95 },
        ],
        lastUpdated: t0 + 2 * day,
      })
    ).toBe('en_cours');

    // 2 séances espacées de 8 jours avec >= 85% -> maitrise
    expect(
      computeMasteryStatus({
        conceptId: 'g1',
        sessions: [
          { timestamp: t0, scorePercent: 85 },
          { timestamp: t0 + 8 * day, scorePercent: 90 },
        ],
        lastUpdated: t0 + 8 * day,
      })
    ).toBe('maitrise');
  });

  it('exige 3 examens >= 90/100 par module et une note humaine pour Schreiben/Sprechen', () => {
    const attempts = [
      ...['Lesen', 'Hören', 'Schreiben', 'Sprechen'].flatMap((mod, idx) =>
        [1, 2, 3].map((n) => ({
          id: `${mod}-${n}`,
          level: 'A1',
          module: mod as 'Lesen' | 'Hören' | 'Schreiben' | 'Sprechen',
          score: 92,
          isHumanGraded: mod !== 'Sprechen', // Sprechen non noté par humain !
          date: 1_700_000_000_000 + idx * 1000 + n,
        }))
      ),
    ];
    const res = evaluateGoetheReadiness(attempts, 'A1');
    expect(res.ready).toBe(false);
    expect(res.moduleSummary.Sprechen.needsHumanGrading).toBe(true);
  });
});

describe('Validation Zod des contenus A1 Semaine 1', () => {
  it('contient au moins 20 exercices relus et un lexique complet', () => {
    expect(A1_UNIT1.exercises.length).toBeGreaterThanOrEqual(20);
    expect(A1_WEEK1_LEXICON.length).toBeGreaterThanOrEqual(35);
  });
});
