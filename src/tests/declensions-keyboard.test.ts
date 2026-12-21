import { describe, expect, it } from 'vitest';
import { DECLENSION_UNITS, DECLENSION_UNIT_BY_ID } from '../content/declension-units';
import { __GRAMMAR_CARDS_FOR_TESTS as GRAMMAR_CARDS } from '../features/GrammarHub';
import { ALL_LESSONS } from '../content/lessons';
import { keyToChoiceIndex, isEditableTarget } from '../hooks/useChoiceHotkeys';
import { filledSentence, type DrillItem } from '../components/DrillRunner';
import { DECLENSION_TABLES } from '../domain/declensions';

const allDeclDrills: DrillItem[] = DECLENSION_UNITS.flatMap((u) => u.drills);
const allGrammarDrills: DrillItem[] = GRAMMAR_CARDS.flatMap((c) => c.drills);

describe('Module Déclinaisons — intégrité du contenu', () => {
  it('couvre articles définis/indéfinis, pronoms, adjectifs (faible, mixte, fort) et les quatre cas', () => {
    const concepts = DECLENSION_UNITS.map((u) => u.conceptId);
    for (const c of [
      'decl-a1-genre',
      'decl-a1-akkusativ',
      'decl-a1-pronoms',
      'decl-a2-dativ',
      'decl-a2-pronoms-dativ',
      'decl-b1-adj-faible',
      'decl-b1-adj-mixte',
      'decl-b1-adj-fort',
      'decl-b1-genitiv',
    ]) {
      expect(concepts).toContain(c);
    }
    expect(DECLENSION_TABLES.map((t) => t.id)).toEqual(
      expect.arrayContaining(['definite', 'indefinite', 'adj_weak', 'adj_mixed', 'adj_strong'])
    );
  });

  it('a des identifiants uniques et des prérequis existants, placés avant l’unité', () => {
    const ids = [...allDeclDrills, ...allGrammarDrills].map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    DECLENSION_UNITS.forEach((u, idx) => {
      for (const p of u.prerequisites) {
        expect(DECLENSION_UNIT_BY_ID[p], `${u.id} → ${p}`).toBeDefined();
        expect(DECLENSION_UNITS.findIndex((x) => x.id === p)).toBeLessThan(idx);
      }
    });
  });

  it('chaque phrase à trous a un seul trou, une traduction et une réponse présente dans les options', () => {
    for (const d of allDeclDrills) {
      expect(d.sentence, d.id).toBeTruthy();
      expect(d.sentence!.split('___').length - 1, d.id).toBe(1);
      expect(d.translationFr, d.id).toBeTruthy();
      if (d.options) {
        expect(d.options.length, d.id).toBeGreaterThanOrEqual(2);
        expect(d.options.length, d.id).toBeLessThanOrEqual(4);
        expect(d.options, d.id).toContain(d.accepted[0]);
        expect(new Set(d.options).size, d.id).toBe(d.options.length);
      }
      expect(filledSentence(d), d.id).not.toContain('___');
    }
  });

  it('la traduction et l’indice ne contiennent jamais la forme allemande attendue', () => {
    for (const d of [...allDeclDrills, ...allGrammarDrills]) {
      const answer = d.accepted[0].toLowerCase();
      // Les mots français identiques (ex. « des ») ne comptent pas : on cherche le mot allemand entier dans l'indice.
      if (d.cue) expect(` ${d.cue.toLowerCase()} `.includes(` ${answer} `), `${d.id} cue`).toBe(false);
      if (d.translationFr && !['des', 'die'].includes(answer)) {
        expect(new RegExp(`(^|[^\\p{L}])${answer}([^\\p{L}]|$)`, 'u').test(d.translationFr.toLowerCase()), `${d.id} trad`).toBe(false);
      }
    }
  });

  it('les QCM de grammaire ont au plus 4 options contenant la bonne réponse', () => {
    for (const d of allGrammarDrills) {
      if (!d.options) continue;
      expect(d.options.length, d.id).toBeLessThanOrEqual(4);
      expect(d.options, d.id).toContain(d.accepted[0]);
    }
  });
});

describe('Phrases à trous des leçons', () => {
  it('chaque phrase à trous porte une traduction française', () => {
    const clozes = ALL_LESSONS.flatMap((l) => l.buildTasks).filter((t) => t.kind === 'cloze');
    expect(clozes.length).toBeGreaterThan(40);
    for (const t of clozes) expect(t.translationFr, t.id).toBeTruthy();
  });
});

describe('Raccourcis clavier des QCM', () => {
  it('convertit 1-4 (rangée du haut et pavé numérique) en index, ignore le reste', () => {
    expect(keyToChoiceIndex({ key: '1', code: 'Digit1' }, 3)).toBe(0);
    expect(keyToChoiceIndex({ key: '3', code: 'Digit3' }, 3)).toBe(2);
    expect(keyToChoiceIndex({ key: '4', code: 'Digit4' }, 3)).toBeNull();
    expect(keyToChoiceIndex({ key: 'End', code: 'Numpad1' }, 3)).toBe(0);
    expect(keyToChoiceIndex({ key: '&', code: 'Digit1' }, 3)).toBeNull();
    expect(keyToChoiceIndex({ key: 'a', code: 'KeyA' }, 3)).toBeNull();
    expect(keyToChoiceIndex({ key: '0', code: 'Digit0' }, 3)).toBeNull();
  });

  it('ne considère pas une cible absente comme un champ de saisie', () => {
    expect(isEditableTarget(null)).toBe(false);
  });
});
