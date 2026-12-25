import React from 'react';
import type { Level } from '../domain/schemas';

export const LevelFilter: React.FC<{ levels: Level[]; value: Level; onChange: (level: Level) => void }> = ({
  levels,
  value,
  onChange,
}) => (
  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Choisir un niveau">
    {levels.map((lvl) => (
      <button
        key={lvl}
        type="button"
        aria-pressed={value === lvl}
        onClick={() => onChange(lvl)}
        className={`rounded-xl px-3 py-1.5 text-sm font-bold border min-h-[44px] min-w-[44px] cursor-pointer ${
          value === lvl
            ? 'bg-indigo-600 text-white border-indigo-600'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
        }`}
      >
        {lvl}
      </button>
    ))}
  </div>
);
