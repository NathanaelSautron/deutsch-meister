import type { DrillItem } from '../components/DrillRunner';
import type { DictationUnit } from '../content/dictation-units';
import type { ReviewableConcept, ScheduledConceptReview } from './conceptReview';
import type { FsrsCard } from './fsrs';
import type { Level } from './schemas';
import type { ShadowLine } from './shadowing';
import { shuffled } from './shuffle';

/** Durées moyennes par question, en secondes, pour composer une séance d'environ 5 minutes. */
const SECONDS = { card: 25, question: 15, dictation: 25, line: 25 } as const;
const BUDGET = 300;
const QUESTIONS = 5;

export type ExpressStep =
  | { kind: 'cards'; cards: FsrsCard[] }
  /** `counts` : faux pour un entraînement en avance, qui ne doit pas déplacer les révisions prévues. */
  | { kind: 'concept'; title: string; objective: string; items: DrillItem[]; conceptKind: ReviewableConcept['kind']; counts: boolean }
  | { kind: 'dictation'; title: string; items: DrillItem[] }
  | { kind: 'speak'; lines: ShadowLine[] };

export interface ExpressInput {
  cards: FsrsCard[];
  dueNow: ScheduledConceptReview[];
  upcoming: ScheduledConceptReview[];
  dictationUnits: DictationUnit[];
  /** Phrases à dire, de la plus utile à la moins utile. */
  lines: ShadowLine[];
  hasVoice: boolean;
  now: number;
}

/** Cartes déjà commencées et dues, les plus en retard d'abord, une seule par mot. */
export function dueCards(cards: FsrsCard[], now: number, hasVoice: boolean): FsrsCard[] {
  const seen = new Set<string>();
  return cards
    .filter((c) => c.state !== 'new' && c.due <= now && (hasVoice || c.direction !== 'audio_to_de'))
    .sort((a, b) => a.due - b.due)
    .filter((c) => !seen.has(c.lexemeId) && Boolean(seen.add(c.lexemeId)));
}

/** Séries de dictée abordables : en A1, elles s'ouvrent au fil des leçons terminées. */
export function openDictationUnits(units: DictationUnit[], level: Level, lessonsDoneInLevel: number): DictationUnit[] {
  const target: Level = level === 'C2' ? 'C1' : level;
  const list = units.filter((u) => u.level === target);
  return level === 'A1' ? list.slice(0, 1 + Math.floor(lessonsDoneInLevel / 3)) : list;
}

/**
 * Compose la séance : ce qui est dû d'abord (cartes, puis une seule notion, assez longue pour
 * valider une séance), ensuite l'oreille et la voix. Le temps libre rallonge l'oral.
 */
export function buildExpressPlan(input: ExpressInput, random: () => number = Math.random): ExpressStep[] {
  const { cards, dueNow, upcoming, dictationUnits, lines, hasVoice, now } = input;
  // Sans voix, une dictée due est impossible : on prend la notion suivante.
  const usable = (list: ScheduledConceptReview[]) => list.filter((e) => hasVoice || e.concept.kind !== 'dictation');
  const due = usable(dueNow)[0];
  const ahead = due ? undefined : usable(upcoming)[0];
  const picked = due ?? ahead;

  const steps: ExpressStep[] = [];
  let left = BUDGET;

  let concept: ExpressStep | undefined;
  if (picked) {
    const items = shuffled(picked.concept.drills, random).slice(0, QUESTIONS);
    concept = {
      kind: 'concept',
      title: picked.concept.title,
      objective: due ? due.reasonLabel : 'Entraînement en avance : tes révisions prévues ne changent pas.',
      items,
      conceptKind: picked.concept.kind,
      counts: Boolean(due),
    };
    left -= items.reduce((acc, i) => acc + (i.production ? SECONDS.dictation : SECONDS.question), 0);
  }

  const unit = hasVoice ? shuffled(dictationUnits.filter((u) => u.conceptId !== picked?.concept.conceptId), random)[0] : undefined;
  let dictationCount = unit ? 2 : 0;
  let lineCount = hasVoice ? Math.min(2, lines.length) : 0;
  left -= dictationCount * SECONDS.dictation + lineCount * SECONDS.line;

  const chosenCards = dueCards(cards, now, hasVoice).slice(0, Math.max(2, Math.floor(left / SECONDS.card)));
  left -= chosenCards.length * SECONDS.card;

  // Peu de cartes dues : le temps libre va à l'oral.
  while (left >= SECONDS.line && hasVoice) {
    if (lineCount < Math.min(4, lines.length) && lineCount <= dictationCount) lineCount += 1;
    else if (unit && dictationCount < Math.min(4, unit.drills.length)) dictationCount += 1;
    else if (lineCount < Math.min(4, lines.length)) lineCount += 1;
    else break;
    left -= SECONDS.line;
  }

  if (chosenCards.length) steps.push({ kind: 'cards', cards: chosenCards });
  if (concept) steps.push(concept);
  if (unit && dictationCount) {
    steps.push({ kind: 'dictation', title: unit.title, items: shuffled(unit.drills, random).slice(0, dictationCount) });
  }
  if (lineCount) steps.push({ kind: 'speak', lines: lines.slice(0, lineCount) });
  return steps;
}

export function stepSeconds(step: ExpressStep): number {
  if (step.kind === 'cards') return step.cards.length * SECONDS.card;
  if (step.kind === 'dictation') return step.items.length * SECONDS.dictation;
  if (step.kind === 'speak') return step.lines.length * SECONDS.line;
  return step.items.reduce((acc, i) => acc + (i.production ? SECONDS.dictation : SECONDS.question), 0);
}

/** Durée annoncée, arrondie à la minute (au moins 1). */
export function planMinutes(steps: ExpressStep[]): number {
  return Math.max(1, Math.round(steps.reduce((acc, s) => acc + stepSeconds(s), 0) / 60));
}
