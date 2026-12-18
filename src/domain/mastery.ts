/**
 * Logique d'évaluation honnête :
 * - Une notion n'est « maîtrisée » qu'après >= 85 % lors de DEUX séances espacées d'au moins 7 jours.
 * - L'indicateur « Prêt pour l'examen » n'est actif qu'après >= 90/100 sur 3 examens blancs distincts
 *   par module (et signale une simple estimation si Schreiben/Sprechen n'est pas noté par un humain).
 */

export type MasteryStatus = 'non_vu' | 'vu' | 'en_cours' | 'maitrise';

export interface MasterySessionRecord {
  timestamp: number;
  scorePercent: number; // 0..100
}

export interface ConceptMasteryRecord {
  conceptId: string;
  sessions: MasterySessionRecord[];
  lastUpdated: number;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function computeMasteryStatus(record: ConceptMasteryRecord | undefined): MasteryStatus {
  if (!record || record.sessions.length === 0) return 'non_vu';

  const passing = record.sessions
    .filter((s) => s.scorePercent >= 85)
    .sort((a, b) => a.timestamp - b.timestamp);

  if (passing.length >= 2) {
    const earliest = passing[0].timestamp;
    const latest = passing[passing.length - 1].timestamp;
    if (latest - earliest >= SEVEN_DAYS_MS) {
      return 'maitrise';
    }
  }

  if (record.sessions.length >= 1) {
    const maxScore = Math.max(...record.sessions.map((s) => s.scorePercent));
    return maxScore >= 60 || record.sessions.length >= 2 ? 'en_cours' : 'vu';
  }

  return 'vu';
}

export interface GoetheMockRecord {
  id: string;
  level: string;
  module: 'Lesen' | 'Hören' | 'Schreiben' | 'Sprechen';
  score: number; // 0..100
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

export function detectAbsenceDays(lastActiveIso: string | null, now = Date.now()): number {
  if (!lastActiveIso) return 0;
  const last = new Date(lastActiveIso).getTime();
  if (Number.isNaN(last)) return 0;
  return Math.max(0, Math.floor((now - last) / (24 * 60 * 60 * 1000)));
}
