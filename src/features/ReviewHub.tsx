import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Volume2, Layers, RotateCcw, Mic, BookOpen, CheckCircle2, GraduationCap, Play, Clock, Sparkles } from 'lucide-react';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import { checkGermanAnswer } from '../domain/answerChecker';
import {
  buildDueConceptDrillBatch,
  evaluateConceptSchedule,
  type ConceptKind,
  type ScheduledConceptReview,
} from '../domain/conceptReview';
import type { ConceptMasteryRecord } from '../domain/mastery';
import type { Level } from '../domain/schemas';
import { speakGerman } from '../audio/speech';
import { findDictationItem } from '../content/dictation-units';
import { findProductionItem } from '../content/production-units';
import { ALL_REVIEWABLE_CONCEPTS } from '../content/reviewableConcepts';
import {
  db,
  recordDailyActivity,
  recordErrorRetrySuccess,
  todayIso,
  type ErrorLogRecord,
} from '../storage/db';
import { VocabularyModule } from './VocabularyModule';
import { OralHub } from './OralHub';
import { ReadingWritingHub } from './ReadingWritingHub';
import { GermanInputBar } from '../components/GermanInputBar';
import { DrillRunner, type DrillItem } from '../components/DrillRunner';
import { MASTERY_LABEL } from './DeclensionHub';

export type ReviewSubTab = 'cards' | 'concepts' | 'errors' | 'speaking' | 'reading';

const KIND_LABEL: Record<ConceptKind, string> = {
  declension: 'Déclinaison',
  grammar: 'Grammaire',
  production: 'Phrases',
  dictation: 'Dictée',
};
const STEP_BY_KIND = {
  declension: 'declension',
  grammar: 'grammar',
  production: 'writing',
  dictation: 'writing',
} as const;

interface ReviewHubProps {
  level: Level;
  capitalizationMode: CapitalizationMode;
  umlautMode?: UmlautMode;
  speechRate: number;
  autoPlayAudio?: boolean;
  soundEffectsEnabled?: boolean;
  initialSubTab?: ReviewSubTab;
  onSpeechRateChange: (rate: number) => void;
}

export const ReviewHub: React.FC<ReviewHubProps> = ({
  level,
  capitalizationMode,
  umlautMode = 'tolerant',
  speechRate,
  autoPlayAudio = true,
  soundEffectsEnabled = true,
  initialSubTab = 'cards',
  onSpeechRateChange,
}) => {
  const [subTab, setSubTab] = useState<ReviewSubTab>(initialSubTab);
  const [errors, setErrors] = useState<ErrorLogRecord[]>([]);
  const [masteryMap, setMasteryMap] = useState<Record<string, ConceptMasteryRecord>>({});
  const [activeConceptDrill, setActiveConceptDrill] = useState<{
    title: string;
    objective: string;
    items: DrillItem[];
    completedStep: 'grammar' | 'declension' | 'writing';
  } | null>(null);
  const [retryIdx, setRetryIdx] = useState(0);
  const [retryInput, setRetryInput] = useState('');
  const [retryFeedback, setRetryFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const loadData = useCallback(async () => {
    const [errList, masteryList] = await Promise.all([
      db.errors.orderBy('date').reverse().toArray(),
      db.mastery.toArray(),
    ]);
    setErrors(errList);
    setMasteryMap(
      Object.fromEntries(masteryList.map((m) => [m.conceptId, m as ConceptMasteryRecord]))
    );
  }, []);

  useEffect(() => {
    void loadData();
  }, [subTab, loadData]);

  const conceptSchedule = useMemo(
    () => evaluateConceptSchedule(ALL_REVIEWABLE_CONCEPTS, masteryMap, todayIso()),
    [masteryMap]
  );

  const startDueConceptSession = (specific?: ScheduledConceptReview) => {
    if (specific) {
      const batch = buildDueConceptDrillBatch([specific], [], 5);
      setActiveConceptDrill({
        title: batch.title,
        objective: batch.objective,
        items: batch.items,
        completedStep: STEP_BY_KIND[batch.primaryKind],
      });
      return;
    }
    const fallback =
      conceptSchedule.upcoming.length > 0
        ? conceptSchedule.upcoming.map((u) => u.concept)
        : conceptSchedule.notStarted.filter((c) => c.level === 'A1').slice(0, 3);
    const batch = buildDueConceptDrillBatch(conceptSchedule.dueNow, fallback, 5);
    if (batch.items.length === 0) return;
    setActiveConceptDrill({
      title: batch.title,
      objective: batch.objective,
      items: batch.items,
      completedStep: STEP_BY_KIND[batch.primaryKind],
    });
  };

  const unresolved = errors.filter((e) => !e.resolved);
  const currentErr = unresolved[retryIdx % Math.max(1, unresolved.length)];

  const currentSentence = currentErr
    ? findProductionItem(currentErr.expected) ?? findDictationItem(currentErr.expected)
    : undefined;

  const handleCheckErr = async () => {
    if (!currentErr) return;
    const res = checkGermanAnswer(
      retryInput,
      currentSentence?.accepted ?? [currentErr.expected],
      capitalizationMode,
      { umlautMode, pos: currentSentence?.pos }
    );
    if (res.isCorrect) {
      const updated = await recordErrorRetrySuccess(currentErr.id);
      const count = updated?.successDates?.length ?? 1;
      setRetryFeedback({
        ok: true,
        text: updated?.resolved
          ? 'Bravo ! Erreur résolue (réussie sur 2 jours différents).'
          : `Bien joué (${count}/2 jour). Reviens un autre jour pour la valider définitivement.`,
      });
      await recordDailyActivity({ exercisesCompleted: 1, pointsEarned: 5 });
      await loadData();
    } else {
      setRetryFeedback({
        ok: false,
        text: `${res.feedbackFr} — ${currentErr.explanation}`,
      });
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="grid grid-cols-5 gap-1 sm:gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5">
        <button
          type="button"
          onClick={() => {
            setActiveConceptDrill(null);
            setSubTab('cards');
          }}
          className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl px-1.5 py-2 text-[11px] sm:text-sm font-semibold min-h-[48px] cursor-pointer ${
            subTab === 'cards'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span>Cartes</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('concepts')}
          className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl px-1.5 py-2 text-[11px] sm:text-sm font-semibold min-h-[48px] cursor-pointer ${
            subTab === 'concepts'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <GraduationCap className="w-4 h-4 shrink-0" />
          <span>Notions ({conceptSchedule.dueNow.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveConceptDrill(null);
            setSubTab('errors');
          }}
          className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl px-1.5 py-2 text-[11px] sm:text-sm font-semibold min-h-[48px] cursor-pointer ${
            subTab === 'errors'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>Erreurs ({unresolved.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveConceptDrill(null);
            setSubTab('speaking');
          }}
          className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl px-1.5 py-2 text-[11px] sm:text-sm font-semibold min-h-[48px] cursor-pointer ${
            subTab === 'speaking'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Mic className="w-4 h-4 shrink-0" />
          <span>Oral</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveConceptDrill(null);
            setSubTab('reading');
          }}
          className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl px-1.5 py-2 text-[11px] sm:text-sm font-semibold min-h-[48px] cursor-pointer ${
            subTab === 'reading'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>Textes</span>
        </button>
      </div>

      {subTab === 'cards' && (
        <VocabularyModule
          capitalizationMode={capitalizationMode}
          umlautMode={umlautMode}
          speechRate={speechRate}
          autoPlayAudio={autoPlayAudio}
          soundEffectsEnabled={soundEffectsEnabled}
        />
      )}

      {subTab === 'concepts' && (
        activeConceptDrill ? (
          <DrillRunner
            key={activeConceptDrill.title + activeConceptDrill.items.map((i) => i.id).join()}
            title={activeConceptDrill.title}
            objective={activeConceptDrill.objective}
            items={activeConceptDrill.items}
            capitalizationMode={capitalizationMode}
            umlautMode={umlautMode}
            speechRate={speechRate}
            soundEffectsEnabled={soundEffectsEnabled}
            completedStep={activeConceptDrill.completedStep}
            backLabel="Retour aux notions à réviser"
            onExit={() => {
              setActiveConceptDrill(null);
              void loadData();
            }}
            onFinished={() => void loadData()}
          />
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Révision espacée : grammaire & déclinaisons
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Les notions fragiles reviennent dès le lendemain ; les notions réussies reviennent à J+7 pour valider la maîtrise.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startDueConceptSession()}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {conceptSchedule.dueNow.length > 0
                    ? `Réviser maintenant (${conceptSchedule.dueNow.length} due${conceptSchedule.dueNow.length > 1 ? 's' : ''})`
                    : 'Série express (5 questions)'}
                </button>
              </div>

              {conceptSchedule.dueNow.length === 0 ? (
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-bold text-emerald-950 dark:text-emerald-200">
                      Aucune notion de grammaire ou déclinaison en retard aujourd’hui !
                    </p>
                    <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                      {conceptSchedule.upcoming.length > 0
                        ? `Prochaine confirmation dans ${conceptSchedule.upcoming[0].daysUntilDue} jour(s). Tu peux aussi lancer une série express de 5 questions.`
                        : 'Commence une notion dans Grammaire ou Déclinaisons, ou lance une série express A1 ci-dessus.'}
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {conceptSchedule.dueNow.map((entry) => (
                    <li
                      key={entry.concept.conceptId}
                      className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 px-2 py-0.5 text-[11px] font-extrabold">
                            {entry.concept.level}
                          </span>
                          <span className="rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 text-[11px] font-semibold">
                            {KIND_LABEL[entry.concept.kind]}
                          </span>
                          <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${MASTERY_LABEL[entry.status].className}`}>
                            {MASTERY_LABEL[entry.status].label}
                          </span>
                        </div>
                        <p className="font-bold text-sm text-slate-900 dark:text-white">
                          {entry.concept.title}
                        </p>
                        <p className="text-xs text-indigo-700 dark:text-indigo-300 font-medium flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          {entry.reasonLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => startDueConceptSession(entry)}
                        className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-xs font-bold min-h-[44px] cursor-pointer"
                      >
                        Réviser (5 q.)
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {conceptSchedule.upcoming.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-500" /> Prochaines révisions planifiées ({conceptSchedule.upcoming.length})
                </h3>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {conceptSchedule.upcoming.slice(0, 6).map((entry) => (
                    <li key={entry.concept.conceptId} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mr-1.5">
                            {entry.concept.level}
                          </span>
                          {entry.concept.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{entry.reasonLabel}</p>
                      </div>
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${MASTERY_LABEL[entry.status].className}`}>
                        {MASTERY_LABEL[entry.status].label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )
      )}

      {subTab === 'errors' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h2 className="text-xl font-bold">Refaire mes erreurs</h2>
            <p className="text-xs text-slate-500">
              Une erreur disparaît après 2 réussites à des jours différents.
            </p>
          </div>

          {unresolved.length === 0 ? (
            <div className="text-center py-6 space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-sm font-semibold">Aucune erreur en attente !</p>
              <p className="text-xs text-slate-500">
                Tes prochaines erreurs d’exercice apparaîtront ici automatiquement.
              </p>
            </div>
          ) : (
            currentErr && (
              <div className="space-y-4">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    <span>Point à travailler : {currentErr.category}</span>
                    <span>{(currentErr.successDates ?? []).length}/2 jours réussis</span>
                  </div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {currentErr.prompt}
                  </p>
                  {currentSentence?.dictation && (
                    <button
                      type="button"
                      onClick={() => speakGerman(currentErr.expected, { rate: speechRate })}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-semibold min-h-[44px] cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" /> Écouter la phrase
                    </button>
                  )}
                </div>

                <GermanInputBar
                  value={retryInput}
                  onChange={setRetryInput}
                  onSubmit={() => {
                    if (!retryFeedback) void handleCheckErr();
                    else {
                      setRetryIdx((i) => i + 1);
                      setRetryInput('');
                      setRetryFeedback(null);
                    }
                  }}
                  disabled={Boolean(retryFeedback)}
                  multiline={Boolean(currentSentence)}
                />

                {!retryFeedback ? (
                  <button
                    type="button"
                    onClick={() => void handleCheckErr()}
                    className="w-full sm:w-auto rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                  >
                    Vérifier
                  </button>
                ) : (
                  <div className="space-y-3">
                    <p
                      className={`rounded-xl p-3 text-sm font-medium ${
                        retryFeedback.ok
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                      }`}
                    >
                      {retryFeedback.text}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setRetryIdx((i) => i + 1);
                        setRetryInput('');
                        setRetryFeedback(null);
                      }}
                      className="w-full sm:w-auto rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                    >
                      Erreur suivante →
                    </button>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      {subTab === 'speaking' && (
        <OralHub
          onProgress={() => void loadData()}
          level={level}
          capitalizationMode={capitalizationMode}
          umlautMode={umlautMode}
          speechRate={speechRate}
          soundEffectsEnabled={soundEffectsEnabled}
          onSpeechRateChange={onSpeechRateChange}
        />
      )}

      {subTab === 'reading' && (
        <ReadingWritingHub speechRate={speechRate} soundEffectsEnabled={soundEffectsEnabled} />
      )}
    </div>
  );
};
