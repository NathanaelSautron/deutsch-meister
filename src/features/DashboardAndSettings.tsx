import React, { useEffect, useState } from 'react';
import {
  Download,
  Upload,
  Mic,
  Compass,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Flame,
} from 'lucide-react';
import { A1_UNIT1, CURRICULUM_ROADMAP, PLACEMENT_QUESTIONS } from '../content/loader';
import { computeMasteryStatus } from '../domain/mastery';
import {
  db,
  exportAllProgress,
  importAllProgress,
  type ExportBundle,
  type UserProfileRecord,
} from '../storage/db';
import type { Level } from '../domain/schemas';

interface DashboardProps {
  profile: UserProfileRecord;
  onUpdateProfile: (patch: Partial<UserProfileRecord>) => Promise<void>;
  onRefreshAll: () => Promise<void>;
}

export const DashboardAndSettings: React.FC<DashboardProps> = ({
  profile,
  onUpdateProfile,
  onRefreshAll,
}) => {
  const [weeklySpeakingMin, setWeeklySpeakingMin] = useState(0);
  const [reviewsCount, setReviewsCount] = useState(0);
  const [writingDays, setWritingDays] = useState(0);
  const [masteryCounts, setMasteryCounts] = useState({ vu: 0, en_cours: 0, maitrise: 0 });
  const [importMsg, setImportMsg] = useState<string | null>(null);

  // Test de positionnement
  const [showPlacement, setShowPlacement] = useState(false);
  const [plAnswers, setPlAnswers] = useState<Record<string, number>>({});
  const [plResult, setPlResult] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const logs = await db.dailyLogs.toArray();
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const recent = logs.filter((l) => l.date >= sevenDaysAgo);
      const sec = recent.reduce((acc, l) => acc + l.speakingSeconds, 0);
      setWeeklySpeakingMin(Math.round(sec / 60));
      setReviewsCount(recent.reduce((acc, l) => acc + l.reviewsCompleted, 0));
      setWritingDays(recent.filter((l) => l.writingCompleted).length);

      const masteryList = await db.mastery.toArray();
      const map = Object.fromEntries(masteryList.map((m) => [m.conceptId, m]));
      const counts = { vu: 0, en_cours: 0, maitrise: 0 };
      for (const topic of A1_UNIT1.grammarTopics) {
        const st = computeMasteryStatus(map[topic.id]);
        if (st === 'vu') counts.vu++;
        if (st === 'en_cours') counts.en_cours++;
        if (st === 'maitrise') counts.maitrise++;
      }
      setMasteryCounts(counts);
    })();
  }, [profile]);

  const handleExport = async () => {
    const bundle = await exportAllProgress();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deutschmeister-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const bundle = JSON.parse(text) as ExportBundle;
      await importAllProgress(bundle);
      await onRefreshAll();
      setImportMsg('✓ Sauvegarde importée sans perte de progression.');
    } catch (err) {
      setImportMsg(`✗ Erreur d’import : ${err instanceof Error ? err.message : 'fichier invalide'}`);
    }
  };

  const submitPlacement = async () => {
    let score = 0;
    for (const q of PLACEMENT_QUESTIONS) {
      if (plAnswers[q.id] === q.correctIndex) score++;
    }
    const est: Level = score >= 5 ? 'B1' : score >= 4 ? 'A2' : 'A1';
    await onUpdateProfile({ estimatedLevel: est, placementDone: true });
    setPlResult(
      `Estimation de départ : ${est} (${score}/${PLACEMENT_QUESTIONS.length}). Rappel : ceci est une simple estimation interne, pas un niveau officiel.`
    );
  };

  const neglectedSkills: string[] = [];
  if (weeklySpeakingMin < 5) neglectedSkills.push('Parler (moins de 5 min cette semaine)');
  if (writingDays < 3) neglectedSkills.push('Écrire (objectif : au moins 3 fois par semaine)');
  if (reviewsCount === 0) neglectedSkills.push('Vocabulaire FSRS');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Tableau de bord honnête & Réglages
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Estimation interne : <strong>{profile.estimatedLevel}</strong> (jamais un diplôme officiel) · Série :{' '}
            <strong>{profile.streakDays} j</strong> ({profile.jokersRemaining} joker(s)) · {profile.points} pts d’effort
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPlacement((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
        >
          <Compass className="w-4 h-4" />
          {profile.placementDone ? 'Refaire le test de positionnement' : 'Test de positionnement (2 min)'}
        </button>
      </div>

      {/* Test de positionnement */}
      {showPlacement && (
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="font-bold">Test de positionnement rapide (estimation A1–B1)</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {PLACEMENT_QUESTIONS.map((q) => (
              <div key={q.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                <p className="text-sm font-semibold">
                  <span className="text-xs text-indigo-600 mr-1.5">[{q.level}]</span>
                  {q.prompt}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setPlAnswers((p) => ({ ...p, [q.id]: idx }))}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        plAnswers[q.id] === idx
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={submitPlacement}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            Calculer mon estimation
          </button>
          {plResult && <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{plResult}</p>}
        </div>
      )}

      {/* Indicateurs mis en évidence : Minutes parlées/semaine + Maîtrise honnête */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border-2 border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 p-5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-indigo-700 dark:text-indigo-300">
            <Mic className="w-4 h-4" /> Minutes parlées (7 j)
          </div>
          <p className="text-3xl font-extrabold text-indigo-950 dark:text-white">
            {weeklySpeakingMin} min
          </p>
          <p className="text-xs text-indigo-800 dark:text-indigo-300">
            Indicateur prioritaire pour parler couramment
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-500" /> Notions A1 Sem. 1
          </div>
          <p className="text-sm font-semibold pt-1">
            ○ Vu : {masteryCounts.vu} · ◐ En cours : {masteryCounts.en_cours} · ★ Maîtrisé :{' '}
            {masteryCounts.maitrise}
          </p>
          <p className="text-xs text-slate-500">
            Maîtrisé = ≥ 85 % lors de 2 séances espacées de ≥ 7 jours.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
            <Flame className="w-4 h-4 text-amber-500" /> Régularité (7 j)
          </div>
          <p className="text-2xl font-extrabold">{profile.streakDays} jour(s)</p>
          <p className="text-xs text-slate-500">
            {reviewsCount} révisions FSRS · {writingDays}/3 jours d’écrit
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
            <AlertCircle className="w-4 h-4 text-rose-500" /> Compétences négligées
          </div>
          {neglectedSkills.length === 0 ? (
            <p className="text-sm font-semibold text-emerald-600 pt-1">Équilibre respecté cette semaine !</p>
          ) : (
            <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1 pt-1">
              {neglectedSkills.map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Carte de progression A1 → C2 */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h3 className="font-bold">Carte de progression A1 → C2</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CURRICULUM_ROADMAP.map((stage) => (
            <div
              key={stage.level}
              className={`rounded-xl border p-3.5 space-y-1 ${
                stage.unlocked
                  ? 'border-indigo-300 bg-indigo-50/40 dark:border-indigo-800 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm">{stage.level}</span>
                <span className="text-[11px] font-semibold text-slate-500">{stage.status}</span>
              </div>
              <p className="text-xs font-medium">{stage.title}</p>
              <p className="text-[11px] text-slate-500">{stage.units} unités prévues</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          💡 Dès le niveau A2, la plateforme te proposera 1 conversation par semaine avec une vraie personne (tandem ou professeur).
        </p>
      </div>

      {/* Préférences & Sauvegarde Export/Import */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="font-bold">Réglages d’apprentissage</h3>
          <div className="space-y-3 text-sm">
            <label className="flex items-center justify-between gap-2">
              <span>Majuscule des noms allemands</span>
              <select
                value={profile.capitalizationMode}
                onChange={(e) =>
                  void onUpdateProfile({
                    capitalizationMode: e.target.value as 'strict' | 'souple',
                  })
                }
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="strict">Strict (recommandé Goethe ≥ 90)</option>
                <option value="souple">Souple (rappel doux)</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-2">
              <span>Examen Goethe visé</span>
              <select
                value={profile.targetExamLevel}
                onChange={(e) =>
                  void onUpdateProfile({ targetExamLevel: e.target.value as Level })
                }
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold"
              >
                {(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as Level[]).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    Goethe-Zertifikat {lvl}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center justify-between gap-2">
              <span>Date cible de l’examen</span>
              <input
                type="date"
                value={profile.targetExamDate}
                onChange={(e) => void onUpdateProfile({ targetExamDate: e.target.value })}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold"
              />
            </label>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="font-bold">Sauvegarde locale (IndexedDB)</h3>
          <p className="text-xs text-slate-500">
            Toutes tes données restent sur ton appareil. Une mise à jour du contenu n’efface jamais ta progression. Exporte un fichier JSON unique pour sauvegarder ou transférer sur mobile.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" /> Exporter ma progression (.json)
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <Upload className="w-4 h-4" /> Importer un fichier
              <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
            </label>
          </div>
          {importMsg && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> {importMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
