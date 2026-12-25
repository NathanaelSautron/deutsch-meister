import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Pencil, Play, Trash2, Volume2 } from 'lucide-react';
import { speakGerman } from '../audio/speech';
import { CARD, PRIMARY_BTN, SECONDARY_BTN } from '../components/cardStyles';
import { ALL_LEXICON } from '../content/loader';
import { GENDER_STYLE, type Gender } from '../domain/schemas';
import {
  clozeChoices,
  draftFromWord,
  EMPTY_DRAFT,
  findDuplicate,
  findInLexicon,
  newUserWordId,
  parseDraft,
  splitArticle,
  suggestCloze,
  wordLabel,
  type DraftErrors,
  type UserWordDraft,
  type UserWordKind,
  type UserWordRecord,
} from '../domain/userWords';
import { deleteUserWord, prioritizeLexemeForReview, saveUserWord } from '../storage/db';

const KINDS: Array<{ id: UserWordKind; label: string }> = [
  { id: 'noun', label: 'Nom' },
  { id: 'verb', label: 'Verbe' },
  { id: 'other', label: 'Autre' },
];
const ARTICLES: Gender[] = ['der', 'die', 'das'];
const LETTERS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'];
const INPUT =
  'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-base min-h-[44px] focus:outline-none focus:ring-2 focus:ring-indigo-500';
const CHOICE = (active: boolean) =>
  `rounded-xl border px-4 py-2 text-sm font-semibold min-h-[44px] cursor-pointer ${
    active
      ? 'bg-indigo-600 text-white border-indigo-600'
      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
  }`;

type GermanField = 'lemma' | 'plural' | 'sentenceDe';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => React.ReactNode;
}

const Field: React.FC<FieldProps> = ({ id, label, hint, error, children }) => {
  const noteId = error || hint ? `${id}-note` : undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {children({ id, 'aria-describedby': noteId, 'aria-invalid': error ? true : undefined })}
      {(error || hint) && (
        <p id={noteId} className={`text-sm ${error ? 'text-rose-700 dark:text-rose-300 font-medium' : 'text-slate-600 dark:text-slate-400'}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
};

interface UserWordsProps {
  words: UserWordRecord[];
  speechRate: number;
  onReview: () => void;
}

/** Mes mots : ajouter, modifier et retrouver les mots de son manuel. */
export const UserWords: React.FC<UserWordsProps> = ({ words, speechRate, onReview }) => {
  const [draft, setDraft] = useState<UserWordDraft>(EMPTY_DRAFT);
  const [editing, setEditing] = useState<UserWordRecord | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [chapterFilter, setChapterFilter] = useState('');
  const germanField = useRef<GermanField>('lemma');
  const inputs = useRef<Partial<Record<GermanField, HTMLInputElement | null>>>({});

  const chapters = useMemo(() => [...new Set(words.flatMap((w) => (w.chapter ? [w.chapter] : [])))], [words]);
  const activeChapter = chapters.includes(chapterFilter) ? chapterFilter : '';
  const visible = activeChapter ? words.filter((w) => w.chapter === activeChapter) : words;
  const known = editing ? undefined : findInLexicon(draft, ALL_LEXICON);
  const choices = clozeChoices(draft.sentenceDe);

  const change = (patch: Partial<UserWordDraft>) => {
    setMessage(null);
    setErrors({});
    setDraft((d) => {
      const next = { ...d, ...patch };
      const split = 'lemma' in patch && next.kind === 'noun' ? splitArticle(next.lemma) : null;
      if (split) Object.assign(next, split);
      const touchesSentence = 'sentenceDe' in patch || 'lemma' in patch || 'plural' in patch;
      if (touchesSentence && !clozeChoices(next.sentenceDe).includes(next.clozeTarget)) next.clozeTarget = '';
      if (touchesSentence && !next.clozeTarget) next.clozeTarget = suggestCloze(next);
      return next;
    });
  };

  const insertLetter = (letter: string) => {
    const field = germanField.current;
    const input = inputs.current[field];
    if (!input) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    change({ [field]: input.value.slice(0, start) + letter + input.value.slice(end) });
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + 1, start + 1);
    });
  };

  const reset = (chapter = '', kind: UserWordKind = 'noun') => {
    setDraft({ ...EMPTY_DRAFT, kind, chapter });
    setEditing(null);
    setErrors({});
    setFailed(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const parsed = parseDraft(draft);
    if ('errors' in parsed) {
      setErrors(parsed.errors);
      return;
    }
    if (findDuplicate(parsed.fields, words, editing?.id)) {
      setErrors({ lemma: 'Ce mot est déjà dans ta liste.' });
      return;
    }
    const now = Date.now();
    setSaving(true);
    setFailed(false);
    try {
      await saveUserWord({
        ...parsed.fields,
        id: editing?.id ?? newUserWordId(),
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      });
      // Le chapitre et le type restent, pour enchaîner les mots d'une même page.
      reset(parsed.fields.chapter, parsed.fields.kind);
      setMessage(editing ? `« ${wordLabel(parsed.fields)} » est modifié.` : `« ${wordLabel(parsed.fields)} » est ajouté à tes cartes.`);
      inputs.current.lemma?.focus();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const reviewKnown = async () => {
    if (!known) return;
    await prioritizeLexemeForReview(known.id);
    const label = known.noun ? `${known.noun.gender} ${known.lemma}` : known.lemma;
    reset(draft.chapter, draft.kind);
    setMessage(`« ${label} » est ajouté à tes révisions du jour.`);
    inputs.current.lemma?.focus();
  };

  const german = (field: GermanField) => ({
    ref: (el: HTMLInputElement | null) => {
      inputs.current[field] = el;
    },
    lang: 'de',
    autoCapitalize: 'none',
    autoCorrect: 'off',
    autoComplete: 'off',
    spellCheck: false,
    className: INPUT,
    value: draft[field],
    onFocus: () => {
      germanField.current = field;
    },
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change({ [field]: e.target.value }),
  });

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => void submit(e)} className={CARD} noValidate>
        <div>
          <h3 className="text-lg font-bold">{editing ? `Modifier « ${wordLabel(editing)} »` : 'Ajouter un mot'}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Recopie les mots de ton livre. Rien n’est complété à ta place : vérifie l’article et le pluriel.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Type de mot">
          {KINDS.map((k) => (
            <button key={k.id} type="button" aria-pressed={draft.kind === k.id} onClick={() => change({ kind: k.id })} className={CHOICE(draft.kind === k.id)}>
              {k.label}
            </button>
          ))}
        </div>

        {draft.kind === 'noun' && (
          <div className="space-y-1">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Article">
              {ARTICLES.map((a) => (
                <button key={a} type="button" lang="de" aria-pressed={draft.article === a} onClick={() => change({ article: a })} className={CHOICE(draft.article === a)}>
                  {a}
                </button>
              ))}
            </div>
            {errors.article ? (
              <p className="text-sm font-medium text-rose-700 dark:text-rose-300">{errors.article}</p>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-400">Mot toujours au pluriel, comme « die Eltern » : choisis « Autre ».</p>
            )}
          </div>
        )}

        <Field id="mot-de" label="Mot allemand" error={errors.lemma}>
          {(p) => <input {...p} {...german('lemma')} />}
        </Field>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lettres allemandes">
          {LETTERS.map((l) => (
            <button key={l} type="button" aria-label={`Insérer ${l}${l === l.toLowerCase() ? '' : ' majuscule'}`} onMouseDown={(e) => e.preventDefault()} onClick={() => insertLetter(l)} className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 text-base font-semibold cursor-pointer">
              {l}
            </button>
          ))}
        </div>

        {known && (
          <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 p-3.5 space-y-2 text-sm">
            <p>
              Ce mot est déjà dans l’application : <strong lang="de">{known.noun ? `${known.noun.gender} ${known.lemma}` : known.lemma}</strong>, {known.translationsFr.join(', ')}.
            </p>
            <button type="button" onClick={() => void reviewKnown()} className={SECONDARY_BTN}>
              Réviser cette fiche
            </button>
          </div>
        )}

        <Field id="mot-fr" label="Traduction" hint="Plusieurs sens : sépare-les par une virgule." error={errors.translation}>
          {(p) => <input {...p} autoComplete="off" className={INPUT} value={draft.translation} onChange={(e) => change({ translation: e.target.value })} />}
        </Field>

        {draft.kind === 'noun' && (
          <Field id="mot-pluriel" label="Pluriel (facultatif)" error={errors.plural}>
            {(p) => <input {...p} {...german('plural')} />}
          </Field>
        )}

        <Field id="mot-phrase-de" label="Phrase du livre (facultatif)" hint="Elle ajoute une carte « mot manquant »." error={errors.sentenceDe}>
          {(p) => <input {...p} {...german('sentenceDe')} />}
        </Field>
        {choices.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-sm font-semibold">Mot à retrouver dans la phrase</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mot à retrouver dans la phrase">
              {choices.map((c) => (
                <button key={c} type="button" lang="de" aria-pressed={draft.clozeTarget === c} onClick={() => change({ clozeTarget: draft.clozeTarget === c ? '' : c })} className={CHOICE(draft.clozeTarget === c)}>
                  {c}
                </button>
              ))}
            </div>
            {!draft.clozeTarget && <p className="text-sm text-slate-600 dark:text-slate-400">Touche un mot. Sans choix, la phrase sert seulement d’exemple.</p>}
          </div>
        )}
        {draft.sentenceDe.trim() && (
          <Field id="mot-phrase-fr" label="Traduction de la phrase (facultatif)">
            {(p) => <input {...p} autoComplete="off" className={INPUT} value={draft.sentenceFr} onChange={(e) => change({ sentenceFr: e.target.value })} />}
          </Field>
        )}

        <Field id="mot-chapitre" label="Chapitre ou page (facultatif)" hint="Il reste rempli pour le mot suivant.">
          {(p) => (
            <>
              <input {...p} list="mes-chapitres" autoComplete="off" className={INPUT} value={draft.chapter} onChange={(e) => change({ chapter: e.target.value })} />
              <datalist id="mes-chapitres">{chapters.map((c) => <option key={c} value={c} />)}</datalist>
            </>
          )}
        </Field>

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving} className={`${PRIMARY_BTN} flex-1`}>
            {editing ? 'Enregistrer' : 'Ajouter ce mot'}
          </button>
          {editing && (
            <button type="button" onClick={() => reset()} className={SECONDARY_BTN}>
              Annuler
            </button>
          )}
        </div>
        <div aria-live="polite">
          {message && (
            <p className="flex items-start gap-2 text-sm font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5 shrink-0" /> {message}
            </p>
          )}
          {Object.keys(errors).length > 0 && <p className="text-sm font-medium text-rose-700 dark:text-rose-300">Il reste un champ à corriger.</p>}
          {failed && <p className="text-sm font-medium text-rose-700 dark:text-rose-300">Le mot n’a pas pu être enregistré. Réessaie.</p>}
        </div>
      </form>

      {words.length > 0 && (
        <section aria-label="Ma liste" className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold">Ma liste ({visible.length})</h3>
            <button type="button" onClick={onReview} className={PRIMARY_BTN}>
              <Play className="w-4 h-4 fill-current" /> Réviser mes mots
            </button>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Tes mots passent avant les autres nouveautés, à raison de 10 nouveaux mots par jour au maximum.
          </p>
          {chapters.length > 1 && (
            <label className="block text-sm font-semibold space-y-1">
              <span>Chapitre</span>
              <select value={activeChapter} onChange={(e) => setChapterFilter(e.target.value)} className={INPUT}>
                <option value="">Tous</option>
                {chapters.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          )}
          <ul>
            {visible.map((w) => (
              <li key={w.id} className="border-t border-slate-100 dark:border-slate-800 py-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p lang="de" className="text-base font-bold break-words">
                      {w.article && <span className={`mr-1.5 rounded-full border px-2 py-0.5 text-xs ${GENDER_STYLE[w.article].badgeClass}`}>{w.article}</span>}
                      {w.lemma}
                      {w.plural && <span className="ml-2 text-sm font-normal text-slate-600 dark:text-slate-400">die {w.plural}</span>}
                    </p>
                    <p className="text-sm text-slate-700 dark:text-slate-300 break-words">{w.translation}</p>
                    {w.sentenceDe && <p lang="de" className="text-sm italic text-slate-600 dark:text-slate-400 break-words">{w.sentenceDe}</p>}
                    {w.chapter && <p className="text-xs text-slate-500 dark:text-slate-400 break-words">{w.chapter}</p>}
                  </div>
                  <div className="flex shrink-0">
                    <button type="button" aria-label={`Écouter ${w.lemma}`} onClick={() => speakGerman(wordLabel(w), { rate: speechRate })} className="w-11 h-11 inline-flex items-center justify-center text-indigo-600 dark:text-indigo-300 cursor-pointer">
                      <Volume2 className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Modifier ${w.lemma}`}
                      onClick={() => {
                        reset();
                        setMessage(null);
                        setDraft(draftFromWord(w));
                        setEditing(w);
                        inputs.current.lemma?.focus();
                      }}
                      className="w-11 h-11 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <Pencil className="w-5 h-5" />
                    </button>
                    <button type="button" aria-label={`Supprimer ${w.lemma}`} onClick={() => setToDelete(w.id)} className="w-11 h-11 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer">
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                {toDelete === w.id && (
                  <div role="alert" className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 space-y-2 text-sm">
                    <p>Supprimer « {wordLabel(w)} » et sa progression ? C’est définitif.</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setToDelete(null);
                          if (editing?.id === w.id) reset();
                          void deleteUserWord(w.id);
                        }}
                        className="rounded-xl bg-rose-700 text-white px-4 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
                      >
                        Supprimer ce mot
                      </button>
                      <button type="button" onClick={() => setToDelete(null)} className={SECONDARY_BTN}>
                        Garder
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
