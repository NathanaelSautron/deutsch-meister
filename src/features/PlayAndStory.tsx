import React, { useEffect, useState } from 'react';
import { BookHeart, Zap, Puzzle, Volume2 } from 'lucide-react';
import { A1_UNIT1, A1_WEEK1_LEXICON } from '../content/loader';
import { GENDER_STYLE, type Gender } from '../domain/schemas';
import { db, logUserError, recordDailyActivity } from '../storage/db';
import { speakGerman } from '../audio/speech';
import { SourceBadge } from '../components/SourceBadge';

const COMPOUND_CHALLENGES = [
  { left: 'Haus', right: 'Tür', result: 'die Haustür', meaning: "porte d'entrée (genre de die Tür)" },
  { left: 'Telefon', right: 'Nummer', result: 'die Telefonnummer', meaning: 'numéro de téléphone (genre de die Nummer)' },
  { left: 'Wörter', right: 'Buch', result: 'das Wörterbuch', meaning: 'dictionnaire (genre de das Buch)' },
];

export const PlayAndStory: React.FC<{ speechRate: number }> = ({ speechRate }) => {
  const [subTab, setSubTab] = useState<'story' | 'gender_blitz' | 'compounds'>('story');

  // Story state
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [showFr, setShowFr] = useState(false);

  // Gender blitz state
  const nouns = A1_WEEK1_LEXICON.filter((l) => l.pos === 'noun' && l.noun);
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzStreak, setBlitzStreak] = useState(0);
  const [blitzMsg, setBlitzMsg] = useState<string | null>(null);

  // Compounds state
  const [compIdx, setCompIdx] = useState(0);
  const [compPicked, setCompPicked] = useState<string | null>(null);

  useEffect(() => {
    void db.storyChoices.get(A1_UNIT1.storyEpisode.id).then((rec) => {
      if (rec) setSelectedChoiceId(rec.choiceId);
    });
  }, []);

  const chooseStoryBranch = async (choiceId: string) => {
    setSelectedChoiceId(choiceId);
    await db.storyChoices.put({
      episodeId: A1_UNIT1.storyEpisode.id,
      choiceId,
      date: Date.now(),
    });
    await recordDailyActivity({ pointsEarned: 5 });
  };

  const currentNoun = nouns[blitzIdx % nouns.length];
  const answerBlitz = async (g: Gender) => {
    if (!currentNoun?.noun) return;
    const ok = currentNoun.noun.gender === g;
    if (ok) {
      setBlitzStreak((s) => s + 1);
      setBlitzMsg(`✓ Exact ! ${currentNoun.noun.gender} ${currentNoun.lemma} (Pl. die ${currentNoun.noun.plural})`);
      await recordDailyActivity({ exercisesCompleted: 1, pointsEarned: 3 });
    } else {
      setBlitzStreak(0);
      setBlitzMsg(`✗ C'est ${currentNoun.noun.gender} ${currentNoun.lemma} (${currentNoun.translationsFr[0]}).`);
      await logUserError({
        category: 'genre',
        prompt: `der/die/das éclair : ${currentNoun.lemma}`,
        expected: `${currentNoun.noun.gender} ${currentNoun.lemma}`,
        actual: `${g} ${currentNoun.lemma}`,
        explanation: `Vérifié dans noms.csv : ${currentNoun.noun.gender} ${currentNoun.lemma}, Pl. die ${currentNoun.noun.plural}`,
      });
    }
    setBlitzIdx((i) => (i + 1) % nouns.length);
  };

  const ep = A1_UNIT1.storyEpisode;
  const activeChoice = ep.choices.find((c) => c.id === selectedChoiceId);
  const currentComp = COMPOUND_CHALLENGES[compIdx % COMPOUND_CHALLENGES.length];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Histoire à épisodes & Mini-jeux
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Points gagnés par l’effort de rappel uniquement. Aucun jeu ne remplace la séance du jour.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('story')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'story' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <BookHeart className="w-3.5 h-3.5" /> Épisode 1
          </button>
          <button
            type="button"
            onClick={() => setSubTab('gender_blitz')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'gender_blitz' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Zap className="w-3.5 h-3.5" /> der/die/das éclair
          </button>
          <button
            type="button"
            onClick={() => setSubTab('compounds')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'compounds' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Puzzle className="w-3.5 h-3.5" /> Mots composés
          </button>
        </div>
      </div>

      {subTab === 'story' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                {ep.location}
              </span>
              <h3 className="text-xl font-bold">{ep.titleDe}</h3>
              <p className="text-xs text-slate-500">{ep.titleFr}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFr((v) => !v)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                {showFr ? 'Masquer traduction' : 'Aide français'}
              </button>
              <SourceBadge source={ep.source} />
            </div>
          </div>

          <div className="space-y-3">
            {ep.paragraphs.map((p, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  {p.speaker && (
                    <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                      {p.speaker}
                    </span>
                  )}
                  <p className="text-base font-medium">{p.de}</p>
                  {showFr && <p className="text-xs text-slate-500">{p.fr}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => speakGerman(p.de, { rate: speechRate })}
                  className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-indigo-600 cursor-pointer"
                  aria-label="Écouter la réplique"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 pt-2">
            <p className="text-sm font-bold">Que répond Clara ?</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {ep.choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => chooseStoryBranch(c.id)}
                  className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                    selectedChoiceId === c.id
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <p className="font-semibold text-sm">{c.labelDe}</p>
                  {showFr && <p className="text-xs text-slate-500 mt-1">{c.labelFr}</p>}
                </button>
              ))}
            </div>
          </div>

          {activeChoice && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 space-y-1">
              <p className="font-semibold text-emerald-950 dark:text-emerald-100">
                {activeChoice.outcomeDe}
              </p>
              {showFr && (
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  {activeChoice.outcomeFr}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {subTab === 'gender_blitz' && currentNoun && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm text-center space-y-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Série en cours : {blitzStreak}</span>
            <span>Genres 100 % vérifiés (noms.csv)</span>
          </div>
          <div className="py-4 space-y-1">
            <p className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {currentNoun.lemma}
            </p>
            <p className="text-sm text-slate-500">{currentNoun.translationsFr.join(', ')}</p>
          </div>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            {(['der', 'die', 'das'] as Gender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => answerBlitz(g)}
                className={`rounded-xl border py-3.5 text-base font-bold cursor-pointer transition hover:scale-[1.02] ${GENDER_STYLE[g].badgeClass}`}
              >
                <span aria-hidden="true">{GENDER_STYLE[g].symbol}</span> {g}
              </button>
            ))}
          </div>
          {blitzMsg && <p className="text-sm font-semibold">{blitzMsg}</p>}
        </div>
      )}

      {subTab === 'compounds' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <h3 className="font-bold text-lg">Mots composés à assembler (règle du dernier élément)</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Assemble <strong>{currentComp.left}</strong> + <strong>{currentComp.right}</strong> : quel est le bon mot composé avec son article ?
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              `der ${currentComp.left}${currentComp.right.toLowerCase()}`,
              `die ${currentComp.left}${currentComp.right.toLowerCase()}`,
              `das ${currentComp.left}${currentComp.right.toLowerCase()}`,
            ].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setCompPicked(opt);
                  void recordDailyActivity({
                    exercisesCompleted: 1,
                    pointsEarned: opt === currentComp.result ? 5 : 1,
                  });
                }}
                className={`rounded-xl border px-4 py-3 text-sm font-bold cursor-pointer ${
                  compPicked === opt
                    ? opt === currentComp.result
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-rose-600 text-white border-rose-600'
                    : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
          {compPicked && (
            <div className="space-y-2">
              <p className="text-sm font-medium">
                {compPicked === currentComp.result ? '✓ Bravo ! ' : '✗ '}
                <strong>{currentComp.result}</strong> — {currentComp.meaning}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCompIdx((i) => (i + 1) % COMPOUND_CHALLENGES.length);
                  setCompPicked(null);
                }}
                className="rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Mot composé suivant →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
