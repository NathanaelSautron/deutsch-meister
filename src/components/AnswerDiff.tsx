import React from 'react';
import { matchedExpectedWords } from '../domain/sentenceProduction';

interface AnswerDiffProps {
  userAnswer: string;
  expectedAnswer: string;
}

/**
 * Affiche la réponse de l'utilisateur puis la bonne réponse en dessous
 * avec les différences surlignées mot par mot / caractère par caractère.
 */
export const AnswerDiff: React.FC<AnswerDiffProps> = ({ userAnswer, expectedAnswer }) => {
  const uWords = userAnswer.trim().split(/\s+/).filter(Boolean);
  const eWords = expectedAnswer.trim().split(/\s+/).filter(Boolean);
  const bare = (w: string) => w.replace(/[.,!?;:«»"()„“]/g, '');
  const matched = matchedExpectedWords(uWords, eWords, (a, b) => bare(a) === bare(b));

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 text-sm space-y-1.5">
      <div className="flex flex-wrap items-baseline gap-1.5">
        <span className="text-xs font-semibold text-slate-500 w-20 shrink-0">Ta réponse :</span>
        <span className="text-rose-700 dark:text-rose-300 line-through break-words">
          {userAnswer.trim() || '(vide)'}
        </span>
      </div>
      <div className="flex flex-wrap items-baseline gap-1.5">
        <span className="text-xs font-semibold text-slate-500 w-20 shrink-0">Attendu :</span>
        <span className="font-semibold text-slate-900 dark:text-white break-words">
          {eWords.map((word, idx) => {
            const matchesSamePos = matched[idx];
            return (
              <React.Fragment key={idx}>
                {matchesSamePos ? (
                  <span>{word}</span>
                ) : (
                  <mark className="rounded bg-amber-200 dark:bg-amber-800/80 text-slate-950 dark:text-amber-50 px-1 py-0.5 font-bold">
                    {word}
                  </mark>
                )}{' '}
              </React.Fragment>
            );
          })}
        </span>
      </div>
    </div>
  );
};
