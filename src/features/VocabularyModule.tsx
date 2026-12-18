import React, { useEffect, useState } from 'react';
import { Volume2, CheckCircle2, XCircle, AlertCircle, RotateCcw, BookOpen, Layers } from 'lucide-react';
import { A1_WEEK1_LEXICON } from '../content/loader';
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
import {
  db,
  getTodayLog,
  logUserError,
  markNewLexemeSeenToday,
  recordDailyActivity,
} from '../storage/db';
import { speakGerman } from '../audio/speech';
import { GermanInputBar } from '../components/GermanInputBar';
import { SourceBadge } from '../components/SourceBadge';

interface VocabularyModuleProps {
  capitalizationMode: CapitalizationMode;
  speechRate: number;
}

export const VocabularyModule: React.FC<VocabularyModuleProps> = ({
  capitalizationMode,
  speechRate,
}) => {
  const [subTab, setSubTab] = useState<'review' | 'browse'>('review');
  const [queue, setQueue] = useState<FsrsCard[]>([]);
  const [currentCard, setCurrentCard] = useState<FsrsCard | null>(null);
  const [answer, setAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [checkMsg, setCheckMsg] = useState<{ status: AnswerStatus; text: string } | null>(null);
  const [search, setSearch] = useState('');
  const [dueCount, setDueCount] = useState(0);
  const [newWordsTodayCount, setNewWordsTodayCount] = useState(0);
  const [nextDueDate, setNextDueDate] = useState<string | null>(null);

  const loadQueue = async (requeueCard?: FsrsCard) => {
    const existing = await db.fsrsCards.toArray();
    const existingIds = new Set(existing.map((c) => c.id));
    const now = Date.now();

    const toInsert: FsrsCard[] = [];
    for (const lex of A1_WEEK1_LEXICON) {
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

    const [all, todayLog] = await Promise.all([db.fsrsCards.toArray(), getTodayLog()]);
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
  };

  useEffect(() => {
    void loadQueue();
  }, []);

  const currentLexeme: Lexeme | undefined = currentCard
    ? A1_WEEK1_LEXICON.find((l) => l.id === currentCard.lexemeId)
    : undefined;

  const expectedGerman = (lex: Lexeme): string => {
    if (lex.pos === 'noun' && lex.noun) {
      return `${lex.noun.gender} ${lex.lemma}`;
    }
    return lex.lemma;
  };

  const handleCheck = async () => {
    if (!currentCard || !currentLexeme) return;

    if (currentCard.direction === 'de_to_fr') {
      const ok = checkFrenchMeaning(answer, currentLexeme.translationsFr);
      setCheckMsg({
        status: ok ? 'exact' : 'wrong',
        text: ok
          ? `Exact ! Sens : ${currentLexeme.translationsFr.join(', ')}`
          : `Pas tout à fait. Sens attendu : ${currentLexeme.translationsFr.join(', ')}`,
      });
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
    setCheckMsg({ status: res.status, text: res.feedbackFr });
    setRevealed(true);

    if (res.status === 'wrong') {
      await logUserError({
        category: currentLexeme.pos === 'noun' ? 'genre' : 'vocabulaire',
        prompt:
          currentCard.direction === 'cloze'
            ? currentLexeme.exampleDe.replace(currentLexeme.clozeTarget, '_____')
            : `Vocabulaire (${currentLexeme.translationsFr[0]})`,
        expected: targets[0],
        actual: answer || '(vide)',
        explanation: `${expectedGerman(currentLexeme)} — ${currentLexeme.exampleDe}`,
      });
    }
  };

  const handleRate = async (rating: FsrsRating) => {
    if (!currentCard || !currentLexeme) return;
    const wasNew = currentCard.state === 'new';
    const effectiveRating: FsrsRating =
      checkMsg?.status === 'wrong'
        ? 1
        : checkMsg?.status === 'almost' && rating > 2
        ? 2
        : rating;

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

  const filteredLexicon = A1_WEEK1_LEXICON.filter(
    (l) =>
      l.lemma.toLowerCase().includes(search.toLowerCase()) ||
      l.translationsFr.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Vocabulaire & Révisions du jour
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {newWordsTodayCount}/10 mots nouveaux aujourd’hui · {dueCount} révision(s) due(s) · {queue.length} carte(s) restante(s)
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setSubTab('review')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
              subTab === 'review'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" /> Réviser ({queue.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('browse')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
              subTab === 'browse'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" /> Lexique A1 ({A1_WEEK1_LEXICON.length})
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400 font-medium">Repères genres :</span>
        {(['der', 'die', 'das', 'plural'] as const).map((g) => (
          <span
            key={g}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold ${GENDER_STYLE[g].badgeClass}`}
          >
            <span aria-hidden="true">{GENDER_STYLE[g].symbol}</span> {GENDER_STYLE[g].label}
          </span>
        ))}
      </div>

      {subTab === 'review' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          {!currentCard || !currentLexeme ? (
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="text-lg font-semibold">C’est fini pour aujourd’hui !</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Tu as vu {newWordsTodayCount} mot(s) nouveau(x) aujourd’hui.
                {nextDueDate ? ` Prochaine révision prévue le ${nextDueDate}.` : ''}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  {currentCard.direction === 'de_to_fr' && '1. Reconnaître : Allemand → Français'}
                  {currentCard.direction === 'audio_to_de' && '2. Écouter → Allemand'}
                  {currentCard.direction === 'cloze' && '3. Compléter en contexte'}
                  {currentCard.direction === 'fr_to_de' && '4. Produire : Français → Allemand'}
                </span>
                <SourceBadge source={currentLexeme.source} />
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-5 text-center space-y-3">
                {currentCard.direction === 'fr_to_de' && (
                  <>
                    <p className="text-xs text-slate-500">
                      {currentLexeme.pos === 'noun'
                        ? 'Écris l’article + le nom avec sa majuscule (ex. der Tisch)'
                        : 'Écris le verbe en allemand'}
                    </p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">
                      {currentLexeme.translationsFr.join(' / ')}
                    </p>
                  </>
                )}

                {currentCard.direction === 'de_to_fr' && (
                  <>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">
                      {expectedGerman(currentLexeme)}
                    </p>
                    <button
                      type="button"
                      onClick={() => speakGerman(currentLexeme.exampleDe, { rate: speechRate })}
                      className="inline-flex items-center gap-1.5 text-sm text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" /> Écouter en contexte
                    </button>
                  </>
                )}

                {currentCard.direction === 'audio_to_de' && (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Écoute le mot puis écris-le en allemand :
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        speakGerman(expectedGerman(currentLexeme), { rate: speechRate })
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-sm font-semibold cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" /> Écouter le mot
                    </button>
                  </div>
                )}

                {currentCard.direction === 'cloze' && (
                  <div className="space-y-2">
                    <p className="text-lg font-semibold text-slate-900 dark:text-white">
                      {currentLexeme.exampleDe.replace(currentLexeme.clozeTarget, '_____')}
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Indice : {currentLexeme.translationsFr[0]} ({currentLexeme.lemma})
                    </p>
                  </div>
                )}
              </div>

              {!revealed ? (
                <div className="space-y-3">
                  <GermanInputBar
                    value={answer}
                    onChange={setAnswer}
                    onSubmit={handleCheck}
                    placeholder={
                      currentCard.direction === 'de_to_fr'
                        ? 'Sens en français…'
                        : 'Ta réponse en allemand…'
                    }
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCheck}
                      className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
                    >
                      Vérifier
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckMsg({ status: 'wrong', text: `Réponse : ${expectedGerman(currentLexeme)}` });
                        setRevealed(true);
                      }}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Voir la réponse
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {checkMsg && (
                    <div
                      className={`flex items-center gap-2 rounded-xl p-3 text-sm font-medium ${
                        checkMsg.status === 'exact'
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : checkMsg.status === 'almost'
                          ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                          : 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                      }`}
                    >
                      {checkMsg.status === 'exact' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : checkMsg.status === 'almost' ? (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0" />
                      )}
                      {checkMsg.text}
                    </div>
                  )}

                  <LexemeDetailCard lexeme={currentLexeme} speechRate={speechRate} />

                  <div className="space-y-2 pt-2">
                    {checkMsg?.status === 'wrong' ? (
                      <button
                        type="button"
                        onClick={() => handleRate(1)}
                        className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-3 text-sm font-semibold cursor-pointer"
                      >
                        Continuer (carte notée « À revoir » dans cette séance)
                      </button>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { r: 2 as FsrsRating, label: 'Difficile', cls: 'bg-amber-600 hover:bg-amber-700 text-white' },
                          { r: 3 as FsrsRating, label: 'Bien (Continuer)', cls: 'bg-emerald-600 hover:bg-emerald-700 text-white ring-2 ring-emerald-400' },
                          { r: 4 as FsrsRating, label: 'Facile', cls: 'bg-sky-600 hover:bg-sky-700 text-white' },
                        ].map((btn) => (
                          <button
                            key={btn.r}
                            type="button"
                            onClick={() => handleRate(btn.r)}
                            className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition cursor-pointer ${btn.cls}`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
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
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 cursor-pointer"
                aria-label="Effacer la recherche"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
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
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2.5 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {genderStyle && lexeme.noun ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${genderStyle.badgeClass}`}
            >
              <span aria-hidden="true">{genderStyle.symbol}</span> {lexeme.noun.gender}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 px-2.5 py-0.5 text-xs font-semibold">
              verbe
            </span>
          )}
          <span className="text-lg font-bold text-slate-900 dark:text-white">{lexeme.lemma}</span>
          {lexeme.noun && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Pl. <strong className="text-violet-700 dark:text-violet-300">◆◆ die {lexeme.noun.plural}</strong>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => speakGerman(lexeme.exampleDe, { rate: speechRate })}
          className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400 cursor-pointer"
          aria-label={`Écouter ${lexeme.lemma}`}
        >
          <Volume2 className="w-4 h-4" />
        </button>
      </div>

      <p className="font-medium text-slate-700 dark:text-slate-200">
        {lexeme.translationsFr.join(', ')}
      </p>

      {lexeme.verb && (
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 text-xs space-y-1">
          <p>
            <strong>Présent :</strong> ich {lexeme.verb.praesensIch} · du {lexeme.verb.praesensDu} · er/sie{' '}
            {lexeme.verb.praesensEr}
          </p>
          <p>
            <strong>Prétérit / Perfekt :</strong> {lexeme.verb.praeteritumIch} ·{' '}
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {lexeme.verb.auxiliary === 'sein' ? 'ist' : 'hat'} {lexeme.verb.partizipII}
            </span>
          </p>
          {(lexeme.verb.governedCase || lexeme.verb.fixedPreposition) && (
            <p className="text-slate-600 dark:text-slate-400">
              <strong>Rection :</strong> {lexeme.verb.governedCase ?? lexeme.verb.fixedPreposition}
            </p>
          )}
        </div>
      )}

      <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
        <p className="font-medium text-slate-900 dark:text-slate-100">{lexeme.exampleDe}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{lexeme.exampleFr}</p>
      </div>

      {lexeme.compoundParts && (
        <p className="text-xs text-slate-600 dark:text-slate-300">
          <strong>Mot composé :</strong>{' '}
          {lexeme.compoundParts.map((c) => `${c.part} (${c.meaning})`).join(' + ')}
        </p>
      )}

      {lexeme.falseFriendNote && (
        <p className="text-xs rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 p-2">
          <strong>⚠ Piège :</strong> {lexeme.falseFriendNote}
        </p>
      )}

      {lexeme.regionalVariants && (
        <p className="text-xs text-slate-600 dark:text-slate-400">
          <strong>D/A/CH :</strong> DE : {lexeme.regionalVariants.DE} · AT : {lexeme.regionalVariants.AT} · CH :{' '}
          {lexeme.regionalVariants.CH}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {lexeme.wordFamily.length > 0 && (
          <span className="text-xs text-slate-500">Famille : {lexeme.wordFamily.join(', ')}</span>
        )}
        <SourceBadge source={lexeme.source} />
      </div>
    </div>
  );
};
