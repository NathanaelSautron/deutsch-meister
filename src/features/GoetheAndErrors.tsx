import React, { useEffect, useState } from 'react';
import { Award, AlertTriangle, CheckCircle2, RotateCcw, CalendarClock } from 'lucide-react';
import { GOETHE_REDEMITTEL_A1 } from '../content/loader';
import { checkGermanAnswer } from '../domain/answerChecker';
import { evaluateGoetheReadiness, type GoetheMockRecord } from '../domain/mastery';
import {
  db,
  recordDailyActivity,
  recordErrorRetrySuccess,
  type ErrorLogRecord,
} from '../storage/db';
import type { Level } from '../domain/schemas';
import { GermanInputBar } from '../components/GermanInputBar';

interface GoetheProps {
  targetExamLevel: Level;
  targetExamDate: string;
}

export const GoetheAndErrors: React.FC<GoetheProps> = ({ targetExamLevel, targetExamDate }) => {
  const [subTab, setSubTab] = useState<'goethe' | 'errors'>('goethe');
  const [attempts, setAttempts] = useState<GoetheMockRecord[]>([]);
  const [errors, setErrors] = useState<ErrorLogRecord[]>([]);

  // Refaire mes erreurs (Bug 10)
  const [retrying, setRetrying] = useState(false);
  const [retryIdx, setRetryIdx] = useState(0);
  const [retryInput, setRetryInput] = useState('');
  const [retryFeedback, setRetryFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Formulaire ajout résultat examen blanc
  const [mod, setMod] = useState<'Lesen' | 'Hören' | 'Schreiben' | 'Sprechen'>('Lesen');
  const [score, setScore] = useState(80);
  const [isHuman, setIsHuman] = useState(false);

  const loadData = async () => {
    setAttempts(await db.goetheAttempts.orderBy('date').reverse().toArray());
    setErrors(await db.errors.orderBy('date').reverse().toArray());
  };

  useEffect(() => {
    void loadData();
  }, []);

  const unresolvedErrors = errors.filter((e) => !e.resolved);
  const currentRetryError = unresolvedErrors[retryIdx % Math.max(1, unresolvedErrors.length)];

  const handleCheckRetry = async () => {
    if (!currentRetryError) return;
    const res = checkGermanAnswer(retryInput, [currentRetryError.expected], 'strict');
    if (res.isCorrect) {
      const updated = await recordErrorRetrySuccess(currentRetryError.id);
      const count = updated?.successDates?.length ?? 1;
      setRetryFeedback({
        ok: true,
        text: updated?.resolved
          ? '✓ Bravo ! Erreur résolue (réussie sur 2 jours différents).'
          : `✓ Réussi aujourd’hui (${count}/2 jour). Reviens un autre jour pour la valider définitivement !`,
      });
      await recordDailyActivity({ exercisesCompleted: 1, pointsEarned: 5 });
      await loadData();
    } else {
      setRetryFeedback({
        ok: false,
        text: `${res.feedbackFr} — ${currentRetryError.explanation}`,
      });
    }
  };

  const nextRetry = () => {
    setRetryIdx((i) => i + 1);
    setRetryInput('');
    setRetryFeedback(null);
  };

  const readiness = evaluateGoetheReadiness(attempts, targetExamLevel);

  const daysUntilExam = targetExamDate
    ? Math.ceil((new Date(targetExamDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    : null;
  const inCountdown8Weeks = daysUntilExam !== null && daysUntilExam > 0 && daysUntilExam <= 56;

  const addAttempt = async () => {
    const rec: GoetheMockRecord = {
      id: `goethe-${Date.now()}`,
      level: targetExamLevel,
      module: mod,
      score: Math.max(0, Math.min(100, score)),
      isHumanGraded: mod === 'Lesen' || mod === 'Hören' ? true : isHuman,
      date: Date.now(),
    };
    await db.goetheAttempts.put(rec);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Objectif Goethe (≥ 90/100) & Carnet d’erreurs
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Suivi exigeant « sehr gut » sans jamais deviner un format officiel, + reprise active de tes erreurs.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('goethe')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'goethe' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Objectif Goethe ({targetExamLevel})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('errors')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'errors' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Carnet d’erreurs ({unresolvedErrors.length})
          </button>
        </div>
      </div>

      {subTab === 'goethe' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3 text-sm text-amber-950 dark:text-amber-200">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            <div className="space-y-1">
              <p className="font-bold">Documents officiels manquants dans <code>sources/examens/</code></p>
              <p className="text-xs leading-relaxed">
                Conformément à tes règles, aucun format d’examen n’est deviné. Dépose les PDF officiels du Goethe-Institut
                pour activer les examens blancs chronométrés au format exact.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
              <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                <CalendarClock className="w-4 h-4" />
                <span className="text-xs font-bold uppercase">Compte à rebours examen {targetExamLevel}</span>
              </div>
              <p className="text-2xl font-bold">
                {daysUntilExam !== null ? `J-${Math.max(0, daysUntilExam)}` : 'Date non définie'}
              </p>
              <p className="text-xs text-slate-500">
                {inCountdown8Weeks
                  ? 'Mode 8 semaines actif : 1 examen blanc chronométré/semaine, entraînement ciblé par module, allègement J-4.'
                  : 'En rythme de croisière (80 % compétences réelles / 20 % précision). Le plan intensif s’activera à J-56.'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
              <div className="flex items-center gap-2">
                <Award className={`w-4 h-4 ${readiness.ready ? 'text-emerald-500' : 'text-slate-400'}`} />
                <span className="text-xs font-bold uppercase text-slate-500">Indicateur « Prêt pour l’examen »</span>
              </div>
              <p className="text-lg font-bold">
                {readiness.ready ? '✓ Prêt pour viser « sehr gut »' : 'Pas encore atteint (objectif : ≥ 90 × 3 par module)'}
              </p>
              <p className="text-xs text-slate-500">
                Exige ≥ 90/100 sur 3 examens blancs distincts par module (avec note humaine obligatoire pour Schreiben/Sprechen).
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(['Lesen', 'Hören', 'Schreiben', 'Sprechen'] as const).map((m) => {
              const info = readiness.moduleSummary[m];
              return (
                <div
                  key={m}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{m}</span>
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {info.passingCount} / 3 ≥ 90
                    </span>
                  </div>
                  <p className="text-2xl font-bold">
                    {info.latestScore !== null ? `${info.latestScore}/100` : '—'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {info.gapTo90 !== null
                      ? info.gapTo90 === 0
                        ? 'Objectif 90 atteint !'
                        : `Écart jusqu’à 90 : -${info.gapTo90} pts`
                      : 'Aucun examen blanc enregistré'}
                  </p>
                  {info.needsHumanGrading && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                      ⚠ Simple estimation (non noté par un humain)
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-bold text-sm">Enregistrer un résultat d’examen blanc ({targetExamLevel})</h3>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={mod}
                onChange={(e) => setMod(e.target.value as typeof mod)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="Lesen">Lesen</option>
                <option value="Hören">Hören</option>
                <option value="Schreiben">Schreiben</option>
                <option value="Sprechen">Sprechen</option>
              </select>
              <input
                type="number"
                min={0}
                max={100}
                value={score}
                onChange={(e) => setScore(Number(e.target.value))}
                className="w-24 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              {(mod === 'Schreiben' || mod === 'Sprechen') && (
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={isHuman}
                    onChange={(e) => setIsHuman(e.target.checked)}
                  />
                  Note attribuée par un correcteur humain
                </label>
              )}
              <button
                type="button"
                onClick={addAttempt}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Ajouter
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-bold">Banque de tournures utiles A1 (à varier, pas réciter)</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {GOETHE_REDEMITTEL_A1.map((r) => (
                <div
                  key={r.category}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-sm space-y-1"
                >
                  <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                    {r.category}
                  </span>
                  <p className="font-semibold">{r.de}</p>
                  <p className="text-xs text-slate-500">{r.fr}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'errors' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold">Carnet d’erreurs</h3>
                <p className="text-xs text-slate-500">
                  Une erreur est résolue après <strong>2 réussites à des jours différents</strong>.
                </p>
              </div>
              {unresolvedErrors.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRetrying((v) => !v);
                    setRetryIdx(0);
                    setRetryInput('');
                    setRetryFeedback(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {retrying ? 'Fermer l’entraînement' : `Refaire mes erreurs (${unresolvedErrors.length})`}
                </button>
              )}
            </div>

            {retrying && currentRetryError && (
              <div className="rounded-xl border-2 border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/30 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  <span>Catégorie : {currentRetryError.category}</span>
                  <span>
                    Validation : {(currentRetryError.successDates ?? []).length} / 2 jours différents
                  </span>
                </div>
                <p className="font-bold text-base">{currentRetryError.prompt}</p>
                <GermanInputBar
                  value={retryInput}
                  onChange={setRetryInput}
                  onSubmit={() => {
                    if (!retryFeedback) void handleCheckRetry();
                  }}
                  disabled={Boolean(retryFeedback)}
                />
                {!retryFeedback ? (
                  <button
                    type="button"
                    onClick={handleCheckRetry}
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Vérifier
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p
                      className={`rounded-lg p-3 text-sm font-medium ${
                        retryFeedback.ok
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                      }`}
                    >
                      {retryFeedback.text}
                    </p>
                    <button
                      type="button"
                      onClick={nextRetry}
                      className="rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Erreur suivante →
                    </button>
                  </div>
                )}
              </div>
            )}

            {errors.length === 0 ? (
              <p className="text-sm text-slate-500">
                Aucune erreur enregistrée pour l’instant.
              </p>
            ) : (
              <div className="space-y-2.5">
                {errors.map((e) => (
                  <div
                    key={e.id}
                    className={`rounded-xl border p-3.5 text-sm flex items-start justify-between gap-3 ${
                      e.resolved
                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20 opacity-75'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-200 px-2 py-0.5 text-[11px] font-bold uppercase">
                          {e.category}
                        </span>
                        <span className="text-xs text-slate-500">
                          {new Date(e.date).toLocaleDateString('fr-FR')}
                        </span>
                        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {e.resolved
                            ? '✓ Résolue'
                            : `${(e.successDates ?? []).length}/2 jours réussis`}
                        </span>
                      </div>
                      <p className="font-medium">{e.prompt}</p>
                      <p className="text-xs">
                        Ta réponse : <span className="text-rose-600 line-through">{e.actual}</span> → Attendu :{' '}
                        <strong className="text-emerald-700 dark:text-emerald-400">{e.expected}</strong>
                      </p>
                      <p className="text-xs text-slate-500">{e.explanation}</p>
                    </div>
                    {e.resolved && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

