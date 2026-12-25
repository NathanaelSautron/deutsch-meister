import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Play, Volume2 } from 'lucide-react';
import { speakGerman } from '../audio/speech';
import { CARD, PRIMARY_BTN } from '../components/cardStyles';
import { ClickableGermanText } from '../components/ClickableGermanText';
import { DrillRunner } from '../components/DrillRunner';
import { SourceBadge } from '../components/SourceBadge';
import { FALSE_FRIENDS_SOURCE, FALSE_FRIEND_UNITS, type FalseFriend, type FalseFriendUnit } from '../content/false-friends';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import { computeMasteryStatus, type ConceptMasteryRecord } from '../domain/mastery';
import { db } from '../storage/db';
import { MASTERY_LABEL } from './DeclensionHub';

interface FalseFriendsHubProps {
  capitalizationMode: CapitalizationMode;
  umlautMode: UmlautMode;
  speechRate: number;
  soundEffectsEnabled: boolean;
  onBack: () => void;
}

const Sentence: React.FC<{ de: string; fr: string }> = ({ de, fr }) => (
  <div>
    <p lang="de" className="text-base font-semibold"><ClickableGermanText text={de} /></p>
    <p className="text-sm text-slate-600 dark:text-slate-400">{fr}</p>
  </div>
);

const WordCard: React.FC<{ word: FalseFriend; speechRate: number }> = ({ word, speechRate }) => (
  <li className="border-t border-slate-100 dark:border-slate-800 py-4 space-y-2">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 lang="de" className="text-lg font-bold break-words">{word.de}</h3>
        <p className="text-base text-indigo-700 dark:text-indigo-300">{word.means}</p>
      </div>
      <button
        type="button"
        onClick={() => speakGerman(`${word.de}. ${word.example.de}`, { rate: speechRate })}
        aria-label={`Écouter « ${word.de} »`}
        className="shrink-0 w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 flex items-center justify-center cursor-pointer"
      >
        <Volume2 className="w-5 h-5" />
      </button>
    </div>
    <Sentence {...word.example} />
    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 space-y-2">
      <p className="text-sm text-amber-950 dark:text-amber-200">
        <strong>Piège :</strong> « {word.lookalike} » se dit <strong lang="de">{word.real}</strong>.{word.note ? ` ${word.note}` : ''}
      </p>
      <Sentence {...word.contrast} />
    </div>
  </li>
);

/** Rappel affichable pendant la série. */
const Reminder: React.FC<{ unit: FalseFriendUnit }> = ({ unit }) => (
  <ul className="text-sm space-y-1">
    {unit.words.map((w) => (
      <li key={w.id}>
        <strong lang="de">{w.de}</strong> : {w.means} ({w.lookalike} = <span lang="de">{w.real}</span>)
      </li>
    ))}
  </ul>
);

/** Faux amis : lire les pièges d'une série, puis s'entraîner. */
export const FalseFriendsHub: React.FC<FalseFriendsHubProps> = ({ capitalizationMode, umlautMode, speechRate, soundEffectsEnabled, onBack }) => {
  const [active, setActive] = useState<FalseFriendUnit | null>(null);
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
        ruleContent={<Reminder unit={active} />}
        capitalizationMode={capitalizationMode}
        umlautMode={umlautMode}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        completedStep="vocab"
        backLabel="Retour aux faux amis"
        onExit={() => {
          setActive(null);
          void loadMastery();
        }}
        onFinished={() => void loadMastery()}
      />
    );
  }

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Retour à la grammaire
      </button>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Faux amis</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Ces mots ressemblent au français, mais veulent dire autre chose. Lis une série, puis entraîne-toi : elle reviendra dans tes révisions.
          </p>
        </div>
        <SourceBadge source={FALSE_FRIENDS_SOURCE} />
      </div>

      {FALSE_FRIEND_UNITS.map((unit) => {
        const status = computeMasteryStatus(mastery[unit.conceptId]);
        return (
          <section key={unit.id} aria-label={unit.title} className={CARD}>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 px-2 py-0.5 text-[11px] font-extrabold">{unit.level}</span>
                <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${MASTERY_LABEL[status].className}`}>{MASTERY_LABEL[status].label}</span>
              </div>
              <h2 className="text-lg font-bold">{unit.title}</h2>
              <p lang="de" className="text-sm text-slate-600 dark:text-slate-400">{unit.words.map((w) => w.de).join(' · ')}</p>
            </div>
            <details>
              <summary className="min-h-[44px] flex items-center text-sm font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer">
                Lire les {unit.words.length} pièges
              </summary>
              <ul>
                {unit.words.map((w) => <WordCard key={w.id} word={w} speechRate={speechRate} />)}
              </ul>
            </details>
            <button type="button" onClick={() => setActive(unit)} aria-label={`M’entraîner : ${unit.title}`} className={`${PRIMARY_BTN} w-full sm:w-auto`}>
              <Play className="w-4 h-4 fill-current" /> M’entraîner ({unit.drills.length} phrases)
            </button>
          </section>
        );
      })}
    </div>
  );
};
