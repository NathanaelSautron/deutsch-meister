import React, { useCallback, useEffect, useState } from 'react';
import { BookHeart, BookOpen, Check, Copy, NotebookPen, PenLine, Volume2 } from 'lucide-react';
import { A1_UNIT1 } from '../content/loader';
import type { Level, WritingTask } from '../domain/schemas';
import { WRITING_TASKS } from '../content/writing-tasks';
import { buildCorrectionRequest, countSentences, countWords } from '../domain/writing';
import {
  db,
  recordDailyActivity,
  syncMemoryMirror,
  todayIso,
  type JournalEntryRecord,
} from '../storage/db';
import { speakGerman } from '../audio/speech';
import { CARD, PRIMARY_BTN, SECONDARY_BTN } from '../components/cardStyles';
import { ClickableGermanText } from '../components/ClickableGermanText';
import { GermanInputBar } from '../components/GermanInputBar';
import { SourceBadge } from '../components/SourceBadge';
import { GradedReading } from './GradedReading';

type Section = 'text' | 'story' | 'writing' | 'journal';

const SECTIONS: Array<{ id: Section; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'text', label: 'Lire', icon: BookOpen },
  { id: 'story', label: 'Histoire', icon: BookHeart },
  { id: 'writing', label: 'Écrire', icon: PenLine },
  { id: 'journal', label: 'Journal', icon: NotebookPen },
];

interface HubProps {
  level: Level;
  speechRate: number;
  soundEffectsEnabled?: boolean;
}

export const ReadingWritingHub: React.FC<HubProps> = ({ level, speechRate, soundEffectsEnabled = true }) => {
  const [section, setSection] = useState<Section>('text');

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Choisir une activité"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
      >
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={section === s.id}
            onClick={() => setSection(s.id)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold min-h-[44px] cursor-pointer ${
              section === s.id
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <s.icon className="w-4 h-4" /> {s.label}
          </button>
        ))}
      </div>

      {section === 'text' && (
        <GradedReading level={level} speechRate={speechRate} soundEffectsEnabled={soundEffectsEnabled} />
      )}
      {section === 'story' && <StorySection speechRate={speechRate} />}
      {section === 'writing' && <WritingSection />}
      {section === 'journal' && <JournalSection />}
    </div>
  );
};

const StorySection: React.FC<{ speechRate: number }> = ({ speechRate }) => {
  const ep = A1_UNIT1.storyEpisode;
  const [choiceId, setChoiceId] = useState<string | null>(null);
  const [showFr, setShowFr] = useState(false);

  useEffect(() => {
    void db.storyChoices.get(ep.id).then((rec) => {
      if (rec) setChoiceId(rec.choiceId);
    });
  }, [ep.id]);

  const choose = async (id: string) => {
    const firstChoice = choiceId === null;
    setChoiceId(id);
    await db.storyChoices.put({ episodeId: ep.id, choiceId: id, date: Date.now() });
    if (firstChoice) await recordDailyActivity({ pointsEarned: 5, completedStep: 'reading' });
    else await syncMemoryMirror();
  };

  const outcome = ep.choices.find((c) => c.id === choiceId);

  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300">{ep.location}</p>
          <h2 lang="de" className="text-xl font-bold">{ep.titleDe}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{ep.titleFr}</p>
        </div>
        <SourceBadge source={ep.source} />
      </div>

      <button type="button" aria-pressed={showFr} onClick={() => setShowFr((v) => !v)} className={SECONDARY_BTN}>
        {showFr ? 'Masquer la traduction' : 'Voir la traduction'}
      </button>

      <div className="space-y-3">
        {ep.paragraphs.map((p) => (
          <div
            key={p.de}
            className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 flex items-start justify-between gap-3"
          >
            <div className="space-y-1 min-w-0">
              {p.speaker && (
                <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300">{p.speaker}</p>
              )}
              <p className="text-base font-medium">
                <ClickableGermanText text={p.de} />
              </p>
              {showFr && <p className="text-sm text-slate-500 dark:text-slate-400">{p.fr}</p>}
            </div>
            <button
              type="button"
              onClick={() => speakGerman(p.de, { rate: speechRate })}
              aria-label="Écouter ce passage"
              className="shrink-0 w-11 h-11 rounded-xl text-indigo-600 dark:text-indigo-300 hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          </div>
        ))}
      </div>

      <div className="space-y-2.5">
        <h3 className="font-bold">Que répond Clara ?</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {ep.choices.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={choiceId === c.id}
              onClick={() => void choose(c.id)}
              className={`rounded-xl border p-4 text-left min-h-[44px] cursor-pointer ${
                choiceId === c.id
                  ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50'
                  : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span lang="de" className="block text-base font-semibold">{c.labelDe}</span>
              {showFr && <span className="block text-sm text-slate-500 dark:text-slate-400 mt-1">{c.labelFr}</span>}
            </button>
          ))}
        </div>
      </div>

      {outcome && (
        <div
          aria-live="polite"
          className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 space-y-1"
        >
          <p className="text-base font-semibold">
            <ClickableGermanText text={outcome.outcomeDe} />
          </p>
          {showFr && <p className="text-sm text-emerald-800 dark:text-emerald-300">{outcome.outcomeFr}</p>}
        </div>
      )}
    </div>
  );
};

async function saveToJournal(textDe: string, taskTitle?: string): Promise<void> {
  const now = Date.now();
  await db.journal.put({
    id: `j-${now}`,
    date: todayIso(),
    textDe: textDe.trim(),
    wordCount: countWords(textDe),
    ...(taskTitle ? { taskTitle } : {}),
  });
  await recordDailyActivity({ writingCompleted: true, pointsEarned: 8 });
}

/** Les brouillons sont rangés avec les résumés de lecture, sous un identifiant distinct. */
const draftId = (taskId: string) => `draft-${taskId}`;

const WritingSection: React.FC = () => {
  const [taskId, setTaskId] = useState(WRITING_TASKS[0].id);
  const task = WRITING_TASKS.find((t) => t.id === taskId) ?? WRITING_TASKS[0];

  return (
    <div className="space-y-4">
      <div className="space-y-1.5" role="group" aria-label="Choisir un sujet">
        {WRITING_TASKS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={t.id === task.id}
            onClick={() => setTaskId(t.id)}
            className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm font-semibold min-h-[44px] cursor-pointer ${
              t.id === task.id
                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }`}
          >
            <span className="shrink-0 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 px-2 py-0.5 text-xs font-extrabold">
              {t.level}
            </span>
            {t.title}
          </button>
        ))}
      </div>
      <WritingTaskCard key={task.id} task={task} />
    </div>
  );
};

const WritingTaskCard: React.FC<{ task: WritingTask }> = ({ task }) => {
  const [text, setText] = useState('');
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [showModel, setShowModel] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'copied' | 'saved' | 'error'; text: string } | null>(null);
  const [savedText, setSavedText] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void db.readingSummaries.get(draftId(task.id)).then((rec) => {
      // Ne jamais écraser ce qui a été tapé pendant le chargement.
      if (!cancelled && rec) setText((current) => current || rec.textDe);
    });
    return () => {
      cancelled = true;
    };
  }, [task.id]);

  const changeText = (next: string) => {
    setText(next);
    setNotice(null);
    void db.readingSummaries.put({ readingId: draftId(task.id), textDe: next, updatedAt: Date.now() });
  };

  const empty = !text.trim();
  const sentenceCount = countSentences(text);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(buildCorrectionRequest(task, text));
      setNotice({ kind: 'copied', text: 'Copié : colle-le dans un message à ton prof ou à un assistant.' });
    } catch {
      setNotice({ kind: 'error', text: 'La copie a été bloquée par le navigateur. Sélectionne ton texte et copie-le à la main.' });
    }
  };

  const save = async () => {
    await saveToJournal(text, task.title);
    setSavedText(text);
    setNotice({ kind: 'saved', text: 'Enregistré dans ton journal.' });
  };

  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <h2 className="text-xl font-bold">{task.title}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{task.instructionsFr}</p>
        </div>
        <SourceBadge source={task.source} />
      </div>

      <div className="space-y-2" onBlur={() => void syncMemoryMirror()}>
        <GermanInputBar
          value={text}
          onChange={changeText}
          multiline
          ariaLabel="Ton texte en allemand"
          placeholder="Écris ton texte ici…"
        />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {sentenceCount} phrase{sentenceCount > 1 ? 's' : ''} sur {task.minSentences} au minimum · {countWords(text)} mot
          {countWords(text) > 1 ? 's' : ''} · brouillon sauvegardé sur cet appareil
        </p>
      </div>

      <fieldset className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-4 pb-2 pt-1">
        <legend className="px-1 text-sm font-bold">Relis-toi avant de finir</legend>
        {task.checklist.map((item, i) => (
          <label key={item} className="flex items-center gap-3 text-sm min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              className="w-5 h-5 shrink-0"
              checked={Boolean(checked[i])}
              onChange={(e) => setChecked((prev) => ({ ...prev, [i]: e.target.checked }))}
            />
            <span>{item}</span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void save()} disabled={empty || savedText === text} className={PRIMARY_BTN}>
          Enregistrer dans mon journal
        </button>
        <button type="button" onClick={() => void copy()} disabled={empty} className={`${SECONDARY_BTN} disabled:opacity-50`}>
          {notice?.kind === 'copied' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          Copier pour correction
        </button>
        <button type="button" aria-expanded={showModel} onClick={() => setShowModel((v) => !v)} className={SECONDARY_BTN}>
          {showModel ? 'Masquer l’exemple' : 'Voir un exemple'}
        </button>
      </div>

      <p
        aria-live="polite"
        className={`text-sm font-medium ${
          notice?.kind === 'error' ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'
        }`}
      >
        {notice?.text}
      </p>

      {showModel && (
        <p className="whitespace-pre-wrap rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 text-base">
          <ClickableGermanText text={task.modelAnswerDe} />
        </p>
      )}
    </div>
  );
};

const JournalSection: React.FC = () => {
  const [text, setText] = useState('');
  const [entries, setEntries] = useState<JournalEntryRecord[]>([]);

  const load = useCallback(async () => {
    const list = await db.journal.toArray();
    // Plus récent d'abord ; l'identifiant (horodaté) départage les textes d'un même jour.
    list.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    setEntries(list);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!text.trim()) return;
    const toSave = text;
    setText('');
    await saveToJournal(toSave);
    await load();
  };

  return (
    <div className={CARD}>
      <div>
        <h2 className="text-xl font-bold">Mon journal en allemand</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Une à trois phrases sur ta journée. Tout reste sauvegardé sur cet appareil.
        </p>
      </div>

      <GermanInputBar
        value={text}
        onChange={setText}
        multiline
        ariaLabel="Ton journal du jour en allemand"
        placeholder="Heute lerne ich Deutsch und trinke einen Kaffee…"
      />
      <button type="button" onClick={() => void save()} disabled={!text.trim()} className={PRIMARY_BTN}>
        Enregistrer
      </button>

      {entries.length > 0 && (
        <ul className="space-y-3">
          {entries.map((e) => (
            <li key={e.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1">
              <p className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {e.date.split('-').reverse().join('/')}
                  {e.taskTitle ? ` · ${e.taskTitle}` : ''}
                </span>
                <span className="shrink-0">
                  {e.wordCount} mot{e.wordCount > 1 ? 's' : ''}
                </span>
              </p>
              <p className="text-base whitespace-pre-wrap break-words">
                <ClickableGermanText text={e.textDe} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
