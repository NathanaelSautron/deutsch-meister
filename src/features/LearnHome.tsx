import React, { useState } from 'react';
import {
  Play,
  CheckCircle2,
  Lock,
  Clock,
  HeartHandshake,
  ArrowLeft,
  Sparkles,
  BookOpen,
  Mic,
  Languages,
} from 'lucide-react';
import { COURSE_WEEKS, type LessonPreview } from '../content/lessons';
import { detectAbsenceDays } from '../domain/mastery';
import type { CapitalizationMode } from '../domain/answerChecker';
import { recordDailyActivity, type UserProfileRecord } from '../storage/db';
import { VocabularyModule } from './VocabularyModule';
import { GrammarAndConjugation } from './GrammarAndConjugation';
import { DeclensionWorkshop } from './DeclensionWorkshop';
import { ReadingAndWriting } from './ReadingAndWriting';
import { PlayAndStory } from './PlayAndStory';
import { SpeakingAndListening } from './SpeakingAndListening';

interface LearnHomeProps {
  profile: UserProfileRecord;
  onUpdateProfile: (patch: Partial<UserProfileRecord>) => Promise<void>;
  onGoToReview: () => void;
}

export const LearnHome: React.FC<LearnHomeProps> = ({
  profile,
  onUpdateProfile,
  onGoToReview,
}) => {
  const completedIds = profile.completedLessonIds ?? [];
  const allWeek1Lessons = COURSE_WEEKS[0].lessons;
  const nextLesson =
    allWeek1Lessons.find((l) => !completedIds.includes(l.id)) ?? allWeek1Lessons[0];

  const [previewLesson, setPreviewLesson] = useState<LessonPreview | null>(null);
  const [activeLesson, setActiveLesson] = useState<LessonPreview | null>(null);
  const [lightMode, setLightMode] = useState(false);

  const absenceDays = detectAbsenceDays(profile.lastActiveDate);
  const effectiveDuration = lightMode ? 10 : profile.dailyMinutes;

  const suggestedLessonsToday =
    effectiveDuration <= 10 ? 1 : effectiveDuration <= 20 ? 1 : effectiveDuration <= 45 ? 2 : 3;
  const suggestedReviewsToday =
    effectiveDuration <= 10 ? 5 : effectiveDuration <= 20 ? 10 : effectiveDuration <= 45 ? 15 : 20;

  const handleCompleteLesson = async (lessonId: string) => {
    const next = Array.from(new Set([...completedIds, lessonId]));
    await onUpdateProfile({ completedLessonIds: next });
    await recordDailyActivity({ sessionCompleted: true, pointsEarned: 15 });
    setActiveLesson(null);
    setPreviewLesson(null);
  };

  // Vue interne d'une leçon ouverte (sera enrichie en déroulé 7 écrans en Phase 3)
  if (activeLesson) {
    const capMode: CapitalizationMode = profile.capitalizationMode;
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveLesson(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Quitter la leçon
          </button>
          <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
            Leçon {activeLesson.number} · {activeLesson.title}
          </span>
          <button
            type="button"
            onClick={() => void handleCompleteLesson(activeLesson.id)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold min-h-[44px] cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" /> Terminer la leçon
          </button>
        </div>

        {activeLesson.activityKind === 'vocab_intro' && (
          <VocabularyModule capitalizationMode={capMode} speechRate={profile.speechRate} />
        )}
        {activeLesson.activityKind === 'grammar_present' && (
          <GrammarAndConjugation capitalizationMode={capMode} speechRate={profile.speechRate} />
        )}
        {activeLesson.activityKind === 'cafe_declension' && (
          <DeclensionWorkshop capitalizationMode={capMode} />
        )}
        {activeLesson.activityKind === 'reading_v2' && (
          <ReadingAndWriting speechRate={profile.speechRate} />
        )}
        {activeLesson.activityKind === 'story_speaking' && (
          <div className="space-y-8">
            <PlayAndStory speechRate={profile.speechRate} />
            <SpeakingAndListening
              speechRate={profile.speechRate}
              onSpeechRateChange={(speechRate) => void onUpdateProfile({ speechRate })}
            />
          </div>
        )}
        {activeLesson.activityKind === 'week_review' && (
          <div className="space-y-8">
            <VocabularyModule capitalizationMode={capMode} speechRate={profile.speechRate} />
            <PlayAndStory speechRate={profile.speechRate} />
          </div>
        )}
      </div>
    );
  }

  // Carte d'annonce avant de démarrer une leçon
  if (previewLesson) {
    const isDone = completedIds.includes(previewLesson.id);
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
              Leçon {previewLesson.number} · {previewLesson.durationMin} min
            </span>
            {isDone && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-2.5 py-0.5 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Terminée
              </span>
            )}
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
                  <span className="font-semibold">Mots nouveaux :</span>{' '}
                  {previewLesson.newWordsCount > 0 ? `${previewLesson.newWordsCount} (` : ''}
                  <em className="text-slate-600 dark:text-slate-300">{previewLesson.newWordsPreview}</em>
                  {previewLesson.newWordsCount > 0 ? ')' : ''}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Languages className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Grammaire :</span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">{previewLesson.grammarPreview}</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Mic className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">À l’oral :</span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">{previewLesson.speakingPreview}</span>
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
            {isDone ? 'Revoir cette leçon' : 'Commencer'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Reprise douce après absence */}
      {absenceDays >= 3 && !lightMode && (
        <div className="rounded-2xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <HeartHandshake className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-bold text-sky-950 dark:text-sky-100">
                Content de te revoir !
              </p>
              <p className="text-xs text-sky-800 dark:text-sky-300">
                On reprend doucement par une courte révision de 10 min, sans pression.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setLightMode(true);
              onGoToReview();
            }}
            className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 text-xs font-semibold min-h-[44px] cursor-pointer"
          >
            Faire une révision courte
          </button>
        </div>
      )}

      {/* Carte principale : un seul bouton « Continuer » */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-5 sm:p-7 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Débutant A1 · Semaine 1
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
            Prochaine étape · Leçon {nextLesson.number}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {nextLesson.title}
          </h1>
          <p className="text-sm text-slate-200">
            À la fin, tu sauras {nextLesson.canDo}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setPreviewLesson(nextLesson)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white px-6 py-3.5 text-base font-bold min-h-[48px] shadow-md cursor-pointer transition"
          >
            <Play className="w-5 h-5 fill-current" />
            {completedIds.length === 0 ? 'Commencer' : 'Continuer'}
          </button>
          <span className="text-xs text-slate-300">
            Objectif du jour ({effectiveDuration} min) : {suggestedLessonsToday} leçon(s) + ~{suggestedReviewsToday} cartes
          </span>
        </div>
      </div>

      {/* Chemin vertical des semaines et leçons */}
      <div className="space-y-6">
        {COURSE_WEEKS.map((week) => (
          <section key={week.week} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {week.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{week.subtitle}</p>
              </div>
              {!week.available && (
                <span className="shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-1 text-xs font-semibold">
                  En préparation
                </span>
              )}
            </div>

            {week.available && (
              <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                {week.lessons.map((lesson) => {
                  const done = completedIds.includes(lesson.id);
                  const isCurrent = lesson.id === nextLesson.id;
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
                            : isCurrent
                            ? 'bg-indigo-600 border-indigo-600 ring-4 ring-indigo-100 dark:ring-indigo-950'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                        }`}
                      />
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              Leçon {lesson.number}
                            </span>
                            <span className="text-xs text-slate-400">· {lesson.durationMin} min</span>
                            {isCurrent && (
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
            )}

            {!week.available && (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3 text-xs text-slate-500">
                <Lock className="w-4 h-4 shrink-0" />
                <span>5 leçons + 1 révision de semaine seront ajoutées après ta validation de la semaine 1.</span>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};
