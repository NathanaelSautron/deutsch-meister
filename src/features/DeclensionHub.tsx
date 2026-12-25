import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ArrowRight, Play, Shuffle, Sparkles, Table2, Info } from 'lucide-react';
import { DECLENSION_UNITS, DECLENSION_UNIT_BY_ID, type DeclensionUnit } from '../content/declension-units';
import { DECLENSION_TABLES, PERSONAL_PRONOUNS } from '../domain/declensions';
import { computeMasteryStatus, type ConceptMasteryRecord, type MasteryStatus } from '../domain/mastery';
import { GENDER_STYLE, type GrammaticalCase, type Level } from '../domain/schemas';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import { db } from '../storage/db';
import { DrillRunner, type DrillItem } from '../components/DrillRunner';
import { GenderChallenge } from './GenderChallenge';

interface DeclensionHubProps {
  level: Level;
  capitalizationMode: CapitalizationMode;
  umlautMode?: UmlautMode;
  speechRate: number;
  soundEffectsEnabled: boolean;
}

export const MASTERY_LABEL: Record<MasteryStatus, { label: string; className: string }> = {
  non_vu: { label: 'Pas commencé', className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  vu: { label: 'Découvert', className: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200' },
  en_cours: { label: 'En cours', className: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200' },
  maitrise: { label: 'Maîtrisé', className: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' },
};

const MIX_SIZE = 12;

function shuffled<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Tableau compact d'une unité, réutilisé dans la fiche et dans « Revoir la règle ». */
const UnitRule: React.FC<{ unit: DeclensionUnit }> = ({ unit }) => (
  <div className="space-y-3">
    <ul className="space-y-1.5 text-sm text-slate-800 dark:text-slate-200 leading-relaxed list-disc pl-5">
      {unit.rule.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
    {unit.table && (
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/60 text-left text-slate-600 dark:text-slate-300">
              {unit.table.headers.map((h, i) => (
                <th key={`${h}-${i}`} scope="col" className="px-2.5 py-2 font-semibold whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {unit.table.rows.map((row, ri) => (
              <tr key={ri} className="border-t border-slate-100 dark:border-slate-800">
                {row.map((cell, ci) => (
                  <td key={ci} lang={ci === 0 ? 'fr' : 'de'} className={`px-2.5 py-2 whitespace-nowrap ${ci === 0 ? 'font-semibold' : ''}`}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
      <strong>Piège francophone :</strong> {unit.frenchTrap}
    </div>
  </div>
);

export const DeclensionHub: React.FC<DeclensionHubProps> = ({
  level,
  capitalizationMode,
  umlautMode = 'tolerant',
  speechRate,
  soundEffectsEnabled,
}) => {
  const [mastery, setMastery] = useState<Record<string, ConceptMasteryRecord>>({});
  const [openUnitId, setOpenUnitId] = useState<string>('');
  const [session, setSession] = useState<{ title: string; objective: string; items: DrillItem[]; unit?: DeclensionUnit } | null>(null);
  const [showTables, setShowTables] = useState(false);
  const [showChallenge, setShowChallenge] = useState(false);

  const loadMastery = useCallback(async () => {
    const list = await db.mastery.toArray();
    setMastery(Object.fromEntries(list.map((m) => [m.conceptId, m as ConceptMasteryRecord])));
  }, []);

  useEffect(() => {
    void loadMastery();
  }, [loadMastery]);

  const statusOf = useCallback((u: DeclensionUnit) => computeMasteryStatus(mastery[u.conceptId]), [mastery]);

  const recommended = useMemo(
    () => DECLENSION_UNITS.find((u) => statusOf(u) === 'non_vu' || statusOf(u) === 'vu') ?? DECLENSION_UNITS.find((u) => statusOf(u) !== 'maitrise'),
    [statusOf]
  );

  const counts = useMemo(() => {
    const c = { maitrise: 0, en_cours: 0, started: 0 };
    for (const u of DECLENSION_UNITS) {
      const s = statusOf(u);
      if (s === 'maitrise') c.maitrise++;
      if (s === 'en_cours') c.en_cours++;
      if (s !== 'non_vu') c.started++;
    }
    return c;
  }, [statusOf]);

  const startUnit = (unit: DeclensionUnit) =>
    setSession({ title: `${unit.level} · ${unit.title}`, objective: unit.objective, items: shuffled(unit.drills), unit });

  const startMix = () => {
    // Entraînement entrelacé : uniquement les notions déjà abordées (sinon les unités A1).
    const started = DECLENSION_UNITS.filter((u) => statusOf(u) !== 'non_vu');
    const pool = started.length >= 2 ? started : DECLENSION_UNITS.filter((u) => u.level === 'A1');
    const perUnit = Math.max(1, Math.ceil(MIX_SIZE / pool.length));
    const items = shuffled(pool.flatMap((u) => shuffled(u.drills).slice(0, perUnit))).slice(0, MIX_SIZE);
    setSession({
      title: 'Entraînement mélangé',
      objective: 'Reconnaître seul·e quelle règle s’applique quand les notions sont mélangées, comme à l’examen.',
      items,
    });
  };

  if (showChallenge) {
    return (
      <GenderChallenge
        level={level}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        onBack={() => setShowChallenge(false)}
      />
    );
  }

  if (session) {
    return (
      <DrillRunner
        key={session.title + session.items.map((i) => i.id).join()}
        title={session.title}
        objective={session.objective}
        items={session.items}
        ruleContent={session.unit ? <UnitRule unit={session.unit} /> : undefined}
        capitalizationMode={capitalizationMode}
        umlautMode={umlautMode}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        completedStep="declension"
        backLabel="Retour aux déclinaisons"
        onExit={() => {
          setSession(null);
          void loadMastery();
        }}
        onFinished={() => void loadMastery()}
      />
    );
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Déclinaisons</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Articles, pronoms et adjectifs aux quatre cas, de A1 à B2. Une notion à la fois, dans l’ordre conseillé.
        </p>
      </div>

      {/* Progression du module */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold">Ta progression</span>
          <span className="text-slate-600 dark:text-slate-400">
            {counts.maitrise} maîtrisée{counts.maitrise > 1 ? 's' : ''} · {counts.en_cours} en cours · {DECLENSION_UNITS.length} notions
          </span>
        </div>
        <div className="flex gap-1" aria-hidden="true">
          {DECLENSION_UNITS.map((u) => {
            const s = statusOf(u);
            const color =
              s === 'maitrise' ? 'bg-emerald-500' : s === 'en_cours' ? 'bg-amber-400' : s === 'vu' ? 'bg-sky-400' : 'bg-slate-200 dark:bg-slate-700';
            return <div key={u.id} className={`h-2 flex-1 rounded-full ${color}`} title={u.title} />;
          })}
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          {recommended && (
            <button
              type="button"
              onClick={() => startUnit(recommended)}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-3 text-sm font-bold min-h-[48px] cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span className="truncate">Continuer : {recommended.title}</span>
            </button>
          )}
          <button
            type="button"
            onClick={startMix}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold min-h-[48px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Shuffle className="w-4 h-4" /> Entraînement mélangé
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          « Maîtrisé » = au moins 85 % de réussite lors de deux séances d’au moins 5 réponses, espacées d’au moins 7 jours.
        </p>
      </div>

      <button
        type="button"
        onClick={() => setShowChallenge(true)}
        className="w-full flex items-center justify-between gap-3 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/40 px-4 py-3 text-left text-sm min-h-[48px] cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950"
      >
        <span>
          <strong>Défi genre 60 s</strong> : <span lang="de">der, die</span> ou <span lang="de">das</span>, le plus vite possible.
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
          Jouer <ArrowRight className="w-4 h-4" />
        </span>
      </button>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {(['der', 'die', 'das', 'plural'] as const).map((g) => (
          <span key={g} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold ${GENDER_STYLE[g].badgeClass}`}>
            <span aria-hidden="true">{GENDER_STYLE[g].symbol}</span> {GENDER_STYLE[g].label}
          </span>
        ))}
      </div>

      {/* Unités dans l'ordre pédagogique */}
      <ol className="space-y-3">
        {DECLENSION_UNITS.map((unit, idx) => {
          const isOpen = openUnitId === unit.id;
          const status = statusOf(unit);
          const missingPrereqs = unit.prerequisites.filter((p) => computeMasteryStatus(mastery[DECLENSION_UNIT_BY_ID[p]?.conceptId]) === 'non_vu');
          const lastSession = mastery[unit.conceptId]?.dailySessions?.at(-1);
          return (
            <li key={unit.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => setOpenUnitId(isOpen ? '' : unit.id)}
                aria-expanded={isOpen}
                className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left min-h-[56px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-400">{idx + 1}.</span>
                    <span className="rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 px-2 py-0.5 text-[11px] font-extrabold">{unit.level}</span>
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${MASTERY_LABEL[status].className}`}>{MASTERY_LABEL[status].label}</span>
                  </div>
                  <p className="font-bold text-base text-slate-900 dark:text-white">{unit.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">({unit.technicalHint})</p>
                </div>
                {isOpen ? <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" /> : <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />}
              </button>

              {isOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-3 space-y-4 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-sm">
                    <strong>Objectif :</strong> {unit.objective}
                  </p>
                  {missingPrereqs.length > 0 && (
                    <p className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      Conseillé d’abord : {missingPrereqs.map((p) => DECLENSION_UNIT_BY_ID[p]?.title).join(' · ')}
                    </p>
                  )}
                  <UnitRule unit={unit} />
                  {lastSession && (
                    <p className="text-xs text-slate-500">
                      Dernière séance ({lastSession.date}) : {lastSession.correct} / {lastSession.total} bonnes réponses.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => startUnit(unit)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" /> M’entraîner ({unit.drills.length} questions)
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {/* Tableaux de référence */}
      <div>
        <button
          type="button"
          onClick={() => setShowTables((v) => !v)}
          aria-expanded={showTables}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:underline min-h-[44px] cursor-pointer"
        >
          <Table2 className="w-4 h-4" />
          {showTables ? 'Masquer les tableaux complets' : 'Voir tous les tableaux de déclinaison'}
        </button>
        {showTables && (
          <div className="mt-2 space-y-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            {DECLENSION_TABLES.map((table) => (
              <div key={table.id} className="space-y-1.5">
                <h3 className="font-bold text-sm">{table.title}</h3>
                <p className="text-xs text-slate-500">{table.subtitle}</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                        <th scope="col" className="py-1.5 pr-2">Cas</th>
                        <th scope="col" className="py-1.5 px-2">▲ M</th>
                        <th scope="col" className="py-1.5 px-2">● F</th>
                        <th scope="col" className="py-1.5 px-2">■ N</th>
                        <th scope="col" className="py-1.5 px-2">◆◆ Pl</th>
                      </tr>
                    </thead>
                    <tbody lang="de">
                      {(['Nominativ', 'Akkusativ', 'Dativ', 'Genitiv'] as GrammaticalCase[]).map((c) => (
                        <tr key={c} className="border-b border-slate-100 dark:border-slate-800/70">
                          <td className="py-1.5 pr-2 font-semibold">{c}</td>
                          <td className="py-1.5 px-2">{table.rows[c].M}</td>
                          <td className="py-1.5 px-2">{table.rows[c].F}</td>
                          <td className="py-1.5 px-2">{table.rows[c].N}</td>
                          <td className="py-1.5 px-2">{table.rows[c].Pl}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
            <div className="space-y-1.5">
              <h3 className="font-bold text-sm">Pronoms personnels</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse" lang="de">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                      <th scope="col" className="py-1.5 pr-2">Nominatif</th>
                      <th scope="col" className="py-1.5 px-2">Accusatif</th>
                      <th scope="col" className="py-1.5 px-2">Datif</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PERSONAL_PRONOUNS.map((p) => (
                      <tr key={p.nom} className="border-b border-slate-100 dark:border-slate-800/70">
                        <td className="py-1.5 pr-2 font-semibold">{p.nom}</td>
                        <td className="py-1.5 px-2">{p.akk}</td>
                        <td className="py-1.5 px-2">{p.dat}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
