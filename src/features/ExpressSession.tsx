import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, SkipForward } from 'lucide-react';
import { DrillRunner } from '../components/DrillRunner';
import { ReviewCard } from '../components/ReviewCard';
import { DICTATION_UNITS } from '../content/dictation-units';
import { getLessonsForLevel, findLessonById } from '../content/lessons';
import { LEXICON_BY_ID } from '../content/loader';
import { ALL_REVIEWABLE_CONCEPTS } from '../content/reviewableConcepts';
import { lexemeForCard } from '../domain/userWords';
import { useUserWords } from '../hooks/useUserWords';
import { evaluateConceptSchedule, STEP_BY_KIND } from '../domain/conceptReview';
import { buildExpressPlan, openDictationUnits, planMinutes, type ExpressStep } from '../domain/expressSession';
import type { ConceptMasteryRecord } from '../domain/mastery';
import { shadowLines } from '../domain/shadowing';
import { useGermanVoice } from '../hooks/useGermanVoice';
import { db, recordDailyActivity, todayIso, type UserProfileRecord } from '../storage/db';
import { ShadowPlayer } from './ShadowingSection';

interface ExpressSessionProps {
  profile: UserProfileRecord;
  onExit: () => void;
  /** Enchaîner avec la leçon du parcours. */
  onContinueLesson?: () => void;
}

function stepLabel(step: ExpressStep): string {
  if (step.kind === 'cards') return `${step.cards.length} carte${step.cards.length > 1 ? 's' : ''} à revoir`;
  if (step.kind === 'concept') return `${step.items.length} questions : ${step.title}`;
  if (step.kind === 'dictation') return `${step.items.length} phrases en dictée`;
  return `${step.lines.length} phrase${step.lines.length > 1 ? 's' : ''} à dire avec la voix`;
}

const SHORT: Record<ExpressStep['kind'], string> = { cards: 'Cartes', concept: 'Notion', dictation: 'Dictée', speak: 'Parler' };

/** Séance d'environ 5 minutes : un seul bouton, les exercices s'enchaînent tout seuls. */
export const ExpressSession: React.FC<ExpressSessionProps> = ({ profile, onExit, onContinueLesson }) => {
  const { status: voice } = useGermanVoice();
  const [plan, setPlan] = useState<ExpressStep[] | null>(null);
  const [pos, setPos] = useState(0);
  const [cardPos, setCardPos] = useState(0);
  const [outcome, setOutcome] = useState<Record<number, 'done' | 'skipped'>>({});
  const userWords = useUserWords();
  const [stopped, setStopped] = useState(false);
  const savedRef = useRef(false);

  // Le programme est fixé une fois pour toutes au lancement.
  useEffect(() => {
    if (voice === 'checking' || plan || !userWords) return;
    let cancelled = false;
    void Promise.all([db.fsrsCards.toArray(), db.mastery.toArray()]).then(([cards, mastery]) => {
      if (cancelled) return;
      const masteryMap = Object.fromEntries(mastery.map((m) => [m.conceptId, m as ConceptMasteryRecord]));
      const { dueNow, upcoming } = evaluateConceptSchedule(ALL_REVIEWABLE_CONCEPTS, masteryMap, todayIso());
      const done = profile.completedLessonIds ?? [];
      const levelLessons = getLessonsForLevel(profile.estimatedLevel);
      const lastLesson = findLessonById(done[done.length - 1] ?? '') ?? levelLessons[0];
      setPlan(
        buildExpressPlan({
          cards: cards.filter((c) => lexemeForCard(c, LEXICON_BY_ID, userWords)),
          dueNow,
          upcoming,
          dictationUnits: openDictationUnits(
            DICTATION_UNITS,
            profile.estimatedLevel,
            levelLessons.filter((l) => done.includes(l.id)).length
          ),
          lines: lastLesson ? shadowLines(lastLesson) : [],
          hasVoice: voice === 'ready',
          now: Date.now(),
        })
      );
    });
    return () => {
      cancelled = true;
    };
  }, [voice, plan, profile, userWords]);

  const step = plan?.[pos];
  const finished = plan !== null && (stopped || pos >= plan.length);
  const doneCount = Object.values(outcome).filter((o) => o === 'done').length;
  const complete = plan !== null && plan.length > 0 && doneCount === plan.length;

  useEffect(() => {
    if (!finished || !complete || savedRef.current) return;
    savedRef.current = true;
    void recordDailyActivity({ sessionCompleted: true, pointsEarned: 10 });
  }, [finished, complete]);

  const advance = (how: 'done' | 'skipped') => {
    setOutcome((o) => ({ ...o, [pos]: how }));
    setPos((p) => p + 1);
    setCardPos(0);
    window.scrollTo({ top: 0 });
  };

  const drills = useMemo(() => (step?.kind === 'concept' || step?.kind === 'dictation' ? step.items : []), [step]);

  if (!plan) {
    return <p role="status" className="text-center text-sm text-slate-500 dark:text-slate-400 py-10">Je prépare ta séance…</p>;
  }

  if (finished || !step) {
    return (
      <div className="max-w-xl mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="text-center space-y-2" role="status">
          <CheckCircle2 className={`w-12 h-12 mx-auto ${doneCount > 0 ? 'text-emerald-500' : 'text-slate-400'}`} />
          <h1 className="text-xl font-bold">
            {plan.length === 0 ? 'Rien à revoir pour l’instant' : complete ? 'Séance terminée !' : 'Séance arrêtée'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {plan.length === 0
              ? 'Fais une leçon : elle remplira ta prochaine séance.'
              : complete
              ? 'Même 5 minutes comptent, si elles reviennent chaque jour.'
              : 'Ce que tu as fait est enregistré.'}
          </p>
        </div>
        {plan.length > 0 && (
          <ul className="space-y-2">
            {plan.map((s, i) => (
              <li key={s.kind} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 text-sm">
                <span className="min-w-0 font-semibold">{stepLabel(s)}</span>
                <span className={`shrink-0 text-xs font-semibold ${outcome[i] === 'done' ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}`}>
                  {outcome[i] === 'done' ? 'Fait' : 'Non fait'}
                </span>
              </li>
            ))}
          </ul>
        )}
        {voice === 'missing' && plan.length > 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sans voix allemande sur cet appareil, la séance ne propose ni dictée ni phrase à dire.
          </p>
        )}
        <div className="flex flex-col gap-2">
          {onContinueLesson && (
            <button type="button" onClick={onContinueLesson} className="rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-base font-bold min-h-[48px] cursor-pointer">
              Continuer avec une leçon
            </button>
          )}
          <button type="button" onClick={onExit} className="rounded-2xl border border-slate-300 dark:border-slate-700 px-5 py-3 text-sm font-semibold min-h-[44px] cursor-pointer">
            Retour à l’accueil
          </button>
        </div>
      </div>
    );
  }

  const common = {
    capitalizationMode: profile.capitalizationMode,
    umlautMode: profile.umlautMode ?? ('tolerant' as const),
    speechRate: profile.speechRate,
    soundEffectsEnabled: profile.soundEffectsEnabled ?? true,
  };
  const card = step.kind === 'cards' ? step.cards[cardPos] : undefined;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setStopped(true)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Arrêter
        </button>
        <button
          type="button"
          onClick={() => advance('skipped')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
        >
          Passer l’étape <SkipForward className="w-4 h-4" />
        </button>
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Séance express · environ {planMinutes(plan)} min
        </p>
        <ol className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${plan.length}, minmax(0, 1fr))` }}>
          {plan.map((s, i) => (
            <li key={s.kind} aria-current={i === pos ? 'step' : undefined} className="space-y-1">
              <span className={`block h-2 rounded-full ${i <= pos ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-800'} ${outcome[i] === 'skipped' ? 'opacity-40' : ''}`} />
              <span className={`block text-xs font-semibold ${i === pos ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-500 dark:text-slate-400'}`}>
                {SHORT[s.kind]}
                {s.kind === 'cards' && i === pos ? ` ${cardPos + 1}/${s.cards.length}` : ''}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {step.kind === 'cards' && card && (
        <ReviewCard
          key={card.id}
          card={card}
          lexeme={lexemeForCard(card, LEXICON_BY_ID, userWords ?? [])!}
          {...common}
          onDone={() => (cardPos + 1 < step.cards.length ? setCardPos((n) => n + 1) : advance('done'))}
        />
      )}

      {(step.kind === 'concept' || step.kind === 'dictation') && (
        <DrillRunner
          key={step.kind}
          embedded
          trackMastery={step.kind === 'concept' && step.counts}
          title={step.title}
          objective={step.kind === 'concept' ? step.objective : 'Écrire quelques phrases à l’oreille.'}
          items={drills}
          {...common}
          completedStep={step.kind === 'concept' ? STEP_BY_KIND[step.conceptKind] : 'writing'}
          backLabel="Arrêter"
          onExit={() => setStopped(true)}
          onFinished={() => advance('done')}
        />
      )}

      {step.kind === 'speak' && (
        <ShadowPlayer
          lines={step.lines}
          title="Parler avec la voix"
          recordingId="shadow-express"
          speechRate={profile.speechRate}
          onFinished={(practised) => advance(practised ? 'done' : 'skipped')}
        />
      )}
    </div>
  );
};
