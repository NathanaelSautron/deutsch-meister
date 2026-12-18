import React, { useEffect, useState } from 'react';
import { Volume2, CheckCircle2, XCircle, RotateCcw, BookOpen, Layers } from 'lucide-react';
import { A1_WEEK1_LEXICON } from '../content/loader';
import { GENDER_STYLE, type Lexeme } from '../domain/schemas';
import {
  computeDailyNewCardLimit,
  createNewFsrsCard,
  reviewFsrsCard,
  type FsrsCard,
  type FsrsRating,
} from '../domain/fsrs';
import { checkGermanAnswer, type CapitalizationMode } from '../domain/answerChecker';
import { db, logUserError, recordDailyActivity } from '../storage/db';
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
  const [cards, setCards] = useState<FsrsCard[]>([]);
  const [currentCard, setCurrentCard] = useState<FsrsCard | null>(null);
  const [answer, setAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [checkMsg, setCheckMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [search, setSearch] = useState('');
  const [dueCount, setDueCount] = useState(0);

  const loadQueue = async () => {
    const existing = await db.fsrsCards.toArray();
    const existingIds = new Set(existing.map((c) => c.id));
    const now = Date.now();

    // Créer les cartes initiales (FR→DE et AUDIO→DE pour la production active)
    const dueExisting = existing.filter((c) => c.due <= now && c.state !== 'new');
    const dailyLimit = computeDailyNewCardLimit(dueExisting.length, 10);

    const toInsert: FsrsCard[] = [];
    for (const lex of A1_WEEK1_LEXICON) {
      const dirs: FsrsCard['direction'][] = ['fr_to_de', 'de_to_fr', 'audio_to_de', 'cloze'];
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

    const all = await db.fsrsCards.toArray();
    const dueReviews = all.filter((c) => c.state !== 'new' && c.due <= now);
    const newCards = all.filter((c) => c.state === 'new').slice(0, dailyLimit);
    const queue = [...dueReviews, ...newCards];

    setCards(all);
    setDueCount(dueReviews.length);
    setCurrentCard(queue[0] ?? null);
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
      const ok = currentLexeme.translationsFr.some((t) =>
        answer.trim().toLowerCase().includes(t.toLowerCase().split(' ')[0])
      );
      setCheckMsg({
        ok,
        text: ok
          ? `Bien vu ! Sens : ${currentLexeme.translationsFr.join(', ')}`
          : `Réponse attendue : ${currentLexeme.translationsFr.join(', ')}`,
      });
      setRevealed(true);
      return;
    }

    const targets =
      currentLexeme.pos === 'noun' && currentLexeme.noun
        ? [`${currentLexeme.noun.gender} ${currentLexeme.lemma}`, currentLexeme.lemma]
        : [currentLexeme.lemma];

    const res = checkGermanAnswer(answer, targets, capitalizationMode);
    setCheckMsg({ ok: res.isCorrect, text: res.feedbackFr });
    setRevealed(true);

    if (!res.isCorrect) {
      await logUserError({
        category: currentLexeme.pos === 'noun' ? 'genre' : 'vocabulaire',
        prompt: `Vocabulaire (${currentLexeme.translationsFr[0]})`,
        expected: expectedGerman(currentLexeme),
        actual: answer || '(vide)',
        explanation: `${expectedGerman(currentLexeme)} — ${currentLexeme.exampleDe}`,
      });
    }
  };

  const handleRate = async (rating: FsrsRating) => {
    if (!currentCard) return;
    const updated = reviewFsrsCard(currentCard, rating);
    await db.fsrsCards.put(updated);
    await recordDailyActivity({
      reviewsCompleted: 1,
      pointsEarned: rating >= 3 ? 5 : 2,
    });
    await loadQueue();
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
            Vocabulaire & Révision espacée FSRS
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            100 % des genres, pluriels et formes verbales vérifiés dans <code className="text-xs">noms.csv</code> et{' '}
            <code className="text-xs">verbes.csv</code>.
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
            <Layers className="w-4 h-4" /> Cartes FSRS ({dueCount} dues)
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

      {/* Légende constante couleur + symbole */}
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
              <h3 className="text-lg font-semibold">Toutes les révisions du jour sont terminées !</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Limite quotidienne respectée ({cards.filter((c) => c.reps > 0).length} cartes déjà travaillées).
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  {currentCard.direction === 'fr_to_de' && 'Production active : Français → Allemand'}
                  {currentCard.direction === 'de_to_fr' && 'Compréhension : Allemand → Français'}
                  {currentCard.direction === 'audio_to_de' && 'Dictée audio → Allemand'}
                  {currentCard.direction === 'cloze' && 'Phrase à trous en contexte'}
                </span>
                <SourceBadge source={currentLexeme.source} />
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-5 text-center space-y-3">
                {currentCard.direction === 'fr_to_de' && (
                  <>
                    <p className="text-xs text-slate-500">
                      {currentLexeme.pos === 'noun'
                        ? 'Tape l’article + le nom avec sa majuscule (ex. der Tisch)'
                        : 'Tape l’infinitif allemand'}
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
                      {currentLexeme.exampleDe.replace(
                        new RegExp(currentLexeme.lemma, 'i'),
                        '_____'
                      )}
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Indice : {currentLexeme.translationsFr[0]}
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
                      onClick={() => setRevealed(true)}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Afficher la fiche
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {checkMsg && (
                    <div
                      className={`flex items-center gap-2 rounded-xl p-3 text-sm font-medium ${
                        checkMsg.ok
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                      }`}
                    >
                      {checkMsg.ok ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0" />
                      )}
                      {checkMsg.text}
                    </div>
                  )}

                  <LexemeDetailCard lexeme={currentLexeme} speechRate={speechRate} />

                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Évalue ton effort de rappel (FSRS) :
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { r: 1 as FsrsRating, label: 'À revoir', cls: 'bg-rose-600 hover:bg-rose-700 text-white' },
                        { r: 2 as FsrsRating, label: 'Difficile', cls: 'bg-amber-600 hover:bg-amber-700 text-white' },
                        { r: 3 as FsrsRating, label: 'Bien', cls: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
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
