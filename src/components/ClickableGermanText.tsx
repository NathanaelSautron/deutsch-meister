import React from 'react';
import { useDictionary } from './DictionaryProvider';

interface ClickableGermanTextProps {
  text: string;
  className?: string;
}

const WORD_SPLIT_RE = /([A-Za-zÄÖÜäöüß]{2,})/g;

/**
 * Rend une phrase allemande dont chaque mot (hors blancs « ___ » et ponctuation)
 * est cliquable pour ouvrir instantanément sa fiche et l'ajouter aux révisions.
 */
export const ClickableGermanText: React.FC<ClickableGermanTextProps> = ({
  text,
  className,
}) => {
  const { inspectWord } = useDictionary();
  const parts = text.split(WORD_SPLIT_RE);

  return (
    <span lang="de" className={className}>
      {parts.map((part, idx) => {
        if (!part || !/^[A-Za-zÄÖÜäöüß]{2,}$/.test(part)) {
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
              inspectWord(part);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                inspectWord(part);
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
