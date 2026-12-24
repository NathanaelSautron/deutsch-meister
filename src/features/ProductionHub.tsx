import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import type { Level } from '../domain/schemas';
import { computeMasteryStatus, type ConceptMasteryRecord } from '../domain/mastery';
import { PRODUCTION_SOURCE, PRODUCTION_UNITS, type ProductionUnit } from '../content/production-units';
import { db } from '../storage/db';
import { ClickableGermanText } from '../components/ClickableGermanText';
import { DrillRunner } from '../components/DrillRunner';
import { SourceBadge } from '../components/SourceBadge';
import { MASTERY_LABEL } from './DeclensionHub';

interface ProductionHubProps {
  capitalizationMode: CapitalizationMode;
  umlautMode?: UmlautMode;
  speechRate: number;
  soundEffectsEnabled: boolean;
  onBack: () => void;
}

const LEVELS: Array<Level | 'ALL'> = ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1'];

const UnitMethod: React.FC<{ unit: ProductionUnit }> = ({ unit }) => (
  <div className="space-y-2 text-sm">
    <ol className="list-decimal pl-5 space-y-1">
      {unit.method.map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ol>
    <p lang="de" className="font-semibold">
      <ClickableGermanText text={unit.example.from} /> → <ClickableGermanText text={unit.example.to} />
    </p>
    <p className="text-amber-900 dark:text-amber-200">
      <strong>Piège :</strong> {unit.frenchTrap}
    </p>
  </div>
);

/** Production à la phrase : transformer, relier ou reformuler des phrases entières. */
export const ProductionHub: React.FC<ProductionHubProps> = ({
  capitalizationMode,
  umlautMode = 'tolerant',
  speechRate,
  soundEffectsEnabled,
  onBack,
}) => {
  const [level, setLevel] = useState<Level | 'ALL'>('ALL');
  const [active, setActive] = useState<ProductionUnit | null>(null);
  const [mastery, setMastery] = useState<Record<string, ConceptMasteryRecord>>({});

  const loadMastery = useCallback(async () => {
    const list = await db.mastery.toArray();
    setMastery(Object.fromEntries(list.map((m) => [m.conceptId, m as ConceptMasteryRecord])));
  }, []);

  useEffect(() => {
    void loadMastery();
  }, [loadMastery]);

  if (active) {
    return (
      <DrillRunner
        key={active.id}
        title={`${active.level} · ${active.title}`}
        objective={active.objective}
        items={active.drills}
        ruleContent={<UnitMethod unit={active} />}
        capitalizationMode={capitalizationMode}
        umlautMode={umlautMode}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        completedStep="writing"
        backLabel="Retour aux phrases"
        onExit={() => {
          setActive(null);
          void loadMastery();
        }}
        onFinished={() => void loadMastery()}
      />
    );
  }

  const units = level === 'ALL' ? PRODUCTION_UNITS : PRODUCTION_UNITS.filter((u) => u.level === level);

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Retour à la grammaire
      </button>

      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Écrire des phrases entières</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Transforme, relie ou reformule. Dis ensuite chaque phrase à voix haute : c’est ce qui la rend disponible quand tu parles.
          </p>
        </div>
        <SourceBadge source={PRODUCTION_SOURCE} />
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrer par niveau">
        {LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            aria-pressed={level === lvl}
            onClick={() => setLevel(lvl)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold border min-h-[44px] min-w-[44px] cursor-pointer ${
              level === lvl
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {lvl === 'ALL' ? 'Tous niveaux' : lvl}
          </button>
        ))}
      </div>

      <ul className="space-y-3">
        {units.map((unit) => {
          const status = computeMasteryStatus(mastery[unit.conceptId]);
          return (
            <li
              key={unit.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 px-2 py-0.5 text-[11px] font-extrabold">
                    {unit.level}
                  </span>
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${MASTERY_LABEL[status].className}`}>
                    {MASTERY_LABEL[status].label}
                  </span>
                </div>
                <h2 className="font-bold text-base text-slate-900 dark:text-white">{unit.title}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">({unit.technicalHint})</p>
              </div>
              <div className="text-sm space-y-0.5">
                <p className="text-slate-600 dark:text-slate-400">
                  <ClickableGermanText text={unit.example.from} />
                </p>
                <p className="font-semibold">
                  → <ClickableGermanText text={unit.example.to} />
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActive(unit)}
                aria-label={`M’entraîner : ${unit.title}`}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                M’entraîner ({unit.drills.length} phrases)
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
