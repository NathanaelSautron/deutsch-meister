import React, { useEffect, useState } from 'react';
import { Play, CheckCircle2, Sparkles, Clock, HeartHandshake, ArrowRight } from 'lucide-react';
import { A1_UNIT1 } from '../content/loader';
import { detectAbsenceDays } from '../domain/mastery';
import { db, recordDailyActivity, type UserProfileRecord } from '../storage/db';

type TabKey =
  | 'daily'
  | 'vocab'
  | 'declension'
  | 'grammar'
  | 'speaking'
  | 'reading'
  | 'goethe'
  | 'play'
  | 'dashboard';

interface DailySessionProps {
  profile: UserProfileRecord;
  onChangeDuration: (min: 10 | 20 | 45 | 60) => void;
  onNavigate: (tab: TabKey) => void;
}

export const DailySession: React.FC<DailySessionProps> = ({
  profile,
  onChangeDuration,
  onNavigate,
}) => {
  const [started, setStarted] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [dueCount, setDueCount] = useState(0);
  const [openErrors, setOpenErrors] = useState(0);
  const [lightMode, setLightMode] = useState(false);

  const absenceDays = detectAbsenceDays(profile.lastActiveDate);

  useEffect(() => {
    void (async () => {
      const now = Date.now();
      const cards = await db.fsrsCards.toArray();
      setDueCount(cards.filter((c) => c.state !== 'new' && c.due <= now).length);
      const errs = await db.errors.toArray();
      setOpenErrors(errs.filter((e) => !e.resolved).length);
    })();
  }, []);

  const duration = lightMode ? 10 : profile.dailyMinutes;

  const steps: Array<{
    num: number;
    title: string;
    detail: string;
    minutes: number;
    targetTab: TabKey;
    cta: string;
  }> = [
    {
      num: 1,
      title: 'Révisions dues (FSRS)',
      detail: `${dueCount} carte(s) dues + nouveaux mots plafonnés à 10/jour (rappel actif tapé/oral).`,
      minutes: Math.max(2, Math.round(duration * 0.2)),
      targetTab: 'vocab',
      cta: 'Ouvrir Vocabulaire',
    },
    {
      num: 2,
      title: 'Nouveauté en contexte (A1 Semaine 1)',
      detail: 'Place du verbe V2, présent (sein/haben/sprechen) et nominatif/accusatif.',
      minutes: Math.max(2, Math.round(duration * 0.18)),
      targetTab: 'grammar',
      cta: 'Ouvrir Grammaire',
    },
    {
      num: 3,
      title: 'Entraînement ciblé sur tes erreurs',
      detail:
        openErrors > 0
          ? `${openErrors} erreur(s) récente(s) à corriger + atelier déclinaisons.`
          : 'Atelier des déclinaisons en 4 questions (Nominatif / Accusatif).',
      minutes: Math.max(2, Math.round(duration * 0.15)),
      targetTab: openErrors > 0 ? 'goethe' : 'declension',
      cta: openErrors > 0 ? 'Voir Carnet d’erreurs' : 'Atelier Déclinaisons',
    },
    {
      num: 4,
      title: 'Écoute ou Lecture graduée',
      detail: 'Texte « Ein Morgen in München » (mots cliquables) ou paires proches schon/schön.',
      minutes: Math.max(1, Math.round(duration * 0.15)),
      targetTab: 'reading',
      cta: 'Ouvrir Lecture',
    },
    {
      num: 5,
      title: 'Oral actif (obligatoire dès la semaine 1)',
      detail: 'Réponse éclair 5 s, phrases réflexes au café ou shadowing + enregistrement vocal.',
      minutes: Math.max(2, Math.round(duration * 0.2)),
      targetTab: 'speaking',
      cta: 'Parler maintenant',
    },
    {
      num: 6,
      title: 'Production écrite (2 à 5 phrases)',
      detail: 'Message à Lukas ou 2 phrases dans ton journal quotidien en allemand.',
      minutes: Math.max(1, Math.round(duration * 0.12)),
      targetTab: 'reading',
      cta: 'Écrire maintenant',
    },
  ];

  const doneCount = Object.values(completedSteps).filter(Boolean).length;
  const allDone = doneCount === steps.length;

  const toggleStep = async (num: number) => {
    const next = { ...completedSteps, [num]: !completedSteps[num] };
    setCompletedSteps(next);
    if (Object.values(next).filter(Boolean).length === steps.length) {
      await recordDailyActivity({ sessionCompleted: true, pointsEarned: 20 });
    }
  };

  return (
    <div className="space-y-6">
      {/* Reprise allégée après absence */}
      {absenceDays >= 3 && !lightMode && (
        <div className="rounded-2xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <HeartHandshake className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-bold text-sky-950 dark:text-sky-100">
                Bon retour ! ({absenceDays} jours de pause — zéro punition)
              </p>
              <p className="text-xs text-sky-800 dark:text-sky-300">
                Je te propose une reprise douce de 10 min aujourd’hui pour relancer la machine sereinement.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLightMode(true)}
            className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Activer la reprise allégée (10 min)
          </button>
        </div>
      )}

      {/* Hero Ma séance du jour */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" /> {A1_UNIT1.level} · Semaine 1
          </span>
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-slate-300" />
            {([10, 20, 45, 60] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setLightMode(false);
                  onChangeDuration(m);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer transition ${
                  duration === m
                    ? 'bg-white text-slate-900'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {m} min
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {A1_UNIT1.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-200">{A1_UNIT1.canDoGoal}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => setStarted(true)}
            className="inline-flex items-center gap-2 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white px-6 py-3.5 text-base font-bold shadow-md cursor-pointer transition"
          >
            <Play className="w-5 h-5 fill-current" />
            {started ? `Séance en cours (${doneCount}/${steps.length})` : `Ma séance du jour (${duration} min)`}
          </button>
          <span className="text-xs text-slate-300">
            ≥ 50 % production active & rappel · Oral à chaque séance
          </span>
        </div>
      </div>

      {/* Parcours des 6 étapes + bilan en 3 lignes */}
      {started && (
        <div className="space-y-3">
          {steps.map((s) => {
            const done = Boolean(completedSteps[s.num]);
            return (
              <div
                key={s.num}
                className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 transition ${
                  done
                    ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleStep(s.num)}
                    className={`mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                      done
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                    aria-label={`Valider l'étape ${s.num}`}
                  >
                    {done && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                  <div>
                    <p className="font-bold text-sm text-slate-900 dark:text-white">
                      {s.num}. {s.title}{' '}
                      <span className="font-normal text-xs text-slate-500">· ~{s.minutes} min</span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{s.detail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(s.targetTab)}
                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-3.5 py-2 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
                >
                  {s.cta} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}

          {/* Étape 7 : Bilan en 3 lignes */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <h3 className="font-bold text-sm">
              7. Bilan du jour en 3 lignes {allDone ? '— Séance validée !' : '(à consulter en fin de séance)'}
            </h3>
            <ul className="text-sm space-y-1 text-slate-700 dark:text-slate-300">
              <li>
                <strong className="text-emerald-700 dark:text-emerald-400">Acquis aujourd’hui :</strong>{' '}
                {doneCount} étape(s) sur {steps.length} complétée(s), ancrage actif du vocabulaire A1 et du verbe en 2e position.
              </li>
              <li>
                <strong className="text-amber-700 dark:text-amber-400">Point fragile à surveiller :</strong>{' '}
                {openErrors > 0
                  ? `${openErrors} erreur(s) ouverte(s) dans ton carnet (pense à l'accusatif masculin « einen »).`
                  : 'Accusatif masculin (der → den / ein → einen) et majuscules des noms.'}
              </li>
              <li>
                <strong className="text-indigo-700 dark:text-indigo-400">Demain :</strong> révisions FSRS dues + 2 minutes d’oral spontané (méthode 3-2-1) + épisode 1 à réécouter.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
