import { describe, expect, it } from 'vitest';
import { A1_UNIT1 } from '../content/loader';
import { PRODUCTION_UNITS } from '../content/production-units';
import { checkGermanAnswer } from '../domain/answerChecker';

describe('Relecture : bonnes réponses qui étaient refusées', () => {
  it('accepte les graphies officielles en un mot', () => {
    const home = checkGermanAnswer('Morgen arbeite ich zuhause.', ['Morgen arbeite ich zu Hause.']);
    expect(home.status).toBe('exact');
    const question = checkGermanAnswer('Das kommt für uns nicht infrage', ['Das kommt für uns nicht in Frage']);
    expect(question.status).toBe('exact');
  });

  it('garde la première réponse comme modèle et refuse toujours une vraie faute', () => {
    const wrong = checkGermanAnswer('Morgen ich arbeite zuhause', ['Morgen arbeite ich zu Hause']);
    expect(wrong.status).toBe('wrong');
    expect(wrong.feedbackFr).toContain('zu Hause');
  });

  it('accepte wegen et trotz sans article', () => {
    const drills = PRODUCTION_UNITS.flatMap((u) => u.drills);
    for (const answer of ['Wegen schlechten Wetters blieben wir zuhause.', 'Trotz großen Aufwands ist das Verfahren gescheitert.']) {
      expect(drills.some((d) => checkGermanAnswer(answer, d.accepted).status === 'exact'), answer).toBe(true);
    }
  });

  it('n’affiche aucun nom de fichier dans les explications de la première unité', () => {
    for (const ex of A1_UNIT1.exercises) expect(ex.explanation).not.toContain('.csv');
  });
});
