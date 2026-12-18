import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Volume2, GitBranch, Shuffle, Sparkles } from 'lucide-react';
import { A1_UNIT1, A1_WEEK1_LEXICON } from '../content/loader';
import { checkGermanAnswer, type CapitalizationMode } from '../domain/answerChecker';
import { computeMasteryStatus, type ConceptMasteryRecord } from '../domain/mastery';
import { shuffleTokensNotAccepted } from '../domain/shuffle';
import { db, logUserError, recordConceptScore, recordDailyActivity } from '../storage/db';
import { speakGerman } from '../audio/speech';
import { GermanInputBar } from '../components/GermanInputBar';
import { SourceBadge } from '../components/SourceBadge';

interface GrammarProps {
  capitalizationMode: CapitalizationMode;
  speechRate: number;
}

const V2_SENTENCES = [
  {
    id: 'v2-1',
    fr: "Aujourd'hui je vais au café.",
    tokens: ['Heute', 'gehe', 'ich', 'ins', 'Café'],
    accepted: ['Heute gehe ich ins Café', 'Ich gehe heute ins Café', 'Ins Café gehe ich heute'],
  },
  {
    id: 'v2-2',
    fr: 'Demain je travaille à la maison.',
    tokens: ['Morgen', 'arbeite', 'ich', 'zu', 'Hause'],
    accepted: ['Morgen arbeite ich zu Hause', 'Ich arbeite morgen zu Hause'],
  },
  {
    id: 'v2-3',
    fr: 'Parles-tu bien allemand ?',
    tokens: ['Sprichst', 'du', 'gut', 'Deutsch'],
    accepted: ['Sprichst du gut Deutsch'],
  },
];

export const GrammarAndConjugation: React.FC<GrammarProps> = ({
  capitalizationMode,
  speechRate,
}) => {
  const [subTab, setSubTab] = useState<'sheets' | 'exercises' | 'v2' | 'conjugation'>('sheets');
  const [masteryMap, setMasteryMap] = useState<Record<string, ConceptMasteryRecord>>({});

  // Exercises state
  const [exIdx, setExIdx] = useState(0);
  const [exInput, setExInput] = useState('');
  const [exTokens, setExTokens] = useState<string[]>([]);
  const [exShuffledPool, setExShuffledPool] = useState<string[]>([]);
  const [exFeedback, setExFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // V2 builder state
  const [v2Idx, setV2Idx] = useState(0);
  const [v2Pool, setV2Pool] = useState<string[]>(() =>
    shuffleTokensNotAccepted(V2_SENTENCES[0].tokens, V2_SENTENCES[0].accepted)
  );
  const [v2Built, setV2Built] = useState<string[]>([]);
  const [v2Msg, setV2Msg] = useState<{ ok: boolean; text: string } | null>(null);

  // Conjugation trainer state
  const verbs = A1_WEEK1_LEXICON.filter((l) => l.pos === 'verb' && l.verb);
  const [verbIdx, setVerbIdx] = useState(0);
  const [person, setPerson] = useState<'ich' | 'du' | 'er/sie'>('du');
  const [conjInput, setConjInput] = useState('');
  const [conjMsg, setConjMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadMastery = async () => {
    const all = await db.mastery.toArray();
    setMasteryMap(Object.fromEntries(all.map((m) => [m.conceptId, m])));
  };

  useEffect(() => {
    void loadMastery();
  }, []);

  const currentEx = A1_UNIT1.exercises[exIdx % A1_UNIT1.exercises.length];

  useEffect(() => {
    if (currentEx.type === 'reorder' && currentEx.tokens) {
      setExShuffledPool(shuffleTokensNotAccepted(currentEx.tokens, currentEx.acceptedAnswers));
    } else {
      setExShuffledPool([]);
    }
  }, [currentEx]);

  const handleCheckExercise = async (forcedAnswer?: string) => {
    const raw =
      forcedAnswer ??
      (currentEx.type === 'reorder' ? exTokens.join(' ') : exInput);
    const res = checkGermanAnswer(raw, currentEx.acceptedAnswers, capitalizationMode, {
      pos: currentEx.skill === 'conjugation' ? 'verb' : undefined,
    });
    setExFeedback({ ok: res.isAccepted, text: `${res.feedbackFr} ${currentEx.explanation}` });
    await recordDailyActivity({
      exercisesCompleted: 1,
      pointsEarned: res.isCorrect ? 5 : 2,
      completedStep: 'grammar',
    });
    await recordConceptScore(currentEx.conceptId, res.isCorrect);
    await loadMastery();

    if (res.status === 'wrong') {
      await logUserError({
        category: currentEx.errorCategory,
        prompt: currentEx.prompt,
        expected: currentEx.acceptedAnswers[0],
        actual: raw || '(vide)',
        explanation: currentEx.explanation,
      });
    }
  };

  const nextExercise = () => {
    setExIdx((i) => (i + 1) % A1_UNIT1.exercises.length);
    setExInput('');
    setExTokens([]);
    setExFeedback(null);
  };

  // V2 sentence builder
  const currentV2 = V2_SENTENCES[v2Idx % V2_SENTENCES.length];
  const pickV2Token = (tok: string, idx: number) => {
    setV2Built((b) => [...b, tok]);
    setV2Pool((p) => p.filter((_, i) => i !== idx));
  };
  const removeV2Token = (tok: string, idx: number) => {
    setV2Pool((p) => [...p, tok]);
    setV2Built((b) => b.filter((_, i) => i !== idx));
  };
  const checkV2 = async () => {
    const builtStr = v2Built.join(' ');
    const res = checkGermanAnswer(builtStr, currentV2.accepted, capitalizationMode);
    setV2Msg({ ok: res.isAccepted, text: res.feedbackFr });
    await recordConceptScore('gram-a1-v2', res.isCorrect);
    await recordDailyActivity({
      exercisesCompleted: 1,
      pointsEarned: res.isCorrect ? 6 : 2,
      completedStep: 'grammar',
    });
    await loadMastery();
  };
  const nextV2 = () => {
    const next = (v2Idx + 1) % V2_SENTENCES.length;
    setV2Idx(next);
    setV2Built([]);
    setV2Pool(shuffleTokensNotAccepted(V2_SENTENCES[next].tokens, V2_SENTENCES[next].accepted));
    setV2Msg(null);
  };

  // Conjugation check
  const currentVerb = verbs[verbIdx % verbs.length];
  const expectedVerbForm = () => {
    if (!currentVerb?.verb) return '';
    if (person === 'ich') return currentVerb.verb.praesensIch;
    if (person === 'du') return currentVerb.verb.praesensDu;
    return currentVerb.verb.praesensEr;
  };
  const checkConj = async () => {
    const exp = expectedVerbForm();
    const res = checkGermanAnswer(conjInput, [exp], 'souple');
    setConjMsg({
      ok: res.isCorrect,
      text: res.isCorrect
        ? `Exact ! (${person} ${exp} · Prétérit : ${currentVerb.verb?.praeteritumIch} · Perfekt : ${currentVerb.verb?.auxiliary === 'sein' ? 'ist' : 'hat'} ${currentVerb.verb?.partizipII})`
        : `${res.feedbackFr} (Forme vérifiée dans verbes.csv)`,
    });
    await recordDailyActivity({ exercisesCompleted: 1, pointsEarned: res.isCorrect ? 5 : 1 });
    await recordConceptScore('gram-a1-present', res.isCorrect ? 100 : 40);
    if (!res.isCorrect) {
      await logUserError({
        category: 'verbe',
        prompt: `Conjugaison : ${currentVerb.lemma} (${person}, présent)`,
        expected: exp,
        actual: conjInput || '(vide)',
        explanation: `${currentVerb.lemma} → ${person} ${exp}`,
      });
    }
  };

  const nextVerb = () => {
    const persons: Array<'ich' | 'du' | 'er/sie'> = ['ich', 'du', 'er/sie'];
    setVerbIdx((i) => (i + 1) % verbs.length);
    setPerson(persons[(verbIdx + 1) % persons.length]);
    setConjInput('');
    setConjMsg(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Grammaire, Constructeur V2 & Conjugaison
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Fiches courtes avec pièges francophones, mind map de maîtrise et {A1_UNIT1.exercises.length} exercices variés.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 gap-1">
          {[
            { id: 'sheets' as const, label: 'Fiches & Mind Map' },
            { id: 'exercises' as const, label: `Exercices (${A1_UNIT1.exercises.length})` },
            { id: 'v2' as const, label: 'Constructeur V2' },
            { id: 'conjugation' as const, label: 'Conjugaison' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                subTab === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'sheets' && (
        <div className="space-y-6">
          {/* Mind map colorée selon maîtrise honnête */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-indigo-500" />
              <h3 className="font-bold">Mind map A1 Semaine 1 (colorée selon ta maîtrise réelle)</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {A1_UNIT1.grammarTopics.map((topic) => {
                const status = computeMasteryStatus(masteryMap[topic.id]);
                const badge =
                  status === 'maitrise'
                    ? { txt: '★ Maîtrisé (≥85% × 2 / 7j)', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200' }
                    : status === 'en_cours'
                    ? { txt: '◐ En cours', cls: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-200' }
                    : status === 'vu'
                    ? { txt: '○ Vu', cls: 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950 dark:text-sky-200' }
                    : { txt: '· Non vu', cls: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300' };
                return (
                  <div
                    key={topic.id}
                    className={`rounded-xl border p-3.5 space-y-1.5 ${badge.cls}`}
                  >
                    <span className="text-[11px] font-bold uppercase">{badge.txt}</span>
                    <p className="text-sm font-bold leading-snug">{topic.title}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Fiches courtes */}
          <div className="grid gap-4 lg:grid-cols-2">
            {A1_UNIT1.grammarTopics.map((topic) => (
              <article
                key={topic.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{topic.title}</h3>
                  <SourceBadge source={topic.source} />
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{topic.shortRule}</p>
                <ul className="space-y-1 rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3 text-xs font-mono text-slate-800 dark:text-slate-200">
                  {topic.schema.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
                <div className="space-y-1.5">
                  {topic.examples.map((ex) => (
                    <div
                      key={ex.de}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{ex.de}</p>
                        <p className="text-xs text-slate-500">{ex.fr}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakGerman(ex.de, { rate: speechRate })}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 cursor-pointer"
                        aria-label="Écouter l'exemple"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <strong>⚠ Piège francophone :</strong> {topic.frenchTrap}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {subTab === 'exercises' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
              Exercice {exIdx + 1} / {A1_UNIT1.exercises.length} · Type : {currentEx.type}
            </span>
            <SourceBadge source={currentEx.source} />
          </div>

          <p className="text-lg font-bold text-slate-900 dark:text-white">{currentEx.prompt}</p>

          {(currentEx.type === 'dictation' || currentEx.type === 'minimal_pair') && currentEx.contextDe && (
            <button
              type="button"
              onClick={() => speakGerman(currentEx.contextDe!, { rate: speechRate })}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              <Volume2 className="w-4 h-4" /> Écouter l’audio
            </button>
          )}

          {currentEx.options ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {currentEx.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(exFeedback)}
                  onClick={() => handleCheckExercise(opt)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-left text-sm font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950 cursor-pointer"
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : currentEx.type === 'reorder' && currentEx.tokens ? (
            <div className="space-y-3">
              <div className="min-h-[3rem] rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-3 flex flex-wrap gap-2">
                {exTokens.map((t, i) => (
                  <button
                    key={`${t}-${i}`}
                    type="button"
                    onClick={() => setExTokens((prev) => prev.filter((_, idx) => idx !== i))}
                    className="rounded-lg bg-indigo-600 text-white px-3 py-1.5 text-sm font-semibold cursor-pointer"
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {exShuffledPool
                  .filter((t) => !exTokens.includes(t))
                  .map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setExTokens((prev) => [...prev, t])}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-sm font-semibold cursor-pointer"
                    >
                      {t}
                    </button>
                  ))}
              </div>
              {!exFeedback && (
                <button
                  type="button"
                  onClick={() => handleCheckExercise()}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  Vérifier l’ordre
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <GermanInputBar
                value={exInput}
                onChange={setExInput}
                onSubmit={() => {
                  if (!exFeedback) void handleCheckExercise();
                }}
                disabled={Boolean(exFeedback)}
              />
              {!exFeedback && (
                <button
                  type="button"
                  onClick={() => handleCheckExercise()}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  Vérifier
                </button>
              )}
            </div>
          )}

          {exFeedback && (
            <div className="space-y-3">
              <div
                className={`flex items-start gap-2 rounded-xl p-3.5 text-sm ${
                  exFeedback.ok
                    ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                }`}
              >
                {exFeedback.ok ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <span>{exFeedback.text}</span>
              </div>
              <button
                type="button"
                onClick={nextExercise}
                className="rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Exercice suivant →
              </button>
            </div>
          )}
        </div>
      )}

      {subTab === 'v2' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2">
            <Shuffle className="w-4 h-4 text-indigo-500" />
            <h3 className="font-bold text-lg">Constructeur de phrases — Place du verbe (V2)</h3>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Clique sur les blocs pour placer le verbe conjugué en <strong>position 2</strong> (ou position 1 pour une question fermée) :
          </p>
          <p className="text-base font-semibold text-indigo-700 dark:text-indigo-300">
            Sens à exprimer : « {currentV2.fr} »
          </p>

          <div className="grid grid-cols-5 gap-2">
            {[0, 1, 2, 3, 4].map((slot) => (
              <div
                key={slot}
                className={`min-h-[3.25rem] rounded-xl border-2 border-dashed p-2 flex flex-col items-center justify-center ${
                  slot === 1
                    ? 'border-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/30'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  {slot === 1 ? 'Pos. 2 (Verbe)' : `Pos. ${slot + 1}`}
                </span>
                {v2Built[slot] && (
                  <button
                    type="button"
                    onClick={() => removeV2Token(v2Built[slot], slot)}
                    className="mt-1 rounded-lg bg-indigo-600 text-white px-2.5 py-1 text-xs font-bold cursor-pointer"
                  >
                    {v2Built[slot]}
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {v2Pool.map((tok, i) => (
              <button
                key={`${tok}-${i}`}
                type="button"
                onClick={() => pickV2Token(tok, i)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 px-3.5 py-2 text-sm font-semibold cursor-pointer"
              >
                {tok}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={checkV2}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 text-sm font-semibold cursor-pointer"
            >
              Vérifier la phrase
            </button>
            <button
              type="button"
              onClick={nextV2}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium cursor-pointer"
            >
              Phrase suivante →
            </button>
          </div>

          {v2Msg && (
            <p
              className={`rounded-xl p-3 text-sm font-medium ${
                v2Msg.ok
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
              }`}
            >
              {v2Msg.text}
            </p>
          )}
        </div>
      )}

      {subTab === 'conjugation' && currentVerb && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <h3 className="font-bold text-lg">Entraîneur de conjugaison (Présent A1)</h3>
            </div>
            <SourceBadge source={currentVerb.source} />
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-5 text-center space-y-2">
            <span className="text-xs uppercase font-semibold text-indigo-600 dark:text-indigo-400">
              {currentVerb.verb?.irregular ? 'Verbe irrégulier / fort' : 'Verbe régulier'}
            </span>
            <p className="text-2xl font-bold">
              {person} + <span className="text-indigo-600 dark:text-indigo-400">{currentVerb.lemma}</span>
            </p>
            <p className="text-xs text-slate-500">({currentVerb.translationsFr.join(', ')})</p>
          </div>

          <GermanInputBar
            value={conjInput}
            onChange={setConjInput}
            onSubmit={() => {
              if (!conjMsg) void checkConj();
            }}
            placeholder={`Forme conjuguée pour « ${person} »…`}
          />

          <div className="flex gap-2">
            {!conjMsg ? (
              <button
                type="button"
                onClick={checkConj}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Vérifier
              </button>
            ) : (
              <button
                type="button"
                onClick={nextVerb}
                className="rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Verbe suivant →
              </button>
            )}
          </div>

          {conjMsg && (
            <p
              className={`rounded-xl p-3 text-sm font-medium ${
                conjMsg.ok
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
              }`}
            >
              {conjMsg.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
