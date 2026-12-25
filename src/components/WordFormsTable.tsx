import React, { useState } from 'react';
import { PencilLine, Volume2 } from 'lucide-react';
import { speakGerman } from '../audio/speech';
import {
  articleKinds,
  CASE_ROLE,
  nounDrills,
  nounHasPlural,
  nounRows,
  tenseDrills,
  verbConstruction,
  verbTenses,
  type ArticleKind,
  type TenseId,
} from '../domain/wordForms';
import type { Lexeme } from '../domain/schemas';
import type { DrillItem } from './DrillRunner';

const ARTICLE_LABEL: Record<ArticleKind, string> = { definite: 'der, die, das', indefinite: 'ein, eine', negative: 'kein, keine' };

const TAB = (active: boolean) =>
  `rounded-xl px-3 py-2 text-sm font-semibold border min-h-[44px] cursor-pointer ${
    active
      ? 'bg-indigo-600 text-white border-indigo-600'
      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
  }`;
const ACTION =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer';

interface WordFormsTableProps {
  lexeme: Lexeme;
  speechRate: number;
  /** Absent : tableau seul, sans entraînement. */
  onPractise?: (title: string, items: DrillItem[]) => void;
}

/** Toutes les formes d'un verbe (par temps) ou d'un nom (par cas). */
export const WordFormsTable: React.FC<WordFormsTableProps> = ({ lexeme, speechRate, onPractise }) => {
  const [tenseId, setTenseId] = useState<TenseId>('praesens');
  const [kind, setKind] = useState<ArticleKind>('definite');

  if (lexeme.verb) {
    const tenses = verbTenses(lexeme);
    const tense = tenses.find((t) => t.id === tenseId) ?? tenses[0];
    const construction = verbConstruction(lexeme);
    const spoken = tense.rows
      .map((r) => (tense.id === 'imperativ' ? r.form : `${r.who.split(' ')[0]} ${r.form}.`))
      .join(' ');
    return (
      <div className="space-y-3">
        {construction && (
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Construction : <strong lang="de">{construction}</strong>
          </p>
        )}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choisir un temps">
          {tenses.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === tense.id} onClick={() => setTenseId(t.id)} className={TAB(t.id === tense.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          <span lang="de" className="font-semibold">{tense.nameDe}</span> : {tense.use}
        </p>
        <table className="w-full text-base border-collapse">
          <caption className="sr-only">{lexeme.lemma}, {tense.label}</caption>
          <tbody>
            {tense.rows.map((r) => (
              <tr key={r.who} className="border-t border-slate-100 dark:border-slate-800">
                <th scope="row" lang={tense.id === 'imperativ' ? 'fr' : 'de'} className="py-2 pr-3 text-left text-sm font-normal text-slate-500 dark:text-slate-400 w-2/5">
                  {r.who}
                </th>
                <td lang="de" className="py-2 font-semibold break-words">
                  {r.form}
                  {r.also && <span className="block text-sm font-normal text-slate-500 dark:text-slate-400"><span lang="fr">ou</span> {r.also}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => speakGerman(spoken, { rate: speechRate })} className={ACTION}>
            <Volume2 className="w-4 h-4" /> Écouter
          </button>
          {onPractise && (
            <button type="button" onClick={() => onPractise(`${lexeme.lemma} · ${tense.label}`, tenseDrills(lexeme, tense))} className={ACTION}>
              <PencilLine className="w-4 h-4" /> M’entraîner
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!lexeme.noun) return null;
  const kinds = articleKinds(lexeme);
  const active = kinds.includes(kind) ? kind : 'definite';
  const nounTable = nounRows(lexeme, active);
  const hasPlural = nounHasPlural(lexeme);
  return (
    <div className="space-y-3">
      {kinds.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choisir l’article">
          {kinds.map((k) => (
            <button key={k} type="button" aria-pressed={k === active} onClick={() => setKind(k)} className={TAB(k === active)}>
              {ARTICLE_LABEL[k]}
            </button>
          ))}
        </div>
      )}
      <table className="w-full text-sm sm:text-base border-collapse">
        <caption className="sr-only">Déclinaison de {lexeme.lemma}</caption>
        <thead>
          <tr className="text-left text-sm text-slate-500 dark:text-slate-400">
            <th scope="col" className="py-2 pr-2 font-semibold">Cas</th>
            <th scope="col" className="py-2 pr-2 font-semibold">Singulier</th>
            {hasPlural && <th scope="col" className="py-2 font-semibold">Pluriel</th>}
          </tr>
        </thead>
        <tbody>
          {nounTable.map((r) => (
            <tr key={r.case} className="border-t border-slate-100 dark:border-slate-800 align-top">
              <th scope="row" className="py-2 pr-2 text-left font-semibold">
                <span lang="de">{r.case}</span>
                <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">{CASE_ROLE[r.case]}</span>
              </th>
              <td lang="de" className="py-2 pr-2 font-semibold break-words hyphens-auto">
                {r.singular}
                {r.singularAlso && <span className="block text-sm font-normal text-slate-500 dark:text-slate-400"><span lang="fr">ou</span> {r.singularAlso}</span>}
              </td>
              {hasPlural && <td lang="de" className="py-2 font-semibold break-words hyphens-auto">{r.plural}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {!hasPlural && <p className="text-sm text-slate-600 dark:text-slate-400">Pas de pluriel courant.</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => speakGerman(nounTable.map((r) => [r.singular, r.plural].filter(Boolean).join(', ')).join('. '), { rate: speechRate })}
          className={ACTION}
        >
          <Volume2 className="w-4 h-4" /> Écouter
        </button>
        {onPractise && (
          <button type="button" onClick={() => onPractise(`${nounTable[0].singular} · déclinaison`, nounDrills(lexeme, active))} className={ACTION}>
            <PencilLine className="w-4 h-4" /> M’entraîner
          </button>
        )}
      </div>
    </div>
  );
};
