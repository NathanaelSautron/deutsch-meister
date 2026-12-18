import Dexie, { type Table } from 'dexie';
import type { FsrsCard } from '../domain/fsrs';
import type { ConceptMasteryRecord, GoetheMockRecord } from '../domain/mastery';
import type { CapitalizationMode } from '../domain/answerChecker';
import type { ErrorCategory, Level } from '../domain/schemas';

export interface UserProfileRecord {
  id: 'default';
  estimatedLevel: Level;
  placementDone: boolean;
  dailyMinutes: 10 | 20 | 45 | 60;
  daysPerWeek: number;
  capitalizationMode: CapitalizationMode;
  darkMode: boolean;
  uiLanguage: 'fr' | 'de';
  speechRate: number;
  targetExamLevel: Level;
  targetExamDate: string; // YYYY-MM-DD ou ''
  streakDays: number;
  jokersRemaining: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  points: number;
  badges: string[];
  declensionHeatmap: Record<string, { attempts: number; errors: number }>;
}

export interface ErrorLogRecord {
  id: string;
  date: number;
  category: ErrorCategory;
  prompt: string;
  expected: string;
  actual: string;
  explanation: string;
  resolved: boolean;
}

export interface SpeakingRecordingRecord {
  id: string;
  date: number;
  promptId: string;
  promptTitle: string;
  durationSec: number;
  audioDataUrl: string; // base64 pour export/import portable
}

export interface JournalEntryRecord {
  id: string;
  date: string; // YYYY-MM-DD
  textDe: string;
  taskTitle?: string;
  wordCount: number;
}

export interface DailyActivityRecord {
  date: string; // YYYY-MM-DD
  speakingSeconds: number;
  exercisesCompleted: number;
  reviewsCompleted: number;
  writingCompleted: boolean;
  sessionCompleted: boolean;
}

export interface StoryChoiceRecord {
  episodeId: string;
  choiceId: string;
  date: number;
}

export class DeutschMeisterDB extends Dexie {
  profile!: Table<UserProfileRecord, string>;
  fsrsCards!: Table<FsrsCard, string>;
  mastery!: Table<ConceptMasteryRecord, string>;
  errors!: Table<ErrorLogRecord, string>;
  recordings!: Table<SpeakingRecordingRecord, string>;
  journal!: Table<JournalEntryRecord, string>;
  goetheAttempts!: Table<GoetheMockRecord, string>;
  dailyLogs!: Table<DailyActivityRecord, string>;
  storyChoices!: Table<StoryChoiceRecord, string>;

  constructor() {
    super('DeutschMeisterDB');
    this.version(1).stores({
      profile: 'id',
      fsrsCards: 'id, lexemeId, due, state',
      mastery: 'conceptId',
      errors: 'id, date, category, resolved',
      recordings: 'id, date, promptId',
      journal: 'id, date',
      goetheAttempts: 'id, level, module, date',
      dailyLogs: 'date',
      storyChoices: 'episodeId',
    });
  }
}

export const db = new DeutschMeisterDB();

export const DEFAULT_PROFILE: UserProfileRecord = {
  id: 'default',
  estimatedLevel: 'A1',
  placementDone: false,
  dailyMinutes: 45,
  daysPerWeek: 6,
  capitalizationMode: 'strict',
  darkMode: false,
  uiLanguage: 'fr',
  speechRate: 0.9,
  targetExamLevel: 'B1',
  targetExamDate: '2027-12-01',
  streakDays: 0,
  jokersRemaining: 2,
  lastActiveDate: null,
  points: 0,
  badges: [],
  declensionHeatmap: {},
};

export async function getOrCreateProfile(): Promise<UserProfileRecord> {
  const existing = await db.profile.get('default');
  if (existing) return existing;
  await db.profile.put(DEFAULT_PROFILE);
  return DEFAULT_PROFILE;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function recordDailyActivity(partial: {
  speakingSeconds?: number;
  exercisesCompleted?: number;
  reviewsCompleted?: number;
  writingCompleted?: boolean;
  sessionCompleted?: boolean;
  pointsEarned?: number;
}): Promise<void> {
  const date = todayIso();
  const current = (await db.dailyLogs.get(date)) ?? {
    date,
    speakingSeconds: 0,
    exercisesCompleted: 0,
    reviewsCompleted: 0,
    writingCompleted: false,
    sessionCompleted: false,
  };

  await db.dailyLogs.put({
    date,
    speakingSeconds: current.speakingSeconds + (partial.speakingSeconds ?? 0),
    exercisesCompleted: current.exercisesCompleted + (partial.exercisesCompleted ?? 0),
    reviewsCompleted: current.reviewsCompleted + (partial.reviewsCompleted ?? 0),
    writingCompleted: current.writingCompleted || Boolean(partial.writingCompleted),
    sessionCompleted: current.sessionCompleted || Boolean(partial.sessionCompleted),
  });

  const profile = await getOrCreateProfile();
  let streakDays = profile.streakDays;
  if (profile.lastActiveDate !== date) {
    if (profile.lastActiveDate) {
      const diff = Math.floor(
        (new Date(date).getTime() - new Date(profile.lastActiveDate).getTime()) /
          (24 * 60 * 60 * 1000)
      );
      if (diff === 1) {
        streakDays += 1;
      } else if (diff === 2 && profile.jokersRemaining > 0) {
        streakDays += 1;
        profile.jokersRemaining -= 1;
      } else {
        streakDays = 1;
      }
    } else {
      streakDays = 1;
    }
  }

  await db.profile.put({
    ...profile,
    streakDays,
    lastActiveDate: date,
    points: profile.points + (partial.pointsEarned ?? 0),
  });
}

export async function logUserError(entry: Omit<ErrorLogRecord, 'id' | 'date' | 'resolved'>) {
  await db.errors.put({
    ...entry,
    id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: Date.now(),
    resolved: false,
  });
}

export async function recordConceptScore(conceptId: string, scorePercent: number) {
  const existing = (await db.mastery.get(conceptId)) ?? {
    conceptId,
    sessions: [],
    lastUpdated: Date.now(),
  };
  existing.sessions.push({ timestamp: Date.now(), scorePercent });
  existing.lastUpdated = Date.now();
  await db.mastery.put(existing);
}

export interface ExportBundle {
  schemaVersion: 1;
  exportedAt: string;
  profile: UserProfileRecord;
  fsrsCards: FsrsCard[];
  mastery: ConceptMasteryRecord[];
  errors: ErrorLogRecord[];
  recordings: SpeakingRecordingRecord[];
  journal: JournalEntryRecord[];
  goetheAttempts: GoetheMockRecord[];
  dailyLogs: DailyActivityRecord[];
  storyChoices: StoryChoiceRecord[];
}

export async function exportAllProgress(): Promise<ExportBundle> {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    profile: await getOrCreateProfile(),
    fsrsCards: await db.fsrsCards.toArray(),
    mastery: await db.mastery.toArray(),
    errors: await db.errors.toArray(),
    recordings: await db.recordings.toArray(),
    journal: await db.journal.toArray(),
    goetheAttempts: await db.goetheAttempts.toArray(),
    dailyLogs: await db.dailyLogs.toArray(),
    storyChoices: await db.storyChoices.toArray(),
  };
}

export async function importAllProgress(bundle: ExportBundle): Promise<void> {
  if (!bundle || bundle.schemaVersion !== 1 || !bundle.profile) {
    throw new Error('Fichier de sauvegarde invalide ou version non reconnue.');
  }
  await db.transaction(
    'rw',
    [
      db.profile,
      db.fsrsCards,
      db.mastery,
      db.errors,
      db.recordings,
      db.journal,
      db.goetheAttempts,
      db.dailyLogs,
      db.storyChoices,
    ],
    async () => {
      await db.profile.put({ ...DEFAULT_PROFILE, ...bundle.profile, id: 'default' });
      if (bundle.fsrsCards?.length) await db.fsrsCards.bulkPut(bundle.fsrsCards);
      if (bundle.mastery?.length) await db.mastery.bulkPut(bundle.mastery);
      if (bundle.errors?.length) await db.errors.bulkPut(bundle.errors);
      if (bundle.recordings?.length) await db.recordings.bulkPut(bundle.recordings);
      if (bundle.journal?.length) await db.journal.bulkPut(bundle.journal);
      if (bundle.goetheAttempts?.length) await db.goetheAttempts.bulkPut(bundle.goetheAttempts);
      if (bundle.dailyLogs?.length) await db.dailyLogs.bulkPut(bundle.dailyLogs);
      if (bundle.storyChoices?.length) await db.storyChoices.bulkPut(bundle.storyChoices);
    }
  );
}
