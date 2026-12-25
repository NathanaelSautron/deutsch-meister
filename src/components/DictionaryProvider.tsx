import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Search,
  X,
  Volume2,
  Turtle,
  PlusCircle,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { ALL_LEXICON } from '../content/loader';
import { GENDER_STYLE, type Level, type Lexeme } from '../domain/schemas';
import { lookupGermanWord, searchDictionary } from '../domain/dictionary';
import { prioritizeLexemeForReview } from '../storage/db';
import { speakGerman } from '../audio/speech';
import { auxiliaryOf } from '../domain/verbConjugation';
import { hasCaseForms, isUserLexemeId, levelLabel, pluralText, userWordToLexeme } from '../domain/userWords';
import { useUserWords } from '../hooks/useUserWords';
import { SourceBadge } from './SourceBadge';
import { WordFormsTable } from './WordFormsTable';

interface DictionaryContextValue {
  openDictionary: (initialQuery?: string) => void;
  inspectWord: (rawWord: string) => void;
}

const DictionaryContext = createContext<DictionaryContextValue>({
  openDictionary: () => {},
  inspectWord: () => {},
});

export function useDictionary(): DictionaryContextValue {
  return useContext(DictionaryContext);
}

interface DictionaryProviderProps {
  speechRate: number;
  presentedLexemeIds: string[];
  onLexemeAdded?: () => void;
  children: React.ReactNode;
}

const LEVELS: Array<Level | 'ALL'> = ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const DictionaryProvider: React.FC<DictionaryProviderProps> = ({
  speechRate,
  presentedLexemeIds,
  onLexemeAdded,
  children,
}) => {
  const userWords = useUserWords();
  const allWords = useMemo(() => [...ALL_LEXICON, ...(userWords ?? []).map(userWordToLexeme)], [userWords]);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'search' | 'card'>('search');
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<Level | 'ALL'>('ALL');
  const [selectedLexeme, setSelectedLexeme] = useState<Lexeme | null>(null);
  const [unmatchedWord, setUnmatchedWord] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  const openDictionary = useCallback((initialQuery = '') => {
    setQuery(initialQuery);
    setUnmatchedWord(null);
    setSelectedLexeme(null);
    setMode('search');
    setOpen(true);
  }, []);

  const inspectWord = useCallback((rawWord: string) => {
    const clean = rawWord.replace(/^[^A-Za-zÄÖÜäöüß]+|[^A-Za-zÄÖÜäöüß]+$/g, '');
    if (!clean) return;
    const found = lookupGermanWord(clean, allWords);
    if (found) {
      setSelectedLexeme(found);
      setUnmatchedWord(null);
      setMode('card');
      setOpen(true);
    } else {
      setQuery(clean);
      setUnmatchedWord(clean);
      setSelectedLexeme(null);
      setMode('search');
      setOpen(true);
    }
  }, [allWords]);

  // Raccourcis globaux : Ctrl/Cmd+K pour ouvrir le dictionnaire, Échap pour fermer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openDictionary('');
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, openDictionary]);

  const handleAddToReview = async (lex: Lexeme) => {
    await prioritizeLexemeForReview(lex.id);
    setAddedIds((prev) => new Set(prev).add(lex.id));
    onLexemeAdded?.();
  };

  const isAlreadyInReview = (lexId: string) =>
    addedIds.has(lexId) || isUserLexemeId(lexId) || presentedLexemeIds.includes(lexId);

  const results = useMemo(() => {
    const pool =
      levelFilter === 'ALL'
        ? allWords
        : ALL_LEXICON.filter((l) => l.level === levelFilter);
    return searchDictionary(query, pool, 30);
  }, [query, levelFilter, allWords]);

  const ctxValue = useMemo(
    () => ({ openDictionary, inspectWord }),
    [openDictionary, inspectWord]
  );

  return (
    <DictionaryContext.Provider value={ctxValue}>
      {children}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Mini-dictionnaire allemand-français"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full sm:max-w-xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* En-tête */}
            <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <h2 className="font-extrabold text-base text-slate-900 dark:text-white truncate">
                  {mode === 'card' && selectedLexeme
                    ? 'Fiche du mot'
                    : 'Mini-dictionnaire FR ↔ DE'}
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {mode === 'card' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('search');
                      setQuery('');
                      setUnmatchedWord(null);
                    }}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px] cursor-pointer"
                  >
                    Chercher un mot
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fermer le dictionnaire"
                  className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Vue Fiche rapide (clic sur un mot dans une phrase) */}
            {mode === 'card' && selectedLexeme ? (
              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 px-2 py-0.5 text-xs font-extrabold">
                        {levelLabel(selectedLexeme)}
                      </span>
                      {selectedLexeme.noun && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            GENDER_STYLE[selectedLexeme.noun.gender].badgeClass
                          }`}
                        >
                          <span aria-hidden="true">
                            {GENDER_STYLE[selectedLexeme.noun.gender].symbol}
                          </span>{' '}
                          {selectedLexeme.noun.gender}
                        </span>
                      )}
                      <span lang="de" className="text-2xl font-extrabold text-slate-900 dark:text-white">
                        {selectedLexeme.lemma}
                      </span>
                    </div>
                    <p className="text-base font-semibold text-indigo-600 dark:text-indigo-400">
                      {selectedLexeme.translationsFr.join(', ')}
                    </p>
                  </div>
                  <SourceBadge source={selectedLexeme.source} />
                </div>

                {selectedLexeme.noun && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>Pluriel :</strong>{' '}
                    {pluralText(selectedLexeme.noun.plural)}
                  </p>
                )}

                {selectedLexeme.verb && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
                    <p>
                      <strong>Présent :</strong> ich {selectedLexeme.verb.praesensIch}, du{' '}
                      {selectedLexeme.verb.praesensDu}, er/sie {selectedLexeme.verb.praesensEr}
                    </p>
                    <p>
                      <strong>Passé :</strong> Präteritum <em>{selectedLexeme.verb.praeteritumIch}</em> ·
                      Perfekt <em>{auxiliaryOf(selectedLexeme) === 'sein' ? 'ist' : 'hat'} {selectedLexeme.verb.partizipII}</em>
                    </p>
                  </div>
                )}

                {(selectedLexeme.verb || hasCaseForms(selectedLexeme)) && (
                  <details key={selectedLexeme.id} className="rounded-xl border border-slate-200 dark:border-slate-800 px-3">
                    <summary className="min-h-[44px] flex items-center text-sm font-semibold cursor-pointer">
                      Voir toutes les formes
                    </summary>
                    <div className="pb-3">
                      <WordFormsTable lexeme={selectedLexeme} speechRate={speechRate} />
                    </div>
                  </details>
                )}

                {selectedLexeme.grammarNote && (
                  <p className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-950 dark:text-amber-200">
                    {selectedLexeme.grammarNote}
                  </p>
                )}

                <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p lang="de" className="font-semibold text-sm text-slate-900 dark:text-white">
                      {selectedLexeme.exampleDe}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedLexeme.exampleFr}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakGerman(selectedLexeme.exampleDe, { rate: speechRate })}
                    aria-label="Écouter la phrase d'exemple"
                    className="w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      speakGerman(
                        selectedLexeme.noun
                          ? `${selectedLexeme.noun.gender} ${selectedLexeme.lemma}`
                          : selectedLexeme.lemma,
                        { rate: speechRate }
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold min-h-[44px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Volume2 className="w-4 h-4 text-indigo-600" /> Écouter
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      speakGerman(
                        selectedLexeme.noun
                          ? `${selectedLexeme.noun.gender} ${selectedLexeme.lemma}`
                          : selectedLexeme.lemma,
                        { rate: 0.65 }
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold min-h-[44px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Turtle className="w-4 h-4 text-slate-500" /> Lent
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAddToReview(selectedLexeme)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold min-h-[44px] cursor-pointer transition ${
                      addedIds.has(selectedLexeme.id)
                        ? 'bg-emerald-600 text-white'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    {addedIds.has(selectedLexeme.id) ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Ajouté à tes révisions du jour
                      </>
                    ) : isAlreadyInReview(selectedLexeme.id) ? (
                      <>
                        <PlusCircle className="w-4 h-4" /> Remettre en révision aujourd’hui
                      </>
                    ) : (
                      <>
                        <PlusCircle className="w-4 h-4" /> Ajouter à mes révisions
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              /* Vue Recherche FR ↔ DE */
              <>
                <div className="p-4 space-y-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      autoFocus
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setUnmatchedWord(null);
                      }}
                      placeholder="Chercher un mot en français ou en allemand…"
                      aria-label="Rechercher un mot en français ou en allemand"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2.5 text-sm min-h-[44px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {LEVELS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setLevelFilter(lvl)}
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold min-h-[32px] cursor-pointer ${
                          levelFilter === lvl
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {lvl === 'ALL' ? `Tous (${allWords.length})` : lvl}
                      </button>
                    ))}
                  </div>
                  {unmatchedWord && (
                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 flex items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-200">
                      <span>
                        « <strong>{unmatchedWord}</strong> » n’a pas encore de fiche. Tu peux l’ajouter dans Réviser → Cartes → Mes mots.
                      </span>
                      <button
                        type="button"
                        onClick={() => speakGerman(unmatchedWord, { rate: speechRate })}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-600 text-white px-2.5 py-1.5 font-semibold shrink-0 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Écouter
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {results.length === 0 ? (
                    <p className="p-6 text-center text-sm text-slate-500">
                      Aucun mot trouvé pour « {query} ». Essaie sans article ou avec une partie du mot.
                    </p>
                  ) : (
                    results.map((lex) => {
                      const added = addedIds.has(lex.id);
                      const inReview = isAlreadyInReview(lex.id);
                      return (
                        <div
                          key={lex.id}
                          className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLexeme(lex);
                              setMode('card');
                            }}
                            className="flex-1 text-left min-w-0 space-y-0.5 cursor-pointer"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300">
                                {levelLabel(lex)}
                              </span>
                              {lex.noun && (
                                <span
                                  className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                                    GENDER_STYLE[lex.noun.gender].badgeClass
                                  }`}
                                >
                                  <span aria-hidden="true">
                                    {GENDER_STYLE[lex.noun.gender].symbol}
                                  </span>{' '}
                                  {lex.noun.gender}
                                </span>
                              )}
                              <span lang="de" className="font-bold text-sm text-slate-900 dark:text-white">
                                {lex.lemma}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                              {lex.translationsFr.join(', ')}
                            </p>
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                speakGerman(
                                  lex.noun ? `${lex.noun.gender} ${lex.lemma}` : lex.lemma,
                                  { rate: speechRate }
                                )
                              }
                              aria-label={`Écouter ${lex.lemma}`}
                              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-indigo-600 dark:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleAddToReview(lex)}
                              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold min-h-[36px] cursor-pointer ${
                                added
                                  ? 'bg-emerald-600 text-white'
                                  : inReview
                                  ? 'border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950'
                                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                              }`}
                              title="Ajouter ou remettre dans les révisions du jour"
                            >
                              {added ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Ajouté
                                </>
                              ) : (
                                <>
                                  <PlusCircle className="w-3.5 h-3.5" /> Réviser
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </DictionaryContext.Provider>
  );
};
