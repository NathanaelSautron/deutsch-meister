import React from 'react';
import { useDictionary } from './DictionaryProvider';

interface ClickableGermanTextProps {
  text: string;
  className?: string;
  /** Traite le mot sur place ; renvoie faux pour ouvrir le dictionnaire. */
  onWord?: (word: string) => boolean;
}

const WORD_SPLIT_RE = /(\p{L}{2,})/gu;

/**
 * Rend une phrase allemande dont chaque mot (hors blancs « ___ » et ponctuation)
 * est cliquable pour ouvrir instantanément sa fiche et l'ajouter aux révisions.
 */
export const ClickableGermanText: React.FC<ClickableGermanTextProps> = ({
  text,
  className,
  onWord,
}) => {
  const { inspectWord } = useDictionary();
  const parts = text.split(WORD_SPLIT_RE);
  const open = (word: string) => {
    if (!onWord?.(word)) inspectWord(word);
  };

  return (
    <span lang="de" className={className}>
      {parts.map((part, idx) => {
        if (!part || !/^\p{L}{2,}$/u.test(part)) {
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        return (
          <span
            key={idx}
            role="button"
            tabIndex={0}
            title={`Voir la fiche de « ${part} »`}
            onClick={(e) => {
              e.stopPropagation();
              open(part);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                open(part);
              }
            }}
            className="rounded px-0.5 -mx-0.5 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/50 hover:underline decoration-dotted decoration-indigo-500 underline-offset-4 cursor-pointer transition-colors"
          >
            {part}
          </span>
        );
      })}
    </span>
  );
};
