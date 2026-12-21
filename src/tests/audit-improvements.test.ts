import { describe, expect, it } from 'vitest';
import { checkGermanAnswer } from '../domain/answerChecker';
import {
  buildDueConceptDrillBatch,
  evaluateConceptSchedule,
} from '../domain/conceptReview';
import { lookupGermanWord, searchDictionary } from '../domain/dictionary';
import { ALL_LEXICON } from '../content/loader';
import { ALL_REVIEWABLE_CONCEPTS } from '../content/reviewableConcepts';
import {
  MAX_LESSON_RETRIES,
  pickRecognitionDistractors,
} from '../features/LessonPlayer';
import type { ConceptMasteryRecord } from '../domain/mastery';

describe('Réglage strict / tolérant sur ä, ö, ü, ß (A1)', () => {
  it('accepte ae/oe/ue/ss en mode tolérant par défaut', () => {
    const res = checkGermanAnswer('hoeren', ['hören'], 'strict', { umlautMode: 'tolerant' });
    expect(res.status).toBe('exact');
    expect(res.isCorrect).toBe(true);
    expect(res.usedAsciiFallback).toBe(true);
  });

  it('passe en « presque » (isCorrect=false) en mode strict si ae/oe/ue/ss est utilisé', () => {
    const res = checkGermanAnswer('hoeren', ['hören'], 'strict', { umlautMode: 'strict' });
    expect(res.status).toBe('almost');
    expect(res.isCorrect).toBe(false);
    expect(res.isAccepted).toBe(true);
    expect(res.usedAsciiFallback).toBe(true);

    const exact = checkGermanAnswer('hören', ['hören'], 'strict', { umlautMode: 'strict' });
    expect(exact.status).toBe('exact');
    expect(exact.isCorrect).toBe(true);
  });
});

describe('Leçons : reprise bornée (I3) et distracteurs variés de même catégorie (I4)', () => {
  it('plafonne les reprises à 2 par question', () => {
    expect(MAX_LESSON_RETRIES).toBe(2);
  });

  it('choisit des distracteurs uniques de la même nature grammaticale (POS)', () => {
    const nouns = ALL_LEXICON.filter((l) => l.pos === 'noun').slice(0, 6);
    const verbs = ALL_LEXICON.filter((l) => l.pos === 'verb').slice(0, 6);
    const target = nouns[0];
    const distractors = pickRecognitionDistractors(target, [target, ...verbs], nouns, 2);

    expect(distractors).toHaveLength(2);
    expect(distractors).not.toContain(target.translationsFr[0]);
    expect(new Set(distractors).size).toBe(2);
    // Tous les distracteurs doivent venir des noms (même POS) plutôt que des verbes
    const nounTranslations = new Set(nouns.map((n) => n.translationsFr[0]));
    for (const d of distractors) {
      expect(nounTranslations.has(d)).toBe(true);
    }
  });
});

describe('Révision espacée Grammaire & Déclinaisons (I1)', () => {
  const sampleConcept = ALL_REVIEWABLE_CONCEPTS[0];

  it('programme une reprise dès J+1 pour une notion fragile (< 85 %)', () => {
    const mastery: Record<string, ConceptMasteryRecord> = {
      [sampleConcept.conceptId]: {
        conceptId: sampleConcept.conceptId,
        dailySessions: [{ date: '2026-12-10', correct: 3, total: 6 }],
        lastUpdated: Date.now(),
      },
    };
    const sameDay = evaluateConceptSchedule([sampleConcept], mastery, '2026-12-10');
    expect(sameDay.dueNow).toHaveLength(0);

    const nextDay = evaluateConceptSchedule([sampleConcept], mastery, '2026-12-11');
    expect(nextDay.dueNow).toHaveLength(1);
    expect(nextDay.dueNow[0].reason).toBe('reinforce');
  });

  it('programme la confirmation à J+7 pour une notion réussie (>= 85 %) et fournit >= 5 questions', () => {
    const mastery: Record<string, ConceptMasteryRecord> = {
      [sampleConcept.conceptId]: {
        conceptId: sampleConcept.conceptId,
        dailySessions: [{ date: '2026-12-10', correct: 6, total: 6 }],
        lastUpdated: Date.now(),
      },
    };
    const day3 = evaluateConceptSchedule([sampleConcept], mastery, '2026-12-13');
    expect(day3.dueNow).toHaveLength(0);
    expect(day3.upcoming[0].daysUntilDue).toBe(4);

    const day7 = evaluateConceptSchedule([sampleConcept], mastery, '2026-12-17');
    expect(day7.dueNow).toHaveLength(1);
    expect(day7.dueNow[0].reason).toBe('confirm_7d');

    const batch = buildDueConceptDrillBatch(day7.dueNow, [], 5);
    expect(batch.items.length).toBeGreaterThanOrEqual(5);
  });

  it('programme un rappel d’entretien à J+21 pour une notion déjà maîtrisée', () => {
    const mastery: Record<string, ConceptMasteryRecord> = {
      [sampleConcept.conceptId]: {
        conceptId: sampleConcept.conceptId,
        dailySessions: [
          { date: '2026-11-01', correct: 6, total: 6 },
          { date: '2026-11-10', correct: 6, total: 6 },
        ],
        lastUpdated: Date.now(),
      },
    };
    const day20 = evaluateConceptSchedule([sampleConcept], mastery, '2026-11-30');
    expect(day20.dueNow).toHaveLength(0);
    const day21 = evaluateConceptSchedule([sampleConcept], mastery, '2026-12-01');
    expect(day21.dueNow).toHaveLength(1);
    expect(day21.dueNow[0].reason).toBe('maintenance');
  });
});

describe('Mini-dictionnaire FR ↔ DE et clic sur un mot (#1 & #2)', () => {
  it('recherche en français (avec ou sans accent) et en allemand (avec ou sans umlaut)', () => {
    const byFr = searchDictionary('cafe', ALL_LEXICON);
    expect(byFr[0]?.lemma).toBe('Kaffee');

    const byAsciiDe = searchDictionary('hoeren', ALL_LEXICON);
    expect(byAsciiDe.some((l) => l.lemma === 'hören')).toBe(true);
  });

  it('reconnaît les formes fléchies (pluriels, verbes conjugués) malgré la ponctuation', () => {
    expect(lookupGermanWord('Häuser,', ALL_LEXICON)?.lemma).toBe('Haus');
    expect(lookupGermanWord('spricht.', ALL_LEXICON)?.lemma).toBe('sprechen');
    expect(lookupGermanWord('fährt!', ALL_LEXICON)?.lemma).toBe('fahren');
  });
});

describe('Intégrité du lexique après corrections C1 & A6', () => {
  it('ne contient aucun pluriel fictif, rare ou "?"', () => {
    const bannedPlurals = new Set([
      '?',
      'Deutschländer',
      'Schweizen',
      'Milche',
      'Sporte',
      'Kleidungen',
      'Umwelten',
      'Alltage',
      'Musiken',
      'Verkehre',
      'Rücksichten',
      'Berücksichtigungen',
      'Tragweiten',
    ]);
    for (const lex of ALL_LEXICON) {
      if (lex.noun) {
        expect(bannedPlurals.has(lex.noun.plural), `${lex.lemma}: ${lex.noun.plural}`).toBe(false);
      }
      if (lex.clozeTarget) {
        expect(lex.exampleDe.includes(lex.clozeTarget), `${lex.id} cloze`).toBe(true);
      }
    }
    const alter = ALL_LEXICON.find((l) => l.lemma === 'Alter');
    expect(alter?.noun?.gender).toBe('das');
    expect(alter?.noun?.plural).toBe('—');

    const verkehr = ALL_LEXICON.find((l) => l.lemma === 'Verkehr');
    expect(verkehr?.exampleDe).not.toContain('schneller als im Verkehr');

    const werden = ALL_LEXICON.find((l) => l.id === 'lex-b1-wuerden');
    expect(werden?.exampleDe).toContain('wird');
  });
});
