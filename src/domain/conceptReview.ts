import type { DrillItem } from '../components/DrillRunner';
import type { Level } from './schemas';
import { computeMasteryStatus, type ConceptMasteryRecord, type MasteryStatus } from './mastery';
import { toLocalDateIso } from '../storage/helpers';

export type ConceptKind = 'grammar' | 'declension' | 'production' | 'dictation' | 'vocabulary';

/** Étape du jour validée par chaque type de notion. */
export const STEP_BY_KIND = {
  declension: 'declension',
  grammar: 'grammar',
  production: 'writing',
  dictation: 'writing',
  vocabulary: 'vocab',
} as const;

export interface ReviewableConcept {
  conceptId: string;
  kind: ConceptKind;
  level: Level;
  title: string;
  objective: string;
  drills: DrillItem[];
}

export type DueConceptReason =
  | 'confirm_7d' // 1re séance >= 85 % réussie il y a >= 7 jours : confirmation pour passer « Maîtrisé »
  | 'reinforce' // Dernière séance < 85 % ou < 5 réponses : reprise rapide dès le lendemain
  | 'maintenance'; // Maîtrisé il y a >= 21 jours : rappel d'entretien

export interface ScheduledConceptReview {
  concept: ReviewableConcept;
  status: MasteryStatus;
  due: boolean;
  reason?: DueConceptReason;
  reasonLabel: string;
  daysSinceLast: number;
  daysUntilDue: number;
  lastScorePct: number | null;
  priority: number;
}

function daysBetweenIso(isoA: string, isoB: string): number {
  const [ya, ma, da] = isoA.split('-').map(Number);
  const [yb, mb, db] = isoB.split('-').map(Number);
  const utcA = Date.UTC(ya, ma - 1, da);
  const utcB = Date.UTC(yb, mb - 1, db);
  return Math.max(0, Math.round((utcB - utcA) / (24 * 60 * 60 * 1000)));
}

/**
 * Planifie les révisions espacées des notions de grammaire et de déclinaison
 * à partir de l'historique honnête (db.mastery) :
 * - Fragile (< 85 % ou < 5 réponses) : à revoir dès J+1
 * - En cours (>= 85 % sur la dernière séance valide) : confirmation à J+7 (pour débloquer « Maîtrisé »)
 * - Maîtrisé : entretien léger à J+21
 */
export function evaluateConceptSchedule(
  concepts: ReviewableConcept[],
  masteryMap: Record<string, ConceptMasteryRecord | undefined>,
  todayIso = toLocalDateIso()
): {
  dueNow: ScheduledConceptReview[];
  upcoming: ScheduledConceptReview[];
  notStarted: ReviewableConcept[];
} {
  const dueNow: ScheduledConceptReview[] = [];
  const upcoming: ScheduledConceptReview[] = [];
  const notStarted: ReviewableConcept[] = [];

  for (const concept of concepts) {
    const rec = masteryMap[concept.conceptId];
    const status = computeMasteryStatus(rec);
    if (!rec || status === 'non_vu' || rec.dailySessions.length === 0) {
      notStarted.push(concept);
      continue;
    }

    const sortedSessions = [...rec.dailySessions].sort((a, b) => a.date.localeCompare(b.date));
    const last = sortedSessions[sortedSessions.length - 1];
    const daysSinceLast = daysBetweenIso(last.date, todayIso);
    const lastAccuracy = last.total > 0 ? last.correct / last.total : 0;
    const lastScorePct = Math.round(lastAccuracy * 100);

    let intervalDays: number;
    let reason: DueConceptReason;
    let priority: number;

    if (status === 'maitrise') {
      intervalDays = 21;
      reason = 'maintenance';
      priority = 3;
    } else if (status === 'en_cours' && last.total >= 5 && lastAccuracy >= 0.85) {
      intervalDays = 7;
      reason = 'confirm_7d';
      priority = 1;
    } else {
      intervalDays = 1;
      reason = 'reinforce';
      priority = 2;
    }

    const due = daysSinceLast >= intervalDays;
    const daysUntilDue = Math.max(0, intervalDays - daysSinceLast);

    let reasonLabel: string;
    if (due) {
      if (reason === 'confirm_7d') {
        reasonLabel = 'Confirmation à 7 jours (pour valider la maîtrise)';
      } else if (reason === 'reinforce') {
        reasonLabel =
          last.total < 5
            ? 'Série incomplète — à consolider'
            : `À consolider (${lastScorePct} % la dernière fois)`;
      } else {
        reasonLabel = `Rappel d’entretien (${daysSinceLast} j)`;
      }
    } else if (reason === 'confirm_7d') {
      reasonLabel = `Confirmation prévue dans ${daysUntilDue} j`;
    } else if (reason === 'maintenance') {
      reasonLabel = `Entretien prévu dans ${daysUntilDue} j`;
    } else {
      reasonLabel = 'À revoir demain';
    }

    const entry: ScheduledConceptReview = {
      concept,
      status,
      due,
      reason,
      reasonLabel,
      daysSinceLast,
      daysUntilDue,
      lastScorePct,
      priority,
    };

    if (due) {
      dueNow.push(entry);
    } else {
      upcoming.push(entry);
    }
  }

  dueNow.sort((a, b) => a.priority - b.priority || b.daysSinceLast - a.daysSinceLast);
  upcoming.sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  return { dueNow, upcoming, notStarted };
}

function shuffled<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Construit une mini-séance d'exercices (5 questions par défaut) à partir des notions dues.
 * Si la notion prioritaire attend sa confirmation à 7 jours, on lui consacre 5 questions
 * afin que la séance compte comme une vraie validation de maîtrise (>= 5 réponses).
 */
export function buildDueConceptDrillBatch(
  dueNow: ScheduledConceptReview[],
  fallbackConcepts: ReviewableConcept[] = [],
  targetSize = 5
): {
  title: string;
  objective: string;
  items: DrillItem[];
  primaryKind: ConceptKind;
} {
  if (dueNow.length > 0) {
    const top = dueNow[0];
    // Confirmation à 7 jours ou renforcement sur une notion prioritaire : 5 questions dédiées
    if (top.reason === 'confirm_7d' || dueNow.length === 1) {
      const items = shuffled(top.concept.drills).slice(0, Math.max(5, Math.min(targetSize, top.concept.drills.length)));
      return {
        title: `Révision : ${top.concept.title}`,
        objective: top.reasonLabel,
        items,
        primaryKind: top.concept.kind,
      };
    }

    // Plusieurs notions à consolider : panachage ciblé (3-6 questions)
    const selected: DrillItem[] = [];
    const perConcept = Math.max(2, Math.ceil(targetSize / Math.min(3, dueNow.length)));
    for (const entry of dueNow.slice(0, 3)) {
      selected.push(...shuffled(entry.concept.drills).slice(0, perConcept));
    }
    return {
      title: `Révision espacée (${Math.min(3, dueNow.length)} notions)`,
      objective: 'Consolider les notions à revoir aujourd’hui.',
      items: shuffled(selected).slice(0, Math.max(targetSize, 5)),
      primaryKind: top.concept.kind,
    };
  }

  // Repli : entraînement en avance sur les notions déjà abordées
  const pool = fallbackConcepts.filter((c) => c.drills.length > 0);
  const perConcept = Math.max(2, Math.ceil(targetSize / Math.max(1, pool.length)));
  const selected = shuffled(pool.flatMap((c) => shuffled(c.drills).slice(0, perConcept))).slice(
    0,
    targetSize
  );
  return {
    title: 'Entraînement express : notions en cours',
    objective: 'Entretenir tes réflexes de grammaire et de déclinaison.',
    items: selected,
    primaryKind: pool[0]?.kind ?? 'declension',
  };
}
