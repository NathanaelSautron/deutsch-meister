import { toLocalDateIso } from '../storage/helpers';

/**
 * Logique d'évaluation honnête (v2) :
 * - Les réponses sont regroupées par notion et par JOUR local.
 * - Un jour compte comme une séance valide seulement à partir de 5 réponses.
 * - « Maîtrisé » exige >= 85 % lors des DEUX DERNIÈRES séances valides, espacées d'au moins 7 jours,
 *   et peut se perdre si une séance plus récente passe sous 85 %.
 */

export type MasteryStatus = 'non_vu' | 'vu' | 'en_cours' | 'maitrise';

export interface DailyMasteryBucket {
  date: string; // YYYY-MM-DD (heure locale)
  correct: number;
  total: number;
}

export interface LegacyMasteryRecord {
  conceptId: string;
  sessions?: Array<{ timestamp: number; scorePercent: number }>;
  dailySessions?: DailyMasteryBucket[];
  lastUpdated: number;
}

export interface ConceptMasteryRecord {
  conceptId: string;
  dailySessions: DailyMasteryBucket[];
  lastUpdated: number;
}

const MIN_ANSWERS_PER_SESSION = 5;
const MASTERY_THRESHOLD = 0.85;
const MIN_DAYS_APART = 7;

function daysBetweenIso(isoA: string, isoB: string): number {
  const [ya, ma, da] = isoA.split('-').map(Number);
  const [yb, mb, db] = isoB.split('-').map(Number);
  const utcA = Date.UTC(ya, ma - 1, da);
  const utcB = Date.UTC(yb, mb - 1, db);
  return Math.round(Math.abs(utcB - utcA) / (24 * 60 * 60 * 1000));
}

export function migrateLegacyMasteryRecord(
  legacy: LegacyMasteryRecord
): ConceptMasteryRecord {
  if (legacy.dailySessions && legacy.dailySessions.length > 0) {
    return {
      conceptId: legacy.conceptId,
      dailySessions: legacy.dailySessions,
      lastUpdated: legacy.lastUpdated,
    };
  }

  const byDay = new Map<string, DailyMasteryBucket>();
  for (const s of legacy.sessions ?? []) {
    const day = toLocalDateIso(new Date(s.timestamp));
    const bucket = byDay.get(day) ?? { date: day, correct: 0, total: 0 };
    bucket.total += 1;
    if (s.scorePercent >= 85) {
      bucket.correct += 1;
    }
    byDay.set(day, bucket);
  }

  return {
    conceptId: legacy.conceptId,
    dailySessions: Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date)),
    lastUpdated: legacy.lastUpdated,
  };
}

export function recordMasteryAttempt(
  existing: ConceptMasteryRecord | undefined,
  conceptId: string,
  isCorrect: boolean,
  dayIso = toLocalDateIso()
): ConceptMasteryRecord {
  const base: ConceptMasteryRecord = existing
    ? { ...existing, dailySessions: existing.dailySessions.map((d) => ({ ...d })) }
    : { conceptId, dailySessions: [], lastUpdated: Date.now() };

  const bucket = base.dailySessions.find((d) => d.date === dayIso);
  if (bucket) {
    bucket.total += 1;
    if (isCorrect) bucket.correct += 1;
  } else {
    base.dailySessions.push({
      date: dayIso,
      correct: isCorrect ? 1 : 0,
      total: 1,
    });
    base.dailySessions.sort((a, b) => a.date.localeCompare(b.date));
  }

  base.lastUpdated = Date.now();
  return base;
}

export function computeMasteryStatus(
  record: ConceptMasteryRecord | LegacyMasteryRecord | undefined
): MasteryStatus {
  if (!record) return 'non_vu';
  const normalized =
    'dailySessions' in record && Array.isArray(record.dailySessions)
      ? (record as ConceptMasteryRecord)
      : migrateLegacyMasteryRecord(record as LegacyMasteryRecord);

  if (normalized.dailySessions.length === 0) return 'non_vu';

  const validSessions = normalized.dailySessions
    .filter((d) => d.total >= MIN_ANSWERS_PER_SESSION)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (validSessions.length >= 2) {
    const lastTwo = validSessions.slice(-2);
    const bothPassing = lastTwo.every((s) => s.correct / s.total >= MASTERY_THRESHOLD);
    const spacedEnough = daysBetweenIso(lastTwo[0].date, lastTwo[1].date) >= MIN_DAYS_APART;
    if (bothPassing && spacedEnough) {
      return 'maitrise';
    }
  }

  if (validSessions.length >= 1) {
    return 'en_cours';
  }

  return 'vu';
}

export interface GoetheMockRecord {
  id: string;
  level: string;
  module: 'Lesen' | 'Hören' | 'Schreiben' | 'Sprechen';
  score: number;
  isHumanGraded: boolean;
  date: number;
}

export interface GoetheReadinessResult {
  ready: boolean;
  moduleSummary: Record<
    'Lesen' | 'Hören' | 'Schreiben' | 'Sprechen',
    {
      passingCount: number;
      latestScore: number | null;
      gapTo90: number | null;
      needsHumanGrading: boolean;
    }
  >;
}

export function evaluateGoetheReadiness(
  attempts: GoetheMockRecord[],
  targetLevel: string
): GoetheReadinessResult {
  const modules: Array<'Lesen' | 'Hören' | 'Schreiben' | 'Sprechen'> = [
    'Lesen',
    'Hören',
    'Schreiben',
    'Sprechen',
  ];

  const moduleSummary = {} as GoetheReadinessResult['moduleSummary'];
  let allReady = true;

  for (const mod of modules) {
    const modAttempts = attempts
      .filter((a) => a.level === targetLevel && a.module === mod)
      .sort((a, b) => b.date - a.date);

    const requiresHuman = mod === 'Schreiben' || mod === 'Sprechen';
    const validHighScores = modAttempts.filter(
      (a) => a.score >= 90 && (!requiresHuman || a.isHumanGraded)
    );
    const latest = modAttempts[0];

    moduleSummary[mod] = {
      passingCount: validHighScores.length,
      latestScore: latest ? latest.score : null,
      gapTo90: latest ? Math.max(0, 90 - latest.score) : null,
      needsHumanGrading: requiresHuman && modAttempts.some((a) => !a.isHumanGraded),
    };

    if (validHighScores.length < 3) {
      allReady = false;
    }
  }

  return { ready: allReady, moduleSummary };
}

export function detectAbsenceDays(lastActiveIso: string | null, now = new Date()): number {
  if (!lastActiveIso) return 0;
  return daysBetweenIso(lastActiveIso, toLocalDateIso(now));
}
