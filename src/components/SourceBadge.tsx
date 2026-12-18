import React from 'react';
import type { SourceRef } from '../domain/schemas';

export const SourceBadge: React.FC<{ source: SourceRef }> = ({ source }) => {
  const isVerified = source.origin === 'file';
  return (
    <span
      title={source.note ?? ''}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium border ${
        isVerified
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
          : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
      }`}
    >
      <span aria-hidden="true">{isVerified ? '✓' : '⚠'}</span>
      {isVerified
        ? `Source : ${source.file?.replace('sources/', '') ?? 'fichier local'}`
        : 'Généré par IA, à vérifier'}
    </span>
  );
};
