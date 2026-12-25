import { DECLENSION_UNITS } from './declension-units';
import { DICTATION_UNITS } from './dictation-units';
import { PRODUCTION_UNITS } from './production-units';
import { GRAMMAR_CARDS } from '../features/GrammarHub';
import type { ReviewableConcept } from '../domain/conceptReview';

export const ALL_REVIEWABLE_CONCEPTS: ReviewableConcept[] = [
  ...DECLENSION_UNITS.map((u) => ({
    conceptId: u.conceptId,
    kind: 'declension' as const,
    level: u.level,
    title: u.title,
    objective: u.objective,
    drills: u.drills,
  })),
  ...GRAMMAR_CARDS.map((c) => ({
    conceptId: c.conceptId,
    kind: 'grammar' as const,
    level: c.level,
    title: c.questionTitle.replace(/[«»]/g, '').trim(),
    objective: c.objective,
    drills: c.drills,
  })),
  ...PRODUCTION_UNITS.map((u) => ({
    conceptId: u.conceptId,
    kind: 'production' as const,
    level: u.level,
    title: u.title,
    objective: u.objective,
    drills: u.drills,
  })),
  ...DICTATION_UNITS.map((u) => ({
    conceptId: u.conceptId,
    kind: 'dictation' as const,
    level: u.level,
    title: u.title,
    objective: u.objective,
    drills: u.drills,
  })),
];
