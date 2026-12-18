import React, { useEffect, useState } from 'react';
import { Timer, Eye, EyeOff, CheckCircle2, XCircle, Flame } from 'lucide-react';
import {
  A1_WEEK1_DECLENSION_DRILLS,
  DECLENSION_TABLES,
  PERSONAL_PRONOUNS,
  type DeclensionGender,
} from '../domain/declensions';
import type { GrammaticalCase } from '../domain/schemas';
import { db, getOrCreateProfile, logUserError, recordConceptScore, recordDailyActivity } from '../storage/db';
import { checkGermanAnswer, type CapitalizationMode } from '../domain/answerChecker';

type AidMode = 'visible' | 'partiel' | 'sans_aide' | 'chrono';

export const DeclensionWorkshop: React.FC<{ capitalizationMode: CapitalizationMode }> = ({
  capitalizationMode,
}) => {
  const [aidMode, setAidMode] = useState<AidMode>('visible');
  const [selectedTableId, setSelectedTableId] = useState<string>('definite');
  const [drillIdx, setDrillIdx] = useState(0);
  const [stepGender, setStepGender] = useState<DeclensionGender | ''>('');
  const [stepFunc, setStepFunc] = useState<string>('');
  const [stepCase, setStepCase] = useState<GrammaticalCase | ''>('');
  const [typedArticle, setTypedArticle] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [timeLeft, setTimeLeft] = useState(15);
  const [heatmap, setHeatmap] = useState<Record<string, { attempts: number; errors: number }>>({});

  const drill = A1_WEEK1_DECLENSION_DRILLS[drillIdx % A1_WEEK1_DECLENSION_DRILLS.length];

  useEffect(() => {
    void getOrCreateProfile().then((p) => setHeatmap(p.declensionHeatmap ?? {}));
  }, []);

  useEffect(() => {
    if (aidMode !== 'chrono' || result) return;
    setTimeLeft(15);
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          setResult({
            ok: false,
            text: `Temps écoulé ! Réponse attendue : « ${drill.expectedArticle} ». ${drill.explanationFr}`,
          });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [aidMode, drillIdx, result, drill.expectedArticle, drill.explanationFr]);

  const handleValidate = async () => {
    const check = checkGermanAnswer(typedArticle, [drill.expectedArticle], capitalizationMode);
    const genderOk = aidMode === 'chrono' || !stepGender || stepGender === drill.expectedGender;
    const caseOk = aidMode === 'chrono' || !stepCase || stepCase === drill.expectedCase;
    const ok = check.isCorrect && genderOk && caseOk;

    setResult({
      ok,
      text: ok
        ? `Bravo ! ${drill.explanationFr}`
        : `${check.feedbackFr} — ${drill.explanationFr}`,
    });

    const key = `${drill.expectedCase}·${drill.expectedGender}·${drill.articleType}`;
    const profile = await getOrCreateProfile();
    const nextMap = { ...(profile.declensionHeatmap ?? {}) };
    const prev = nextMap[key] ?? { attempts: 0, errors: 0 };
    nextMap[key] = {
      attempts: prev.attempts + 1,
      errors: prev.errors + (ok ? 0 : 1),
    };
    await db.profile.update('default', { declensionHeatmap: nextMap });
    setHeatmap(nextMap);

    await recordDailyActivity({
      exercisesCompleted: 1,
      pointsEarned: ok ? 6 : 2,
      completedStep: 'declension',
    });
    await recordConceptScore('gram-a1-articles', ok);

    if (!ok) {
      await logUserError({
        category: !genderOk ? 'genre' : !caseOk ? 'cas' : 'terminaison',
        prompt: drill.sentenceWithBlank,
        expected: drill.expectedArticle,
        actual: typedArticle || '(vide)',
        explanation: drill.explanationFr,
      });
    }
  };

  const nextDrill = () => {
    setDrillIdx((i) => (i + 1) % A1_WEEK1_DECLENSION_DRILLS.length);
    setStepGender('');
    setStepFunc('');
    setStepCase('');
    setTypedArticle('');
    setResult(null);
  };

  const activeTable = DECLENSION_TABLES.find((t) => t.id === selectedTableId) ?? DECLENSION_TABLES[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Atelier des déclinaisons
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Méthode guidée en 4 questions, progression sans tableau et carte de chaleur de tes erreurs.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 gap-1">
          {[
            { id: 'visible' as AidMode, label: 'Tableau visible', icon: Eye },
            { id: 'partiel' as AidMode, label: 'Partiel', icon: Eye },
            { id: 'sans_aide' as AidMode, label: 'Sans aide', icon: EyeOff },
            { id: 'chrono' as AidMode, label: 'Chrono 15s', icon: Timer },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setAidMode(m.id)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                aidMode === m.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <m.icon className="w-3.5 h-3.5" /> {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Exercice en 4 questions */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            Exercice {drillIdx + 1} / {A1_WEEK1_DECLENSION_DRILLS.length} · {drill.level}
          </span>
          {aidMode === 'chrono' && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                timeLeft <= 5
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                  : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
              }`}
            >
              <Timer className="w-3.5 h-3.5" /> {timeLeft} s
            </span>
          )}
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-5 text-center space-y-1.5">
          <p className="text-2xl font-bold text-slate-900 dark:text-white">
            {drill.sentenceWithBlank}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {drill.translationFr} · <em>Article demandé : {drill.articleType === 'definite' ? 'défini (der/die/das)' : drill.articleType === 'indefinite' ? 'indéfini (ein/eine/einen)' : 'négatif (kein/keine/keinen)'}</em>
          </p>
        </div>

        {/* 4 questions guidées */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              1. Quel genre ou pluriel ?
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { k: 'M', lbl: '▲ Masc.' },
                  { k: 'F', lbl: '● Fém.' },
                  { k: 'N', lbl: '■ Neutre' },
                  { k: 'Pl', lbl: '◆◆ Plur.' },
                ] as const
              ).map((g) => (
                <button
                  key={g.k}
                  type="button"
                  onClick={() => setStepGender(g.k)}
                  className={`rounded-lg px-2 py-1.5 text-xs font-semibold border cursor-pointer ${
                    stepGender === g.k
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {g.lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              2. Quelle fonction ?
            </p>
            <div className="grid grid-cols-1 gap-1">
              {[
                { k: 'sujet', lbl: 'Sujet (wer/was?)' },
                { k: 'attribut_sein', lbl: 'Attribut après sein' },
                { k: 'cod', lbl: 'COD (wen/was?)' },
                { k: 'coi', lbl: 'COI / datif (wem?)' },
              ].map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setStepFunc(f.k)}
                  className={`rounded-lg px-2 py-1 text-left text-xs font-medium border cursor-pointer ${
                    stepFunc === f.k
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {f.lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              3. Donc quel cas ?
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {(['Nominativ', 'Akkusativ', 'Dativ', 'Genitiv'] as GrammaticalCase[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setStepCase(c)}
                  className={`rounded-lg px-2 py-1.5 text-xs font-semibold border cursor-pointer ${
                    stepCase === c
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              4. Quelle forme finale ?
            </p>
            <input
              type="text"
              value={typedArticle}
              onChange={(e) => setTypedArticle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !result) void handleValidate();
              }}
              placeholder="ex. einen, der, keine…"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
            {!result ? (
              <button
                type="button"
                onClick={handleValidate}
                className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white py-2 text-xs font-semibold cursor-pointer"
              >
                Vérifier
              </button>
            ) : (
              <button
                type="button"
                onClick={nextDrill}
                className="w-full rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 py-2 text-xs font-semibold cursor-pointer"
              >
                Phrase suivante →
              </button>
            )}
          </div>
        </div>

        {result && (
          <div
            className={`flex items-start gap-2 rounded-xl p-3.5 text-sm ${
              result.ok
                ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
            }`}
          >
            {result.ok ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <span>{result.text}</span>
          </div>
        )}
      </div>

      {/* Tableaux interactifs */}
      {(aidMode === 'visible' || aidMode === 'partiel') && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900 dark:text-white">
              Tableaux de référence (source : memo_grammaire_A1_B1.md)
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {DECLENSION_TABLES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTableId(t.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold border cursor-pointer ${
                    selectedTableId === t.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.title.split('(')[0].trim()}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">{activeTable.subtitle}</p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs uppercase text-slate-500">
                  <th className="py-2 pr-3">Cas</th>
                  <th className="py-2 px-3 text-sky-700 dark:text-sky-300">▲ Masculin</th>
                  <th className="py-2 px-3 text-rose-700 dark:text-rose-300">● Féminin</th>
                  <th className="py-2 px-3 text-emerald-700 dark:text-emerald-300">■ Neutre</th>
                  <th className="py-2 px-3 text-violet-700 dark:text-violet-300">◆◆ Pluriel</th>
                </tr>
              </thead>
              <tbody>
                {(['Nominativ', 'Akkusativ', 'Dativ', 'Genitiv'] as GrammaticalCase[]).map((c) => (
                  <tr key={c} className="border-b border-slate-100 dark:border-slate-800/70">
                    <td className="py-2 pr-3 font-semibold">{c}</td>
                    {(['M', 'F', 'N', 'Pl'] as DeclensionGender[]).map((g) => {
                      const masked = aidMode === 'partiel' && (c === 'Akkusativ' || c === 'Dativ') && g === 'M';
                      return (
                        <td key={g} className="py-2 px-3 font-mono text-xs sm:text-sm">
                          {masked ? '•••' : activeTable.rows[c][g]}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <details className="text-xs text-slate-600 dark:text-slate-400 pt-2">
            <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
              Afficher les pronoms personnels (Nom / Akk / Dat)
            </summary>
            <div className="grid grid-cols-3 sm:grid-cols-9 gap-2 mt-3">
              {PERSONAL_PRONOUNS.map((p) => (
                <div key={p.nom} className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 text-center">
                  <div className="font-bold">{p.nom}</div>
                  <div>{p.akk}</div>
                  <div className="text-indigo-600 dark:text-indigo-400">{p.dat}</div>
                </div>
              ))}
            </div>
          </details>
        </div>
      )}

      {/* Carte de chaleur des erreurs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-amber-500" />
          <h3 className="font-bold text-slate-900 dark:text-white">
            Carte de chaleur de tes erreurs (cas · genre · article)
          </h3>
        </div>
        {Object.keys(heatmap).length === 0 ? (
          <p className="text-xs text-slate-500">
            Réponds aux exercices ci-dessus pour voir apparaître tes zones fragiles par cas et genre.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {Object.entries(heatmap).map(([key, stat]) => {
              const rate = stat.attempts > 0 ? Math.round((stat.errors / stat.attempts) * 100) : 0;
              const cls =
                rate >= 40
                  ? 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
                  : rate > 0
                  ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800'
                  : 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800';
              return (
                <div key={key} className={`rounded-xl border px-3 py-2 text-xs font-medium ${cls}`}>
                  <div className="font-bold">{key}</div>
                  <div>
                    {stat.errors} erreur(s) / {stat.attempts} essai(s) ({rate} %)
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
