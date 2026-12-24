import { describe, expect, it } from 'vitest';
import { A1_UNIT1 } from '../content/loader';
import { plainNote } from '../components/SourceBadge';
import { CHOICE_SECONDS, TYPING_SECONDS, secondsForQuestion, secondsLeft } from '../domain/questionTimer';
import { buildCorrectionRequest, countWords } from '../domain/writing';

describe('Chrono des exercices', () => {
  it('laisse plus de temps pour écrire que pour choisir', () => {
    expect(secondsForQuestion('choice')).toBe(CHOICE_SECONDS);
    expect(secondsForQuestion('word')).toBe(TYPING_SECONDS);
    expect(TYPING_SECONDS).toBeGreaterThan(CHOICE_SECONDS);
    expect(secondsForQuestion('sentence')).toBeGreaterThan(TYPING_SECONDS);
  });

  it('se cale sur l’heure de fin, même après une longue pause du navigateur', () => {
    expect(secondsLeft(15_000, 0)).toBe(15);
    expect(secondsLeft(15_000, 14_001)).toBe(1);
    expect(secondsLeft(15_000, 15_000)).toBe(0);
    expect(secondsLeft(15_000, 90_000)).toBe(0);
  });
});

describe('Lecture et écriture', () => {
  it('compte les mots sans se tromper sur les espaces', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('  \n ')).toBe(0);
    expect(countWords(' Ich lerne\n Deutsch. ')).toBe(3);
  });

  it('la demande de correction contient la consigne, tous les critères et le texte', () => {
    const msg = buildCorrectionRequest(A1_UNIT1.writingTask, '  Hallo Lukas!  ');
    expect(msg).toContain(A1_UNIT1.writingTask.instructionsFr);
    for (const c of A1_UNIT1.writingTask.criteria) expect(msg).toContain(c);
    expect(msg).toContain('\nHallo Lukas!\n');
  });

  it('chaque question de lecture a une bonne réponse valide', () => {
    for (const q of A1_UNIT1.readingText.questions) expect(q.options[q.correctIndex]).toBeTruthy();
  });

  it('n’affiche jamais de nom de fichier interne dans une source', () => {
    const { readingText, storyEpisode, writingTask, grammarTopics, exercises } = A1_UNIT1;
    for (const { source } of [readingText, storyEpisode, writingTask, ...grammarTopics, ...exercises]) {
      expect(plainNote(source.note ?? '')).not.toMatch(/\.csv|sources\//);
    }
    expect(plainNote('vérifié dans noms.csv et verbes.csv')).toBe('vérifié dans le dictionnaire');
  });
});
