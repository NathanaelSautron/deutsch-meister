import React, { useEffect, useMemo, useState } from 'react';
import {
  Volume2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RotateCcw,
  BookOpen,
  Layers,
  ChevronDown,
  ChevronUp,
  Turtle,
  Info,
  Brain,
  FastForward,
} from 'lucide-react';
import { ALL_LEXICON, getLexemesByLevel } from '../content/loader';
import { GENDER_STYLE, type Level, type Lexeme } from '../domain/schemas';
import {
  buildReviewQueue,
  computeDailyNewCardLimit,
  createNewFsrsCard,
  previewNextIntervals,
  reviewFsrsCard,
  type FsrsCard,
  type FsrsRating,
} from '../domain/fsrs';
import {
  checkFrenchSentenceTranslation,
  checkGermanAnswer,
  type AnswerStatus,
  type CapitalizationMode,
  type UmlautMode,
} from '../domain/answerChecker';
import { buildPresentRows, buildTenseExamples } from '../domain/verbConjugation';
import {
  db,
  getOrCreateProfile,
  getTodayLog,
  logUserError,
  markLexemesPresented,
  markNewLexemeSeenToday,
  recordDailyActivity,
  syncMemoryMirror,
} from '../storage/db';
import { playFeedbackChime, speakGerman } from '../audio/speech';
import { GermanInputBar } from '../components/GermanInputBar';
import { SourceBadge } from '../components/SourceBadge';
import { AnswerDiff } from '../components/AnswerDiff';
import { ClickableGermanText } from '../components/ClickableGermanText';


/** Faux pour les noms sans pluriel usuel (marqués « — » ou « ? » dans le lexique). */
const hasPlural = (plural: string) => Boolean(plural) && plural !== '—' && plural !== '?';
interface VocabularyModuleProps {
  capitalizationMode: CapitalizationMode;
  umlautMode?: UmlautMode;
  speechRate: number;
  autoPlayAudio?: boolean;
  soundEffectsEnabled?: boolean;
  initialLevel?: Level | 'ALL';
}

const LEVEL_FILTERS: Array<Level | 'ALL'> = ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const VocabularyModule: React.FC<VocabularyModuleProps> = ({
  capitalizationMode,
  umlautMode = 'tolerant',
  speechRate,
  autoPlayAudio = true,
  soundEffectsEnabled = true,
  initialLevel = 'ALL',
}) => {
  const [selectedLevel, setSelectedLevel] = useState<Level | 'ALL'>(initialLevel);
  const [subTab, setSubTab] = useState<'review' | 'browse'>('review');
  const [queue, setQueue] = useState<FsrsCard[]>([]);
  const [currentCard, setCurrentCard] = useState<FsrsCard | null>(null);
  const [presentedSet, setPresentedSet] = useState<Set<string>>(new Set());
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [answer, setAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [checkMsg, setCheckMsg] = useState<{ status: AnswerStatus; text: string; expected: string } | null>(null);
  const [selectedRating, setSelectedRating] = useState<FsrsRating>(3);

  const [showLevel2, setShowLevel2] = useState(false);
  const [tenseTab, setTenseTab] = useState<'present' | 'perfekt' | 'praeteritum' | 'futur'>('present');
  const [showLevel3, setShowLevel3] = useState(false);
  const [noGermanVoiceBanner, setNoGermanVoiceBanner] = useState(false);

  const [search, setSearch] = useState('');
  const [memoryStats, setMemoryStats] = useState({
    dueNow: 0,
    learning: 0,
    memorized: 0,
    newWordsToday: 0,
    nextDueLabel: null as string | null,
  });

  const lexiconPool = useMemo(() => getLexemesByLevel(selectedLevel), [selectedLevel]);
  const poolIdSet = useMemo(() => new Set(lexiconPool.map((l) => l.id)), [lexiconPool]);

  const loadQueue = async (options?: { requeueCard?: FsrsCard; practiceAhead?: boolean }) => {
    const [existing, profile, todayLog] = await Promise.all([
      db.fsrsCards.toArray(),
      getOrCreateProfile(),
      getTodayLog(),
    ]);
    const existingIds = new Set(existing.map((c) => c.id));
    const now = Date.now();

    // Créer les cartes pour le niveau sélectionné si absentes
    const toInsert: FsrsCard[] = [];
    for (const lex of lexiconPool) {
      const dirs: FsrsCard['direction'][] = ['de_to_fr', 'cloze', 'audio_to_de', 'fr_to_de'];
      for (const dir of dirs) {
        const id = `${lex.id}::${dir}`;
        if (!existingIds.has(id)) {
          toInsert.push(createNewFsrsCard(id, lex.id, dir, now));
        }
      }
    }
    if (toInsert.length > 0) {
      await db.fsrsCards.bulkPut(toInsert);
    }

    const allInLevel = (await db.fsrsCards.toArray()).filter((c) => poolIdSet.has(c.lexemeId));
    const dueReviews = allInLevel.filter((c) => c.state !== 'new' && c.due <= now);
    const learningCards = allInLevel.filter(
      (c) => c.state !== 'new' && c.stability < 7
    );
    const memorizedCards = allInLevel.filter(
      (c) => c.state === 'review' && c.stability >= 7
    );
    const dailyLimit = computeDailyNewCardLimit(dueReviews.length, 10);
    const newToday = todayLog.newLexemeIdsToday ?? [];

    // Prioriser d'abord les mots déjà découverts en leçon, puis les autres du niveau choisi
    const presentedIds = new Set(profile.presentedLexemeIds ?? []);
    const sortedCards = [...allInLevel].sort((a, b) => {
      const aPres = presentedIds.has(a.lexemeId) ? 0 : 1;
      const bPres = presentedIds.has(b.lexemeId) ? 0 : 1;
      return aPres - bPres;
    });

    let nextQueue = buildReviewQueue(sortedCards, newToday, dailyLimit, now);

    // Mode "S'entraîner en avance" : réviser les prochaines cartes planifiées même si rien n'est dû
    if (options?.practiceAhead && nextQueue.length === 0) {
      const upcoming = allInLevel
        .filter((c) => c.state !== 'new')
        .sort((a, b) => a.due - b.due)
        .slice(0, 10);
      nextQueue = upcoming.length > 0 ? upcoming : allInLevel.slice(0, 10);
    }

    if (options?.requeueCard && !nextQueue.some((c) => c.id === options.requeueCard!.id)) {
      nextQueue = [...nextQueue, options.requeueCard];
    }

    const futureCards = allInLevel
      .filter((c) => c.state !== 'new' && c.due > now)
      .sort((a, b) => a.due - b.due);

    setPresentedSet(presentedIds);
    setCompletedLessons(profile.completedLessonIds ?? []);
    setQueue(nextQueue);
    setMemoryStats({
      dueNow: dueReviews.length,
      learning: learningCards.length,
      memorized: memorizedCards.length,
      newWordsToday: newToday.length,
      nextDueLabel: futureCards[0]
        ? new Date(futureCards[0].due).toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'short',
          })
        : null,
    });
    setCurrentCard(nextQueue[0] ?? null);
    setAnswer('');
    setRevealed(false);
    setCheckMsg(null);
    setSelectedRating(3);
    setShowLevel2(false);
    setTenseTab('present');
    setShowLevel3(false);
  };

  useEffect(() => {
    void loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLevel]);

  const currentLexeme: Lexeme | undefined = currentCard
    ? ALL_LEXICON.find((l) => l.id === currentCard.lexemeId)
    : undefined;

  const needsPresentationFirst = Boolean(
    currentLexeme && !presentedSet.has(currentLexeme.id)
  );

  const intervals = useMemo(
    () => (currentCard ? previewNextIntervals(currentCard) : null),
    [currentCard]
  );

  useEffect(() => {
    if (subTab === 'review' && needsPresentationFirst && currentLexeme && autoPlayAudio) {
      speakGerman(currentLexeme.exampleDe, {
        rate: speechRate,
        audioFile: currentLexeme.audioFile,
        onNoGermanVoice: () => setNoGermanVoiceBanner(true),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLexeme?.id, needsPresentationFirst, subTab]);

  useEffect(() => {
    if (!revealed || subTab !== 'review') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void handleCommitRating();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, selectedRating, checkMsg, currentCard]);

  const expectedGermanLemma = (lex: Lexeme): string => {
    if (lex.pos === 'noun' && lex.noun) {
      return `${lex.noun.gender} ${lex.lemma}`;
    }
    return lex.lemma;
  };

  const handleConfirmPresented = async () => {
    if (!currentLexeme) return;
    const updated = await markLexemesPresented([currentLexeme.id]);
    setPresentedSet(new Set(updated.presentedLexemeIds ?? []));
  };

  const handleCheck = async () => {
    if (!currentCard || !currentLexeme) return;

    // 1. Phrase allemande → traduction complète en français (JAMAIS un infinitif isolé !)
    if (currentCard.direction === 'de_to_fr') {
      const res = checkFrenchSentenceTranslation(
        answer,
        currentLexeme.exampleFr,
        currentLexeme.translationsFr
      );
      playFeedbackChime(
        res.status === 'exact' ? 'success' : res.status === 'almost' ? 'almost' : 'error',
        soundEffectsEnabled
      );
      setCheckMsg({
        status: res.status,
        expected: currentLexeme.exampleFr,
        text: res.feedbackFr,
      });
      setSelectedRating(res.status === 'exact' ? 3 : res.status === 'almost' ? 2 : 1);
      setRevealed(true);
      return;
    }

    // 2. Cloze → forme conjuguée / déclinée exacte dans la phrase
    // 3. Audio / FR→DE → phrase allemande complète en contexte
    const targets =
      currentCard.direction === 'cloze'
        ? [currentLexeme.clozeTarget]
        : [currentLexeme.exampleDe];

    const res = checkGermanAnswer(answer, targets, capitalizationMode, {
      pos: currentCard.direction === 'cloze' ? currentLexeme.pos : undefined,
      umlautMode,
    });
    playFeedbackChime(
      res.status === 'exact' ? 'success' : res.status === 'almost' ? 'almost' : 'error',
      soundEffectsEnabled
    );
    setCheckMsg({ status: res.status, text: res.feedbackFr, expected: targets[0] });
    setSelectedRating(res.status === 'exact' ? 3 : res.status === 'almost' ? 2 : 1);
    setRevealed(true);

    if (res.status === 'wrong') {
      await logUserError({
        category: currentLexeme.pos === 'noun' ? 'genre' : currentLexeme.pos === 'verb' ? 'verbe' : 'vocabulaire',
        prompt:
          currentCard.direction === 'cloze'
            ? `${currentLexeme.exampleDe.replace(currentLexeme.clozeTarget, '_____')} (${currentLexeme.exampleFr})`
            : `Traduis en allemand : « ${currentLexeme.exampleFr} »`,
        expected: targets[0],
        actual: answer || '(vide)',
        explanation: `${currentLexeme.exampleDe} — ${currentLexeme.exampleFr}`,
      });
    }
  };

  const handleCommitRating = async () => {
    if (!currentCard || !currentLexeme) return;
    const wasNew = currentCard.state === 'new';
    const effectiveRating: FsrsRating =
      checkMsg?.status === 'wrong'
        ? 1
        : checkMsg?.status === 'almost' && selectedRating > 2
        ? 2
        : selectedRating;

    const updated = reviewFsrsCard(currentCard, effectiveRating);
    await db.fsrsCards.put(updated);
    if (wasNew) {
      await markNewLexemeSeenToday(currentLexeme.id);
    }
    await recordDailyActivity({
      reviewsCompleted: 1,
      pointsEarned: effectiveRating >= 3 ? 5 : 2,
      completedStep: 'vocab',
    });
    await syncMemoryMirror();
    await loadQueue({ requeueCard: effectiveRating === 1 ? updated : undefined });
  };

  const playAudio = (text: string, slow = false) => {
    speakGerman(text, {
      rate: slow ? 0.65 : speechRate,
      onNoGermanVoice: () => setNoGermanVoiceBanner(true),
    });
  };

  const filteredLexicon = lexiconPool.filter(
    (l) =>
      l.lemma.toLowerCase().includes(search.toLowerCase()) ||
      l.exampleDe.toLowerCase().includes(search.toLowerCase()) ||
      l.exampleFr.toLowerCase().includes(search.toLowerCase()) ||
      l.translationsFr.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  const hasSeenAccusative =
    completedLessons.includes('s1-l3') ||
    completedLessons.includes('s3-l1') ||
    selectedLevel !== 'A1';

  return (
    <div className="space-y-4">
      {noGermanVoiceBanner && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-3 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Aucune voix allemande installée sur cet appareil.</strong> Installe une voix « Allemand (Allemagne) » dans les réglages de synthèse vocale pour ne jamais lire l’allemand avec un accent français.
          </div>
        </div>
      )}

      {/* Filtre par niveau A1 → C2 */}
      <div className="flex flex-wrap items-center gap-1.5">
        {LEVEL_FILTERS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => setSelectedLevel(lvl)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold min-h-[36px] border cursor-pointer transition ${
              selectedLevel === lvl
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300'
            }`}
          >
            {lvl === 'ALL' ? 'Tous (A1–C2)' : lvl}
          </button>
        ))}
      </div>

      {/* Barre d'état réel de la mémoire & répétition espacée */}
      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/30 p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-800 dark:text-indigo-200">
            <Brain className="w-4 h-4" />
            <span>Mémoire & répétition espacée active (sauvegardée sur cet appareil)</span>
          </div>
          {memoryStats.nextDueLabel && (
            <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              Prochaine échéance : {memoryStats.nextDueLabel}
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-white dark:bg-slate-900 px-2 py-1.5 border border-indigo-100 dark:border-indigo-900">
            <p className="text-base font-extrabold text-indigo-600 dark:text-indigo-400">
              {memoryStats.dueNow}
            </p>
            <p className="text-[11px] text-slate-500">À réviser</p>
          </div>
          <div className="rounded-xl bg-white dark:bg-slate-900 px-2 py-1.5 border border-indigo-100 dark:border-indigo-900">
            <p className="text-base font-extrabold text-amber-600 dark:text-amber-400">
              {memoryStats.learning}
            </p>
            <p className="text-[11px] text-slate-500">En cours</p>
          </div>
          <div className="rounded-xl bg-white dark:bg-slate-900 px-2 py-1.5 border border-indigo-100 dark:border-indigo-900">
            <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
              {memoryStats.memorized}
            </p>
            <p className="text-[11px] text-slate-500">Mémorisés</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Phrases & vocabulaire en contexte
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {memoryStats.newWordsToday}/10 nouveaux aujourd’hui · {queue.length} carte(s) dans la file
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setSubTab('review')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[36px] cursor-pointer ${
              subTab === 'review'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> Réviser ({queue.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('browse')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[36px] cursor-pointer ${
              subTab === 'browse'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Lexique ({lexiconPool.length})
          </button>
        </div>
      </div>

      {subTab === 'review' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm space-y-4">
          {!currentCard || !currentLexeme ? (
            <div className="text-center py-6 space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="text-lg font-bold">C’est fini pour aujourd’hui !</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Tu as vu {memoryStats.newWordsToday} mot(s) nouveau(x) aujourd’hui.
                {memoryStats.nextDueLabel
                  ? ` Prochaine révision planifiée le ${memoryStats.nextDueLabel}.`
                  : ''}
              </p>
              <button
                type="button"
                onClick={() => void loadQueue({ practiceAhead: true })}
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-4 py-2.5 text-xs font-bold min-h-[44px] cursor-pointer"
              >
                <FastForward className="w-4 h-4" /> Réviser 10 cartes en avance
              </button>
            </div>
          ) : needsPresentationFirst ? (
            /* Écran Découverte en phrase complète avant toute question */
            <div className="space-y-4 text-center">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  Nouveau mot à découvrir · {currentLexeme.level}
                </span>
                <SourceBadge source={currentLexeme.source} />
              </div>

              <div className="py-1 space-y-1.5">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {currentLexeme.noun && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-bold ${
                        GENDER_STYLE[currentLexeme.noun.gender].badgeClass
                      }`}
                    >
                      {GENDER_STYLE[currentLexeme.noun.gender].symbol} {currentLexeme.noun.gender}
                    </span>
                  )}
                  <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                    {currentLexeme.lemma}
                  </span>
                </div>
                <p className="text-base font-semibold text-indigo-600 dark:text-indigo-400">
                  {currentLexeme.translationsFr.join(', ')}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 text-left space-y-2">
                <p className="font-bold text-base text-slate-900 dark:text-white">
                  {currentLexeme.exampleDe}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {currentLexeme.exampleFr}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => playAudio(currentLexeme.exampleDe)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold min-h-[40px] cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" /> Écouter la phrase
                  </button>
                  <button
                    type="button"
                    onClick={() => playAudio(currentLexeme.exampleDe, true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold min-h-[40px] cursor-pointer"
                  >
                    <Turtle className="w-4 h-4" /> Lent
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleConfirmPresented()}
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
              >
                J’ai vu ce mot, continuer →
              </button>
            </div>
          ) : !revealed ? (
            /* Écran Question — toujours en phrase complète, jamais un infinitif isolé */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  {currentLexeme.level} ·{' '}
                  {currentCard.direction === 'de_to_fr' && 'Traduis la phrase en français'}
                  {currentCard.direction === 'cloze' && 'Complète la forme exacte en contexte'}
                  {currentCard.direction === 'audio_to_de' && 'Compréhension orale · Écris la phrase'}
                  {currentCard.direction === 'fr_to_de' && 'Traduis la phrase en allemand'}
                </span>
                <SourceBadge source={currentLexeme.source} />
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 text-center space-y-2.5">
                {currentCard.direction === 'de_to_fr' && (
                  <>
                    <p className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
                      {currentLexeme.exampleDe}
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => playAudio(currentLexeme.exampleDe)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-3 py-1.5 text-xs font-semibold min-h-[36px] cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" /> Écouter
                      </button>
                      <button
                        type="button"
                        onClick={() => playAudio(currentLexeme.exampleDe, true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold min-h-[36px] cursor-pointer"
                      >
                        <Turtle className="w-3.5 h-3.5" /> Lent
                      </button>
                    </div>
                    <p className="text-xs text-slate-500">
                      Traduis toute la phrase en français :
                    </p>
                  </>
                )}

                {currentCard.direction === 'cloze' && (
                  <div className="space-y-2">
                    <div>
                      <p lang="de" className="text-lg font-bold text-slate-900 dark:text-white">
                        {currentLexeme.exampleDe.replace(currentLexeme.clozeTarget, '_____')}
                      </p>
                      <p lang="fr" className="mt-0.5 text-sm italic text-slate-500 dark:text-slate-400">
                        {currentLexeme.exampleFr}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500">
                      Écris le mot manquant sous sa forme exacte dans la phrase (conjugué ou décliné).
                    </p>
                  </div>
                )}

                {currentCard.direction === 'audio_to_de' && (
                  <div className="space-y-2.5">
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Écoute la phrase allemande et écris-la :
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => playAudio(currentLexeme.exampleDe)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" /> Écouter la phrase
                      </button>
                      <button
                        type="button"
                        onClick={() => playAudio(currentLexeme.exampleDe, true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
                      >
                        <Turtle className="w-4 h-4" /> Lent
                      </button>
                    </div>
                  </div>
                )}

                {currentCard.direction === 'fr_to_de' && (
                  <>
                    <p className="text-xs text-slate-500">
                      Traduis cette phrase complète en allemand :
                    </p>
                    <p className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
                      {currentLexeme.exampleFr}
                    </p>
                  </>
                )}
              </div>

              <GermanInputBar
                value={answer}
                onChange={setAnswer}
                onSubmit={() => void handleCheck()}
                placeholder={
                  currentCard.direction === 'de_to_fr'
                    ? 'Ta traduction en français…'
                    : currentCard.direction === 'cloze'
                    ? 'Mot manquant conjugué / décliné…'
                    : 'Ta phrase en allemand…'
                }
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleCheck()}
                  className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white py-3 text-sm font-bold min-h-[44px] cursor-pointer"
                >
                  Vérifier
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const exp =
                      currentCard.direction === 'de_to_fr'
                        ? currentLexeme.exampleFr
                        : currentCard.direction === 'cloze'
                        ? currentLexeme.clozeTarget
                        : currentLexeme.exampleDe;
                    setCheckMsg({
                      status: 'wrong',
                      expected: exp,
                      text: `Réponse attendue : « ${exp} ».`,
                    });
                    setSelectedRating(1);
                    setRevealed(true);
                  }}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  Je ne sais pas
                </button>
              </div>
            </div>
          ) : (
            /* ========== NIVEAU 1 : Compact (tient sur 375 × 667 px) + intervalles FSRS visibles ========== */
            <div className="space-y-3" data-testid="flashcard-level1">
              {checkMsg && (
                <div
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold ${
                    checkMsg.status === 'exact'
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                      : checkMsg.status === 'almost'
                      ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                      : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                  }`}
                >
                  {checkMsg.status === 'exact' ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                  ) : checkMsg.status === 'almost' ? (
                    <AlertCircle className="w-5 h-5 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0" />
                  )}
                  <span className="leading-snug">{checkMsg.text}</span>
                </div>
              )}

              {checkMsg && checkMsg.status !== 'exact' && (
                <AnswerDiff userAnswer={answer} expectedAnswer={checkMsg.expected} />
              )}

              <div className="text-center py-0.5 space-y-0.5">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {currentLexeme.noun && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold ${
                        GENDER_STYLE[currentLexeme.noun.gender].badgeClass
                      }`}
                    >
                      {GENDER_STYLE[currentLexeme.noun.gender].symbol} {currentLexeme.noun.gender}
                    </span>
                  )}
                  <span className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {currentLexeme.lemma}
                  </span>
                  <button
                    type="button"
                    onClick={() => playAudio(expectedGermanLemma(currentLexeme))}
                    aria-label={`Écouter ${currentLexeme.lemma}`}
                    className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {currentLexeme.translationsFr.join(', ')}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white break-words">
                    <ClickableGermanText text={currentLexeme.exampleDe} />
                  </p>
                  <p className="text-xs text-slate-500">{currentLexeme.exampleFr}</p>
                </div>
                <button
                  type="button"
                  onClick={() => playAudio(currentLexeme.exampleDe)}
                  aria-label="Écouter l’exemple"
                  className="shrink-0 w-10 h-10 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-indigo-600 inline-flex items-center justify-center cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {/* Intervalles réels de répétition espacée */}
              {checkMsg?.status !== 'wrong' && intervals ? (
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { r: 2 as FsrsRating, label: 'Difficile', next: intervals[2] },
                    { r: 3 as FsrsRating, label: 'Bien', next: intervals[3] },
                    { r: 4 as FsrsRating, label: 'Facile', next: intervals[4] },
                  ].map((opt) => (
                    <button
                      key={opt.r}
                      type="button"
                      onClick={() => setSelectedRating(opt.r)}
                      className={`rounded-xl border py-1.5 px-1 text-xs font-bold min-h-[44px] cursor-pointer transition flex flex-col items-center justify-center ${
                        selectedRating === opt.r
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="text-[10px] opacity-85 font-medium">dans {opt.next}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-center text-rose-700 dark:text-rose-300 font-medium">
                  Notée « À revoir » — cette carte reviendra dans cette séance ({intervals?.[1] ?? '15 min'}).
                </p>
              )}

              <div className="flex items-center gap-2 pt-0.5">
                {(currentLexeme.verb || currentLexeme.noun) && (
                  <button
                    type="button"
                    onClick={() => setShowLevel2((v) => !v)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-3 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
                  >
                    {currentLexeme.verb ? 'Voir les temps' : 'Pluriel & formes'}
                    {showLevel2 ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleCommitRating()}
                  className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
                >
                  Continuer →
                </button>
              </div>

              {/* NIVEAU 2 */}
              {showLevel2 && currentLexeme.verb && (
                <div
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-3"
                  data-testid="flashcard-level2"
                >
                  <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1">
                    {[
                      { id: 'present' as const, label: 'Présent' },
                      { id: 'perfekt' as const, label: 'Passé' },
                      { id: 'praeteritum' as const, label: 'Prétérit' },
                      { id: 'futur' as const, label: 'Futur' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTenseTab(t.id)}
                        className={`rounded-md py-1.5 text-[11px] font-bold cursor-pointer ${
                          tenseTab === t.id
                            ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {tenseTab === 'present' ? (
                    <div className="grid grid-cols-2 gap-1.5 text-xs sm:text-sm">
                      {buildPresentRows(currentLexeme).map((row) => (
                        <div
                          key={row.pronoun}
                          className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 flex items-center justify-between"
                        >
                          <span className="text-slate-500 text-xs">{row.pronoun}</span>
                          <span className="font-semibold">
                            {row.stem}
                            {row.ending && (
                              <span className="text-indigo-600 dark:text-indigo-400 font-extrabold">
                                {row.ending}
                              </span>
                            )}
                            {row.suffix ? ` ${row.suffix}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    (() => {
                      const info = buildTenseExamples(currentLexeme)?.[tenseTab];
                      if (!info) return null;
                      return (
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-base">{info.form}</span>
                            {currentLexeme.level === 'A1' && (
                              <span className="rounded-full bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                Tu l’apprendras en A2
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400">{info.note}</p>
                          <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2">
                            <div>
                              <p className="font-semibold text-xs sm:text-sm">{info.exampleDe}</p>
                              <p className="text-[11px] text-slate-500">{info.exampleFr}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => playAudio(info.exampleDe)}
                              className="p-2 text-indigo-600 cursor-pointer"
                              aria-label="Écouter l’exemple du temps"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>
              )}

              {showLevel2 && currentLexeme.noun && (
                <div
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2 text-sm"
                  data-testid="flashcard-level2"
                >
                  <p>
                    <strong>Pluriel :</strong>{' '}
                    <span className="font-bold text-violet-700 dark:text-violet-300">
                      {hasPlural(currentLexeme.noun.plural) ? `◆◆ die ${currentLexeme.noun.plural}` : 'pas de pluriel courant'}
                    </span>
                  </p>
                  {hasSeenAccusative ? (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <strong>Complément / Génitif :</strong>{' '}
                      {currentLexeme.noun.gender === 'der'
                        ? `Akk. den ${currentLexeme.noun.accusativeSg} · Gén. des ${currentLexeme.noun.genitiveSg}`
                        : `Gén. ${currentLexeme.noun.gender === 'das' ? 'des' : 'der'} ${currentLexeme.noun.genitiveSg}`}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Les autres formes (complément…) apparaîtront dès la leçon 3.
                    </p>
                  )}
                </div>
              )}

              {/* NIVEAU 3 */}
              <div className="flex items-center justify-between pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowLevel3((v) => !v)}
                  className="text-xs font-semibold text-slate-500 hover:text-indigo-600 cursor-pointer"
                >
                  {showLevel3 ? 'Masquer les détails' : 'En savoir plus'}
                </button>
                <SourceBadge source={currentLexeme.source} />
              </div>

              {showLevel3 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                  {currentLexeme.wordFamily.length > 0 && (
                    <p>
                      <strong>Famille :</strong> {currentLexeme.wordFamily.join(', ')}
                    </p>
                  )}
                  {currentLexeme.compoundParts && (
                    <p>
                      <strong>Mot composé :</strong>{' '}
                      {currentLexeme.compoundParts.map((c) => `${c.part} (${c.meaning})`).join(' + ')}
                    </p>
                  )}
                  {currentLexeme.falseFriendNote && (
                    <p className="text-amber-800 dark:text-amber-300">
                      <strong>Piège :</strong> {currentLexeme.falseFriendNote}
                    </p>
                  )}
                  {currentLexeme.regionalVariants && (
                    <p>
                      <strong>Variantes D / A / CH :</strong> DE : {currentLexeme.regionalVariants.DE} · AT :{' '}
                      {currentLexeme.regionalVariants.AT} · CH : {currentLexeme.regionalVariants.CH}
                    </p>
                  )}
                  {currentLexeme.verb?.governedCase && (
                    <p>
                      <strong>Cas suivi :</strong> {currentLexeme.verb.governedCase}
                    </p>
                  )}
                  {currentLexeme.verb?.fixedPreposition && (
                    <p>
                      <strong>Préposition fixe :</strong> {currentLexeme.verb.fixedPreposition}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {subTab === 'browse' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un mot ou une phrase (DE ou FR)…"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-base"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                aria-label="Effacer la recherche"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {filteredLexicon.map((lex) => (
              <LexemeDetailCard key={lex.id} lexeme={lex} speechRate={speechRate} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const LexemeDetailCard: React.FC<{ lexeme: Lexeme; speechRate: number }> = ({
  lexeme,
  speechRate,
}) => {
  const genderStyle = lexeme.noun ? GENDER_STYLE[lexeme.noun.gender] : null;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-700 dark:text-slate-200">
            {lexeme.level}
          </span>
          {genderStyle && lexeme.noun ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold ${genderStyle.badgeClass}`}
            >
              <span aria-hidden="true">{genderStyle.symbol}</span> {lexeme.noun.gender}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 px-2 py-0.5 text-xs font-semibold">
              {lexeme.pos === 'verb' ? 'verbe' : 'expression'}
            </span>
          )}
          <span className="text-base font-bold text-slate-900 dark:text-white">{lexeme.lemma}</span>
          {lexeme.noun && (
            <span className="text-xs text-slate-500">
              Pl. <strong className="text-violet-700 dark:text-violet-300">{hasPlural(lexeme.noun.plural) ? `die ${lexeme.noun.plural}` : '—'}</strong>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => speakGerman(lexeme.exampleDe, { rate: speechRate })}
            className="w-9 h-9 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-indigo-600 inline-flex items-center justify-center cursor-pointer"
            aria-label={`Écouter ${lexeme.lemma}`}
          >
            <Volume2 className="w-4 h-4" />
          </button>
          <SourceBadge source={lexeme.source} />
        </div>
      </div>

      <p className="font-medium text-slate-700 dark:text-slate-200">
        {lexeme.translationsFr.join(', ')}
      </p>

      <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
        <p className="font-medium text-slate-900 dark:text-slate-100">{lexeme.exampleDe}</p>
        <p className="text-xs text-slate-500">{lexeme.exampleFr}</p>
      </div>
    </div>
  );
};
