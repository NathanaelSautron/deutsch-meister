import React, { useEffect, useState } from 'react';
import { Volume2, Copy, Check, PlusCircle, BookOpen, PenLine } from 'lucide-react';
import { A1_UNIT1, LEXICON_BY_LEMMA } from '../content/loader';
import type { Lexeme } from '../domain/schemas';
import { createNewFsrsCard } from '../domain/fsrs';
import { db, recordDailyActivity, todayIso, type JournalEntryRecord } from '../storage/db';
import { speakGerman } from '../audio/speech';
import { GermanInputBar } from '../components/GermanInputBar';
import { SourceBadge } from '../components/SourceBadge';
import { LexemeDetailCard } from './VocabularyModule';

export const ReadingAndWriting: React.FC<{ speechRate: number }> = ({ speechRate }) => {
  const [subTab, setSubTab] = useState<'reading' | 'writing' | 'journal'>('reading');

  // Reading state
  const [selectedLexeme, setSelectedLexeme] = useState<Lexeme | null>(null);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [summaryText, setSummaryText] = useState('');

  // Writing state
  const [writingText, setWritingText] = useState('');
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [showModel, setShowModel] = useState(false);
  const [copied, setCopied] = useState(false);

  // Journal state
  const [journalText, setJournalText] = useState('');
  const [journalEntries, setJournalEntries] = useState<JournalEntryRecord[]>([]);

  useEffect(() => {
    void db.journal.orderBy('date').reverse().toArray().then(setJournalEntries);
    void db.readingSummaries.get(A1_UNIT1.readingText.id).then((rec) => {
      if (rec) setSummaryText(rec.textDe);
    });
  }, []);

  const handleSummaryChange = (next: string) => {
    setSummaryText(next);
    void db.readingSummaries.put({
      readingId: A1_UNIT1.readingText.id,
      textDe: next,
      updatedAt: Date.now(),
    });
  };

  const handleWordClick = (rawWord: string) => {
    const clean = rawWord.replace(/[.,!?;:«»"()]/g, '').toLowerCase();
    const match =
      LEXICON_BY_LEMMA.get(clean) ||
      Array.from(LEXICON_BY_LEMMA.values()).find(
        (l) =>
          l.noun?.plural.toLowerCase() === clean ||
          l.verb?.praesensIch.toLowerCase() === clean ||
          l.verb?.praesensDu.toLowerCase() === clean ||
          l.verb?.praesensEr.toLowerCase() === clean
      );
    if (match) {
      setSelectedLexeme(match);
      setAddedNotice(null);
    }
  };

  const addLexemeToFsrs = async (lex: Lexeme) => {
    const cardId = `${lex.id}::fr_to_de`;
    const existing = await db.fsrsCards.get(cardId);
    if (!existing) {
      await db.fsrsCards.put(createNewFsrsCard(cardId, lex.id, 'fr_to_de'));
    }
    setAddedNotice(`« ${lex.lemma} » est dans tes cartes FSRS.`);
  };

  const handleCopyForCorrection = async () => {
    const task = A1_UNIT1.writingTask;
    const payload = [
      `=== DEMANDE DE CORRECTION EN ALLEMAND ===`,
      `Niveau visé : ${task.level} (objectif Goethe ≥ 90/100)`,
      `Sujet : ${task.title}`,
      `Consigne : ${task.instructionsFr}`,
      `Critères :`,
      ...task.criteria.map((c) => `- ${c}`),
      ``,
      `Ma production :`,
      writingText.trim() || '(texte vide)',
      ``,
      `Merci de corriger mes erreurs (genre, cas, place du verbe, naturel), d'expliquer brièvement en français, et de proposer une version naturelle.`,
    ].join('\n');

    await navigator.clipboard.writeText(payload);
    setCopied(true);
    await recordDailyActivity({ writingCompleted: true, pointsEarned: 10 });
    window.setTimeout(() => setCopied(false), 2500);
  };

  const saveJournalEntry = async () => {
    const trimmed = journalText.trim();
    if (!trimmed) return;
    const entry: JournalEntryRecord = {
      id: `j-${Date.now()}`,
      date: todayIso(),
      textDe: trimmed,
      wordCount: trimmed.split(/\s+/).filter(Boolean).length,
    };
    await db.journal.put(entry);
    await recordDailyActivity({ writingCompleted: true, pointsEarned: 8 });
    setJournalText('');
    setJournalEntries(await db.journal.orderBy('date').reverse().toArray());
  };

  const reading = A1_UNIT1.readingText;
  const writing = A1_UNIT1.writingTask;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Lecture graduée, Production écrite & Journal
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Clique sur les mots du texte pour voir leur fiche vérifiée, écris tes textes et copie-les pour correction.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('reading')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'reading' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Lecture A1
          </button>
          <button
            type="button"
            onClick={() => setSubTab('writing')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'writing' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <PenLine className="w-3.5 h-3.5" /> Production écrite
          </button>
          <button
            type="button"
            onClick={() => setSubTab('journal')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'journal' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Journal ({journalEntries.length})
          </button>
        </div>
      </div>

      {subTab === 'reading' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-bold">{reading.title}</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => speakGerman(reading.paragraphs.join(' '), { rate: speechRate })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Écouter le texte
                </button>
                <SourceBadge source={reading.source} />
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Astuce : clique sur un mot souligné pour afficher sa fiche (genre, pluriel, verbe) et l’ajouter à tes cartes.
            </p>

            <div className="space-y-3 text-base leading-relaxed text-slate-800 dark:text-slate-100">
              {reading.paragraphs.map((p, idx) => (
                <p key={idx}>
                  {p.split(' ').map((word, wIdx) => {
                    const clean = word.replace(/[.,!?;:«»"()]/g, '').toLowerCase();
                    const known =
                      LEXICON_BY_LEMMA.has(clean) ||
                      Array.from(LEXICON_BY_LEMMA.values()).some(
                        (l) =>
                          l.noun?.plural.toLowerCase() === clean ||
                          l.verb?.praesensIch.toLowerCase() === clean ||
                          l.verb?.praesensDu.toLowerCase() === clean ||
                          l.verb?.praesensEr.toLowerCase() === clean
                      );
                    return (
                      <React.Fragment key={wIdx}>
                        {known ? (
                          <button
                            type="button"
                            onClick={() => handleWordClick(word)}
                            className="underline decoration-indigo-400/70 decoration-dotted underline-offset-4 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded px-0.5 cursor-pointer"
                          >
                            {word}
                          </button>
                        ) : (
                          word
                        )}{' '}
                      </React.Fragment>
                    );
                  })}
                </p>
              ))}
            </div>

            {/* Questions de compréhension */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-4">
              <h4 className="font-bold text-sm uppercase tracking-wide text-slate-500">
                Questions de compréhension
              </h4>
              {reading.questions.map((q) => {
                const chosen = answers[q.id];
                return (
                  <div key={q.id} className="space-y-2">
                    <p className="font-semibold text-sm">{q.question}</p>
                    <div className="flex flex-wrap gap-2">
                      {q.options.map((opt, oi) => {
                        const isPicked = chosen === oi;
                        const isRight = oi === q.correctIndex;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setAnswers((a) => ({ ...a, [q.id]: oi }));
                              void recordDailyActivity({
                                exercisesCompleted: 1,
                                pointsEarned: isRight ? 4 : 1,
                                completedStep: 'reading',
                              });
                            }}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              isPicked
                                ? isRight
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-rose-600 text-white border-rose-600'
                                : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {chosen !== undefined && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">{q.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Résumé à écrire */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
              <h4 className="font-bold text-sm">Mini-résumé en allemand</h4>
              <p className="text-xs text-slate-500">{reading.summaryPrompt}</p>
              <GermanInputBar
                value={summaryText}
                onChange={handleSummaryChange}
                multiline
                placeholder="Lukas wohnt in München. Er trinkt…"
              />
              <p className="text-[11px] text-slate-400">Sauvegardé automatiquement sur cet appareil.</p>
            </div>
          </div>

          {/* Fiche mot cliqué */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit">
            <h4 className="font-bold text-sm uppercase tracking-wide text-slate-500">
              Fiche du mot sélectionné
            </h4>
            {!selectedLexeme ? (
              <p className="text-sm text-slate-500">
                Clique sur un mot souligné dans le texte de gauche pour afficher son genre, son pluriel ou sa conjugaison vérifiée.
              </p>
            ) : (
              <div className="space-y-3">
                <LexemeDetailCard lexeme={selectedLexeme} speechRate={speechRate} />
                <button
                  type="button"
                  onClick={() => addLexemeToFsrs(selectedLexeme)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white py-2 text-xs font-semibold cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" /> Ajouter aux cartes FSRS
                </button>
                {addedNotice && (
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {addedNotice}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'writing' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold">{writing.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{writing.instructionsFr}</p>
            </div>
            <SourceBadge source={writing.source} />
          </div>

          <GermanInputBar
            value={writingText}
            onChange={setWritingText}
            multiline
            placeholder="Hallo Lukas! Mein Name ist…"
          />

          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Liste de contrôle avant envoi
            </p>
            {writing.checklist.map((item, i) => (
              <label key={i} className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checkedItems[i])}
                  onChange={(e) =>
                    setCheckedItems((prev) => ({ ...prev, [i]: e.target.checked }))
                  }
                />
                <span>{item}</span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyForCorrection}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copié dans le presse-papiers !' : 'Copier pour correction (IA ou prof)'}
            </button>
            <button
              type="button"
              onClick={() => setShowModel((v) => !v)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium cursor-pointer"
            >
              {showModel ? 'Masquer le corrigé modèle' : 'Voir le corrigé modèle'}
            </button>
          </div>

          {showModel && (
            <pre className="whitespace-pre-wrap font-sans rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 text-sm text-emerald-950 dark:text-emerald-100">
              {writing.modelAnswerDe}
            </pre>
          )}
        </div>
      )}

      {subTab === 'journal' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div>
            <h3 className="text-lg font-bold">Mon journal quotidien en allemand</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              1 à 3 phrases par jour sur ta vraie journée (sauvegardé localement dans IndexedDB).
            </p>
          </div>
          <GermanInputBar
            value={journalText}
            onChange={setJournalText}
            multiline
            placeholder="Heute lerne ich Deutsch und trinke einen Kaffee…"
          />
          <button
            type="button"
            onClick={saveJournalEntry}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            Enregistrer l’entrée du jour
          </button>

          <div className="space-y-3 pt-2">
            {journalEntries.map((e) => (
              <div
                key={e.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{e.date}</span>
                  <span>{e.wordCount} mot(s)</span>
                </div>
                <p className="text-sm whitespace-pre-wrap">{e.textDe}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
