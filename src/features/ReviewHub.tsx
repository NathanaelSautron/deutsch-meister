import React, { useEffect, useState } from 'react';
import { Layers, RotateCcw, Mic, CheckCircle2 } from 'lucide-react';
import type { CapitalizationMode } from '../domain/answerChecker';
import { checkGermanAnswer } from '../domain/answerChecker';
import {
  db,
  recordDailyActivity,
  recordErrorRetrySuccess,
  type ErrorLogRecord,
} from '../storage/db';
import { VocabularyModule } from './VocabularyModule';
import { SpeakingAndListening } from './SpeakingAndListening';
import { GermanInputBar } from '../components/GermanInputBar';

interface ReviewHubProps {
  capitalizationMode: CapitalizationMode;
  speechRate: number;
  autoPlayAudio?: boolean;
  soundEffectsEnabled?: boolean;
  onSpeechRateChange: (rate: number) => void;
}

export const ReviewHub: React.FC<ReviewHubProps> = ({
  capitalizationMode,
  speechRate,
  autoPlayAudio = true,
  soundEffectsEnabled = true,
  onSpeechRateChange,
}) => {
  const [subTab, setSubTab] = useState<'cards' | 'errors' | 'speaking'>('cards');
  const [errors, setErrors] = useState<ErrorLogRecord[]>([]);
  const [retryIdx, setRetryIdx] = useState(0);
  const [retryInput, setRetryInput] = useState('');
  const [retryFeedback, setRetryFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadErrors = async () => {
    setErrors(await db.errors.orderBy('date').reverse().toArray());
  };

  useEffect(() => {
    void loadErrors();
  }, [subTab]);

  const unresolved = errors.filter((e) => !e.resolved);
  const currentErr = unresolved[retryIdx % Math.max(1, unresolved.length)];

  const handleCheckErr = async () => {
    if (!currentErr) return;
    const res = checkGermanAnswer(retryInput, [currentErr.expected], capitalizationMode);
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
      await loadErrors();
    } else {
      setRetryFeedback({
        ok: false,
        text: `${res.feedbackFr} — ${currentErr.explanation}`,
      });
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5">
        <button
          type="button"
          onClick={() => setSubTab('cards')}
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
          onClick={() => setSubTab('errors')}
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
          onClick={() => setSubTab('speaking')}
          className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl px-1.5 py-2 text-[11px] sm:text-sm font-semibold min-h-[48px] cursor-pointer ${
            subTab === 'speaking'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Mic className="w-4 h-4 shrink-0" />
          <span>Oral libre</span>
        </button>
      </div>

      {subTab === 'cards' && (
        <VocabularyModule
          capitalizationMode={capitalizationMode}
          speechRate={speechRate}
          autoPlayAudio={autoPlayAudio}
          soundEffectsEnabled={soundEffectsEnabled}
        />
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
        <SpeakingAndListening
          speechRate={speechRate}
          onSpeechRateChange={onSpeechRateChange}
        />
      )}
    </div>
  );
};
