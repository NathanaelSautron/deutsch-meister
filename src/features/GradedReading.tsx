import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, RotateCcw, Square, Volume2, X } from 'lucide-react';
import { playFeedbackChime, speakGermanToEnd, stopSpeaking } from '../audio/speech';
import { CARD, PRIMARY_BTN, SECONDARY_BTN } from '../components/cardStyles';
import { ChoiceList } from '../components/ChoiceList';
import { ClickableGermanText } from '../components/ClickableGermanText';
import { GermanInputBar } from '../components/GermanInputBar';
import { LevelFilter } from '../components/LevelFilter';
import { SourceBadge } from '../components/SourceBadge';
import {
  glossWord,
  READING_TEXTS,
  readingWordCount,
  type GlossaryEntry,
  type GradedText,
  type ReadingQuestion,
} from '../content/reading-texts';
import {
  bestScore,
  formatScore,
  parseScore,
  scoreId,
  shuffleOptions,
  splitSentences,
  type ReadingScore,
} from '../domain/readingScore';
import type { Level } from '../domain/schemas';
import { useChoiceHotkeys } from '../hooks/useChoiceHotkeys';
import { useGermanVoice } from '../hooks/useGermanVoice';
import { db, recordDailyActivity, syncMemoryMirror } from '../storage/db';

const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

interface GradedReadingProps {
  level: Level;
  speechRate: number;
  soundEffectsEnabled: boolean;
}

/** Lecture graduée : choisir un texte de son niveau, le lire, vérifier qu'on l'a compris. */
export const GradedReading: React.FC<GradedReadingProps> = ({ level: startLevel, speechRate, soundEffectsEnabled }) => {
  const [level, setLevel] = useState<Level>(startLevel);
  const [active, setActive] = useState<GradedText | null>(null);
  const [scores, setScores] = useState<Record<string, ReadingScore | null>>({});

  const loadScores = useCallback(async () => {
    const records = await db.readingSummaries.bulkGet(READING_TEXTS.map((t) => scoreId(t.id)));
    setScores(Object.fromEntries(READING_TEXTS.map((t, i) => [t.id, parseScore(records[i]?.textDe)])));
  }, []);

  useEffect(() => {
    void loadScores();
  }, [loadScores]);

  if (active) {
    return (
      <TextReader
        key={active.id}
        text={active}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        onScored={() => void loadScores()}
        onExit={() => setActive(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Lecture par niveau</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Des textes courts, avec le sens de chaque mot au toucher et des questions de compréhension.
        </p>
      </div>
      <LevelFilter levels={LEVELS} value={level} onChange={setLevel} />
      <ul className="space-y-3">
        {READING_TEXTS.filter((t) => t.level === level).map((t) => {
          const score = scores[t.id];
          return (
            <li key={t.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="space-y-1">
                <h3 lang="de" className="font-bold text-base text-slate-900 dark:text-white">{t.title}</h3>
                <p className="text-sm text-slate-700 dark:text-slate-300">{t.topicFr}</p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>{readingWordCount(t)} mots · {t.questions.length} questions</span>
                  {score && (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Lu · meilleur score {formatScore(score)}
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActive(t);
                  window.scrollTo({ top: 0 });
                }}
                aria-label={`${score ? 'Relire' : 'Lire'} : ${t.title}`}
                className={`${score ? SECONDARY_BTN : PRIMARY_BTN} w-full sm:w-auto`}
              >
                <BookOpen className="w-4 h-4" /> {score ? 'Relire' : 'Lire'}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

interface TextReaderProps {
  text: GradedText;
  speechRate: number;
  soundEffectsEnabled: boolean;
  onScored: () => void;
  onExit: () => void;
}

const TextReader: React.FC<TextReaderProps> = ({ text, speechRate, soundEffectsEnabled, onScored, onExit }) => {
  const [summary, setSummary] = useState('');
  const [word, setWord] = useState<GlossaryEntry | null>(null);
  const [playing, setPlaying] = useState(false);
  const runRef = useRef(0);
  const voice = useGermanVoice();

  useEffect(() => {
    let cancelled = false;
    void db.readingSummaries.get(text.id).then((rec) => {
      // Ne jamais écraser ce qui a été tapé pendant le chargement.
      if (!cancelled && rec) setSummary((current) => current || rec.textDe);
    });
    return () => {
      cancelled = true;
    };
  }, [text.id]);

  useEffect(
    () => () => {
      runRef.current += 1;
      stopSpeaking();
    },
    []
  );

  const changeSummary = (next: string) => {
    setSummary(next);
    void db.readingSummaries.put({ readingId: text.id, textDe: next, updatedAt: Date.now() });
  };

  const stop = () => {
    runRef.current += 1;
    stopSpeaking();
    setPlaying(false);
  };

  // Phrase par phrase : certains navigateurs coupent les lectures trop longues.
  const listen = async () => {
    const run = ++runRef.current;
    setPlaying(true);
    for (const sentence of text.paragraphs.flatMap(splitSentences)) {
      const { completed } = await speakGermanToEnd(sentence, { rate: speechRate });
      if (run !== runRef.current) return;
      if (!completed) break;
    }
    setPlaying(false);
  };

  const showWord = (raw: string) => {
    const entry = glossWord(text, raw);
    setWord(entry ? { ...entry, form: raw } : null);
    return Boolean(entry);
  };

  const saveScore = async (next: ReadingScore) => {
    const id = scoreId(text.id);
    const previous = parseScore((await db.readingSummaries.get(id))?.textDe);
    await db.readingSummaries.put({ readingId: id, textDe: formatScore(bestScore(previous, next)), updatedAt: Date.now() });
    await syncMemoryMirror();
    onScored();
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={onExit}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Retour aux textes
      </button>

      <div className={CARD}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">{text.level}</span>
            <h2 lang="de" className="text-xl font-bold">{text.title}</h2>
          </div>
          <SourceBadge source={text.source} />
        </div>

        {voice.status === 'missing' ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pour écouter ce texte, ajoute une voix allemande dans les réglages de ton appareil.
          </p>
        ) : (
          <button type="button" onClick={() => (playing ? stop() : void listen())} disabled={voice.status !== 'ready'} className={SECONDARY_BTN}>
            {playing ? <Square className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {playing ? 'Arrêter' : 'Écouter le texte'}
          </button>
        )}

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Lis d’abord sans t’arrêter. Touche ensuite les mots qui te bloquent pour voir leur sens.
        </p>
        <div>
          <div className="space-y-3 text-base sm:text-lg leading-relaxed">
            {text.paragraphs.map((p) => (
              <p key={p}>
                <ClickableGermanText text={p} onWord={showWord} />
              </p>
            ))}
          </div>
          <div aria-live="polite" className="fixed inset-x-4 bottom-24 md:bottom-6 z-30 mx-auto max-w-xl pointer-events-none" data-testid="word-meaning">
            {word && (
              <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950 pl-4 pr-1 py-1 shadow-md text-base">
                <p className="min-w-0 break-words">
                  <strong lang="de">{word.form}</strong>
                  {word.base && <span lang="de"> ({word.base})</span>} : {word.fr}
                </p>
                <button
                  type="button"
                  onClick={() => setWord(null)}
                  aria-label="Fermer la traduction"
                  className="shrink-0 w-11 h-11 rounded-xl inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {text.glossary.length > 0 && (
          <details className="rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <summary className="min-h-[44px] flex items-center font-semibold text-sm cursor-pointer">
              Vocabulaire du texte
            </summary>
            <dl className="pb-4 space-y-1.5 text-sm">
              {text.glossary.map((g) => (
                <div key={g.form}>
                  <dt lang="de" className="inline font-semibold">{g.base ?? g.form}</dt>
                  <dd className="inline text-slate-600 dark:text-slate-300"> : {g.fr}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}

        <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
          <Comprehension questions={text.questions} soundEffectsEnabled={soundEffectsEnabled} onFinished={(s) => void saveScore(s)} />
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2" onBlur={() => void syncMemoryMirror()}>
          <h3 className="font-bold">À toi d’écrire</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">{text.summaryPrompt}</p>
          <GermanInputBar value={summary} onChange={changeSummary} multiline ariaLabel="Ton texte en allemand" placeholder="Écris en allemand…" />
          <p className="text-xs text-slate-500 dark:text-slate-400">Sauvegardé automatiquement sur cet appareil.</p>
        </div>
      </div>
    </div>
  );
};

const Comprehension: React.FC<{
  questions: ReadingQuestion[];
  soundEffectsEnabled: boolean;
  onFinished: (score: ReadingScore) => void;
}> = ({ questions, soundEffectsEnabled, onFinished }) => {
  const [attempt, setAttempt] = useState(0);
  const [pos, setPos] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  // Nouvel ordre des réponses à chaque essai.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mixed = useMemo(() => questions.map((q) => shuffleOptions(q)), [questions, attempt]);
  const q = mixed[pos];
  const finished = pos >= mixed.length;

  const answer = (idx: number) => {
    if (!q || picked !== null) return;
    const ok = idx === q.correctIndex;
    setPicked(idx);
    if (ok) setScore((s) => s + 1);
    playFeedbackChime(ok ? 'success' : 'error', soundEffectsEnabled);
    void recordDailyActivity({ exercisesCompleted: 1, pointsEarned: ok ? 4 : 1, completedStep: 'reading' });
  };

  const next = () => {
    if (picked === null) return;
    setPicked(null);
    setPos((p) => p + 1);
    if (pos + 1 >= mixed.length) onFinished({ right: score, total: mixed.length });
  };

  useChoiceHotkeys({
    enabled: !finished,
    optionCount: q && picked === null ? q.options.length : 0,
    onSelect: answer,
    // Sans réponse donnée, Entrée doit garder son effet normal sur les autres boutons de la page.
    onEnter: picked !== null ? next : undefined,
  });

  if (finished) {
    return (
      <div className="space-y-3" role="status">
        <h3 className="font-bold">
          Compréhension : {score} / {mixed.length}
        </h3>
        <button
          type="button"
          onClick={() => {
            setPos(0);
            setScore(0);
            setAttempt((a) => a + 1);
          }}
          className={SECONDARY_BTN}
        >
          <RotateCcw className="w-4 h-4" /> Recommencer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        Question {pos + 1} / {mixed.length}
      </p>
      <h3 className="font-bold">{q.question}</h3>
      <ChoiceList
        options={q.options}
        onSelect={answer}
        pickedIndex={picked}
        correctIndices={[q.correctIndex]}
        answered={picked !== null}
      />
      {picked !== null && (
        <div className="space-y-3" aria-live="polite">
          {q.proof && (
            <p className="border-l-4 border-indigo-400 pl-3 text-base">
              <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">Dans le texte</span>
              <span lang="de">„{q.proof}“</span>
            </p>
          )}
          <p className="text-sm text-slate-700 dark:text-slate-300">{q.explanation}</p>
          <button type="button" onClick={next} className={PRIMARY_BTN}>
            {pos + 1 >= mixed.length ? 'Voir mon score' : 'Question suivante'}
          </button>
        </div>
      )}
    </div>
  );
};
