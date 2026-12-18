import React, { useState } from 'react';
import {
  Volume2,
  Lock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Play,
  ArrowLeft,
} from 'lucide-react';
import { checkGermanAnswer, type CapitalizationMode } from '../domain/answerChecker';
import { DECLENSION_TABLES, PERSONAL_PRONOUNS } from '../domain/declensions';
import { GENDER_STYLE, type ErrorCategory, type GrammaticalCase } from '../domain/schemas';
import { logUserError, recordConceptScore, recordDailyActivity } from '../storage/db';
import { speakGerman } from '../audio/speech';
import { GermanInputBar } from '../components/GermanInputBar';

interface DrillQuestion {
  id: string;
  prompt: string;
  options?: string[];
  accepted: string[];
  explanation: string;
  errorCategory: ErrorCategory;
  pos?: 'noun' | 'verb';
}

interface GrammarCardData {
  id: string;
  conceptId: string;
  questionTitle: string;
  technicalHint: string;
  unlockLessonId: string | null; // null = ouvert dès le début
  unlockLabel: string;
  exampleDe: string;
  exampleFr: string;
  simpleRule: string;
  miniTableHeaders: string[];
  miniTableRows: string[][];
  frenchTrap: string;
  drills: DrillQuestion[];
}

const GRAMMAR_CARDS: GrammarCardData[] = [
  {
    id: 'card-genres',
    conceptId: 'gram-a1-articles',
    questionTitle: '1. « der, die ou das ? »',
    technicalHint: 'les genres',
    unlockLessonId: null,
    unlockLabel: 'Disponible dès la leçon 1',
    exampleDe: 'Der Tisch ist groß, die Stadt ist schön, das Buch ist neu.',
    exampleFr: 'La table est grande, la ville est belle, le livre est neuf.',
    simpleRule:
      'En allemand, chaque nom a un genre : masculin (der ▲), féminin (die ●) ou neutre (das ■), et s’écrit toujours avec une majuscule.',
    miniTableHeaders: ['Genre', 'Le / La', 'Un / Une', 'Exemple'],
    miniTableRows: [
      ['▲ Masculin', 'der', 'ein', 'der Tisch (la table)'],
      ['● Féminin', 'die', 'eine', 'die Stadt (la ville)'],
      ['■ Neutre', 'das', 'ein', 'das Buch (le livre)'],
      ['◆◆ Pluriel', 'die', '—', 'die Bücher (les livres)'],
    ],
    frenchTrap:
      'Le genre ne suit pas le français : « la table » est masculin (der Tisch) et « le livre » est neutre (das Buch). Apprends toujours le mot avec son article.',
    drills: [
      {
        id: 'dg-1',
        prompt: 'Quel est le bon article ? ___ Tisch ist groß.',
        options: ['Der', 'Die', 'Das'],
        accepted: ['Der'],
        explanation: '« Tisch » est masculin : der Tisch.',
        errorCategory: 'genre',
      },
      {
        id: 'dg-2',
        prompt: 'Quel est le bon article ? ___ Buch ist neu.',
        options: ['Der', 'Die', 'Das'],
        accepted: ['Das'],
        explanation: '« Buch » est neutre : das Buch.',
        errorCategory: 'genre',
      },
      {
        id: 'dg-3',
        prompt: 'Quel est le genre du mot composé « Haustür » (Haus + die Tür) ?',
        options: ['der Haustür', 'die Haustür', 'das Haustür'],
        accepted: ['die Haustür'],
        explanation: 'Dans un mot composé, c’est toujours le dernier mot qui donne le genre : die Tür → die Haustür.',
        errorCategory: 'genre',
      },
      {
        id: 'dg-4',
        prompt: 'Quel est le bon article ? ___ Brötchen ist frisch.',
        options: ['Der', 'Die', 'Das'],
        accepted: ['Das'],
        explanation: 'Les mots en -chen sont toujours neutres : das Brötchen.',
        errorCategory: 'genre',
      },
      {
        id: 'dg-5',
        prompt: 'Complète : Das ist ___ Sprache. (die Sprache)',
        options: ['ein', 'eine'],
        accepted: ['eine'],
        explanation: '« Sprache » est féminin : eine Sprache.',
        errorCategory: 'genre',
      },
    ],
  },
  {
    id: 'card-conjugaison',
    conceptId: 'gram-a1-present',
    questionTitle: '2. « Comment je conjugue ? »',
    technicalHint: 'le présent',
    unlockLessonId: 's1-l1',
    unlockLabel: 'Tu verras ça à la leçon 2',
    exampleDe: 'Ich wohne in Lyon, du wohnst in Paris, er wohnt in Berlin.',
    exampleFr: 'J’habite à Lyon, tu habites à Paris, il habite à Berlin.',
    simpleRule:
      'On enlève -en au verbe et on ajoute -e (ich), -st (du), -t (er/sie), -en (wir/sie/Sie).',
    miniTableHeaders: ['Pronom', 'wohnen', 'sein (être)', 'haben (avoir)'],
    miniTableRows: [
      ['ich (je)', 'wohne', 'bin', 'habe'],
      ['du (tu)', 'wohnst', 'bist', 'hast'],
      ['er / sie', 'wohnt', 'ist', 'hat'],
      ['wir / Sie', 'wohnen', 'sind', 'haben'],
    ],
    frenchTrap:
      'Avec « sprechen », le « e » devient « i » avec du et er/sie : du sprichst, er spricht.',
    drills: [
      {
        id: 'dc-1',
        prompt: 'Complète avec « sein » : Ich ___ aus Frankreich.',
        accepted: ['bin'],
        explanation: 'Avec ich, sein donne « bin ».',
        errorCategory: 'verbe',
        pos: 'verb',
      },
      {
        id: 'dc-2',
        prompt: 'Complète avec « haben » : ___ du heute Zeit?',
        accepted: ['Hast'],
        explanation: 'Avec du, haben donne « hast » (Hast en début de phrase).',
        errorCategory: 'verbe',
        pos: 'verb',
      },
      {
        id: 'dc-3',
        prompt: 'Complète avec « sprechen » : Du ___ schon gut Deutsch!',
        accepted: ['sprichst'],
        explanation: '« sprechen » change de voyelle avec du : du sprichst.',
        errorCategory: 'verbe',
        pos: 'verb',
      },
      {
        id: 'dc-4',
        prompt: 'Complète avec « heißen » : Wie ___ du?',
        accepted: ['heißt'],
        explanation: 'Le radical finit déjà par ß : on ajoute juste -t → du heißt.',
        errorCategory: 'verbe',
        pos: 'verb',
      },
      {
        id: 'dc-5',
        prompt: 'Complète avec « arbeiten » : Er ___ in Berlin.',
        accepted: ['arbeitet'],
        explanation: 'Après un radical en -t, on ajoute un -e- pour prononcer : er arbeitet.',
        errorCategory: 'verbe',
        pos: 'verb',
      },
    ],
  },
  {
    id: 'card-complement',
    conceptId: 'gram-a1-articles',
    questionTitle: '3. « Pourquoi der devient den ? »',
    technicalHint: 'sujet (nominatif) et complément (accusatif)',
    unlockLessonId: 's1-l2',
    unlockLabel: 'Tu verras ça à la leçon 3',
    exampleDe: 'Der Kaffee ist heiß. Ich trinke einen Kaffee.',
    exampleFr: 'Le café est chaud. Je bois un café.',
    simpleRule:
      'Quand un mot masculin reçoit l’action du verbe (le complément), seul le masculin change : der → den et ein → einen.',
    miniTableHeaders: ['Genre', 'Sujet (nominatif)', 'Complément (accusatif)'],
    miniTableRows: [
      ['▲ Masculin', 'der / ein', 'den / einen  ← seul qui change !'],
      ['● Féminin', 'die / eine', 'die / eine'],
      ['■ Neutre', 'das / ein', 'das / ein'],
    ],
    frenchTrap:
      'Après « sein » (être), on ne change jamais l’article : « Das ist ein Kaffee » (jamais *einen*).',
    drills: [
      {
        id: 'dk-1',
        prompt: 'Complète : Ich trinke ___ Kaffee. (der Kaffee)',
        options: ['ein', 'eine', 'einen'],
        accepted: ['einen'],
        explanation: '« Kaffee » est masculin et complément de « trinken » → einen.',
        errorCategory: 'cas',
      },
      {
        id: 'dk-2',
        prompt: 'Complète : Ich möchte ___ Wasser. (das Wasser)',
        options: ['ein', 'eine', 'einen'],
        accepted: ['ein'],
        explanation: '« Wasser » est neutre (das) : il ne change pas → ein.',
        errorCategory: 'cas',
      },
      {
        id: 'dk-3',
        prompt: 'Complète : Ich habe ___ Freund in Hamburg. (der Freund)',
        accepted: ['einen'],
        explanation: '« Freund » est masculin et complément de « haben » → einen.',
        errorCategory: 'cas',
      },
      {
        id: 'dk-4',
        prompt: 'Complète : Das ist ___ Buch. (das Buch)',
        options: ['ein', 'einen', 'eine'],
        accepted: ['ein'],
        explanation: 'Après « sein » (ist), pas de changement : ein Buch.',
        errorCategory: 'cas',
      },
      {
        id: 'dk-5',
        prompt: 'Complète : Ich lerne ___ Sprache. (die Sprache)',
        options: ['ein', 'eine', 'einen'],
        accepted: ['eine'],
        explanation: '« Sprache » est féminin : il reste « eine ».',
        errorCategory: 'cas',
      },
    ],
  },
  {
    id: 'card-verbe',
    conceptId: 'gram-a1-v2',
    questionTitle: '4. « Où je mets le verbe ? »',
    technicalHint: 'verbe en 2e position',
    unlockLessonId: 's1-l3',
    unlockLabel: 'Tu verras ça à la leçon 4',
    exampleDe: 'Heute gehe ich ins Café.',
    exampleFr: 'Aujourd’hui, je vais au café.',
    simpleRule:
      'Dans une phrase normale, le verbe conjugué est toujours en 2e position. Si un mot de temps (Heute…) commence la phrase, le sujet passe juste après le verbe.',
    miniTableHeaders: ['Type de phrase', 'Pos. 1', 'Pos. 2 (Verbe)', 'Suite'],
    miniTableRows: [
      ['Phrase simple', 'Ich', 'gehe', 'heute ins Café.'],
      ['Avec « Heute » devant', 'Heute', 'gehe', 'ich ins Café.'],
      ['Question oui/non', 'Trinkst', 'du', 'Kaffee?'],
    ],
    frenchTrap:
      'Ne dis jamais « Heute ich gehe… » comme en français : colle toujours le verbe en 2e position (« Heute gehe ich… »).',
    drills: [
      {
        id: 'dv-1',
        prompt: 'Choisis la phrase correcte :',
        options: [
          'Heute ich gehe ins Café.',
          'Heute gehe ich ins Café.',
          'Gehe heute ich ins Café.',
        ],
        accepted: ['Heute gehe ich ins Café.'],
        explanation: 'Le verbe « gehe » doit rester en 2e position.',
        errorCategory: 'ordre_mots',
      },
      {
        id: 'dv-2',
        prompt: 'Commence par « Morgen » : « Ich arbeite morgen zu Hause. »',
        accepted: ['Morgen arbeite ich zu Hause'],
        explanation: '« Morgen » prend la position 1, donc « arbeite » reste en position 2.',
        errorCategory: 'ordre_mots',
      },
      {
        id: 'dv-3',
        prompt: 'Transforme en question oui/non : « Du kommst aus Frankreich. »',
        accepted: ['Kommst du aus Frankreich'],
        explanation: 'Dans une question oui/non, le verbe passe en 1re position.',
        errorCategory: 'ordre_mots',
      },
      {
        id: 'dv-4',
        prompt: 'Corrige : « Heute ich lerne Deutsch. »',
        accepted: ['Heute lerne ich Deutsch', 'Ich lerne heute Deutsch'],
        explanation: 'Le verbe « lerne » doit être en 2e position.',
        errorCategory: 'ordre_mots',
      },
      {
        id: 'dv-5',
        prompt: 'Choisis la question correcte :',
        options: ['Du trinkst Kaffee?', 'Trinkst du Kaffee?', 'Kaffee trinkst du?'],
        accepted: ['Trinkst du Kaffee?'],
        explanation: 'Pour une question fermée, on place le verbe en tête : Trinkst du Kaffee?',
        errorCategory: 'ordre_mots',
      },
    ],
  },
  {
    id: 'card-negation',
    conceptId: 'gram-a1-negation',
    questionTitle: '5. « Comment je dis non ? »',
    technicalHint: 'nicht et kein',
    unlockLessonId: 's3-l1',
    unlockLabel: 'Tu verras ça à la semaine 3',
    exampleDe: 'Ich habe keine Zeit. Ich verstehe das Wort nicht.',
    exampleFr: 'Je n’ai pas le temps. Je ne comprends pas le mot.',
    simpleRule:
      'On utilise « kein » devant un nom sans « le/la » (aucun / pas de), et « nicht » dans tous les autres cas.',
    miniTableHeaders: ['Situation', 'Mot utilisé', 'Exemple'],
    miniTableRows: [
      ['Devant un nom sans « le/la »', 'kein / keine / keinen', 'Ich habe keine Zeit.'],
      ['Devant un verbe ou « der/die/das »', 'nicht', 'Ich verstehe das Wort nicht.'],
    ],
    frenchTrap:
      'Ne traduis pas « Je n’ai pas le temps » par « *Ich habe nicht Zeit* » : on dit « Ich habe keine Zeit ».',
    drills: [],
  },
];

interface GrammarHubProps {
  completedLessonIds: string[];
  capitalizationMode: CapitalizationMode;
  speechRate: number;
}

export const GrammarHub: React.FC<GrammarHubProps> = ({
  completedLessonIds,
  capitalizationMode,
  speechRate,
}) => {
  const [openCardId, setOpenCardId] = useState<string>('card-genres');
  const [showFullTable, setShowFullTable] = useState(false);

  // Mode entraînement 5 questions
  const [activeDrillCard, setActiveDrillCard] = useState<GrammarCardData | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState<{ status: 'exact' | 'almost' | 'wrong'; text: string } | null>(
    null
  );
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const isUnlocked = (card: GrammarCardData): boolean => {
    if (!card.unlockLessonId) return true;
    // Les 4 fiches de la semaine 1 s'ouvrent dès que la leçon précédente est faite,
    // ou si la semaine 1 est déjà commencée pour permettre la consultation libre des règles vues
    if (card.id === 'card-negation') {
      return completedLessonIds.includes(card.unlockLessonId);
    }
    return completedLessonIds.includes(card.unlockLessonId);
  };

  const startDrill = (card: GrammarCardData) => {
    setActiveDrillCard(card);
    setQIdx(0);
    setUserInput('');
    setFeedback(null);
    setScore(0);
    setFinished(false);
  };

  const handleValidate = async (forced?: string) => {
    if (!activeDrillCard) return;
    const q = activeDrillCard.drills[qIdx];
    const raw = forced ?? userInput;
    const res = checkGermanAnswer(raw, q.accepted, capitalizationMode, { pos: q.pos });
    setFeedback({ status: res.status, text: `${res.feedbackFr} ${q.explanation}` });
    if (res.isAccepted) setScore((s) => s + 1);

    await recordDailyActivity({
      exercisesCompleted: 1,
      pointsEarned: res.isCorrect ? 5 : 2,
      completedStep: 'grammar',
    });
    await recordConceptScore(activeDrillCard.conceptId, res.isCorrect);

    if (res.status === 'wrong') {
      await logUserError({
        category: q.errorCategory,
        prompt: q.prompt,
        expected: q.accepted[0],
        actual: raw || '(vide)',
        explanation: q.explanation,
      });
    }
  };

  const handleNext = () => {
    if (!activeDrillCard) return;
    if (qIdx + 1 >= activeDrillCard.drills.length) {
      setFinished(true);
    } else {
      setQIdx((i) => i + 1);
      setUserInput('');
      setFeedback(null);
    }
  };

  // Écran d'entraînement 5 questions
  if (activeDrillCard) {
    const q = activeDrillCard.drills[qIdx];
    return (
      <div className="space-y-5 max-w-2xl mx-auto">
        <button
          type="button"
          onClick={() => setActiveDrillCard(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Retour aux fiches
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-5">
          {finished ? (
            <div className="text-center py-6 space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <h3 className="text-xl font-bold">
                Entraînement terminé : {score} / {activeDrillCard.drills.length}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Tes réponses ont été enregistrées pour suivre tes points à travailler.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => startDrill(activeDrillCard)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  Recommencer
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrillCard(null)}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  Retour à la grammaire
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                <span>{activeDrillCard.questionTitle}</span>
                <span>
                  Question {qIdx + 1} / {activeDrillCard.drills.length}
                </span>
              </div>

              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all"
                  style={{ width: `${((qIdx + (feedback ? 1 : 0)) / activeDrillCard.drills.length) * 100}%` }}
                />
              </div>

              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {q.prompt}
              </p>

              {q.options ? (
                <div className="grid gap-2.5">
                  {q.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => void handleValidate(opt)}
                      className="w-full text-left rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-base font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950 min-h-[48px] cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <GermanInputBar
                    value={userInput}
                    onChange={setUserInput}
                    onSubmit={() => {
                      if (!feedback) void handleValidate();
                      else handleNext();
                    }}
                    disabled={Boolean(feedback)}
                  />
                  {!feedback && (
                    <button
                      type="button"
                      onClick={() => void handleValidate()}
                      className="w-full sm:w-auto rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                    >
                      Vérifier
                    </button>
                  )}
                </div>
              )}

              {feedback && (
                <div className="space-y-3">
                  <div
                    className={`flex items-start gap-2 rounded-xl p-3.5 text-sm font-medium ${
                      feedback.status === 'exact'
                        ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : feedback.status === 'almost'
                        ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                        : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                    }`}
                  >
                    {feedback.status === 'exact' ? (
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    ) : feedback.status === 'almost' ? (
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="w-full rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                  >
                    {qIdx + 1 >= activeDrillCard.drills.length ? 'Voir mon résultat' : 'Continuer →'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Grammaire pas à pas
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Les règles essentielles, classées par question simple. Chaque fiche s’ouvre au fil de tes leçons.
        </p>
      </div>

      {/* Repères visuels des genres */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {(['der', 'die', 'das', 'plural'] as const).map((g) => (
          <span
            key={g}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold ${GENDER_STYLE[g].badgeClass}`}
          >
            <span aria-hidden="true">{GENDER_STYLE[g].symbol}</span> {GENDER_STYLE[g].label}
          </span>
        ))}
      </div>

      {/* Les 5 questions de débutant */}
      <div className="space-y-3">
        {GRAMMAR_CARDS.map((card) => {
          const unlocked = isUnlocked(card);
          const isOpen = openCardId === card.id;

          return (
            <section
              key={card.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm"
            >
              <button
                type="button"
                onClick={() => {
                  if (unlocked) setOpenCardId(isOpen ? '' : card.id);
                }}
                disabled={!unlocked}
                className={`w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left min-h-[56px] ${
                  unlocked ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50' : 'opacity-70 cursor-not-allowed'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-bold text-base text-slate-900 dark:text-white">
                    {card.questionTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {unlocked ? `(${card.technicalHint})` : card.unlockLabel}
                  </p>
                </div>
                {unlocked ? (
                  isOpen ? (
                    <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                  )
                ) : (
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {unlocked && isOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-1 space-y-4 border-t border-slate-100 dark:border-slate-800">
                  {/* 1. Exemple + bouton son */}
                  <div className="rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 p-3.5 flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-base text-slate-900 dark:text-white break-words">
                        {card.exampleDe}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{card.exampleFr}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakGerman(card.exampleDe, { rate: speechRate })}
                      aria-label="Écouter l’exemple"
                      className="shrink-0 w-11 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>

                  {/* 2. Règle en une phrase simple */}
                  <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
                    {card.simpleRule}
                  </p>

                  {/* 3. Petit tableau limité à ce qui est déjà appris */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950/60 text-left text-slate-600 dark:text-slate-300">
                          {card.miniTableHeaders.map((h) => (
                            <th key={h} className="px-3 py-2 font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {card.miniTableRows.map((row, idx) => (
                          <tr
                            key={idx}
                            className="border-t border-slate-100 dark:border-slate-800"
                          >
                            {row.map((cell, ci) => (
                              <td
                                key={ci}
                                className={`px-3 py-2 ${ci === 0 ? 'font-semibold' : ''}`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* 4. Piège pour un francophone */}
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                    <strong>Attention (piège francophone) :</strong> {card.frenchTrap}
                  </div>

                  {/* 5. Bouton M'entraîner (5 questions) */}
                  {card.drills.length > 0 && (
                    <button
                      type="button"
                      onClick={() => startDrill(card)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      M’entraîner (5 questions)
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Lien discret vers le tableau complet (datif, génitif, adjectifs cachés par défaut en semaine 1) */}
      <div className="pt-2">
        <button
          type="button"
          onClick={() => setShowFullTable((v) => !v)}
          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline min-h-[44px] cursor-pointer"
        >
          {showFullTable ? 'Masquer le tableau complet' : 'Voir le tableau complet (pour plus tard)'}
        </button>

        {showFullTable && (
          <div className="mt-2 space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500">
              Pour référence uniquement : tu apprendras le datif, le génitif et les adjectifs plus tard, étape par étape.
            </p>
            {DECLENSION_TABLES.map((table) => (
              <div key={table.id} className="space-y-2">
                <h3 className="font-bold text-sm">{table.title}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                        <th className="py-1.5 pr-2">Cas</th>
                        <th className="py-1.5 px-2">▲ M</th>
                        <th className="py-1.5 px-2">● F</th>
                        <th className="py-1.5 px-2">■ N</th>
                        <th className="py-1.5 px-2">◆◆ Pl</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(['Nominativ', 'Akkusativ', 'Dativ', 'Genitiv'] as GrammaticalCase[]).map(
                        (c) => (
                          <tr key={c} className="border-b border-slate-100 dark:border-slate-800/70">
                            <td className="py-1.5 pr-2 font-semibold">{c}</td>
                            <td className="py-1.5 px-2">{table.rows[c].M}</td>
                            <td className="py-1.5 px-2">{table.rows[c].F}</td>
                            <td className="py-1.5 px-2">{table.rows[c].N}</td>
                            <td className="py-1.5 px-2">{table.rows[c].Pl}</td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
            <div className="space-y-2 pt-2">
              <h3 className="font-bold text-sm">Pronoms personnels</h3>
              <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5 text-xs">
                {PERSONAL_PRONOUNS.map((p) => (
                  <div
                    key={p.nom}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-1.5 text-center"
                  >
                    <div className="font-bold">{p.nom}</div>
                    <div>{p.akk}</div>
                    <div className="text-indigo-600 dark:text-indigo-400">{p.dat}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
