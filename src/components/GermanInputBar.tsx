import React, { useRef } from 'react';

interface GermanInputBarProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  multiline?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  /** Place le curseur dans le champ à l'affichage (uniquement sur ordinateur, pour ne pas ouvrir le clavier mobile). */
  autoFocus?: boolean;
}

const SPECIAL_CHARS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'];

export const GermanInputBar: React.FC<GermanInputBarProps> = ({
  value,
  onChange,
  onSubmit,
  placeholder = 'Écris ta réponse en allemand…',
  multiline = false,
  disabled = false,
  ariaLabel = 'Champ de réponse en allemand',
  autoFocus = false,
}) => {
  const focusOnMount =
    autoFocus && typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  const insertChar = (ch: string) => {
    const el = inputRef.current;
    if (!el) {
      onChange(value + ch);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + ch + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

  return (
    <div className="space-y-2">
      {multiline ? (
        <textarea
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          onKeyDown={(e) => {
            // Exercice : Entrée valide (Maj + Entrée garde le retour à la ligne). Texte libre : comportement normal.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && onSubmit) {
              e.preventDefault();
              onSubmit();
            }
          }}
          rows={onSubmit ? 3 : 4}
          autoFocus={focusOnMount}
          autoCorrect={onSubmit ? 'off' : undefined}
          spellCheck={onSubmit ? false : undefined}
          lang="de"
          aria-label={ariaLabel}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500"
        />
      ) : (
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onSubmit) {
              e.preventDefault();
              onSubmit();
            }
          }}
          disabled={disabled}
          autoFocus={focusOnMount}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          lang="de"
          aria-label={ariaLabel}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500"
        />
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Caractères :</span>
        {SPECIAL_CHARS.map((ch) => (
          <button
            key={ch}
            type="button"
            disabled={disabled}
            onClick={() => insertChar(ch)}
            className="min-w-[2rem] h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-sm font-semibold text-slate-800 dark:text-slate-100 transition cursor-pointer"
          >
            {ch}
          </button>
        ))}
        <span className="text-xs text-slate-400 dark:text-slate-500 ml-auto">
          ae/oe/ue/ss acceptés (avec rappel)
        </span>
      </div>
    </div>
  );
};
