import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { ALL_A1_LEXICON } from '../content/loader';
import { GENDER_STYLE, type Lexeme } from '../domain/schemas';
import {
  buildReviewQueue,
  computeDailyNewCardLimit,
  createNewFsrsCard,
  reviewFsrsCard,
  type FsrsCard,
  type FsrsRating,
} from '../domain/fsrs';
import {
  checkFrenchMeaning,
  checkGermanAnswer,
  type AnswerStatus,
  type CapitalizationMode,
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
} from '../storage/db';
import { playFeedbackChime, speakGerman } from '../audio/speech';
import { GermanInputBar } from '../components/GermanInputBar';
import { SourceBadge } from '../components/SourceBadge';
import { AnswerDiff } from '../components/AnswerDiff';

interface VocabularyModuleProps {
  capitalizationMode: CapitalizationMode;
  speechRate: number;
  autoPlayAudio?: boolean;
  soundEffectsEnabled?: boolean;
  filterLexemeIds?: string[];
}

export const VocabularyModule: React.FC<VocabularyModuleProps> = ({
  capitalizationMode,
  speechRate,
  autoPlayAudio = true,
  soundEffectsEnabled = true,
  filterLexemeIds,
}) => {
  const [subTab, setSubTab] = useState<'review' | 'browse'>('review');
  const [queue, setQueue] = useState<FsrsCard[]>([]);
  const [currentCard, setCurrentCard] = useState<FsrsCard | null>(null);
  const [presentedSet, setPresentedSet] = useState<Set<string>>(new Set());
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [answer, setAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [checkMsg, setCheckMsg] = useState<{ status: AnswerStatus; text: string; expected: string } | null>(null);
  const [selectedRating, setSelectedRating] = useState<FsrsRating>(3);

  // Niveaux 2 et 3 (cachés par défaut pour tenir sur 375x667 sans défilement !)
  const [showLevel2, setShowLevel2] = useState(false);
  const [tenseTab, setTenseTab] = useState<'present' | 'perfekt' | 'praeteritum' | 'futur'>('present');
  const [showLevel3, setShowLevel3] = useState(false);
  const [noGermanVoiceBanner, setNoGermanVoiceBanner] = useState(false);

  const [search, setSearch] = useState('');
  const [dueCount, setDueCount] = useState(0);
  const [newWordsTodayCount, setNewWordsTodayCount] = useState(0);
  const [nextDueDate, setNextDueDate] = useState<string | null>(null);

  const lexiconPool = filterLexemeIds
    ? ALL_A1_LEXICON.filter((l) => filterLexemeIds.includes(l.id))
    : ALL_A1_LEXICON;

  const loadQueue = async (requeueCard?: FsrsCard) => {
    const [existing, profile, todayLog] = await Promise.all([
      db.fsrsCards.toArray(),
      getOrCreateProfile(),
      getTodayLog(),
    ]);
    const existingIds = new Set(existing.map((c) => c.id));
    const now = Date.now();

    const toInsert: FsrsCard[] = [];
    for (const lex of lexiconPool) {
      const dirs: FsrsCard['direction'][] = ['de_to_fr', 'audio_to_de', 'cloze', 'fr_to_de'];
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

    const all = (await db.fsrsCards.toArray()).filter((c) =>
      lexiconPool.some((l) => l.id === c.lexemeId)
    );
    const dueReviews = all.filter((c) => c.state !== 'new' && c.due <= now);
    const dailyLimit = computeDailyNewCardLimit(dueReviews.length, 10);
    const newToday = todayLog.newLexemeIdsToday ?? [];

    let nextQueue = buildReviewQueue(all, newToday, dailyLimit, now);
    if (requeueCard && !nextQueue.some((c) => c.id === requeueCard.id)) {
      nextQueue = [...nextQueue, requeueCard];
    }

    const futureCards = all
      .filter((c) => c.state !== 'new' && c.due > now)
      .sort((a, b) => a.due - b.due);

    setPresentedSet(new Set(profile.presentedLexemeIds ?? []));
    setCompletedLessons(profile.completedLessonIds ?? []);
    setQueue(nextQueue);
    setDueCount(dueReviews.length);
    setNewWordsTodayCount(newToday.length);
    setNextDueDate(
      futureCards[0] ? new Date(futureCards[0].due).toLocaleDateString('fr-FR') : null
    );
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
  }, []);

  const currentLexeme: Lexeme | undefined = currentCard
    ? ALL_A1_LEXICON.find((l) => l.id === currentCard.lexemeId)
    : undefined;

  const needsPresentationFirst = Boolean(
    currentLexeme && !presentedSet.has(currentLexeme.id)
  );

  // Son automatique à la découverte d'un mot (si activé)
  useEffect(() => {
    if (subTab === 'review' && needsPresentationFirst && currentLexeme && autoPlayAudio) {
      speakGerman(expectedGerman(currentLexeme), {
        rate: speechRate,
        audioFile: currentLexeme.audioFile,
        onNoGermanVoice: () => setNoGermanVoiceBanner(true),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLexeme?.id, needsPresentationFirst, subTab]);

  // Touche Entrée pour passer à la suite une fois la correction affichée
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

  const expectedGerman = (lex: Lexeme): string => {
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

    if (currentCard.direction === 'de_to_fr') {
      const ok = checkFrenchMeaning(answer, currentLexeme.translationsFr);
      const status: AnswerStatus = ok ? 'exact' : 'wrong';
      playFeedbackChime(ok ? 'success' : 'error', soundEffectsEnabled);
      setCheckMsg({
        status,
        expected: currentLexeme.translationsFr[0],
        text: ok
          ? 'Exact !'
          : `Le mot « ${expectedGerman(currentLexeme)} » signifie « ${currentLexeme.translationsFr.join(', ')} ».`,
      });
      setSelectedRating(ok ? 3 : 1);
      setRevealed(true);
      return;
    }

    const targets =
      currentCard.direction === 'cloze'
        ? [currentLexeme.clozeTarget]
        : [expectedGerman(currentLexeme)];

    const res = checkGermanAnswer(answer, targets, capitalizationMode, {
      pos: currentLexeme.pos,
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
        category: currentLexeme.pos === 'noun' ? 'genre' : 'vocabulaire',
        prompt:
          currentCard.direction === 'cloze'
            ? currentLexeme.exampleDe.replace(currentLexeme.clozeTarget, '_____')
            : `Comment dit-on « ${currentLexeme.translationsFr[0]} » ?`,
        expected: targets[0],
        actual: answer || '(vide)',
        explanation: `${expectedGerman(currentLexeme)} — ${currentLexeme.exampleDe}`,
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
    await loadQueue(effectiveRating === 1 ? updated : undefined);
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
      l.translationsFr.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  const hasSeenAccusative =
    completedLessons.includes('s1-l3') || completedLessons.includes('s3-l1');

  return (
    <div className="space-y-4">
      {noGermanVoiceBanner && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-3 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Aucune voix allemande installée sur cet appareil.</strong> Pour ne pas lire l’allemand avec un accent français, installe une voix « Allemand (Allemagne) » dans les réglages de synthèse vocale de ton téléphone ou ordinateur.
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Cartes de vocabulaire
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {newWordsTodayCount}/10 mots nouveaux · {dueCount} révision(s) due(s) · {queue.length} restante(s)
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
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="text-lg font-bold">C’est fini pour aujourd’hui !</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Tu as vu {newWordsTodayCount} mot(s) nouveau(x) aujourd’hui.
                {nextDueDate ? ` Prochaine révision prévue le ${nextDueDate}.` : ''}
              </p>
            </div>
          ) : needsPresentationFirst ? (
            /* Écran Découverte avant toute question (aucun mot interrogé avant d'être présenté) */
            <div className="space-y-4 text-center">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  Nouveau mot à découvrir
                </span>
                <SourceBadge source={currentLexeme.source} />
              </div>

              <div className="py-2 space-y-2">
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
                  <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                    {currentLexeme.lemma}
                  </span>
                </div>
                <p className="text-lg font-semibold text-indigo-600 dark:text-indigo-400">
                  {currentLexeme.translationsFr.join(', ')}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => playAudio(expectedGerman(currentLexeme))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" /> Écouter
                  </button>
                  <button
                    type="button"
                    onClick={() => playAudio(expectedGerman(currentLexeme), true)}
                    aria-label="Écouter lentement"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
                  >
                    <Turtle className="w-4 h-4" /> Lent
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 text-left flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-base text-slate-900 dark:text-white">
                    {currentLexeme.exampleDe}
                  </p>
                  <p className="text-xs text-slate-500">{currentLexeme.exampleFr}</p>
                </div>
                <button
                  type="button"
                  onClick={() => playAudio(currentLexeme.exampleDe)}
                  aria-label="Écouter la phrase"
                  className="shrink-0 w-11 h-11 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-indigo-600 flex items-center justify-center cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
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
            /* Écran Question */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  {currentCard.direction === 'de_to_fr' && 'Reconnaître · Allemand → Français'}
                  {currentCard.direction === 'audio_to_de' && 'Écouter · Écris ce que tu entends'}
                  {currentCard.direction === 'cloze' && 'Compléter dans une phrase'}
                  {currentCard.direction === 'fr_to_de' && 'Produire · Français → Allemand'}
                </span>
                <SourceBadge source={currentLexeme.source} />
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 text-center space-y-2.5">
                {currentCard.direction === 'de_to_fr' && (
                  <>
                    <button
                      type="button"
                      onClick={() => playAudio(expectedGerman(currentLexeme))}
                      className="text-2xl font-extrabold text-slate-900 dark:text-white hover:text-indigo-600 inline-flex items-center gap-2 cursor-pointer"
                    >
                      {expectedGerman(currentLexeme)}
                      <Volume2 className="w-5 h-5 text-indigo-500" />
                    </button>
                    <p className="text-xs text-slate-500">Que signifie ce mot en français ?</p>
                  </>
                )}

                {currentCard.direction === 'audio_to_de' && (
                  <div className="space-y-2.5">
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Écoute et écris le mot en allemand :
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => playAudio(expectedGerman(currentLexeme))}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" /> Écouter
                      </button>
                      <button
                        type="button"
                        onClick={() => playAudio(expectedGerman(currentLexeme), true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
                      >
                        <Turtle className="w-4 h-4" /> Lent
                      </button>
                    </div>
                  </div>
                )}

                {currentCard.direction === 'cloze' && (
                  <div className="space-y-1.5">
                    <p className="text-lg font-bold text-slate-900 dark:text-white">
                      {currentLexeme.exampleDe.replace(currentLexeme.clozeTarget, '_____')}
                    </p>
                    <p className="text-xs text-slate-500">
                      Indice : {currentLexeme.translationsFr[0]} ({currentLexeme.lemma})
                    </p>
                  </div>
                )}

                {currentCard.direction === 'fr_to_de' && (
                  <>
                    <p className="text-xs text-slate-500">
                      {currentLexeme.pos === 'noun'
                        ? 'Écris l’article + le nom (ex. der Tisch)'
                        : 'Écris le mot en allemand'}
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      {currentLexeme.translationsFr.join(' / ')}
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
                    ? 'Sens en français…'
                    : 'Ta réponse en allemand…'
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
                        ? currentLexeme.translationsFr[0]
                        : currentCard.direction === 'cloze'
                        ? currentLexeme.clozeTarget
                        : expectedGerman(currentLexeme);
                    setCheckMsg({
                      status: 'wrong',
                      expected: exp,
                      text: `La bonne réponse était « ${exp} ».`,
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
            /* ========== NIVEAU 1 : Compact, tient sur 375 × 667 px sans défilement ========== */
            <div className="space-y-3" data-testid="flashcard-level1">
              {/* Verdict */}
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

              {/* Diff surligné en cas d'erreur ou de presque */}
              {checkMsg && checkMsg.status !== 'exact' && (
                <AnswerDiff userAnswer={answer} expectedAnswer={checkMsg.expected} />
              )}

              {/* Mot + son + traduction */}
              <div className="text-center py-1 space-y-1">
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
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    {currentLexeme.lemma}
                  </span>
                  <button
                    type="button"
                    onClick={() => playAudio(expectedGerman(currentLexeme))}
                    aria-label={`Écouter ${currentLexeme.lemma}`}
                    className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {currentLexeme.translationsFr.join(', ')}
                </p>
              </div>

              {/* Phrase d'exemple + son + traduction */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white break-words">
                    {currentLexeme.exampleDe}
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

              {/* Évaluation après réussite : Difficile / Bien (présélectionné) / Facile */}
              {checkMsg?.status !== 'wrong' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { r: 2 as FsrsRating, label: 'Difficile' },
                    { r: 3 as FsrsRating, label: 'Bien' },
                    { r: 4 as FsrsRating, label: 'Facile' },
                  ].map((opt) => (
                    <button
                      key={opt.r}
                      type="button"
                      onClick={() => setSelectedRating(opt.r)}
                      className={`rounded-xl border py-2 text-xs font-bold min-h-[40px] cursor-pointer transition ${
                        selectedRating === opt.r
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Actions principales Niveau 1 : [ Voir les temps / formes ] et [ Continuer ] */}
              <div className="flex items-center gap-2 pt-1">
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

              {/* ========== NIVEAU 2 (caché par défaut) ========== */}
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
                    <div className="space-y-2">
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
                    </div>
                  ) : (
                    (() => {
                      const info = buildTenseExamples(currentLexeme)?.[tenseTab];
                      if (!info) return null;
                      return (
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-base">{info.form}</span>
                            <span className="rounded-full bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                              Tu l’apprendras plus tard
                            </span>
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
                      ◆◆ die {currentLexeme.noun.plural}
                    </span>
                  </p>
                  {hasSeenAccusative ? (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <strong>En complément (accusatif) :</strong>{' '}
                      {currentLexeme.noun.gender === 'der'
                        ? `der → den ${currentLexeme.noun.accusativeSg} (ein → einen)`
                        : `${currentLexeme.noun.gender} ${currentLexeme.lemma} (ne change pas)`}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Les autres formes (complément…) apparaîtront dès la leçon 3.
                    </p>
                  )}
                </div>
              )}

              {/* ========== NIVEAU 3 : En savoir plus ========== */}
              <div className="flex items-center justify-between pt-1">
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
              placeholder="Rechercher un mot en allemand ou en français…"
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
        <div className="flex flex-wrap items-center gap-2">
          {genderStyle && lexeme.noun ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold ${genderStyle.badgeClass}`}
            >
              <span aria-hidden="true">{genderStyle.symbol}</span> {lexeme.noun.gender}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 px-2 py-0.5 text-xs font-semibold">
              {lexeme.pos === 'verb' ? 'verbe' : 'mot'}
            </span>
          )}
          <span className="text-base font-bold text-slate-900 dark:text-white">{lexeme.lemma}</span>
          {lexeme.noun && (
            <span className="text-xs text-slate-500">
              Pl. <strong className="text-violet-700 dark:text-violet-300">die {lexeme.noun.plural}</strong>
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
