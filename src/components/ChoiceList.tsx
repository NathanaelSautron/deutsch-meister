import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

interface ChoiceListProps {
  options: string[];
  onSelect: (index: number) => void;
  /** Index choisi par l'utilisateur (après réponse). */
  pickedIndex?: number | null;
  /** Index des bonnes réponses, affichés en vert une fois la réponse donnée. */
  correctIndices?: number[];
  /** Vrai une fois la réponse donnée : les options sont figées et colorées. */
  answered?: boolean;
  /** Affiche la ligne d'aide « Touches 1-n · Entrée ». */
  showKeyboardHint?: boolean;
  /** Mise en page compacte (boutons sur une ligne quand ils sont courts). */
  compact?: boolean;
  ariaLabel?: string;
}

/**
 * QCM numéroté, utilisable à la souris, au doigt ou au clavier (touches 1-4, cf. useChoiceHotkeys).
 * Les numéros sont visibles pour que le raccourci soit évident.
 */
export const ChoiceList: React.FC<ChoiceListProps> = ({
  options,
  onSelect,
  pickedIndex = null,
  correctIndices = [],
  answered = false,
  showKeyboardHint = true,
  compact = false,
  ariaLabel = 'Choix de réponse',
}) => {
  return (
    <div className="space-y-1.5">
      <div
        role="group"
        aria-label={ariaLabel}
        className={compact ? 'grid gap-2 grid-cols-1 sm:grid-cols-2' : 'grid gap-2.5'}
      >
        {options.map((opt, idx) => {
          const isCorrect = correctIndices.includes(idx);
          const isPicked = pickedIndex === idx;
          let tone =
            'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950';
          if (answered && isCorrect) {
            tone = 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100';
          } else if (answered && isPicked) {
            tone = 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-100';
          } else if (answered) {
            tone = 'border-slate-200 dark:border-slate-800 opacity-60';
          }
          return (
            <button
              key={`${opt}-${idx}`}
              type="button"
              disabled={answered}
              onClick={() => onSelect(idx)}
              aria-keyshortcuts={idx < 9 ? String(idx + 1) : undefined}
              className={`w-full text-left rounded-xl border px-3 py-2.5 text-base font-semibold min-h-[48px] flex items-center gap-3 transition ${tone} ${
                answered ? 'cursor-default' : 'cursor-pointer'
              }`}
            >
              <kbd
                aria-hidden="true"
                className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-sm font-bold text-slate-600 dark:text-slate-300 font-mono"
              >
                {idx + 1}
              </kbd>
              <span className="flex-1 min-w-0 break-words">{opt}</span>
              {answered && isCorrect && <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" aria-label="Bonne réponse" />}
              {answered && isPicked && !isCorrect && <XCircle className="w-5 h-5 shrink-0 text-rose-600" aria-label="Ta réponse" />}
            </button>
          );
        })}
      </div>
      {showKeyboardHint && (
        <p className="hidden md:block text-xs text-slate-500 dark:text-slate-400">
          Au clavier : touches <kbd className="font-mono font-semibold">1</kbd>–<kbd className="font-mono font-semibold">{Math.min(options.length, 9)}</kbd> pour répondre, <kbd className="font-mono font-semibold">Entrée</kbd> pour continuer.
        </p>
      )}
    </div>
  );
};
