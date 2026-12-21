import React, { useEffect, useState } from 'react';
import {
  Compass,
  Layers,
  GraduationCap,
  Table2,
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
import { LearnHome } from './features/LearnHome';
import { ReviewHub } from './features/ReviewHub';
import { GrammarHub } from './features/GrammarHub';
import { DeclensionHub } from './features/DeclensionHub';
import { DashboardAndSettings } from './features/DashboardAndSettings';
import { OnboardingFlow } from './features/OnboardingFlow';

type MainTab = 'learn' | 'review' | 'grammar' | 'declensions' | 'progress';

const NAV_ITEMS: Array<{
  id: MainTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'learn', label: 'Apprendre', icon: Compass },
  { id: 'review', label: 'Réviser', icon: Layers },
  { id: 'grammar', label: 'Grammaire', icon: GraduationCap },
  { id: 'declensions', label: 'Déclinaisons', icon: Table2 },
  { id: 'progress', label: 'Progrès', icon: BarChart3 },
];

export function App() {
  const [tab, setTab] = useState<MainTab>('learn');
  const [profile, setProfile] = useState<UserProfileRecord>(DEFAULT_PROFILE);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [autoLaunchLessonId, setAutoLaunchLessonId] = useState<string | null>(null);

  const loadProfile = async () => {
    const p = await getOrCreateProfile();
    setProfile(p);
    setProfileLoaded(true);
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

  const hasExistingProgress =
    profile.onboardingCompleted ||
    profile.points > 0 ||
    (profile.completedLessonIds?.length ?? 0) > 0 ||
    (profile.presentedLexemeIds?.length ?? 0) > 0;

  if (profileLoaded && !hasExistingProgress) {
    return (
      <OnboardingFlow
        onComplete={async ({ dailyMinutes, estimatedLevel, startLessonOneImmediately }) => {
          await updateProfile({
            dailyMinutes,
            estimatedLevel,
            onboardingCompleted: true,
            placementDone: true,
          });
          if (startLessonOneImmediately) {
            const firstByLevel: Record<string, string> = {
              A1: 's1-l1',
              A2: 'a2-l1',
              B1: 'b1-l1',
              B2: 'b2-l1',
              C1: 'c1-l1',
              C2: 'c2-l1',
            };
            setAutoLaunchLessonId(firstByLevel[estimatedLevel] ?? 's1-l1');
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Barre supérieure (logo + 4 onglets sur ordinateur + mode sombre) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white font-black text-xs tracking-tight shrink-0">
              DE
            </span>
            <span className="font-extrabold text-base tracking-tight truncate">
              DeutschMeister
            </span>
          </div>

          {/* Navigation 4 onglets sur ordinateur */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 rounded-xl px-3 lg:px-4 py-2 text-sm font-semibold min-h-[40px] transition cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-semibold">
              {profile.streakDays} j · {profile.points} pts
            </span>
            <button
              type="button"
              onClick={() => void updateProfile({ darkMode: !profile.darkMode })}
              className="w-11 h-11 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label={profile.darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
            >
              {profile.darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Contenu principal (marge basse sur mobile pour la barre fixe) */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 pt-5 pb-24 md:pb-10">
        {tab === 'learn' && (
          <LearnHome
            profile={profile}
            autoLaunchLessonId={autoLaunchLessonId}
            onAutoLaunchConsumed={() => setAutoLaunchLessonId(null)}
            onUpdateProfile={updateProfile}
            onGoToReview={() => setTab('review')}
          />
        )}
        {tab === 'review' && (
          <ReviewHub
            capitalizationMode={profile.capitalizationMode}
            speechRate={profile.speechRate}
            autoPlayAudio={profile.autoPlayAudio ?? true}
            soundEffectsEnabled={profile.soundEffectsEnabled ?? true}
            onSpeechRateChange={(speechRate) => void updateProfile({ speechRate })}
          />
        )}
        {tab === 'grammar' && (
          <GrammarHub
            capitalizationMode={profile.capitalizationMode}
            speechRate={profile.speechRate}
            soundEffectsEnabled={profile.soundEffectsEnabled ?? true}
            onGoToDeclensions={() => setTab('declensions')}
          />
        )}
        {tab === 'declensions' && (
          <DeclensionHub
            capitalizationMode={profile.capitalizationMode}
            speechRate={profile.speechRate}
            soundEffectsEnabled={profile.soundEffectsEnabled ?? true}
          />
        )}
        {tab === 'progress' && (
          <DashboardAndSettings
            profile={profile}
            onUpdateProfile={updateProfile}
            onRefreshAll={loadProfile}
          />
        )}
      </main>

      {/* Barre de navigation fixe en bas sur mobile : 4 icônes + libellés, sans défilement */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur"
      >
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 py-2 min-h-[60px] text-[10px] leading-tight font-semibold transition cursor-pointer ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="max-w-full truncate px-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
