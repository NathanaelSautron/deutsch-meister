import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Play, RotateCcw, Timer, Trophy, Volume2 } from 'lucide-react';
import { playFeedbackChime, speakGerman } from '../audio/speech';
import { CARD, PRIMARY_BTN, SECONDARY_BTN } from '../components/cardStyles';
import { ALL_LEXICON } from '../content/loader';
import {
  answerRound,
  CHALLENGE_SECONDS,
  challengeNouns,
  continueRound,
  CORRECTION_MS,
  endingHint,
  improvedBest,
  startRound,
  type GenderBest,
  type Round,
} from '../domain/genderChallenge';
import { secondsLeft } from '../domain/questionTimer';
import { GENDER_STYLE, type Gender, type Level } from '../domain/schemas';
import { useChoiceHotkeys } from '../hooks/useChoiceHotkeys';
import { useUserWords } from '../hooks/useUserWords';
import { getOrCreateProfile, patchProfile, recordDailyActivity, todayIso } from '../storage/db';

const GENDERS: Gender[] = ['der', 'die', 'das'];
/** Un double appui ne doit pas répondre au nom suivant. */
const DOUBLE_TAP_MS = 150;

interface GenderChallengeProps {
  level: Level;
  speechRate: number;
  soundEffectsEnabled: boolean;
  onBack: () => void;
}

type Phase = 'intro' | 'timed' | 'result' | 'retry' | 'retryDone';

/** Défi genre : un maximum de der, die, das en une minute, puis les noms ratés sans chrono. */
export const GenderChallenge: React.FC<GenderChallengeProps> = ({ level, speechRate, soundEffectsEnabled, onBack }) => {
  const userWords = useUserWords();
  const pool = useMemo(() => challengeNouns(ALL_LEXICON, userWords ?? [], level), [userWords, level]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [round, setRound] = useState<Round | null>(null);
  const [result, setResult] = useState<Round | null>(null);
  const [left, setLeft] = useState(CHALLENGE_SECONDS);
  const [best, setBest] = useState<GenderBest | undefined>();
  const [isRecord, setIsRecord] = useState(false);
  const deadline = useRef(0);
  const lastPick = useRef(0);
  const finishing = useRef(false);
  const roundRef = useRef<Round | null>(null);
  roundRef.current = round;

  useEffect(() => {
    void getOrCreateProfile().then((p) => setBest(p.genderChallengeBests?.[level]));
  }, [level]);

  const finish = async () => {
    const done = roundRef.current;
    if (!done || finishing.current) return;
    finishing.current = true;
    setResult(done);
    setIsRecord(false);
    setPhase('result');
    window.scrollTo({ top: 0 });
    if (done.answered === 0) return;
    const profile = await getOrCreateProfile();
    const next = improvedBest(profile.genderChallengeBests?.[level], done.correct, todayIso());
    if (next) {
      await patchProfile({ genderChallengeBests: { ...profile.genderChallengeBests, [level]: next } });
      setBest(next);
      setIsRecord(true);
    }
    await recordDailyActivity({ exercisesCompleted: done.answered, pointsEarned: done.correct });
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    if (phase !== 'timed') return;
    const id = window.setInterval(() => {
      const s = secondsLeft(deadline.current, Date.now());
      setLeft(s);
      if (s === 0) {
        window.clearInterval(id);
        void finishRef.current();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [phase]);

  // Pendant le défi, la correction s'efface seule ; pendant la reprise, on prend son temps.
  const correcting = Boolean(round?.wrongPick);
  useEffect(() => {
    if (phase !== 'timed' || !correcting) return;
    const id = window.setTimeout(() => setRound((r) => (r ? continueRound(r) : r)), CORRECTION_MS);
    return () => window.clearTimeout(id);
  }, [phase, correcting]);

  useEffect(() => {
    if (phase === 'retry' && round && round.queue.length === 0) setPhase('retryDone');
  }, [phase, round]);

  const start = () => {
    finishing.current = false;
    deadline.current = Date.now() + CHALLENGE_SECONDS * 1000;
    setLeft(CHALLENGE_SECONDS);
    setRound(startRound(pool, true));
    setPhase('timed');
    window.scrollTo({ top: 0 });
  };

  const startRetry = () => {
    if (!result) return;
    setRound(startRound(result.missed, false));
    setPhase('retry');
    window.scrollTo({ top: 0 });
  };

  const playing = phase === 'timed' || phase === 'retry';
  const noun = playing ? round?.queue[0] : undefined;

  const pick = (gender: Gender) => {
    const now = Date.now();
    if (!round || !noun || round.wrongPick || now - lastPick.current < DOUBLE_TAP_MS) return;
    if (phase === 'timed' && now >= deadline.current) return;
    lastPick.current = now;
    playFeedbackChime(gender === noun.gender ? 'success' : 'error', soundEffectsEnabled);
    setRound(answerRound(round, gender));
  };
  const goOn = () => setRound((r) => (r ? continueRound(r) : r));

  useChoiceHotkeys({
    enabled: playing,
    optionCount: correcting ? 0 : GENDERS.length,
    onSelect: (i) => pick(GENDERS[i]),
    onEnter: phase === 'retry' && correcting ? goOn : undefined,
  });

  const back = (
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
    >
      <ArrowLeft className="w-4 h-4" /> {playing ? 'Arrêter' : 'Retour aux déclinaisons'}
    </button>
  );

  if (playing && round && noun) {
    const hint = correcting ? endingHint(noun) : null;
    return (
      <div className="space-y-3 max-w-2xl mx-auto">
        {back}
        <div className={CARD}>
          <div className="flex items-center justify-between gap-3 text-base font-bold">
            {phase === 'timed' ? (
              <>
                <span className={`inline-flex items-center gap-1.5 ${left <= 10 ? 'text-rose-700 dark:text-rose-300' : ''}`}>
                  <Timer className="w-5 h-5" /> {left} s
                </span>
                <span>{round.correct} juste{round.correct > 1 ? 's' : ''}</span>
              </>
            ) : (
              <>
                <span>Noms ratés, sans chrono</span>
                <span>Encore {round.queue.length}</span>
              </>
            )}
          </div>
          {phase === 'timed' && (
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
              <div className="h-full bg-indigo-600" style={{ width: `${(left / CHALLENGE_SECONDS) * 100}%` }} />
            </div>
          )}

          <div className="min-h-[8.5rem] flex flex-col items-center justify-center text-center gap-1" aria-live="polite">
            <p lang="de" className="text-3xl font-extrabold break-words max-w-full hyphens-auto">
              {correcting && <span className={GENDER_STYLE[noun.gender].textClass}>{noun.gender} </span>}
              {noun.lemma}
            </p>
            <p className="text-base text-slate-600 dark:text-slate-400">{noun.fr}</p>
            {correcting && <p className="text-sm font-medium text-rose-700 dark:text-rose-300">{hint ?? `Pas « ${round.wrongPick} ».`}</p>}
          </div>

          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Choisir l’article">
            {GENDERS.map((g, i) => (
              <button
                key={g}
                type="button"
                lang="de"
                aria-disabled={correcting}
                onClick={() => pick(g)}
                className={`rounded-xl border-2 px-2 py-4 text-xl font-extrabold min-h-[72px] cursor-pointer ${GENDER_STYLE[g].badgeClass} ${
                  correcting && g !== noun.gender ? 'opacity-40' : ''
                }`}
              >
                <span aria-hidden="true" className="text-sm">{GENDER_STYLE[g].symbol}</span> {g}
                <span aria-hidden="true" className="hidden sm:block text-xs font-normal">touche {i + 1}</span>
              </button>
            ))}
          </div>
          {phase === 'retry' && correcting && (
            <button type="button" onClick={goOn} className={`${PRIMARY_BTN} w-full`}>Continuer</button>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'result' && result) {
    return (
      <div className="space-y-3 max-w-2xl mx-auto">
        {back}
        <div className={CARD}>
          <div className="text-center space-y-1" role="status">
            {isRecord && (
              <p className="inline-flex items-center gap-1.5 text-base font-bold text-amber-800 dark:text-amber-300">
                <Trophy className="w-5 h-5" /> Nouveau record !
              </p>
            )}
            <h1 className="text-3xl font-extrabold">{result.correct} juste{result.correct > 1 ? 's' : ''}</h1>
            <p className="text-base text-slate-600 dark:text-slate-400">
              sur {result.answered} réponse{result.answered > 1 ? 's' : ''} en {CHALLENGE_SECONDS} secondes
              {!isRecord && best ? `. Ton record : ${best.score}.` : '.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            {result.missed.length > 0 && (
              <button type="button" onClick={startRetry} className={`${PRIMARY_BTN} flex-1`}>
                <Play className="w-4 h-4 fill-current" /> Reprendre les noms ratés
              </button>
            )}
            <button type="button" onClick={start} className={`${result.missed.length > 0 ? SECONDARY_BTN : PRIMARY_BTN} flex-1`}>
              <RotateCcw className="w-4 h-4" /> Rejouer
            </button>
          </div>
          {result.missed.length > 0 && (
            <section aria-label="Noms ratés">
              <h2 className="text-lg font-bold">Noms ratés ({result.missed.length})</h2>
              <ul>
                {result.missed.map((m) => (
                  <li key={m.id} className="border-t border-slate-100 dark:border-slate-800 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p lang="de" className="text-base font-bold break-words">
                        <span className={GENDER_STYLE[m.gender].textClass}>{m.gender}</span> {m.lemma}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-400">{[m.fr, endingHint(m)].filter(Boolean).join('. ')}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Écouter ${m.gender} ${m.lemma}`}
                      onClick={() => speakGerman(`${m.gender} ${m.lemma}`, { rate: speechRate })}
                      className="shrink-0 w-11 h-11 inline-flex items-center justify-center text-indigo-600 dark:text-indigo-300 cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'retryDone') {
    return (
      <div className="space-y-3 max-w-2xl mx-auto">
        {back}
        <div className={`${CARD} text-center`}>
          <h1 className="text-2xl font-bold" role="status">Tous retrouvés !</h1>
          <p className="text-base text-slate-600 dark:text-slate-400">Rejoue pour voir s’ils reviennent aussi vite que les autres.</p>
          <button type="button" onClick={start} className={PRIMARY_BTN}>
            <RotateCcw className="w-4 h-4" /> Rejouer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-w-2xl mx-auto">
      {back}
      <div className={CARD}>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Défi genre 60 s</h1>
          <p className="text-base text-slate-700 dark:text-slate-300">
            Un nom s’affiche : choisis <span lang="de">der, die</span> ou <span lang="de">das</span>. Trouves-en le plus possible en une minute.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Une erreur affiche la bonne réponse et te coûte un peu de temps. Le nom revient ensuite.
          </p>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {pool.length} noms{level === 'A1' ? ' de niveau A1' : `, de A1 à ${level}`}, avec ceux que tu as ajoutés.
        </p>
        {best && (
          <p className="inline-flex items-center gap-1.5 text-base font-bold">
            <Trophy className="w-5 h-5 text-amber-600" /> Ton record : {best.score}
          </p>
        )}
        <button type="button" onClick={start} disabled={!userWords} className={`${PRIMARY_BTN} w-full`}>
          <Play className="w-4 h-4 fill-current" /> C’est parti
        </button>
      </div>
    </div>
  );
};
