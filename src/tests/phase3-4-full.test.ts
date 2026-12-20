import { describe, expect, it } from 'vitest';
import { ALL_A1_LEXICON, ALL_LEXICON, getLexemesByLevel } from '../content/loader';
import { ALL_LESSONS, COURSE_WEEKS, LEVEL_CATALOG, getLessonLexemes } from '../content/lessons';
import { buildPresentRows, buildTenseExamples } from '../domain/verbConjugation';
import { checkFrenchSentenceTranslation } from '../domain/answerChecker';
import { createNewFsrsCard, previewNextIntervals } from '../domain/fsrs';

describe('Couverture complète A1 → C2 (49 leçons, 360 entrées vérifiées)', () => {
  it('couvre tous les niveaux de A1 à C2 avec 49 leçons actives', () => {
    expect(COURSE_WEEKS).toHaveLength(4);
    expect(LEVEL_CATALOG.map((l) => l.level)).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    expect(ALL_LESSONS).toHaveLength(49);
    expect(getLexemesByLevel('A1').length).toBe(160);
    expect(getLexemesByLevel('A2').length).toBe(48);
    expect(getLexemesByLevel('B1').length).toBe(48);
    expect(getLexemesByLevel('B2').length).toBe(48);
    expect(getLexemesByLevel('C1').length).toBe(32);
    expect(getLexemesByLevel('C2').length).toBe(24);
  });

  it('aucune phrase à trous des 360 entrées n’affiche la réponse (clozeTarget exact dans exampleDe)', () => {
    expect(ALL_LEXICON.length).toBe(360);
    expect(ALL_A1_LEXICON.length).toBe(160);
    for (const lex of ALL_LEXICON) {
      expect(lex.clozeTarget, `clozeTarget manquant pour ${lex.id}`).toBeTruthy();
      expect(
        lex.exampleDe.includes(lex.clozeTarget),
        `${lex.id}: "${lex.clozeTarget}" introuvable dans "${lex.exampleDe}"`
      ).toBe(true);
      const masked = lex.exampleDe.replace(lex.clozeTarget, '_____');
      expect(masked).toContain('_____');
    }
  });

  it('chaque leçon A1–C2 a au moins 8 entrées, 1 règle (<= 3 phrases), 3 défis, 1 dialogue et 1 oral', () => {
    for (const lesson of ALL_LESSONS) {
      const words = getLessonLexemes(lesson);
      expect(words.length, `${lesson.id} doit contenir des mots`).toBeGreaterThanOrEqual(8);
      expect(lesson.grammarRule.sentences.length).toBeLessThanOrEqual(3);
      expect(lesson.buildTasks.length).toBeGreaterThanOrEqual(3);
      expect(lesson.dialogue.lines.length).toBeGreaterThanOrEqual(2);
      expect(lesson.speaking.promptDe.length).toBeGreaterThan(5);
    }
  });

  it('génère les 6 personnes du présent et les 3 autres temps pour tous les verbes A1–C2', () => {
    const verbs = ALL_LEXICON.filter((l) => l.pos === 'verb');
    expect(verbs.length).toBeGreaterThanOrEqual(120);
    for (const v of verbs) {
      const rows = buildPresentRows(v);
      expect(rows).toHaveLength(6);
      const tenses = buildTenseExamples(v);
      expect(tenses?.perfekt.form).toContain('ich ');
      expect(tenses?.praeteritum.form).toContain('ich ');
      expect(tenses?.futur.form).toBe(`ich werde ${v.lemma}`);
    }
  });

  it('évalue la traduction complète d’une phrase allemande en français (jamais un infinitif isolé)', () => {
    const ok = checkFrenchSentenceTranslation(
      'Je bois un café',
      'Je bois un café, s’il vous plaît.',
      ['boire']
    );
    expect(ok.status).toBe('exact');

    const bad = checkFrenchSentenceTranslation(
      'manger une maison',
      'Je bois un café, s’il vous plaît.',
      ['boire']
    );
    expect(bad.status).toBe('wrong');
  });

  it('calcule des intervalles de répétition espacée FSRS croissants et lisibles', () => {
    const card = createNewFsrsCard('c1', 'lex-b2-ueberzeugen', 'de_to_fr', 1_700_000_000_000);
    const intervals = previewNextIntervals(card, 1_700_000_000_000);
    expect(intervals[1]).toContain('min');
    expect(intervals[2]).toContain('j');
    expect(intervals[3]).toContain('j');
    expect(intervals[4]).toContain('j');
  });

  it('ne contient aucun symbole ou jargon phonétique dans les 49 leçons', () => {
    const forbidden = /ich-Laut|ach-Laut|guttural|o fermé|\[ç\]|\[x\]|\[ø\]|\[ʏ\]/i;
    for (const lesson of ALL_LESSONS) {
      const serialized = JSON.stringify(lesson);
      expect(forbidden.test(serialized), `Jargon phonétique détecté dans ${lesson.id}`).toBe(false);
    }
  });
});
