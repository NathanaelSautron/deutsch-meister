import React, { useState } from 'react';
import { ArrowLeft, Undo2 } from 'lucide-react';
import { PLACEMENT_BANK } from '../content/placement-questions';
import {
  isAnswerCorrect,
  MAX_QUESTIONS,
  nextPlacementQuestion,
  recommendedLevel,
  shufflePlacementBank,
  type PlacementAnswer,
} from '../domain/placement';
import type { Level } from '../domain/schemas';
import { useChoiceHotkeys } from '../hooks/useChoiceHotkeys';
import { ChoiceList } from './ChoiceList';
import { SourceBadge } from './SourceBadge';

interface PlacementTestProps {
  /** Appelé quand l'apprenant accepte un niveau : rien n'est modifié avant. */
  onAccept: (level: Level) => Promise<void>;
  onCancel: () => void;
}

const ORDER: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const DONT_KNOW = 'Je ne sais pas';

/** Test de positionnement : une question par écran, choisie selon les réponses précédentes. */
export const PlacementTest: React.FC<PlacementTestProps> = ({ onAccept, onCancel }) => {
  const [bank] = useState(() => shufflePlacementBank(PLACEMENT_BANK));
  const [answers, setAnswers] = useState<PlacementAnswer[]>([]);
  const [saving, setSaving] = useState(false);

  const question = nextPlacementQuestion(bank, answers);

  const answer = (idx: number) => {
    if (!question) return;
    setAnswers((list) => {
      // Double appui rapide : la question a déjà reçu sa réponse.
      if (list.some((a) => a.question.id === question.id)) return list;
      return [...list, { question, picked: idx < question.options.length ? idx : null }];
    });
  };

  useChoiceHotkeys({
    enabled: Boolean(question),
    optionCount: question ? question.options.length + 1 : 0,
    onSelect: answer,
  });

  const undo = () => setAnswers((list) => list.slice(0, -1));

  const accept = async (level: Level) => {
    setSaving(true);
    try {
      await onAccept(level);
    } finally {
      setSaving(false);
    }
  };

  const header = (
    <div className="flex items-center justify-between gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Quitter
      </button>
      {answers.length > 0 && (
        <button
          type="button"
          onClick={undo}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
        >
          <Undo2 className="w-4 h-4" /> Dernière réponse
        </button>
      )}
    </div>
  );

  if (question) {
    return (
      <div className="space-y-4">
        {header}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Question {answers.length + 1} · {MAX_QUESTIONS} au maximum
            </p>
            <SourceBadge source={{ origin: 'ai_unverified' }} />
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-indigo-600 transition-all motion-reduce:transition-none"
              style={{ width: `${(answers.length / MAX_QUESTIONS) * 100}%` }}
            />
          </div>
        </div>
        <div aria-live="polite" className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300">{question.instruction}</h2>
          {question.textDe && (
            <p lang="de" className="text-lg font-bold text-slate-900 dark:text-white break-words">
              {question.textDe}
            </p>
          )}
        </div>
        <ChoiceList key={question.id} options={[...question.options, DONT_KNOW]} onSelect={answer} showKeyboardHint={false} />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Ne devine pas : « {DONT_KNOW} » donne un résultat plus juste.
          <span className="hidden md:inline"> Au clavier : touches 1 à {question.options.length + 1}.</span>
        </p>
      </div>
    );
  }

  const level = recommendedLevel(answers);
  const lower = ORDER[ORDER.indexOf(level) - 1];
  const missed = answers.filter((a) => !isAnswerCorrect(a));

  return (
    <div className="space-y-4">
      {header}
      <div className="text-center space-y-2" role="status">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Point de départ conseillé</p>
        <p className="text-5xl font-extrabold text-indigo-600 dark:text-indigo-400">{level}</p>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {lower
            ? `Les bases jusqu’à ${lower} semblent acquises : tu peux commencer au niveau ${level}.`
            : 'On reprend les bases pas à pas : c’est le meilleur moyen d’avancer vite.'}
        </p>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void accept(level)}
          className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-4 py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
        >
          Commencer en {level}
        </button>
        {lower && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void accept(lower)}
            className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
          >
            Je préfère consolider en {lower}
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        C’est une estimation, pas un niveau officiel : elle porte sur la grammaire, le vocabulaire et la lecture, pas sur l’oral. Tous les niveaux restent ouverts.
      </p>

      {missed.length > 0 && (
        <details className="rounded-xl border border-slate-200 dark:border-slate-800 px-4">
          <summary className="cursor-pointer py-3 text-sm font-semibold min-h-[44px]">
            Voir les bonnes réponses ({missed.length})
          </summary>
          <ul className="space-y-3 pb-4">
            {missed.map(({ question: q, picked }) => (
              <li key={q.id} className="text-sm space-y-0.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">{q.instruction}</p>
                {q.textDe && <p lang="de">{q.textDe}</p>}
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">{q.options[q.correctIndex]}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ta réponse : {picked === null ? DONT_KNOW.toLowerCase() : q.options[picked]}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};
