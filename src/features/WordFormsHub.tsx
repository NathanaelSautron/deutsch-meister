import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { CARD } from '../components/cardStyles';
import { DrillRunner, type DrillItem } from '../components/DrillRunner';
import { SourceBadge } from '../components/SourceBadge';
import { WordFormsTable } from '../components/WordFormsTable';
import { ALL_LEXICON } from '../content/loader';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import { GENDER_STYLE } from '../domain/schemas';
import { buildWordEntries, buildWordIndex, searchWordForms, type WordEntry } from '../domain/wordForms';

interface WordFormsHubProps {
  capitalizationMode: CapitalizationMode;
  umlautMode: UmlautMode;
  speechRate: number;
  soundEffectsEnabled: boolean;
  onBack: () => void;
}

const ENTRIES = buildWordEntries(ALL_LEXICON);
const EXAMPLES = ['gegangen', 'steht auf', 'Kindern', 'pouvoir'];
const BACK =
  'inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer';

const WordTitle: React.FC<{ entry: WordEntry }> = ({ entry: { lexeme } }) => (
  <span lang="de" className="font-bold">
    {lexeme.noun && <span className={`mr-1.5 rounded-full border px-2 py-0.5 text-xs ${GENDER_STYLE[lexeme.noun.gender].badgeClass}`}>{lexeme.noun.gender}</span>}
    {lexeme.lemma}
  </span>
);

/** Conjugueur et déclineur : on cherche un mot par n'importe laquelle de ses formes. */
export const WordFormsHub: React.FC<WordFormsHubProps> = ({ capitalizationMode, umlautMode, speechRate, soundEffectsEnabled, onBack }) => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<WordEntry | null>(null);
  const [drill, setDrill] = useState<{ title: string; items: DrillItem[] } | null>(null);
  const index = useMemo(() => buildWordIndex(ENTRIES), []);
  const matches = useMemo(() => searchWordForms(query, index), [query, index]);

  if (drill) {
    return (
      <DrillRunner
        title={drill.title}
        objective="Retrouver chaque forme de mémoire."
        items={drill.items}
        trackMastery={false}
        capitalizationMode={capitalizationMode}
        umlautMode={umlautMode}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        completedStep={selected?.lexeme.noun ? 'declension' : 'grammar'}
        backLabel="Retour au tableau"
        onExit={() => setDrill(null)}
      />
    );
  }

  if (selected) {
    return (
      <div className="space-y-3 max-w-2xl mx-auto">
        <button type="button" onClick={() => setSelected(null)} className={BACK}>
          <ArrowLeft className="w-4 h-4" /> Chercher un autre mot
        </button>
        <div className={CARD}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-2xl break-words"><WordTitle entry={selected} /></h1>
              <p className="text-base text-indigo-700 dark:text-indigo-300">{selected.translationsFr.join(', ')}</p>
            </div>
            <SourceBadge source={selected.lexeme.source} />
          </div>
          <WordFormsTable
            key={selected.key}
            lexeme={selected.lexeme}
            speechRate={speechRate}
            onPractise={(title, items) => setDrill({ title, items })}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Les formes de base viennent du dictionnaire. Les autres personnes et les temps composés en sont déduits par règle.
          </p>
        </div>
      </div>
    );
  }

  const typed = query.trim().length >= 2;
  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <button type="button" onClick={onBack} className={BACK}>
        <ArrowLeft className="w-4 h-4" /> Retour à la grammaire
      </button>
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Conjugueur et déclineur</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Tape un verbe ou un nom, en allemand ou en français, sous n’importe quelle forme.
        </p>
      </div>
      <div className="relative">
        <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          autoFocus
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches[0]) setSelected(matches[0].entry);
          }}
          aria-label="Verbe ou nom à chercher"
          placeholder="Un verbe ou un nom"
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-11 pr-4 py-3 text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {!typed && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-600 dark:text-slate-400">Par exemple :</span>
          {EXAMPLES.map((ex) => (
            <button key={ex} type="button" onClick={() => setQuery(ex)} className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 font-semibold min-h-[44px] cursor-pointer">
              {ex}
            </button>
          ))}
        </div>
      )}

      <div aria-live="polite">
        {typed && matches.length === 0 && (
          <p className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 text-sm text-amber-950 dark:text-amber-200">
            « {query.trim()} » n’est pas encore dans l’application. Plutôt que de deviner ses formes, elle n’affiche rien. Elle connaît {ENTRIES.length} verbes et noms, de A1 à C2.
          </p>
        )}
        {matches.length > 0 && (
          <ul className="space-y-2">
            {matches.map((m) => (
              <li key={m.entry.key}>
                <button
                  type="button"
                  onClick={() => setSelected(m.entry)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-left min-h-[48px] cursor-pointer hover:border-indigo-400"
                >
                  <WordTitle entry={m.entry} />
                  <span className="block text-sm text-slate-600 dark:text-slate-400">{m.entry.translationsFr.join(', ')}</span>
                  {m.labels.length > 0 && (
                    <span className="block mt-1 text-sm text-indigo-700 dark:text-indigo-300">
                      « {query.trim()} » : {m.labels.slice(0, 4).join(' ; ')}
                      {m.labels.length > 4 ? '…' : ''}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
