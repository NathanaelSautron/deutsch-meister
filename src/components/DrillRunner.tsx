import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Volume2,
  ChevronDown,
  ChevronUp,
  Target,
  RotateCcw,
  Timer,
  Lightbulb,
} from 'lucide-react';
import type { ErrorCategory } from '../domain/schemas';
import {
  checkGermanAnswer,
  type AnswerStatus,
  type CapitalizationMode,
  type UmlautMode,
} from '../domain/answerChecker';
import { secondsForQuestion, secondsLeft } from '../domain/questionTimer';
import { logUserError, recordConceptScore, recordDailyActivity } from '../storage/db';
import { playFeedbackChime, speakGerman, stopSpeaking } from '../audio/speech';
import { useChoiceHotkeys } from '../hooks/useChoiceHotkeys';
import { closestAccepted, describeSentenceGap, productionHints } from '../domain/sentenceProduction';
import { AnswerDiff } from './AnswerDiff';
import { ChoiceList } from './ChoiceList';
import { GermanInputBar } from './GermanInputBar';
import { ClickableGermanText } from './ClickableGermanText';
import { NoVoiceNotice } from './NoVoiceNotice';

/** Un exercice court (QCM ou saisie) avec sa règle d'explication. */
export interface DrillItem {
  id: string;
  /** Notion suivie pour la maîtrise (ex. « decl-a1-akkusativ »). */
  conceptId: string;
  /** Consigne en français (ex. « Choisis l'article »). */
  instruction?: string;
  /** Phrase allemande avec « ___ » à l'endroit du trou. */
  sentence?: string;
  /** Indice affiché à côté de la phrase (ex. « der Kaffee »). Ne doit pas contenir la réponse. */
  cue?: string;
  /** Traduction française de la phrase complète, affichée en style secondaire. Ne révèle ni genre ni cas. */
  translationFr?: string;
  /** Vrai si l'on attend une phrase entière, écrite à partir de `sentence`. */
  production?: boolean;
  /** Dictée : la phrase attendue est lue à voix haute, jamais affichée avant la réponse. */
  dictation?: boolean;
  /** Options du QCM. Absent = réponse à écrire (production). */
  options?: string[];
  accepted: string[];
  /** La règle (pas seulement la bonne réponse). */
  explanation: string;
  errorCategory: ErrorCategory;
  pos?: 'noun' | 'verb' | 'phrase';
}

export interface DrillSummary {
  total: number;
  firstTryCorrect: number;
  missed: DrillItem[];
}

interface DrillRunnerProps {
  title: string;
  /** Objectif annoncé en tête de séance. */
  objective: string;
  items: DrillItem[];
  /** Règle consultable pendant l'exercice (repliée par défaut : effort de rappel d'abord). */
  ruleContent?: React.ReactNode;
  capitalizationMode: CapitalizationMode;
  umlautMode?: UmlautMode;
  speechRate: number;
  soundEffectsEnabled?: boolean;
  completedStep: 'grammar' | 'declension' | 'writing' | 'vocab';
  backLabel: string;
  onExit: () => void;
  onFinished?: (summary: DrillSummary) => void;
  /** Faux : entraînement libre, qui ne change ni la maîtrise ni le calendrier des révisions. */
  trackMastery?: boolean;
  /** Vrai dans une séance qui a déjà son bouton de sortie et son bilan. */
  embedded?: boolean;
}

interface QueueEntry {
  item: DrillItem;
  /** Options dans un ordre mélangé (pour éviter de mémoriser une position). */
  options?: string[];
  isRetry: boolean;
}

function shuffled<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Phrase complète (trou rempli, sans indice) pour l'audio et le retour. */
export function filledSentence(item: DrillItem): string | null {
  if (!item.sentence || !item.sentence.includes('___')) return null;
  return item.sentence.replace('___', item.accepted[0]);
}

function buildQueue(items: DrillItem[]): QueueEntry[] {
  return items.map((item) => ({
    item,
    options: item.options ? shuffled(item.options) : undefined,
    isRetry: false,
  }));
}

/**
 * Moteur commun des modules Grammaire et Déclinaisons :
 * objectif annoncé → questions (QCM 1-4 au clavier ou saisie) → explication de la règle
 * → reprise des erreurs en fin de série → bilan.
 */
export const DrillRunner: React.FC<DrillRunnerProps> = ({
  title,
  objective,
  items,
  ruleContent,
  capitalizationMode,
  umlautMode = 'tolerant',
  speechRate,
  soundEffectsEnabled = true,
  completedStep,
  backLabel,
  onExit,
  onFinished,
  trackMastery = true,
  embedded = false,
}) => {
  const initialQueue = useMemo(() => buildQueue(items), [items]);
  const [queue, setQueue] = useState<QueueEntry[]>(initialQueue);
  const [pos, setPos] = useState(0);
  const [input, setInput] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    status: AnswerStatus;
    text: string;
    /** Phrase entière attendue (exercices de production), à comparer et à écouter. */
    model?: string;
  } | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [missed, setMissed] = useState<DrillItem[]>([]);
  const [finished, setFinished] = useState(false);
  const [showRule, setShowRule] = useState(false);
  const [timed, setTimed] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [noVoice, setNoVoice] = useState(false);
  const [skipped, setSkipped] = useState(0);

  const entry = queue[pos];
  const item = entry?.item;

  const restart = () => {
    setSkipped(0);
    setHintsShown(0);
    setQueue(buildQueue(items));
    setPos(0);
    setInput('');
    setPicked(null);
    setFeedback(null);
    setFirstTryCorrect(0);
    setMissed([]);
    setFinished(false);
  };

  /** Rappel actif : une question manquée (ou réussie avec un indice) revient une fois en fin de série. */
  const requeue = (current: QueueEntry) => {
    if (current.isRetry) return;
    setQueue((q) => [
      ...q,
      { item: current.item, options: current.options ? shuffled(current.options) : undefined, isRetry: true },
    ]);
  };
  const requeueMissed = (current: QueueEntry) => {
    const missedItem = current.item;
    setMissed((m) => (m.some((x) => x.id === missedItem.id) ? m : [...m, missedItem]));
    requeue(current);
  };

  const submit = async (choiceIndex?: number) => {
    if (!entry || !item || feedback) return;
    let status: AnswerStatus;
    let isCorrect: boolean;
    let checkerMsg = '';
    let raw: string;
    let model: string | undefined;
    const helped = hintsShown > 0;

    if (entry.options) {
      if (choiceIndex === undefined) return;
      raw = entry.options[choiceIndex];
      isCorrect = item.accepted.includes(raw);
      status = isCorrect ? 'exact' : 'wrong';
      setPicked(choiceIndex);
    } else {
      raw = input;
      if (!raw.trim()) return;
      const res = checkGermanAnswer(raw, item.accepted, capitalizationMode, {
        pos: item.pos,
        umlautMode,
      });
      status = res.status;
      isCorrect = res.isAccepted;
      checkerMsg = res.status === 'exact' ? '' : res.feedbackFr;
      if (item.production) {
        model = res.matchedAnswer ?? closestAccepted(raw, item.accepted);
        if (res.status === 'wrong') checkerMsg = describeSentenceGap(raw, model);
        // Phrase juste, mais majuscule ou lettre spéciale oubliée : garder le rappel.
        if (res.status === 'exact') checkerMsg = res.feedbackFr.replace(/^Exact !\s*/, '');
      }
    }

    playFeedbackChime(status === 'exact' ? 'success' : status === 'almost' ? 'almost' : 'error', soundEffectsEnabled);

    // Le message du correcteur commence déjà par « Presque ! ».
    const head =
      status === 'exact'
        ? 'Exact !'
        : status === 'almost'
        ? ''
        : item.production
        ? 'Pas tout à fait.'
        : `Réponse attendue : « ${item.accepted[0]} ».`;
    const helpedMsg = isCorrect && helped && !entry.isRetry ? 'Tu la referas sans indice en fin de série.' : '';
    setFeedback({ status, text: [head, checkerMsg, item.explanation, helpedMsg].filter(Boolean).join(' '), model });

    if (isCorrect && !entry.isRetry) {
      if (helped) requeue(entry);
      else setFirstTryCorrect((n) => n + 1);
    }
    if (!isCorrect) {
      requeueMissed(entry);
    }

    await recordDailyActivity({ exercisesCompleted: 1, pointsEarned: isCorrect ? 5 : 2, completedStep });
    // Une réussite avec indice ne prouve pas la maîtrise : elle n'est pas comptée.
    if (trackMastery && (!isCorrect || !helped)) await recordConceptScore(item.conceptId, isCorrect);
    if (status === 'wrong') {
      await logUserError({
        category: item.errorCategory,
        prompt: [item.instruction, item.sentence, item.cue ? `(${item.cue})` : '', item.translationFr ? `— ${item.translationFr}` : '']
          .filter(Boolean)
          .join(' '),
        expected: item.accepted[0],
        actual: raw || '(vide)',
        explanation: item.explanation,
      });
    }
  };

  /**
   * Temps écoulé : compte comme une réponse manquée pour la maîtrise, mais n'entre pas
   * dans le carnet d'erreurs (il n'y a pas de réponse fausse à analyser).
   */
  const handleTimeout = async () => {
    if (!entry || !item || feedback) return;
    playFeedbackChime('error', soundEffectsEnabled);
    setFeedback({
      status: 'wrong',
      text: `Temps écoulé ! Réponse attendue : « ${item.accepted[0]} ». ${item.explanation}`,
      model: item.production ? item.accepted[0] : undefined,
    });
    requeueMissed(entry);
    if (trackMastery) await recordConceptScore(item.conceptId, false);
  };
  const timeoutRef = useRef(handleTimeout);
  timeoutRef.current = handleTimeout;

  const questionKind = entry?.options ? 'choice' : item?.production ? 'sentence' : 'word';
  // Pas de chrono pour une dictée : l'écoute prendrait le temps de la réponse.
  const ticking = timed && !item?.dictation && !feedback && !finished;
  useEffect(() => {
    if (!ticking) return;
    const deadline = Date.now() + secondsForQuestion(questionKind) * 1000;
    setTimeLeft(secondsLeft(deadline, Date.now()));
    const id = window.setInterval(() => {
      const left = secondsLeft(deadline, Date.now());
      setTimeLeft(left);
      if (left === 0) {
        window.clearInterval(id);
        void timeoutRef.current();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [ticking, pos, questionKind]);

  const dictate = (rate = speechRate) => {
    if (!item) return;
    setNoVoice(false);
    speakGerman(item.accepted[0], { rate, onNoGermanVoice: () => setNoVoice(true) });
  };
  useEffect(() => {
    if (!item?.dictation || finished) return;
    dictate();
    return stopSpeaking;
  }, [pos, item?.id, finished]);

  /** Sans voix allemande, la dictée est impossible : on passe, sans rien compter. */
  const skip = () => {
    if (!entry?.isRetry) setSkipped((n) => n + 1);
    advance();
  };

  const next = () => {
    if (!feedback) return;
    advance();
  };

  const advance = () => {
    setFeedback(null);
    setPicked(null);
    setInput('');
    setHintsShown(0);
    if (pos + 1 >= queue.length) {
      setFinished(true);
      onFinished?.({ total: items.length, firstTryCorrect, missed });
    } else {
      setPos((p) => p + 1);
    }
  };

  useChoiceHotkeys({
    enabled: !finished,
    optionCount: !feedback && entry?.options ? entry.options.length : 0,
    onSelect: (idx) => void submit(idx),
    onEnter: () => {
      if (feedback) next();
      else if (!entry?.options && input.trim()) void submit();
    },
  });

  if (finished && embedded) return null;

  // ---------- Bilan ----------
  if (finished) {
    const pct = Math.round((firstTryCorrect / Math.max(1, items.length - skipped)) * 100);
    return (
      <div className="space-y-5 max-w-2xl mx-auto">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> {backLabel}
        </button>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="text-center space-y-2">
            <CheckCircle2 className={`w-12 h-12 mx-auto ${pct >= 85 ? 'text-emerald-500' : pct >= 60 ? 'text-amber-500' : 'text-rose-500'}`} />
            <h2 className="text-xl font-bold">Bilan : {firstTryCorrect} / {items.length - skipped} du premier coup ({pct} %)</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {skipped === items.length
                ? 'Rien n’a été compté : cette série a besoin d’une voix allemande sur ton appareil.'
                : pct >= 85
                ? 'Très solide. Reviens dans quelques jours pour confirmer : c’est l’écart dans le temps qui ancre la notion.'
                : pct >= 60
                ? 'Bonne base, mais pas encore automatique. Refais la série demain.'
                : 'Notion pas encore acquise : relis la règle, puis recommence la série.'}
            </p>
          </div>
          {missed.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold">Règles à revoir ({missed.length})</h3>
              <ul className="space-y-2">
                {missed.map((m) => (
                  <li key={m.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-sm">
                    <p className="font-semibold">
                      <ClickableGermanText text={filledSentence(m) ?? m.accepted[0]} />
                    </p>
                    {m.translationFr && <p className="text-xs text-slate-500 dark:text-slate-400">{m.translationFr}</p>}
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{m.explanation}</p>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-500">Ces erreurs sont ajoutées à « tes points à travailler ».</p>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={restart}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Recommencer
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              {backLabel}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!entry || !item) return null;

  const fullSentence = filledSentence(item);
  const spokenSentence = item.production ? feedback?.model : fullSentence;
  const hints = item.dictation
    ? [`Le sens : ${item.translationFr}`, productionHints(item.accepted[0])[0]]
    : item.production
    ? productionHints(item.accepted[0])
    : [];
  const correctIndices = entry.options
    ? entry.options.map((o, i) => (item.accepted.includes(o) ? i : -1)).filter((i) => i >= 0)
    : [];
  const progressPct = ((pos + (feedback ? 1 : 0)) / queue.length) * 100;

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {!embedded && (
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> {backLabel}
        </button>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <span className="truncate">{title}</span>
            <span className="shrink-0">
              {entry.isRetry ? 'Reprise · ' : ''}
              {pos + 1} / {queue.length}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" role="progressbar" aria-valuenow={Math.round(progressPct)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-indigo-600 transition-all motion-reduce:transition-none" style={{ width: `${progressPct}%` }} />
          </div>
          {pos === 0 && !feedback && (
            <p className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              <Target className="w-3.5 h-3.5 mt-0.5 shrink-0 text-indigo-600" />
              <span><strong>Objectif :</strong> {objective}</span>
            </p>
          )}
        </div>

        {!item.dictation && <button
          type="button"
          aria-pressed={timed}
          onClick={() => setTimed((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold min-h-[44px] cursor-pointer ${
            !timed
              ? 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              : ticking && timeLeft <= 5
              ? 'border-rose-400 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
              : 'border-indigo-400 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
          }`}
        >
          <Timer className="w-4 h-4" />
          {!timed ? 'Répondre contre la montre' : ticking ? `${timeLeft} s · arrêter le chrono` : 'Arrêter le chrono'}
        </button>}

        {/* Énoncé */}
        <div className="space-y-2">
          {item.instruction && (
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{item.instruction}</p>
          )}
          {item.dictation && !feedback && (
            noVoice ? (
              <div className="space-y-2">
                <NoVoiceNotice onRetry={() => dictate()} />
                <button
                  type="button"
                  onClick={skip}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  Passer cette phrase
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => dictate()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-3 text-sm font-bold min-h-[52px] cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" /> Réécouter
                </button>
                <button
                  type="button"
                  onClick={() => dictate(Math.max(0.6, speechRate - 0.25))}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-3 text-sm font-semibold min-h-[52px] cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" /> Lentement
                </button>
              </div>
            )
          )}
          {item.sentence && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-4 py-3.5">
              <p lang="de" className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white break-words">
                <ClickableGermanText text={feedback && fullSentence ? fullSentence : item.sentence} />
                {item.cue && (
                  <span className="ml-2 align-middle inline-block rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {item.cue}
                  </span>
                )}
              </p>
              {item.translationFr && (
                <p lang="fr" className="mt-1 text-sm text-slate-500 dark:text-slate-400 italic">
                  {item.translationFr}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Réponse */}
        {entry.options ? (
          <ChoiceList
            options={entry.options}
            onSelect={(idx) => void submit(idx)}
            pickedIndex={picked}
            correctIndices={correctIndices}
            answered={Boolean(feedback)}
          />
        ) : (
          <div className="space-y-3">
            <GermanInputBar
              key={`${pos}-${item.id}`}
              autoFocus
              value={input}
              onChange={setInput}
              onSubmit={() => {
                if (!feedback) void submit();
                else next();
              }}
              disabled={Boolean(feedback)}
              multiline={item.production}
              ariaLabel="Ta réponse en allemand"
              placeholder={item.dictation ? 'Écris ce que tu entends' : item.production ? 'Écris la phrase entière' : 'Écris le mot manquant'}
            />
            {hintsShown > 0 && !feedback && (
              <ul aria-live="polite" className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-sm space-y-1">
                {hints.slice(0, hintsShown).map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            )}
            {!feedback && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void submit()}
                  disabled={!input.trim()}
                  className="flex-1 sm:flex-none rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-6 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  Vérifier <span className="hidden md:inline">(Entrée)</span>
                </button>
                {hintsShown < hints.length && !ticking && (
                  <button
                    type="button"
                    onClick={() => setHintsShown((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4" /> {hintsShown === 0 ? 'Un indice' : 'Autre indice'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Retour : la règle, pas seulement la réponse */}
        {feedback && (
          <div className="space-y-3" aria-live="polite">
            <div
              className={`flex items-start gap-2 rounded-xl p-3.5 text-sm font-medium ${
                feedback.status === 'exact'
                  ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : feedback.status === 'almost'
                  ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                  : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
              }`}
            >
              {feedback.status === 'exact' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : feedback.status === 'almost' ? (
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
            {feedback.model && feedback.status === 'wrong' && input.trim() && (
              <AnswerDiff userAnswer={input} expectedAnswer={feedback.model} />
            )}
            {feedback.model && feedback.status !== 'wrong' && (
              <p className="text-base font-semibold">
                <ClickableGermanText text={feedback.model} />
              </p>
            )}
            {item.dictation && (
              <p lang="fr" className="text-sm text-slate-600 dark:text-slate-300 italic">{item.translationFr}</p>
            )}
            <div className="flex flex-wrap gap-2">
              {spokenSentence && (
                <button
                  type="button"
                  onClick={() => speakGerman(spokenSentence, { rate: speechRate })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" /> {item.production ? 'Écouter, puis répéter' : 'Écouter la phrase'}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={next}
                className="flex-1 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
              >
                {pos + 1 >= queue.length && !embedded ? 'Voir mon bilan' : 'Continuer'} <span className="hidden md:inline opacity-70">(Entrée)</span>
              </button>
            </div>
          </div>
        )}

        {/* Contre la montre, la règle n'est consultable qu'après la réponse. */}
        {ruleContent && !ticking && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => setShowRule((v) => !v)}
              aria-expanded={showRule}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 min-h-[40px] cursor-pointer"
            >
              {showRule ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              {showRule ? 'Masquer la règle' : 'Revoir la règle (essaie d’abord sans)'}
            </button>
            {showRule && <div className="pt-2">{ruleContent}</div>}
          </div>
        )}
      </div>
    </div>
  );
};
