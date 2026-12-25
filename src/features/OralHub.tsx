import React, { useState } from 'react';
import { AudioLines, Headphones, Mic } from 'lucide-react';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import type { Level } from '../domain/schemas';
import { DictationSection } from './DictationSection';
import { ShadowingSection } from './ShadowingSection';
import { SpeakingAndListening } from './SpeakingAndListening';

type Section = 'shadow' | 'dictation' | 'free';

const SECTIONS: Array<{ id: Section; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'shadow', label: 'Répéter', icon: AudioLines },
  { id: 'dictation', label: 'Dictée', icon: Headphones },
  { id: 'free', label: 'Oral libre', icon: Mic },
];

interface OralHubProps {
  level: Level;
  capitalizationMode: CapitalizationMode;
  umlautMode: UmlautMode;
  speechRate: number;
  soundEffectsEnabled: boolean;
  onSpeechRateChange: (rate: number) => void;
  onProgress: () => void;
}

/** Tout ce qui passe par l'oreille et la voix : répéter, écrire sous la dictée, parler librement. */
export const OralHub: React.FC<OralHubProps> = ({
  level,
  capitalizationMode,
  umlautMode,
  speechRate,
  soundEffectsEnabled,
  onSpeechRateChange,
  onProgress,
}) => {
  const [section, setSection] = useState<Section>('shadow');

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Choisir une activité orale" className="grid grid-cols-3 gap-1.5">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={section === s.id}
            onClick={() => setSection(s.id)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer ${
              section === s.id
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <s.icon className="w-4 h-4 shrink-0" /> {s.label}
          </button>
        ))}
      </div>

      {section === 'shadow' && <ShadowingSection level={level} speechRate={speechRate} />}
      {section === 'dictation' && (
        <DictationSection
          level={level}
          capitalizationMode={capitalizationMode}
          umlautMode={umlautMode}
          speechRate={speechRate}
          soundEffectsEnabled={soundEffectsEnabled}
          onProgress={onProgress}
        />
      )}
      {section === 'free' && <SpeakingAndListening speechRate={speechRate} onSpeechRateChange={onSpeechRateChange} />}
    </div>
  );
};
