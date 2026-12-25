import Dexie, { type Table } from 'dexie';
import { createNewFsrsCard, reviewFsrsCard, type FsrsCard, type FsrsRating } from '../domain/fsrs';
import {
  migrateLegacyMasteryRecord,
  recordMasteryAttempt,
  type ConceptMasteryRecord,
  type GoetheMockRecord,
  type LegacyMasteryRecord,
} from '../domain/mastery';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import type { GenderBest } from '../domain/genderChallenge';
import type { ErrorCategory, Level } from '../domain/schemas';
import { cardDirections, isUserLexemeId, isUserWordRecord, userWordToLexeme, type UserWordRecord } from '../domain/userWords';
import { isErrorResolved, recordErrorSuccess, toLocalDateIso } from './helpers';

export interface UserProfileRecord {
  id: 'default';
  estimatedLevel: Level;
  placementDone: boolean;
  onboardingCompleted?: boolean;
  dailyMinutes: 10 | 20 | 45 | 60;
  daysPerWeek: number;
  capitalizationMode: CapitalizationMode;
  umlautMode?: UmlautMode;
  darkMode: boolean;
  uiLanguage: 'fr' | 'de';
  speechRate: number;
  autoPlayAudio: boolean;
  soundEffectsEnabled?: boolean;
  targetExamLevel: Level;
  targetExamDate: string;
  streakDays: number;
  jokersRemaining: number;
  lastActiveDate: string | null; // YYYY-MM-DD (heure locale)
  points: number;
  badges: string[];
  completedLessonIds?: string[];
  /** Mots déjà présentés à l'utilisateur : aucun mot n'est interrogé avant d'être présenté. */
  presentedLexemeIds?: string[];
  declensionHeatmap: Record<string, { attempts: number; errors: number }>;
  /** Meilleur score du défi genre, par niveau. */
  genderChallengeBests?: Partial<Record<Level, GenderBest>>;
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
  successDates?: string[];
}

export interface SpeakingRecordingRecord {
  id: string;
  date: number;
  promptId: string;
  promptTitle: string;
  durationSec: number;
  audioDataUrl: string;
}

export interface JournalEntryRecord {
  id: string;
  date: string;
  textDe: string;
  taskTitle?: string;
  wordCount: number;
}

export interface DailyActivityRecord {
  date: string;
  speakingSeconds: number;
  exercisesCompleted: number;
  reviewsCompleted: number;
  writingCompleted: boolean;
  sessionCompleted: boolean;
  newLexemeIdsToday?: string[];
  completedSteps?: {
    vocab?: boolean;
    grammar?: boolean;
    declension?: boolean;
    reading?: boolean;
    speaking?: boolean;
    writing?: boolean;
  };
}

export interface StoryChoiceRecord {
  episodeId: string;
  choiceId: string;
  date: number;
}

export interface ReadingSummaryRecord {
  readingId: string;
  textDe: string;
  updatedAt: number;
}

export interface LessonProgressRecord {
  lessonId: string;
  stepIndex: number; // 0..6 (7 étapes)
  itemIndex: number; // position exacte dans l'étape
  updatedAt: number;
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
  readingSummaries!: Table<ReadingSummaryRecord, string>;
  lessonProgress!: Table<LessonProgressRecord, string>;
  userWords!: Table<UserWordRecord, string>;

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

    this.version(2)
      .stores({
        profile: 'id',
        fsrsCards: 'id, lexemeId, due, state',
        mastery: 'conceptId',
        errors: 'id, date, category, resolved',
        recordings: 'id, date, promptId',
        journal: 'id, date',
        goetheAttempts: 'id, level, module, date',
        dailyLogs: 'date',
        storyChoices: 'episodeId',
        readingSummaries: 'readingId',
      })
      .upgrade(async (tx) => {
        const masteryTable = tx.table('mastery');
        const allMastery = (await masteryTable.toArray()) as LegacyMasteryRecord[];
        for (const rec of allMastery) {
          await masteryTable.put(migrateLegacyMasteryRecord(rec));
        }

        const errorsTable = tx.table('errors');
        const allErrors = (await errorsTable.toArray()) as ErrorLogRecord[];
        for (const err of allErrors) {
          if (!err.successDates) {
            await errorsTable.put({
              ...err,
              successDates: err.resolved ? ['legacy-1', 'legacy-2'] : [],
            });
          }
        }
      });

    this.version(3)
      .stores({
        profile: 'id',
        fsrsCards: 'id, lexemeId, due, state',
        mastery: 'conceptId',
        errors: 'id, date, category, resolved',
        recordings: 'id, date, promptId',
        journal: 'id, date',
        goetheAttempts: 'id, level, module, date',
        dailyLogs: 'date',
        storyChoices: 'episodeId',
        readingSummaries: 'readingId',
        lessonProgress: 'lessonId',
      })
      .upgrade(async (tx) => {
        // Marquer comme présentés les mots qui ont déjà été révisés en v1/v2
        const cardsTable = tx.table('fsrsCards');
        const profileTable = tx.table('profile');
        const existingProfile = (await profileTable.get('default')) as UserProfileRecord | undefined;
        if (existingProfile) {
          const seenCards = (await cardsTable.toArray()) as FsrsCard[];
          const alreadyReviewed = new Set(
            seenCards.filter((c) => c.reps > 0).map((c) => c.lexemeId)
          );
          const merged = Array.from(
            new Set([...(existingProfile.presentedLexemeIds ?? []), ...alreadyReviewed])
          );
          await profileTable.put({
            ...existingProfile,
            presentedLexemeIds: merged,
            soundEffectsEnabled: existingProfile.soundEffectsEnabled ?? true,
          });
        }
      });

    // v4 : mots ajoutés par l'apprenant. Table nouvelle : les autres restent inchangées.
    this.version(4).stores({ userWords: 'id, createdAt' });
  }
}

export const db = new DeutschMeisterDB();

export const DEFAULT_PROFILE: UserProfileRecord = {
  id: 'default',
  estimatedLevel: 'A1',
  placementDone: false,
  onboardingCompleted: false,
  dailyMinutes: 20,
  daysPerWeek: 6,
  capitalizationMode: 'strict',
  umlautMode: 'tolerant',
  darkMode: false,
  uiLanguage: 'fr',
  speechRate: 0.9,
  autoPlayAudio: true,
  soundEffectsEnabled: true,
  targetExamLevel: 'B1',
  targetExamDate: '2027-12-01',
  streakDays: 0,
  jokersRemaining: 2,
  lastActiveDate: null,
  points: 0,
  badges: [],
  completedLessonIds: [],
  presentedLexemeIds: [],
  declensionHeatmap: {},
};

export function todayIso(): string {
  return toLocalDateIso(new Date());
}

export async function getOrCreateProfile(): Promise<UserProfileRecord> {
  await ensureMemoryHydrated();
  const existing = await db.profile.get('default');
  if (existing) return { ...DEFAULT_PROFILE, ...existing };
  await db.profile.put(DEFAULT_PROFILE);
  return DEFAULT_PROFILE;
}

export async function patchProfile(
  patch: Partial<Omit<UserProfileRecord, 'id'>>
): Promise<UserProfileRecord> {
  const updated = await db.transaction('rw', db.profile, async () => {
    const current = await getOrCreateProfile();
    const next: UserProfileRecord = { ...current, ...patch, id: 'default' };
    await db.profile.put(next);
    return next;
  });
  void syncMemoryMirror();
  return updated;
}

const LOCAL_MIRROR_KEY = 'deutschmeister_memory_mirror_v1';
let mirrorHydrated = false;

export async function syncMemoryMirror(): Promise<void> {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const bundle = await exportAllProgress();
    // Exclure les enregistrements audio volumineux du miroir localStorage (gardés dans IndexedDB)
    const compact = { ...bundle, recordings: [] };
    window.localStorage.setItem(LOCAL_MIRROR_KEY, JSON.stringify(compact));
  } catch {
    // Ignore si quota localStorage saturé
  }
}

export async function ensureMemoryHydrated(): Promise<void> {
  if (mirrorHydrated || typeof window === 'undefined' || !window.localStorage) return;
  mirrorHydrated = true;
  try {
    const existingProfile = await db.profile.get('default');
    const existingCards = await db.fsrsCards.count();
    if (existingProfile || existingCards > 0) return;

    const raw = window.localStorage.getItem(LOCAL_MIRROR_KEY);
    if (!raw) return;
    const bundle = JSON.parse(raw) as ExportBundle;
    if (bundle?.profile) {
      await importAllProgress(bundle);
    }
  } catch {
    // Ignore si miroir indisponible
  }
}

const ALL_DIRECTIONS: FsrsCard['direction'][] = ['de_to_fr', 'cloze', 'audio_to_de', 'fr_to_de'];

/**
 * Inscrit immédiatement les mots découverts en leçon dans la mémoire de répétition espacée
 * (sans doublon), afin qu'ils apparaissent dans Réviser avec un vrai suivi FSRS.
 */
export async function seedCardsForLexemes(lexemeIds: string[]): Promise<void> {
  const now = Date.now();
  const ownWords = new Map(
    (await db.userWords.bulkGet(lexemeIds.filter(isUserLexemeId))).flatMap((w) => (w ? [[w.id, w] as const] : []))
  );
  const existing = await db.fsrsCards.toArray();
  const existingIds = new Set(existing.map((c) => c.id));
  const toInsert: FsrsCard[] = [];
  for (const lexId of lexemeIds) {
    const own = ownWords.get(lexId);
    if (isUserLexemeId(lexId) && !own) continue;
    for (const dir of own ? cardDirections(userWordToLexeme(own)) : ALL_DIRECTIONS) {
      const id = `${lexId}::${dir}`;
      if (!existingIds.has(id)) {
        toInsert.push(createNewFsrsCard(id, lexId, dir, now));
      }
    }
  }
  if (toInsert.length > 0) {
    await db.fsrsCards.bulkPut(toInsert);
    void syncMemoryMirror();
  }
}

export async function markLexemesPresented(lexemeIds: string[]): Promise<UserProfileRecord> {
  const result = await db.transaction('rw', db.profile, async () => {
    const current = await getOrCreateProfile();
    const merged = Array.from(new Set([...(current.presentedLexemeIds ?? []), ...lexemeIds]));
    const updated: UserProfileRecord = { ...current, presentedLexemeIds: merged };
    await db.profile.put(updated);
    return updated;
  });
  await seedCardsForLexemes(lexemeIds);
  void syncMemoryMirror();
  return result;
}

/**
 * Ajoute un mot cliqué ou cherché dans le dictionnaire directement dans la file
 * de révisions du jour (marqué présenté + carte prioritaire due immédiatement).
 */
export async function prioritizeLexemeForReview(lexemeId: string): Promise<void> {
  await markLexemesPresented([lexemeId]);
  const now = Date.now();
  const primaryId = `${lexemeId}::de_to_fr`;
  const existing = await db.fsrsCards.get(primaryId);
  if (existing) {
    await db.fsrsCards.put({
      ...existing,
      state: existing.state === 'new' ? 'learning' : existing.state,
      due: now,
    });
  } else {
    const card = createNewFsrsCard(primaryId, lexemeId, 'de_to_fr', now);
    await db.fsrsCards.put({ ...card, state: 'learning', due: now });
  }
  void syncMemoryMirror();
}

/** Ajoute ou modifie un mot de l'apprenant, avec ses cartes. La progression des cartes gardées ne change pas. */
export async function saveUserWord(word: UserWordRecord): Promise<void> {
  await db.transaction('rw', db.userWords, db.fsrsCards, async () => {
    await db.userWords.put(word);
    if (!word.clozeTarget) await db.fsrsCards.delete(`${word.id}::cloze`);
  });
  // L'apprenant connaît déjà le mot qu'il vient d'écrire : pas d'écran de découverte.
  await markLexemesPresented([word.id]);
}

/** Supprime un mot de l'apprenant et ses cartes, sans toucher au reste. */
export async function deleteUserWord(id: string): Promise<void> {
  if (!isUserLexemeId(id)) return;
  await db.transaction('rw', db.userWords, db.fsrsCards, async () => {
    await db.userWords.delete(id);
    await db.fsrsCards.where('lexemeId').equals(id).delete();
  });
  await syncMemoryMirror();
}

export async function saveLessonProgress(
  lessonId: string,
  stepIndex: number,
  itemIndex: number
): Promise<void> {
  await db.lessonProgress.put({
    lessonId,
    stepIndex,
    itemIndex,
    updatedAt: Date.now(),
  });
}

export async function getLessonProgress(lessonId: string): Promise<LessonProgressRecord | undefined> {
  return db.lessonProgress.get(lessonId);
}

export async function clearLessonProgress(lessonId: string): Promise<void> {
  await db.lessonProgress.delete(lessonId);
}

export async function getTodayLog(): Promise<DailyActivityRecord> {
  const date = todayIso();
  const existing = await db.dailyLogs.get(date);
  return (
    existing ?? {
      date,
      speakingSeconds: 0,
      exercisesCompleted: 0,
      reviewsCompleted: 0,
      writingCompleted: false,
      sessionCompleted: false,
      newLexemeIdsToday: [],
      completedSteps: {},
    }
  );
}

export async function markNewLexemeSeenToday(lexemeId: string): Promise<string[]> {
  const date = todayIso();
  const current = await getTodayLog();
  const set = new Set(current.newLexemeIdsToday ?? []);
  set.add(lexemeId);
  const nextList = Array.from(set);
  await db.dailyLogs.put({
    ...current,
    date,
    newLexemeIdsToday: nextList,
  });
  return nextList;
}

export async function recordDailyActivity(partial: {
  speakingSeconds?: number;
  exercisesCompleted?: number;
  reviewsCompleted?: number;
  writingCompleted?: boolean;
  sessionCompleted?: boolean;
  pointsEarned?: number;
  completedStep?: keyof NonNullable<DailyActivityRecord['completedSteps']>;
}): Promise<UserProfileRecord> {
  const date = todayIso();
  const current = await getTodayLog();

  const nextSteps = { ...(current.completedSteps ?? {}) };
  if (partial.completedStep) {
    nextSteps[partial.completedStep] = true;
  }
  if ((partial.reviewsCompleted ?? 0) > 0) nextSteps.vocab = true;
  if ((partial.speakingSeconds ?? 0) > 0) nextSteps.speaking = true;
  if (partial.writingCompleted) nextSteps.writing = true;

  await db.dailyLogs.put({
    ...current,
    date,
    speakingSeconds: current.speakingSeconds + (partial.speakingSeconds ?? 0),
    exercisesCompleted: current.exercisesCompleted + (partial.exercisesCompleted ?? 0),
    reviewsCompleted: current.reviewsCompleted + (partial.reviewsCompleted ?? 0),
    writingCompleted: current.writingCompleted || Boolean(partial.writingCompleted),
    sessionCompleted: current.sessionCompleted || Boolean(partial.sessionCompleted),
    completedSteps: nextSteps,
  });

  return db.transaction('rw', db.profile, async () => {
    const profile = await getOrCreateProfile();
    let streakDays = profile.streakDays;
    let jokersRemaining = profile.jokersRemaining;

    if (profile.lastActiveDate !== date) {
      if (profile.lastActiveDate) {
        const [y1, m1, d1] = profile.lastActiveDate.split('-').map(Number);
        const [y2, m2, d2] = date.split('-').map(Number);
        const diff = Math.round(
          (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / (24 * 60 * 60 * 1000)
        );
        if (diff === 1) {
          streakDays += 1;
        } else if (diff === 2 && jokersRemaining > 0) {
          streakDays += 1;
          jokersRemaining -= 1;
        } else {
          streakDays = 1;
        }
      } else {
        streakDays = 1;
      }
    }

    const updated: UserProfileRecord = {
      ...profile,
      streakDays,
      jokersRemaining,
      lastActiveDate: date,
      points: profile.points + (partial.pointsEarned ?? 0),
    };
    await db.profile.put(updated);
    void syncMemoryMirror();
    return updated;
  });
}

/** Enregistre la révision d'une carte : prochaine échéance, mot du jour, activité et copie de secours. */
export async function commitCardReview(card: FsrsCard, rating: FsrsRating): Promise<FsrsCard> {
  const updated = reviewFsrsCard(card, rating);
  await db.fsrsCards.put(updated);
  if (card.state === 'new') await markNewLexemeSeenToday(card.lexemeId);
  await recordDailyActivity({
    reviewsCompleted: 1,
    pointsEarned: rating >= 3 ? 5 : 2,
    completedStep: 'vocab',
  });
  await syncMemoryMirror();
  return updated;
}

export async function logUserError(
  entry: Omit<ErrorLogRecord, 'id' | 'date' | 'resolved' | 'successDates'>
) {
  await db.errors.put({
    ...entry,
    id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: Date.now(),
    resolved: false,
    successDates: [],
  });
}

export async function recordErrorRetrySuccess(errorId: string): Promise<ErrorLogRecord | undefined> {
  const err = await db.errors.get(errorId);
  if (!err) return undefined;
  const nextDates = recordErrorSuccess(err.successDates, todayIso());
  const updated: ErrorLogRecord = {
    ...err,
    successDates: nextDates,
    resolved: isErrorResolved(nextDates),
  };
  await db.errors.put(updated);
  return updated;
}

export async function recordConceptScore(conceptId: string, isCorrectOrScore: boolean | number) {
  const isCorrect =
    typeof isCorrectOrScore === 'boolean' ? isCorrectOrScore : isCorrectOrScore >= 85;
  const existing = await db.mastery.get(conceptId);
  const updated = recordMasteryAttempt(existing, conceptId, isCorrect, todayIso());
  await db.mastery.put(updated);
}

export interface ExportBundle {
  schemaVersion: 1 | 2 | 3 | 4;
  exportedAt: string;
  profile: UserProfileRecord;
  fsrsCards: FsrsCard[];
  mastery: Array<ConceptMasteryRecord | LegacyMasteryRecord>;
  errors: ErrorLogRecord[];
  recordings: SpeakingRecordingRecord[];
  journal: JournalEntryRecord[];
  goetheAttempts: GoetheMockRecord[];
  dailyLogs: DailyActivityRecord[];
  storyChoices: StoryChoiceRecord[];
  readingSummaries?: ReadingSummaryRecord[];
  lessonProgress?: LessonProgressRecord[];
  userWords?: UserWordRecord[];
}

export async function exportAllProgress(): Promise<ExportBundle> {
  return {
    schemaVersion: 4,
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
    readingSummaries: await db.readingSummaries.toArray(),
    lessonProgress: await db.lessonProgress.toArray(),
    userWords: await db.userWords.toArray(),
  };
}

export async function importAllProgress(bundle: ExportBundle): Promise<void> {
  if (
    !bundle ||
    ![1, 2, 3, 4].includes(bundle.schemaVersion) ||
    !bundle.profile
  ) {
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
      db.readingSummaries,
      db.lessonProgress,
      db.userWords,
    ],
    async () => {
      await db.profile.put({ ...DEFAULT_PROFILE, ...bundle.profile, id: 'default' });
      if (bundle.fsrsCards?.length) await db.fsrsCards.bulkPut(bundle.fsrsCards);
      if (bundle.mastery?.length) {
        const migrated = bundle.mastery.map((m) => migrateLegacyMasteryRecord(m));
        await db.mastery.bulkPut(migrated);
      }
      if (bundle.errors?.length) {
        const normalizedErrors = bundle.errors.map((e) => ({
          ...e,
          successDates: e.successDates ?? (e.resolved ? ['legacy-1', 'legacy-2'] : []),
        }));
        await db.errors.bulkPut(normalizedErrors);
      }
      if (bundle.recordings?.length) await db.recordings.bulkPut(bundle.recordings);
      if (bundle.journal?.length) await db.journal.bulkPut(bundle.journal);
      if (bundle.goetheAttempts?.length) await db.goetheAttempts.bulkPut(bundle.goetheAttempts);
      if (bundle.dailyLogs?.length) await db.dailyLogs.bulkPut(bundle.dailyLogs);
      if (bundle.storyChoices?.length) await db.storyChoices.bulkPut(bundle.storyChoices);
      if (bundle.readingSummaries?.length) {
        await db.readingSummaries.bulkPut(bundle.readingSummaries);
      }
      if (bundle.lessonProgress?.length) {
        await db.lessonProgress.bulkPut(bundle.lessonProgress);
      }
      const words = Array.isArray(bundle.userWords) ? bundle.userWords.filter(isUserWordRecord) : [];
      if (words.length) await db.userWords.bulkPut(words);
    }
  );
}
