import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  CheckCircle2,
  Clock,
  HeartHandshake,
  ArrowLeft,
  Sparkles,
  BookOpen,
  Mic,
  Languages,
  RotateCw,
  Layers,
  GraduationCap,
  Zap,
} from 'lucide-react';
import {
  ALL_LESSONS,
  LEVEL_CATALOG,
  findLessonById,
  getLessonLexemes,
  getLessonsForLevel,
  type LessonData,
} from '../content/lessons';
import { ALL_REVIEWABLE_CONCEPTS } from '../content/reviewableConcepts';
import type { Level } from '../domain/schemas';
import { detectAbsenceDays, type ConceptMasteryRecord } from '../domain/mastery';
import { evaluateConceptSchedule } from '../domain/conceptReview';
import {
  db,
  recordDailyActivity,
  todayIso,
  type LessonProgressRecord,
  type UserProfileRecord,
} from '../storage/db';
import { ExpressSession } from './ExpressSession';
import { LessonPlayer } from './LessonPlayer';

interface LearnHomeProps {
  profile: UserProfileRecord;
  autoLaunchLessonId?: string | null;
  onAutoLaunchConsumed?: () => void;
  onUpdateProfile: (patch: Partial<UserProfileRecord>) => Promise<void>;
  onGoToReview: (subTab?: 'cards' | 'concepts' | 'errors' | 'speaking') => void;
  onGoToDeclensions?: () => void;
}

const ALL_LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const LearnHome: React.FC<LearnHomeProps> = ({
  profile,
  autoLaunchLessonId,
  onAutoLaunchConsumed,
  onUpdateProfile,
  onGoToReview,
  onGoToDeclensions,
}) => {
  const completedIds = profile.completedLessonIds ?? [];
  const [selectedLevel, setSelectedLevel] = useState<Level>(profile.estimatedLevel || 'A1');
  const [previewLesson, setPreviewLesson] = useState<LessonData | null>(null);
  const [activeLesson, setActiveLesson] = useState<LessonData | null>(null);
  const [inProgressMap, setInProgressMap] = useState<Record<string, LessonProgressRecord>>({});
  const [dueCardsCount, setDueCardsCount] = useState(0);
  const [hasStartedCards, setHasStartedCards] = useState(false);
  const [express, setExpress] = useState(false);
  const [masteryMap, setMasteryMap] = useState<Record<string, ConceptMasteryRecord>>({});
  const [lightMode, setLightMode] = useState(false);

  const loadProgress = async () => {
    const now = Date.now();
    const [list, cards, masteryList] = await Promise.all([
      db.lessonProgress.toArray(),
      db.fsrsCards.toArray(),
      db.mastery.toArray(),
    ]);
    setInProgressMap(Object.fromEntries(list.map((p) => [p.lessonId, p])));
    setDueCardsCount(cards.filter((c) => c.state !== 'new' && c.due <= now).length);
    setHasStartedCards(cards.some((c) => c.state !== 'new'));
    setMasteryMap(
      Object.fromEntries(masteryList.map((m) => [m.conceptId, m as ConceptMasteryRecord]))
    );
  };

  useEffect(() => {
    void loadProgress();
  }, [activeLesson, express]);

  const conceptSchedule = useMemo(
    () => evaluateConceptSchedule(ALL_REVIEWABLE_CONCEPTS, masteryMap, todayIso()),
    [masteryMap]
  );

  useEffect(() => {
    if (autoLaunchLessonId) {
      const target = findLessonById(autoLaunchLessonId);
      if (target) {
        setActiveLesson(target);
      }
      onAutoLaunchConsumed?.();
    }
  }, [autoLaunchLessonId, onAutoLaunchConsumed]);

  const currentLevelSection =
    LEVEL_CATALOG.find((s) => s.level === selectedLevel) ?? LEVEL_CATALOG[0];
  const levelLessons = getLessonsForLevel(selectedLevel);
  const nextLevelLesson =
    levelLessons.find((l) => !completedIds.includes(l.id)) ?? levelLessons[0];

  const absenceDays = detectAbsenceDays(profile.lastActiveDate);
  const effectiveDuration = lightMode ? 10 : profile.dailyMinutes;

  const suggestedLessonsToday =
    effectiveDuration <= 10 ? 1 : effectiveDuration <= 20 ? 1 : effectiveDuration <= 45 ? 2 : 3;
  const suggestedReviewsToday =
    effectiveDuration <= 10 ? 5 : effectiveDuration <= 20 ? 10 : effectiveDuration <= 45 ? 15 : 20;

  const handleCompleteLesson = async (lessonId: string, nextLessonId?: string) => {
    const nextCompleted = Array.from(new Set([...completedIds, lessonId]));
    await onUpdateProfile({ completedLessonIds: nextCompleted });
    await recordDailyActivity({ sessionCompleted: true, pointsEarned: 20 });
    await loadProgress();
    if (nextLessonId) {
      const next = findLessonById(nextLessonId);
      setActiveLesson(null);
      setPreviewLesson(next ?? null);
    } else {
      setActiveLesson(null);
      setPreviewLesson(null);
    }
  };

  if (activeLesson) {
    return (
      <LessonPlayer
        lesson={activeLesson}
        capitalizationMode={profile.capitalizationMode}
        umlautMode={profile.umlautMode ?? 'tolerant'}
        presentedLexemeIds={profile.presentedLexemeIds ?? []}
        speechRate={profile.speechRate}
        autoPlayAudio={profile.autoPlayAudio ?? true}
        soundEffectsEnabled={profile.soundEffectsEnabled ?? true}
        onQuit={() => {
          setActiveLesson(null);
          void loadProgress();
        }}
        onComplete={handleCompleteLesson}
      />
    );
  }

  if (express) {
    return (
      <ExpressSession
        profile={profile}
        onExit={() => setExpress(false)}
        onContinueLesson={
          nextLevelLesson
            ? () => {
                setExpress(false);
                setPreviewLesson(nextLevelLesson);
              }
            : undefined
        }
      />
    );
  }

  if (previewLesson) {
    const isDone = completedIds.includes(previewLesson.id);
    const saved = inProgressMap[previewLesson.id];
    const lexemes = getLessonLexemes(previewLesson);
    const previewWords = lexemes
      .slice(0, 4)
      .map((l) => (l.noun ? `${l.noun.gender} ${l.lemma}` : l.lemma))
      .join(', ');

    return (
      <div className="max-w-xl mx-auto space-y-4">
        <button
          type="button"
          onClick={() => setPreviewLesson(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Retour au parcours
        </button>

        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
              Leçon {previewLesson.globalNumber} · {previewLesson.durationMin} min
            </span>
            {saved ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 px-2.5 py-0.5 text-xs font-semibold">
                <RotateCw className="w-3.5 h-3.5" /> En cours (étape {saved.stepIndex + 1}/7)
              </span>
            ) : isDone ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-2.5 py-0.5 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Terminée
              </span>
            ) : null}
          </div>

          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {previewLesson.title}
          </h2>

          <div className="space-y-3 text-sm">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3.5">
              <p className="text-xs font-bold uppercase text-slate-500">À la fin, tu sauras</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {previewLesson.canDo}
              </p>
            </div>

            <div className="grid gap-2.5">
              <div className="flex items-start gap-2.5">
                <BookOpen className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">
                    {previewLesson.isWeekReview ? 'Mots & phrases révisés :' : 'Mots & phrases en contexte :'}
                  </span>{' '}
                  {lexemes.length} (<em className="text-slate-600 dark:text-slate-300">{previewWords}…</em>)
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Languages className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Grammaire :</span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">
                    {previewLesson.grammarPreview}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Mic className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">À l’oral :</span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">
                    {previewLesson.speakingPreview}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveLesson(previewLesson)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] shadow-sm cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            {saved
              ? `Reprendre (étape ${saved.stepIndex + 1}/7)`
              : isDone
              ? 'Refaire cette leçon'
              : 'Commencer'}
          </button>
        </div>
      </div>
    );
  }

  // Leçon en cours dans le niveau sélectionné (ou globalement)
  const resumedInLevel = levelLessons
    .filter((l) => Boolean(inProgressMap[l.id]))
    .sort((a, b) => (inProgressMap[b.id]?.updatedAt ?? 0) - (inProgressMap[a.id]?.updatedAt ?? 0))[0];
  const heroLesson = resumedInLevel ?? nextLevelLesson;
  // Sans leçon ni révision commencée, il n'y a encore rien à revoir.
  const canDoExpress =
    completedIds.length > 0 || hasStartedCards || conceptSchedule.dueNow.length + conceptSchedule.upcoming.length > 0;
  const heroProgress = heroLesson ? inProgressMap[heroLesson.id] : undefined;

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* Sélecteur direct de niveau A1 → C2 */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {ALL_LEVELS.map((lvl) => {
          const lvlLessons = getLessonsForLevel(lvl);
          const doneInLvl = lvlLessons.filter((l) => completedIds.includes(l.id)).length;
          const active = selectedLevel === lvl;
          return (
            <button
              key={lvl}
              type="button"
              onClick={() => setSelectedLevel(lvl)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold border min-h-[40px] cursor-pointer transition ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
              }`}
            >
              {lvl}{' '}
              <span className={`font-semibold ${active ? 'text-indigo-200' : 'text-slate-400'}`}>
                ({doneInLvl}/{lvlLessons.length})
              </span>
            </button>
          );
        })}
      </div>

      {absenceDays >= 3 && !lightMode && (
        <div className="rounded-2xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <HeartHandshake className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-bold text-sky-950 dark:text-sky-100">Content de te revoir !</p>
              <p className="text-xs text-sky-800 dark:text-sky-300">
                On reprend doucement par une séance de 5 min, sans reproche.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setLightMode(true);
              if (canDoExpress) setExpress(true);
              else onGoToReview();
            }}
            className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 text-xs font-semibold min-h-[44px] cursor-pointer"
          >
            Reprendre en douceur
          </button>
        </div>
      )}

      {/* Carte principale : un seul bouton « Continuer » */}
      {heroLesson && (
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-5 sm:p-7 shadow-lg space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> {selectedLevel} · {completedIds.length}/{ALL_LESSONS.length} leçons au total
            </span>
            <div className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-300 mr-0.5" />
              {([10, 20, 45, 60] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setLightMode(false);
                    void onUpdateProfile({ dailyMinutes: m });
                  }}
                  className={`rounded-lg px-2 py-1 text-xs font-bold min-h-[32px] cursor-pointer transition ${
                    effectiveDuration === m
                      ? 'bg-white text-slate-900'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-wide text-indigo-300 font-semibold">
              {heroProgress
                ? `En cours · Reprendre à l’étape ${heroProgress.stepIndex + 1}/7`
                : `${currentLevelSection.title} · Leçon ${heroLesson.globalNumber}`}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {heroLesson.title}
            </h1>
            <p className="text-sm text-slate-200">
              À la fin, tu sauras {heroLesson.canDo}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                heroProgress ? setActiveLesson(heroLesson) : setPreviewLesson(heroLesson)
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white px-6 py-3.5 text-base font-bold min-h-[48px] shadow-md cursor-pointer transition"
            >
              <Play className="w-5 h-5 fill-current" />
              {heroProgress
                ? 'Reprendre la leçon'
                : completedIds.length === 0
                ? 'Commencer'
                : 'Continuer'}
            </button>
            <span className="text-xs text-slate-300">
              Objectif du jour ({effectiveDuration} min) : {suggestedLessonsToday} leçon(s) + ~{suggestedReviewsToday} cartes
            </span>
          </div>
        </div>
      )}

      {canDoExpress && (
        <button
          type="button"
          onClick={() => setExpress(true)}
          className="w-full flex items-center gap-3 rounded-2xl border-2 border-indigo-500 bg-white dark:bg-slate-900 p-4 text-left min-h-[64px] cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
        >
          <span className="w-10 h-10 rounded-xl bg-indigo-600 text-white inline-flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold text-slate-900 dark:text-white">Séance express · 5 min</span>
            <span className="block text-xs text-slate-600 dark:text-slate-400">
              Tes révisions du jour, une dictée et des phrases à dire, à la suite.
            </span>
          </span>
          <Play className="w-5 h-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
        </button>
      )}

      {/* Bandeau quotidien : révisions dues (cartes + grammaire/déclinaisons) */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onGoToReview('cards')}
          className="w-full min-w-0 flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 text-left hover:border-indigo-400 transition min-h-[64px] cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 inline-flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {dueCardsCount > 0
                  ? `${dueCardsCount} carte${dueCardsCount > 1 ? 's' : ''} à réviser`
                  : 'Cartes de vocabulaire'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {dueCardsCount > 0
                  ? 'Prêtes aujourd’hui en phrases complètes'
                  : 'À jour · réviser ou découvrir de nouveaux mots'}
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0 whitespace-nowrap">
            Réviser →
          </span>
        </button>

        {conceptSchedule.dueNow.length > 0 ? (
          <button
            type="button"
            onClick={() => onGoToReview('concepts')}
            className="w-full min-w-0 flex items-center justify-between gap-2.5 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-3.5 sm:p-4 text-left hover:border-amber-400 transition min-h-[64px] cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 inline-flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {conceptSchedule.dueNow.length} notion{conceptSchedule.dueNow.length > 1 ? 's' : ''} à réviser
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300 truncate">
                  {conceptSchedule.dueNow[0].concept.title}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-amber-800 dark:text-amber-300 shrink-0 whitespace-nowrap">
              5 q. →
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => (onGoToDeclensions ? onGoToDeclensions() : onGoToReview('concepts'))}
            className="w-full min-w-0 flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 text-left hover:border-indigo-400 transition min-h-[64px] cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {conceptSchedule.upcoming.length > 0
                    ? 'Notions à jour'
                    : 'Déclinaisons & grammaire'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {conceptSchedule.upcoming.length > 0
                    ? `Prochaine confirmation dans ${conceptSchedule.upcoming[0].daysUntilDue} j`
                    : conceptSchedule.notStarted[0]
                    ? `Conseillé : ${conceptSchedule.notStarted[0].title}`
                    : 'Série express de 5 questions'}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0 whitespace-nowrap">
              Ouvrir →
            </span>
          </button>
        )}
      </div>

      {/* Chemin vertical du niveau sélectionné */}
      <div className="space-y-6">
        {currentLevelSection.weeks.map((week) => (
          <section key={week.week} className="space-y-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{week.title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{week.subtitle}</p>
            </div>

            <div className="relative pl-5 space-y-2.5 before:content-[''] before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
              {week.lessons.map((lesson) => {
                const done = completedIds.includes(lesson.id);
                const saved = inProgressMap[lesson.id];
                const isCurrent = heroLesson && lesson.id === heroLesson.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setPreviewLesson(lesson)}
                    className={`relative w-full text-left rounded-2xl border p-4 transition min-h-[64px] cursor-pointer ${
                      isCurrent
                        ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40 shadow-sm'
                        : done
                        ? 'border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-300'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[22px] top-6 w-4 h-4 rounded-full border-2 ${
                        done
                          ? 'bg-emerald-500 border-emerald-500'
                          : isCurrent || saved
                          ? 'bg-indigo-600 border-indigo-600 ring-4 ring-indigo-100 dark:ring-indigo-950'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                      }`}
                    />
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            Leçon {lesson.globalNumber}
                          </span>
                          <span className="text-xs text-slate-400">· {lesson.durationMin} min</span>
                          {saved && (
                            <span className="rounded-full bg-amber-500 text-white px-2 py-0.5 text-[10px] font-bold uppercase">
                              Étape {saved.stepIndex + 1}/7
                            </span>
                          )}
                          {!saved && isCurrent && (
                            <span className="rounded-full bg-indigo-600 text-white px-2 py-0.5 text-[10px] font-bold uppercase">
                              À faire
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-base text-slate-900 dark:text-white">
                          {lesson.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {lesson.canDo}
                        </p>
                      </div>
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-1" />
                      ) : (
                        <Play className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
