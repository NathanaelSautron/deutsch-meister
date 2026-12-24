import { describe, expect, it } from 'vitest';
import { PLACEMENT_BANK } from '../content/placement-questions';
import {
  MAX_QUESTIONS,
  nextPlacementQuestion,
  PLACEMENT_LEVELS,
  recommendedLevel,
  shufflePlacementBank,
  type PlacementAnswer,
  type PlacementQuestion,
} from '../domain/placement';
import { unknownNouns } from './helpers/nouns';

/** Hasard reproductible (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function run(random: () => number, knows: (q: PlacementQuestion) => boolean, guesses = false): PlacementAnswer[] {
  const bank = shufflePlacementBank(PLACEMENT_BANK, random);
  const answers: PlacementAnswer[] = [];
  for (let q = nextPlacementQuestion(bank, answers); q; q = nextPlacementQuestion(bank, answers)) {
    const picked = knows(q) ? q.correctIndex : guesses ? Math.floor(random() * q.options.length) : null;
    answers.push({ question: q, picked });
  }
  return answers;
}

const START = [...PLACEMENT_LEVELS, 'C2'] as const;
const rank = (level: string) => PLACEMENT_LEVELS.indexOf(level as never);

describe('Test de positionnement — banque', () => {
  it('a au moins 8 questions par niveau, 4 options distinctes et des identifiants uniques', () => {
    for (const level of PLACEMENT_LEVELS) {
      expect(PLACEMENT_BANK.filter((q) => q.level === level).length).toBeGreaterThanOrEqual(8);
    }
    expect(new Set(PLACEMENT_BANK.map((q) => q.id)).size).toBe(PLACEMENT_BANK.length);
    for (const q of PLACEMENT_BANK) expect(new Set(q.options).size, q.id).toBe(4);
  });

  it('n’emploie que des noms du lexique vérifié', () => {
    for (const q of PLACEMENT_BANK) {
      const correct = q.options[q.correctIndex];
      const text = q.textDe?.includes('___') ? q.textDe.replace('___', correct) : (q.textDe ?? (/^[A-Z].*\.$/.test(correct) ? correct : ''));
      expect(unknownNouns(text), q.id).toEqual([]);
    }
  });

  it('mélange les options sans perdre la bonne réponse', () => {
    const original = new Map(PLACEMENT_BANK.map((q) => [q.id, q.options[q.correctIndex]]));
    for (const q of shufflePlacementBank(PLACEMENT_BANK, seeded(1))) {
      expect(q.options[q.correctIndex]).toBe(original.get(q.id));
    }
  });
});

describe('Test de positionnement — adaptation', () => {
  it('trouve le bon point de départ d’un apprenant régulier, de A1 à C2', () => {
    START.forEach((level, acquired) => {
      const answers = run(seeded(7), (q) => rank(q.level) < acquired);
      expect(recommendedLevel(answers)).toBe(level);
    });
  });

  it('pose 15 à 20 questions différentes, et moins à un vrai débutant', () => {
    START.forEach((_, acquired) => {
      const answers = run(seeded(3), (q) => rank(q.level) < acquired);
      expect(answers.length).toBeLessThanOrEqual(MAX_QUESTIONS);
      if (acquired > 0) expect(answers.length).toBeGreaterThanOrEqual(15);
      else expect(answers.length).toBeLessThan(15);
      expect(new Set(answers.map((a) => a.question.id)).size).toBe(answers.length);
    });
  });

  it('reste fiable avec des étourderies (10 %) et des réponses au hasard', () => {
    START.forEach((_, acquired) => {
      const random = seeded(100 + acquired);
      let exact = 0;
      let close = 0;
      const N = 300;
      for (let i = 0; i < N; i++) {
        const found = recommendedLevel(
          run(random, (q) => {
            const r = random();
            if (rank(q.level) < acquired) return r < 0.9;
            return rank(q.level) === acquired ? r < 0.25 : false;
          }, true)
        );
        const gap = Math.abs(START.indexOf(found as never) - acquired);
        if (gap === 0) exact++;
        if (gap <= 1) close++;
      }
      expect(exact / N).toBeGreaterThan(0.7);
      expect(close / N).toBeGreaterThan(0.95);
    });
  });

  it('annuler une réponse redonne la même question', () => {
    const bank = shufflePlacementBank(PLACEMENT_BANK, seeded(5));
    const first = nextPlacementQuestion(bank, [])!;
    const second = nextPlacementQuestion(bank, [{ question: first, picked: null }]);
    expect(second?.id).not.toBe(first.id);
    expect(nextPlacementQuestion(bank, [])?.id).toBe(first.id);
  });
});
