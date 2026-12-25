import { describe, expect, it } from 'vitest';
import { ALL_LEXICON } from '../content/loader';
import { glossWord, READING_TEXTS, readingWordCount } from '../content/reading-texts';
import { lookupGermanWord } from '../domain/dictionary';
import { bestScore, formatScore, parseScore, shuffleOptions, splitSentences } from '../domain/readingScore';
import type { Level } from '../domain/schemas';
import { unknownNouns } from './helpers/nouns';

const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const NEW_TEXTS = READING_TEXTS.filter((t) => t.id !== 'read-a1-u1');
const words = (s: string) => s.match(/\p{L}{2,}/gu) ?? [];

describe('Lecture graduée — textes', () => {
  it('propose au moins deux textes par niveau, de plus en plus longs', () => {
    const average = LEVELS.map((level) => {
      const list = READING_TEXTS.filter((t) => t.level === level);
      expect(list.length, level).toBeGreaterThanOrEqual(2);
      return list.reduce((n, t) => n + readingWordCount(t), 0) / list.length;
    });
    expect(average[0]).toBeLessThan(average[1]);
    expect(average[1]).toBeLessThan(average[2]);
    expect(average[2]).toBeLessThan(average[3]);
  });

  it('a des identifiants uniques', () => {
    expect(new Set(READING_TEXTS.map((t) => t.id)).size).toBe(READING_TEXTS.length);
  });

  it('n’utilise que des noms du lexique vérifié', () => {
    for (const t of NEW_TEXTS) {
      expect(unknownNouns([t.title, ...t.paragraphs].join('\n')), t.id).toEqual([]);
      if (['A1', 'A2'].includes(t.level)) continue; // questions en français
      const asked = t.questions.flatMap((q) => [q.question, ...q.options]).join('\n');
      // « Text » n'apparaît que dans les consignes.
      expect(unknownNouns(asked).filter((n) => n !== 'Text'), t.id).toEqual([]);
    }
  });

  it('chaque mot de chaque texte a un sens au toucher', () => {
    for (const t of READING_TEXTS) {
      const missing = words(t.paragraphs.join(' ')).filter((w) => !glossWord(t, w) && !lookupGermanWord(w, ALL_LEXICON));
      expect([...new Set(missing)], t.id).toEqual([]);
    }
  });

  it('le vocabulaire correspond au texte et couvre les mots d’un niveau supérieur', () => {
    for (const t of NEW_TEXTS) {
      const inText = new Set(words(t.paragraphs.join(' ')));
      for (const g of t.glossary) {
        expect(inText.has(g.form), `${t.id} ${g.form}`).toBe(true);
        expect(g.fr, `${t.id} ${g.form}`).toBeTruthy();
      }
      expect(new Set(t.glossary.map((g) => g.form)).size, t.id).toBe(t.glossary.length);
      for (const w of inText) {
        const lex = lookupGermanWord(w, ALL_LEXICON);
        if (lex && LEVELS.indexOf(lex.level) > LEVELS.indexOf(t.level)) expect(glossWord(t, w), `${t.id} ${w}`).toBeTruthy();
      }
    }
  });

  it('chaque réponse est justifiée par un passage exact du texte', () => {
    for (const t of NEW_TEXTS) {
      expect(t.questions.length).toBe(4);
      expect(t.source.origin).toBe('ai_unverified');
      for (const q of t.questions) {
        expect(t.paragraphs.some((p) => p.includes(q.proof!)), q.id).toBe(true);
        expect(new Set(q.options).size, q.id).toBe(3);
        expect(q.explanation, q.id).toBeTruthy();
      }
    }
  });
});

describe('Lecture graduée — score et écoute', () => {
  it('garde le meilleur score et ignore une valeur illisible', () => {
    expect(formatScore(bestScore(parseScore('3/4'), { right: 2, total: 4 }))).toBe('3/4');
    expect(formatScore(bestScore(parseScore('3/4'), { right: 4, total: 4 }))).toBe('4/4');
    expect(parseScore(undefined)).toBeNull();
    expect(parseScore('Lukas wohnt in München.')).toBeNull();
    expect(parseScore('5/4')).toBeNull();
  });

  it('mélange les réponses sans perdre la bonne', () => {
    const q = { options: ['juste', 'b', 'c'], correctIndex: 0 };
    for (const r of [0, 0.4, 0.99]) {
      const m = shuffleOptions(q, () => r);
      expect(m.options[m.correctIndex]).toBe('juste');
      expect([...m.options].sort()).toEqual(['b', 'c', 'juste']);
    }
  });

  it('découpe en phrases sans rien perdre', () => {
    for (const p of READING_TEXTS.flatMap((t) => t.paragraphs)) expect(splitSentences(p).join(' ')).toBe(p);
    expect(splitSentences('Er sagt: „Komm!“ Sie geht.')).toHaveLength(2);
  });
});
