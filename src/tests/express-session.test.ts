import { describe, expect, it } from 'vitest';
import { DICTATION_UNITS } from '../content/dictation-units';
import { ALL_LEXICON } from '../content/loader';
import { ALL_REVIEWABLE_CONCEPTS } from '../content/reviewableConcepts';
import { cardErrorEntry, gradeCard, ratingForStatus } from '../domain/cardReview';
import { evaluateConceptSchedule } from '../domain/conceptReview';
import {
  buildExpressPlan,
  dueCards,
  openDictationUnits,
  planMinutes,
  type ExpressInput,
  type ExpressStep,
} from '../domain/expressSession';
import { createNewFsrsCard, type CardDirection, type FsrsCard } from '../domain/fsrs';
import type { ConceptMasteryRecord } from '../domain/mastery';

const NOW = 1_000_000_000_000;
const DAY = 86_400_000;
const card = (n: number, direction: CardDirection, dueInDays: number, state: FsrsCard['state'] = 'review'): FsrsCard => ({
  ...createNewFsrsCard(`w${n}::${direction}`, `w${n}`, direction, NOW),
  state,
  due: NOW + dueInDays * DAY,
});
const mastery = (conceptId: string, date: string, correct = 5, total = 5): ConceptMasteryRecord => ({
  conceptId,
  dailySessions: [{ date, correct, total }],
  lastUpdated: 0,
});
const schedule = (...records: ConceptMasteryRecord[]) =>
  evaluateConceptSchedule(ALL_REVIEWABLE_CONCEPTS, Object.fromEntries(records.map((r) => [r.conceptId, r])), '2026-12-20');

const LINES = [1, 2, 3, 4, 5].map((n) => ({ de: `Satz ${n}.`, fr: `Phrase ${n}.` }));
const base: ExpressInput = {
  cards: Array.from({ length: 20 }, (_, i) => card(i, 'de_to_fr', -i - 1)),
  ...schedule(mastery('decl-a1-genre', '2026-12-01')),
  dictationUnits: DICTATION_UNITS.filter((u) => u.level === 'A1'),
  lines: LINES,
  hasVoice: true,
  now: NOW,
};
const step = <K extends ExpressStep['kind']>(plan: ExpressStep[], kind: K) =>
  plan.find((s) => s.kind === kind) as Extract<ExpressStep, { kind: K }> | undefined;

describe('Séance express — programme', () => {
  it('enchaîne cartes, notion, dictée et oral en 5 minutes environ', () => {
    const plan = buildExpressPlan(base, () => 0.5);
    expect(plan.map((s) => s.kind)).toEqual(['cards', 'concept', 'dictation', 'speak']);
    expect(planMinutes(plan)).toBe(5);
  });

  it('ne dépasse jamais 6 minutes, quelle que soit la notion due', () => {
    for (const c of ALL_REVIEWABLE_CONCEPTS) {
      const plan = buildExpressPlan({ ...base, ...schedule(mastery(c.conceptId, '2026-12-01')) }, () => 0.3);
      expect(planMinutes(plan), c.conceptId).toBeLessThanOrEqual(6);
      expect(step(plan, 'concept')!.title).toBe(c.title);
    }
  });

  it('une notion due compte : 5 questions de cette seule notion', () => {
    const s = step(buildExpressPlan(base), 'concept')!;
    expect(s.counts).toBe(true);
    expect(s.items).toHaveLength(5);
    expect(new Set(s.items.map((i) => i.conceptId))).toEqual(new Set(['decl-a1-genre']));
  });

  it('une notion pas encore due s’entraîne sans déplacer son calendrier', () => {
    const s = step(buildExpressPlan({ ...base, ...schedule(mastery('decl-a1-genre', '2026-12-18')) }), 'concept')!;
    expect(s.counts).toBe(false);
  });

  it('sans voix allemande : ni dictée, ni oral, ni carte à écouter', () => {
    const plan = buildExpressPlan({
      ...base,
      ...schedule(mastery('dict-a1-zahlen', '2026-12-01')),
      cards: [card(1, 'audio_to_de', -3), card(2, 'cloze', -1)],
      hasVoice: false,
    });
    expect(plan.map((s) => s.kind)).toEqual(['cards']);
    expect(step(plan, 'cards')!.cards.map((c) => c.id)).toEqual(['w2::cloze']);
  });

  it('sans rien à revoir, le temps va à l’oral, sans phrase répétée', () => {
    const plan = buildExpressPlan({ ...base, cards: [], dueNow: [], upcoming: [] });
    expect(plan.map((s) => s.kind)).toEqual(['dictation', 'speak']);
    expect(planMinutes(plan)).toBeGreaterThanOrEqual(3);
    const items = step(plan, 'dictation')!.items;
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });

  it('prend les cartes dues les plus en retard, une par mot, jamais une nouvelle', () => {
    const cards = [card(1, 'cloze', -1), card(1, 'de_to_fr', -5), card(2, 'cloze', -9), card(3, 'cloze', 2), card(4, 'cloze', -4, 'new')];
    expect(dueCards(cards, NOW, true).map((c) => c.id)).toEqual(['w2::cloze', 'w1::de_to_fr']);
  });

  it('ouvre les dictées A1 au fil des leçons', () => {
    expect(openDictationUnits(DICTATION_UNITS, 'A1', 0).map((u) => u.id)).toEqual(['dict-a1-ei-ie']);
    expect(openDictationUnits(DICTATION_UNITS, 'A1', 9)).toHaveLength(3);
    expect(openDictationUnits(DICTATION_UNITS, 'C2', 0)[0].level).toBe('C1');
  });
});

describe('Correction commune des cartes', () => {
  const lex = ALL_LEXICON.find((l) => l.pos === 'noun')!;

  it('corrige chaque type de carte sur la bonne réponse', () => {
    for (const [dir, answer] of [['de_to_fr', lex.exampleFr], ['cloze', lex.clozeTarget], ['audio_to_de', lex.exampleDe], ['fr_to_de', lex.exampleDe]] as const) {
      expect(gradeCard(dir, lex, answer, 'strict', 'tolerant').status, dir).toBe('exact');
      expect(ratingForStatus(gradeCard(dir, lex, 'xyz', 'strict', 'tolerant').status), dir).toBe(1);
    }
  });

  it('ne met pas les traductions vers le français dans le carnet d’erreurs', () => {
    expect(cardErrorEntry('de_to_fr', lex, 'xyz')).toBeNull();
    expect(cardErrorEntry('cloze', lex, 'xyz')?.expected).toBe(lex.clozeTarget);
  });
});
