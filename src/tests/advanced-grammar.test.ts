import { describe, expect, it } from 'vitest';
import { filledSentence } from '../components/DrillRunner';
import { ADVANCED_B2_CARDS, ADVANCED_C1_CARDS } from '../content/advanced-grammar';
import { ALL_LESSONS } from '../content/lessons';
import { ALL_REVIEWABLE_CONCEPTS } from '../content/reviewableConcepts';
import { checkGermanAnswer } from '../domain/answerChecker';
import { evaluateConceptSchedule } from '../domain/conceptReview';
import { recordMasteryAttempt, type ConceptMasteryRecord } from '../domain/mastery';
import { __GRAMMAR_CARDS_FOR_TESTS as GRAMMAR_CARDS } from '../features/GrammarHub';
import { unknownNouns } from './helpers/nouns';

const CARDS = [...ADVANCED_B2_CARDS, ...ADVANCED_C1_CARDS];
const DRILLS = CARDS.flatMap((c) => c.drills);
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

describe('Grammaire avancée', () => {
  it('couvre les notions prévues, dans l’ordre des niveaux et sans doublon', () => {
    expect(CARDS.map((c) => c.conceptId)).toEqual([
      'gram-b2-konnektoren',
      'gram-b2-passiversatz',
      'gram-b2-genitiv-prep',
      'gram-b2-rektion-verben',
      'gram-b2-rektion-nomen',
      'gram-c1-nominal',
      'gram-c1-partizipial',
    ]);
    const ranks = GRAMMAR_CARDS.map((c) => LEVELS.indexOf(c.level));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    const ids = ALL_REVIEWABLE_CONCEPTS.map((c) => c.conceptId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('a assez d’exercices pour valider une séance, et signale sa source', () => {
    for (const c of CARDS) {
      expect(c.drills.length, c.id).toBeGreaterThanOrEqual(8);
      expect(c.source, c.id).toEqual({ origin: 'ai_unverified' });
      for (const row of c.miniTableRows) expect(row.length, c.id).toBe(c.miniTableHeaders.length);
    }
  });

  it('QCM : 4 options distinctes et une seule juste ; saisie : un seul trou et une réponse acceptée', () => {
    for (const d of DRILLS) {
      if (d.options) {
        expect(new Set(d.options).size, d.id).toBe(4);
        expect(d.options.filter((o) => d.accepted.includes(o)).length, d.id).toBe(1);
      } else {
        expect(d.sentence!.split('___').length, d.id).toBe(2);
        for (const a of d.accepted) expect(checkGermanAnswer(a, d.accepted, 'strict', { pos: d.pos }).status, d.id).toBe('exact');
      }
    }
  });

  it('n’emploie que des noms du vocabulaire vérifié', () => {
    for (const c of CARDS) expect(unknownNouns(c.exampleDe), c.id).toEqual([]);
    for (const d of DRILLS) expect(unknownNouns(filledSentence(d) ?? d.sentence ?? ''), d.id).toEqual([]);
  });

  it('une leçon déjà faite programme la révision de la fiche correspondante', () => {
    const shared = CARDS.map((c) => c.conceptId).filter((id) => ALL_LESSONS.some((l) => l.conceptId === id));
    expect(shared).toEqual(['gram-b2-konnektoren', 'gram-b2-passiversatz', 'gram-c1-nominal', 'gram-c1-partizipial']);
    let rec: ConceptMasteryRecord | undefined;
    for (let i = 0; i < 5; i++) rec = recordMasteryAttempt(rec, shared[0], true, '2026-12-01');
    const { dueNow } = evaluateConceptSchedule(ALL_REVIEWABLE_CONCEPTS, { [shared[0]]: rec }, '2026-12-09');
    expect(dueNow.map((e) => e.concept.conceptId)).toEqual([shared[0]]);
  });
});
