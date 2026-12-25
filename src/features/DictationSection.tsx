import React, { useCallback, useEffect, useState } from 'react';
import { Headphones } from 'lucide-react';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import type { Level } from '../domain/schemas';
import { computeMasteryStatus, type ConceptMasteryRecord } from '../domain/mastery';
import { DICTATION_SOURCE, DICTATION_UNITS, type DictationUnit } from '../content/dictation-units';
import { db } from '../storage/db';
import { DrillRunner } from '../components/DrillRunner';
import { LevelFilter } from '../components/LevelFilter';
import { NoVoiceNotice } from '../components/NoVoiceNotice';
import { SourceBadge } from '../components/SourceBadge';
import { useGermanVoice } from '../hooks/useGermanVoice';
import { MASTERY_LABEL } from './DeclensionHub';

interface DictationSectionProps {
  level: Level;
  capitalizationMode: CapitalizationMode;
  umlautMode: UmlautMode;
  speechRate: number;
  soundEffectsEnabled: boolean;
  /** Une série a pu ajouter des erreurs au carnet. */
  onProgress: () => void;
}

const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

/** Dictées ciblées : une série par difficulté d'écoute. */
export const DictationSection: React.FC<DictationSectionProps> = ({
  level: startLevel,
  capitalizationMode,
  umlautMode,
  speechRate,
  soundEffectsEnabled,
  onProgress,
}) => {
  const [level, setLevel] = useState<Level>(startLevel === 'C2' ? 'C1' : startLevel);
  const [active, setActive] = useState<DictationUnit | null>(null);
  const [mastery, setMastery] = useState<Record<string, ConceptMasteryRecord>>({});
  const voice = useGermanVoice();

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
        ruleContent={
          <ul className="list-disc pl-5 space-y-1 text-sm">
            {active.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        }
        capitalizationMode={capitalizationMode}
        umlautMode={umlautMode}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        completedStep="writing"
        backLabel="Retour aux dictées"
        onExit={() => {
          setActive(null);
          void loadMastery();
          onProgress();
        }}
        onFinished={() => void loadMastery()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Dictées</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Chaque série vise une différence difficile à entendre pour un francophone. Réécoute autant que tu veux, même lentement.
          </p>
        </div>
        <SourceBadge source={DICTATION_SOURCE} />
      </div>

      {voice.status === 'missing' && <NoVoiceNotice onRetry={voice.recheck} />}

      <LevelFilter levels={LEVELS} value={level} onChange={setLevel} />

      <ul className="space-y-3">
        {DICTATION_UNITS.filter((u) => u.level === level).map((unit) => {
          const status = computeMasteryStatus(mastery[unit.conceptId]);
          return (
            <li key={unit.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="space-y-1">
                <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${MASTERY_LABEL[status].className}`}>
                  {MASTERY_LABEL[status].label}
                </span>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">{unit.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">({unit.contrast})</p>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300">{unit.objective}</p>
              <button
                type="button"
                disabled={voice.status !== 'ready'}
                onClick={() => setActive(unit)}
                aria-label={`Commencer la dictée : ${unit.title}`}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-default text-white px-5 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
              >
                <Headphones className="w-4 h-4" /> Commencer ({unit.drills.length} phrases)
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
