import React, { useState } from 'react';
import { Info } from 'lucide-react';
import type { SourceRef } from '../domain/schemas';

/** Remplace les noms de fichiers internes par des mots simples (aucun jargon technique à l'écran). */
export function plainNote(note: string): string {
  return note.replace(
    /(?:sources\/donnees\/)?(?:noms|verbes)\.csv(?:\s+et\s+(?:sources\/donnees\/)?(?:noms|verbes)\.csv)?/gi,
    'le dictionnaire'
  );
}

/**
 * Affiche la source ou la mention « Généré par IA, à vérifier »
 * discrètement derrière une petite icône d'information.
 */
export const SourceBadge: React.FC<{ source: SourceRef }> = ({ source }) => {
  const [open, setOpen] = useState(false);
  const isVerified = source.origin === 'file';
  const note = source.note ? plainNote(source.note) : undefined;
  const isOwn = source.origin === 'user';
  const label = isOwn
    ? 'Ajouté par toi'
    : isVerified
    ? `Contenu vérifié (${note ?? 'dictionnaire de référence'})`
    : 'Généré par IA, à vérifier';

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        aria-label={label}
        title={label}
        className="inline-flex items-center justify-center w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
      >
        <Info className="w-4 h-4" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute right-0 top-8 z-40 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-700 dark:text-slate-200 shadow-lg"
        >
          {isOwn ? (
            <>
              <strong>Ajouté par toi</strong>
              {note ? ` — ${note}` : ''}
            </>
          ) : isVerified ? (
            <>
              <strong className="text-emerald-700 dark:text-emerald-400">Vérifié</strong>
              {note ? ` — ${note}` : ''}
            </>
          ) : (
            <>
              <strong className="text-amber-700 dark:text-amber-400">Généré par IA, à vérifier</strong>
              {note ? ` — ${note}` : ''}
            </>
          )}
        </span>
      )}
    </span>
  );
};
