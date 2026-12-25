import React from 'react';
import { VolumeX } from 'lucide-react';

/** Explique pourquoi il n'y a pas de son, et comment y remédier. */
export const NoVoiceNotice: React.FC<{ onRetry?: () => void }> = ({ onRetry }) => (
  <div role="status" className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm text-amber-950 dark:text-amber-200 space-y-2">
    <p className="flex items-start gap-2">
      <VolumeX className="w-5 h-5 shrink-0" />
      <span>
        <strong>Aucune voix allemande n’est installée sur cet appareil.</strong> Cet exercice a besoin du son. Ajoute une voix « Allemand » dans les réglages de synthèse vocale de ton appareil, puis reviens ici.
      </span>
    </p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="rounded-xl border border-amber-400 dark:border-amber-700 px-4 py-2 text-sm font-semibold min-h-[44px] cursor-pointer"
      >
        Vérifier de nouveau
      </button>
    )}
  </div>
);
