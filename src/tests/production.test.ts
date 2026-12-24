import { describe, expect, it } from 'vitest';
import { ALL_LEXICON } from '../content/loader';
import { findProductionItem, PRODUCTION_UNITS } from '../content/production-units';
import { ALL_REVIEWABLE_CONCEPTS } from '../content/reviewableConcepts';
import { WRITING_TASKS } from '../content/writing-tasks';
import { checkGermanAnswer } from '../domain/answerChecker';
import {
  closestAccepted,
  describeSentenceGap,
  matchedExpectedWords,
  productionHints,
} from '../domain/sentenceProduction';
import { countSentences } from '../domain/writing';

const ALL_ITEMS = PRODUCTION_UNITS.flatMap((u) => u.drills);

/** Noms propres, formes figées et formes de politesse : pas des noms à vérifier. */
const NOT_NOUNS = new Set(['Berlin', 'Frankreich', 'Deutsch', 'Clara', 'Lukas', 'Paul', 'Claire', 'Lyon', 'Französisch', 'Englisch', 'Hause', 'Grüße', 'Aufwandes']);

const NOUN_FORMS = new Set(
  ALL_LEXICON.flatMap((l) =>
    l.noun
      ? [l.lemma, l.noun.plural, l.noun.genitiveSg, l.noun.accusativeSg, l.noun.dativeSg, l.noun.dativePl].flatMap((f) => f.split(/[\s/]+/))
      : []
  )
);

/** Mots en majuscule ailleurs qu'en début de phrase : en allemand, ce sont des noms. */
function unknownNouns(text: string): string[] {
  return text
    .split(/(?<=[.!?:])\s*|\n|„/)
    .flatMap((sentence) => sentence.trim().split(/\s+/).slice(1))
    .map((w) => w.replace(/[^A-Za-zÄÖÜäöüß]/g, ''))
    .filter((w) => /^[A-ZÄÖÜ]/.test(w) && !NOUN_FORMS.has(w) && !NOT_NOUNS.has(w));
}

describe('Production à la phrase — contenu', () => {
  it('couvre A1 à C1, avec au moins 5 phrases par série (séance valide)', () => {
    expect(new Set(PRODUCTION_UNITS.map((u) => u.level))).toEqual(new Set(['A1', 'A2', 'B1', 'B2', 'C1']));
    for (const u of PRODUCTION_UNITS) expect(u.drills.length, u.id).toBeGreaterThanOrEqual(5);
  });

  it('a des identifiants et des phrases modèles uniques', () => {
    expect(new Set(ALL_ITEMS.map((d) => d.id)).size).toBe(ALL_ITEMS.length);
    expect(new Set(ALL_ITEMS.map((d) => d.accepted[0])).size).toBe(ALL_ITEMS.length);
  });

  it('n’emploie que des noms du lexique vérifié', () => {
    for (const u of PRODUCTION_UNITS) {
      const texts = [u.example.from, u.example.to, ...u.drills.flatMap((d) => [d.sentence ?? '', ...d.accepted])];
      for (const t of texts) expect(unknownNouns(t), t).toEqual([]);
    }
    for (const t of WRITING_TASKS.slice(1)) expect(unknownNouns(t.modelAnswerDe), t.id).toEqual([]);
  });

  it('respecte le début imposé dans chaque réponse acceptée', () => {
    for (const d of ALL_ITEMS) {
      const start = /commençant par « ([^»]+) »/.exec(d.instruction ?? '')?.[1];
      if (start) for (const a of d.accepted) expect(a.startsWith(start), `${start} / ${a}`).toBe(true);
    }
  });

  it('ne donne jamais la réponse dans l’énoncé et reconnaît chaque variante', () => {
    for (const d of ALL_ITEMS) {
      for (const a of d.accepted) {
        expect(d.sentence).not.toBe(a);
        expect(checkGermanAnswer(a, d.accepted, 'strict', { pos: d.pos }).status).toBe('exact');
      }
      expect(checkGermanAnswer(d.sentence ?? '', d.accepted, 'strict', { pos: d.pos }).status).toBe('wrong');
    }
  });

  it('entre dans la révision espacée', () => {
    const ids = ALL_REVIEWABLE_CONCEPTS.map((c) => c.conceptId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const u of PRODUCTION_UNITS) expect(ids).toContain(u.conceptId);
  });
});

describe('Production à la phrase — correction', () => {
  it('rappelle la majuscule de début de phrase sans parler de nom', () => {
    const res = checkGermanAnswer('das Gesetz wurde geändert', ['Das Gesetz wurde geändert.'], 'strict', { pos: 'phrase' });
    expect(res.status).toBe('exact');
    expect(res.feedbackFr).toContain('début de phrase');
  });

  it('un mot oublié ne décale pas toute la comparaison', () => {
    expect(matchedExpectedWords(['Wir', 'nach', 'Berlin'], ['Wir', 'sind', 'nach', 'Berlin'])).toEqual([true, false, true, true]);
  });

  it('distingue mauvais ordre, mot à revoir et mot en trop', () => {
    const model = 'Heute trinke ich einen Kaffee.';
    expect(describeSentenceGap('Heute ich trinke einen Kaffee', model)).toContain('ordre');
    expect(describeSentenceGap('Heute trinke ich ein Kaffee', model)).toContain('un seul mot');
    expect(describeSentenceGap('Heute trinke ich gern einen Kaffee', model)).toContain('en trop');
  });

  it('compare avec la variante la plus proche et la retrouve dans le carnet d’erreurs', () => {
    const accepted = ['Wenn er ein Auto hätte, würde er kommen.', 'Wenn er ein Auto hätte, käme er.'];
    expect(closestAccepted('Wenn er ein Auto hat, käme er', accepted)).toBe(accepted[1]);
    expect(findProductionItem(accepted[0])?.accepted).toContain(accepted[1]);
    expect(findProductionItem('der')).toBeUndefined();
  });

  it('donne des indices progressifs sans livrer la phrase au premier', () => {
    for (const d of ALL_ITEMS) {
      const [first, second] = productionHints(d.accepted[0]);
      const model = d.accepted[0].replace(/[.,!?]/g, '');
      expect(first).not.toContain(model);
      expect(second).not.toContain(model);
    }
  });
});

describe('Mini-rédactions', () => {
  it('chaque exemple respecte la longueur demandée', () => {
    for (const t of WRITING_TASKS) expect(countSentences(t.modelAnswerDe), t.id).toBeGreaterThanOrEqual(t.minSentences);
  });

  it('compte les phrases, y compris la dernière sans point', () => {
    expect(countSentences('')).toBe(0);
    expect(countSentences('Hallo! Ich komme')).toBe(2);
    expect(countSentences('Wirklich?! Ja …')).toBe(2);
  });
});
