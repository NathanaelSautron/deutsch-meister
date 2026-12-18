import React, { useEffect, useState } from 'react';
import {
  CalendarCheck,
  BookA,
  Table2,
  GraduationCap,
  Mic,
  BookOpen,
  Award,
  Gamepad2,
  BarChart3,
  Moon,
  Sun,
} from 'lucide-react';
import {
  DEFAULT_PROFILE,
  getOrCreateProfile,
  patchProfile,
  type UserProfileRecord,
} from './storage/db';
import { DailySession } from './features/DailySession';
import { VocabularyModule } from './features/VocabularyModule';
import { DeclensionWorkshop } from './features/DeclensionWorkshop';
import { GrammarAndConjugation } from './features/GrammarAndConjugation';
import { SpeakingAndListening } from './features/SpeakingAndListening';
import { ReadingAndWriting } from './features/ReadingAndWriting';
import { GoetheAndErrors } from './features/GoetheAndErrors';
import { PlayAndStory } from './features/PlayAndStory';
import { DashboardAndSettings } from './features/DashboardAndSettings';

type TabKey =
  | 'daily'
  | 'vocab'
  | 'declension'
  | 'grammar'
  | 'speaking'
  | 'reading'
  | 'goethe'
  | 'play'
  | 'dashboard';

const NAV_ITEMS: Array<{ id: TabKey; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'daily', label: 'Séance du jour', icon: CalendarCheck },
  { id: 'vocab', label: 'Vocabulaire', icon: BookA },
  { id: 'declension', label: 'Déclinaisons', icon: Table2 },
  { id: 'grammar', label: 'Grammaire', icon: GraduationCap },
  { id: 'speaking', label: 'Oral & Écoute', icon: Mic },
  { id: 'reading', label: 'Lecture & Écrit', icon: BookOpen },
  { id: 'goethe', label: 'Goethe & Erreurs', icon: Award },
  { id: 'play', label: 'Histoire & Jeux', icon: Gamepad2 },
  { id: 'dashboard', label: 'Suivi & Réglages', icon: BarChart3 },
];

export function App() {
  const [tab, setTab] = useState<TabKey>('daily');
  const [profile, setProfile] = useState<UserProfileRecord>(DEFAULT_PROFILE);

  const loadProfile = async () => {
    const p = await getOrCreateProfile();
    setProfile(p);
  };

  useEffect(() => {
    void loadProfile();
  }, [tab]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', profile.darkMode);
  }, [profile.darkMode]);

  const updateProfile = async (patch: Partial<UserProfileRecord>) => {
    const { id: _ignored, ...safePatch } = patch;
    const updated = await patchProfile(safePatch);
    setProfile(updated);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white font-black text-xs tracking-tight">
              DE
            </span>
            <div>
              <span className="font-extrabold text-sm sm:text-base tracking-tight">
                DeutschMeister
              </span>
              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 ml-2">
                A1 → C2 · Oral courant & Goethe ≥ 90
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-semibold">
              Est. {profile.estimatedLevel} · Série {profile.streakDays} j
            </span>
            <button
              type="button"
              onClick={() => void updateProfile({ darkMode: !profile.darkMode })}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label={profile.darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
            >
              {profile.darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Navigation scrollable sur mobile, complète sur desktop */}
        <nav
          aria-label="Modules principaux"
          className="max-w-6xl mx-auto px-4 pb-2 flex items-center gap-1 overflow-x-auto lg:overflow-x-visible lg:flex-wrap"
        >
          {NAV_ITEMS.map((item) => {
            const active = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {tab === 'daily' && (
          <DailySession
            profile={profile}
            onChangeDuration={(dailyMinutes) => void updateProfile({ dailyMinutes })}
            onNavigate={setTab}
          />
        )}
        {tab === 'vocab' && (
          <VocabularyModule
            capitalizationMode={profile.capitalizationMode}
            speechRate={profile.speechRate}
          />
        )}
        {tab === 'declension' && (
          <DeclensionWorkshop capitalizationMode={profile.capitalizationMode} />
        )}
        {tab === 'grammar' && (
          <GrammarAndConjugation
            capitalizationMode={profile.capitalizationMode}
            speechRate={profile.speechRate}
          />
        )}
        {tab === 'speaking' && (
          <SpeakingAndListening
            speechRate={profile.speechRate}
            onSpeechRateChange={(speechRate) => void updateProfile({ speechRate })}
          />
        )}
        {tab === 'reading' && <ReadingAndWriting speechRate={profile.speechRate} />}
        {tab === 'goethe' && (
          <GoetheAndErrors
            targetExamLevel={profile.targetExamLevel}
            targetExamDate={profile.targetExamDate}
          />
        )}
        {tab === 'play' && <PlayAndStory speechRate={profile.speechRate} />}
        {tab === 'dashboard' && (
          <DashboardAndSettings
            profile={profile}
            onUpdateProfile={updateProfile}
            onRefreshAll={loadProfile}
          />
        )}
      </main>
    </div>
  );
}

export default App;
