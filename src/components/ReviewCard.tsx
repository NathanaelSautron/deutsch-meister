import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Volume2, XCircle } from 'lucide-react';
import { playFeedbackChime, speakGerman } from '../audio/speech';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import { cardErrorEntry, expectedCardAnswer, gradeCard, ratingForStatus, type CardResult } from '../domain/cardReview';
import type { FsrsCard } from '../domain/fsrs';
import type { Lexeme } from '../domain/schemas';
import { commitCardReview, logUserError } from '../storage/db';
import { AnswerDiff } from './AnswerDiff';
import { ClickableGermanText } from './ClickableGermanText';
import { GermanInputBar } from './GermanInputBar';
import { SourceBadge } from './SourceBadge';

const TASK: Record<FsrsCard['direction'], string> = {
  de_to_fr: 'Traduis la phrase en français :',
  cloze: 'Écris le mot manquant, sous sa forme exacte :',
  audio_to_de: 'Écoute, puis écris la phrase en allemand :',
  fr_to_de: 'Traduis la phrase en allemand :',
};

interface ReviewCardProps {
  card: FsrsCard;
  lexeme: Lexeme;
  capitalizationMode: CapitalizationMode;
  umlautMode: UmlautMode;
  speechRate: number;
  soundEffectsEnabled: boolean;
  onDone: (correct: boolean) => void;
}

/** Une carte à revoir, en version courte : réponse, correction, suite. */
export const ReviewCard: React.FC<ReviewCardProps> = ({
  card,
  lexeme,
  capitalizationMode,
  umlautMode,
  speechRate,
  soundEffectsEnabled,
  onDone,
}) => {
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<CardResult | null>(null);
  const [saving, setSaving] = useState(false);
  const { direction } = card;

  const reveal = async (res: CardResult, logError: boolean) => {
    if (result) return;
    setResult(res);
    playFeedbackChime(res.status === 'exact' ? 'success' : res.status === 'almost' ? 'almost' : 'error', soundEffectsEnabled);
    const entry = logError && res.status === 'wrong' ? cardErrorEntry(direction, lexeme, answer) : null;
    if (entry) await logUserError(entry);
  };

  const check = () => {
    if (!answer.trim()) return;
    void reveal(gradeCard(direction, lexeme, answer, capitalizationMode, umlautMode), true);
  };

  const giveUp = () => {
    const expected = expectedCardAnswer(direction, lexeme);
    void reveal({ status: 'wrong', expected, text: `Réponse attendue : « ${expected} ».` }, false);
  };

  const next = async () => {
    if (!result || saving) return;
    setSaving(true);
    await commitCardReview(card, ratingForStatus(result.status));
    onDone(result.status !== 'wrong');
  };

  const question =
    direction === 'de_to_fr'
      ? lexeme.exampleDe
      : direction === 'cloze'
      ? lexeme.exampleDe.replace(lexeme.clozeTarget, '___')
      : direction === 'fr_to_de'
      ? lexeme.exampleFr
      : null;
  const listen = () => speakGerman(lexeme.exampleDe, { rate: speechRate });
  const LISTEN =
    'inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer';

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{TASK[direction]}</p>
        <SourceBadge source={lexeme.source} />
      </div>

      {question && (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-4 py-3.5">
          <p lang={direction === 'fr_to_de' ? 'fr' : 'de'} className="text-lg font-bold text-slate-900 dark:text-white break-words">
            {question}
          </p>
          {direction === 'cloze' && (
            <p className="mt-1 text-sm italic text-slate-500 dark:text-slate-400">{lexeme.exampleFr}</p>
          )}
        </div>
      )}
      {!result && (direction === 'audio_to_de' || direction === 'de_to_fr') && (
        <button type="button" onClick={listen} className={LISTEN}>
          <Volume2 className="w-4 h-4" /> Écouter la phrase
        </button>
      )}

      <GermanInputBar
        autoFocus
        value={answer}
        onChange={setAnswer}
        onSubmit={() => (result ? void next() : check())}
        disabled={Boolean(result)}
        ariaLabel={direction === 'de_to_fr' ? 'Ta traduction en français' : 'Ta réponse en allemand'}
        placeholder={direction === 'de_to_fr' ? 'Ta traduction en français' : direction === 'cloze' ? 'Le mot manquant' : 'Ta phrase en allemand'}
      />

      {!result ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={check}
            disabled={!answer.trim()}
            className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-4 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
          >
            Vérifier
          </button>
          <button type="button" onClick={giveUp} className={LISTEN}>
            Je ne sais pas
          </button>
        </div>
      ) : (
        <div className="space-y-3" aria-live="polite">
          <p
            className={`flex items-start gap-2 rounded-xl p-3.5 text-sm font-medium ${
              result.status === 'exact'
                ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                : result.status === 'almost'
                ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
            }`}
          >
            {result.status === 'exact' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : result.status === 'almost' ? (
              <AlertCircle className="w-5 h-5 shrink-0" />
            ) : (
              <XCircle className="w-5 h-5 shrink-0" />
            )}
            <span>{result.text}</span>
          </p>
          {result.status !== 'exact' && answer.trim() && <AnswerDiff userAnswer={answer} expectedAnswer={result.expected} />}
          {direction !== 'de_to_fr' && (
            <p className="text-base font-semibold">
              <ClickableGermanText text={lexeme.exampleDe} />
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={listen} className={LISTEN}>
              <Volume2 className="w-4 h-4" /> Écouter
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => void next()}
              disabled={saving}
              className="flex-1 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              Continuer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
