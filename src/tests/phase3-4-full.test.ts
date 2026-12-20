import { describe, expect, it } from 'vitest';
import { ALL_A1_LEXICON } from '../content/loader';
import { ALL_LESSONS, COURSE_WEEKS, getLessonLexemes } from '../content/lessons';
import { buildPresentRows, buildTenseExamples } from '../domain/verbConjugation';

describe('Phases 3 & 4 — Couverture complète 4 semaines (24 leçons, 160 mots)', () => {
  it('couvre 4 semaines complètes de 6 leçons chacune (24 leçons au total)', () => {
    expect(COURSE_WEEKS).toHaveLength(4);
    for (const w of COURSE_WEEKS) {
      expect(w.available).toBe(true);
      expect(w.lessons).toHaveLength(6);
    }
    expect(ALL_LESSONS).toHaveLength(24);
  });

  it('aucune phrase à trous des 160 mots n’affiche la réponse (clozeTarget exact dans exampleDe)', () => {
    expect(ALL_A1_LEXICON.length).toBe(160);
    for (const lex of ALL_A1_LEXICON) {
      expect(lex.clozeTarget, `clozeTarget manquant pour ${lex.id}`).toBeTruthy();
      expect(
        lex.exampleDe.includes(lex.clozeTarget),
        `${lex.id}: "${lex.clozeTarget}" introuvable dans "${lex.exampleDe}"`
      ).toBe(true);
      const masked = lex.exampleDe.replace(lex.clozeTarget, '_____');
      expect(masked).toContain('_____');
    }
  });

  it('chaque leçon a au moins 8 mots, 1 règle (<= 3 phrases), 3 défis, 1 dialogue et 1 consigne orale', () => {
    for (const lesson of ALL_LESSONS) {
      const words = getLessonLexemes(lesson);
      expect(words.length, `${lesson.id} doit contenir des mots`).toBeGreaterThanOrEqual(8);
      expect(lesson.grammarRule.sentences.length).toBeLessThanOrEqual(3);
      expect(lesson.buildTasks.length).toBeGreaterThanOrEqual(3);
      expect(lesson.dialogue.lines.length).toBeGreaterThanOrEqual(2);
      expect(lesson.speaking.promptDe.length).toBeGreaterThan(5);
    }
  });

  it('génère les 6 personnes du présent et les 3 autres temps (Perfekt, Prétérit, Futur) pour chaque verbe', () => {
    const verbs = ALL_A1_LEXICON.filter((l) => l.pos === 'verb');
    expect(verbs.length).toBeGreaterThanOrEqual(40);
    for (const v of verbs) {
      const rows = buildPresentRows(v);
      expect(rows).toHaveLength(6);
      const tenses = buildTenseExamples(v);
      expect(tenses?.perfekt.form).toContain('ich ');
      expect(tenses?.praeteritum.form).toContain('ich ');
      expect(tenses?.futur.form).toBe(`ich werde ${v.lemma}`);
    }
  });

  it('ne contient aucun symbole ou jargon phonétique dans les 24 leçons', () => {
    const forbidden = /ich-Laut|ach-Laut|guttural|o fermé|\[ç\]|\[x\]|\[ø\]|\[ʏ\]/i;
    for (const lesson of ALL_LESSONS) {
      const serialized = JSON.stringify(lesson);
      expect(forbidden.test(serialized), `Jargon phonétique détecté dans ${lesson.id}`).toBe(false);
    }
  });
});
