import React, { useState } from 'react';
import { Sparkles, Clock, ArrowRight, Compass } from 'lucide-react';
import { PLACEMENT_QUESTIONS } from '../content/loader';
import type { Level } from '../domain/schemas';

interface OnboardingFlowProps {
  onComplete: (settings: {
    dailyMinutes: 10 | 20 | 45 | 60;
    estimatedLevel: Level;
    startLessonOneImmediately: boolean;
  }) => Promise<void>;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ onComplete }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [dailyMinutes, setDailyMinutes] = useState<10 | 20 | 45 | 60>(20);
  const [showQuickTest, setShowQuickTest] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const finishQuickTest = async () => {
    let score = 0;
    for (const q of PLACEMENT_QUESTIONS) {
      if (answers[q.id] === q.correctIndex) score++;
    }
    const level: Level = score >= 5 ? 'B1' : score >= 4 ? 'A2' : 'A1';
    await onComplete({
      dailyMinutes,
      estimatedLevel: level,
      startLessonOneImmediately: true,
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-8">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-lg space-y-6">
        {/* Indicateur 3 écrans */}
        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`h-2 rounded-full transition-all ${
                step === n
                  ? 'w-8 bg-indigo-600'
                  : step > n
                  ? 'w-3 bg-indigo-300 dark:bg-indigo-700'
                  : 'w-3 bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        {/* Écran 1 : Bienvenue */}
        {step === 1 && (
          <div className="text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-slate-900 dark:bg-indigo-600 text-white font-black text-xl flex items-center justify-center mx-auto">
              DE
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Bienvenue sur DeutschMeister
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Un parcours simple, pas à pas, conçu pour les francophones qui démarrent de zéro :
                un seul bouton par jour pour écouter, parler et progresser en allemand.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
            >
              C’est parti <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Écran 2 : Temps par jour */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="text-center space-y-1.5">
              <Clock className="w-8 h-8 text-indigo-600 mx-auto" />
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Combien de temps as-tu par jour ?
              </h2>
              <p className="text-xs text-slate-500">
                Tu pourras changer ce rythme à tout moment.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { min: 10, desc: '1 leçon courte' },
                  { min: 20, desc: '1 leçon + révisions' },
                  { min: 45, desc: 'Rythme soutenu' },
                  { min: 60, desc: 'Immersion rapide' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.min}
                  type="button"
                  onClick={() => setDailyMinutes(opt.min)}
                  className={`rounded-2xl border p-4 text-left min-h-[72px] cursor-pointer transition ${
                    dailyMinutes === opt.min
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50'
                      : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                  }`}
                >
                  <p className="text-lg font-extrabold">{opt.min} min</p>
                  <p className="text-xs text-slate-500">{opt.desc}</p>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setStep(3)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
            >
              Continuer <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Écran 3 : Je débute ou J'ai déjà des bases */}
        {step === 3 && !showQuickTest && (
          <div className="space-y-5">
            <div className="text-center space-y-1.5">
              <Sparkles className="w-8 h-8 text-indigo-600 mx-auto" />
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Où en es-tu en allemand ?
              </h2>
              <p className="text-xs text-slate-500">
                La leçon 1 démarre juste après ce choix.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() =>
                  void onComplete({
                    dailyMinutes,
                    estimatedLevel: 'A1',
                    startLessonOneImmediately: true,
                  })
                }
                className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white p-4 text-left min-h-[68px] cursor-pointer"
              >
                <p className="font-bold text-base">Je débute (de zéro)</p>
                <p className="text-xs text-indigo-100 mt-0.5">
                  Démarrer directement la Leçon 1 : Dire bonjour et se présenter
                </p>
              </button>

              <button
                type="button"
                onClick={() => setShowQuickTest(true)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 p-4 text-left min-h-[68px] cursor-pointer"
              >
                <p className="font-bold text-base flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-indigo-600" /> J’ai déjà des bases
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Répondre à 6 courtes questions pour estimer ton niveau
                </p>
              </button>
            </div>
          </div>
        )}

        {/* Test rapide si « J'ai déjà des bases » */}
        {step === 3 && showQuickTest && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">Test rapide (6 questions)</h2>
            <div className="space-y-3 max-h-[52vh] overflow-y-auto pr-1">
              {PLACEMENT_QUESTIONS.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                >
                  <p className="text-sm font-semibold">{q.prompt}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((a) => ({ ...a, [q.id]: idx }))}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold min-h-[36px] cursor-pointer ${
                          answers[q.id] === idx
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void finishQuickTest()}
              className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
            >
              Commencer mon parcours →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
