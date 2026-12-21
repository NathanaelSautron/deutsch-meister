import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Volume2,
  Turtle,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Mic,
  Square,
  Eye,
  ArrowRight,
  Sparkles,
  Lightbulb,
} from 'lucide-react';
import {
  ALL_LESSONS,
  getLessonLexemes,
  type LessonBuildTask,
  type LessonData,
} from '../content/lessons';
import { ALL_LEXICON } from '../content/loader';
import { GENDER_STYLE, type Lexeme } from '../domain/schemas';
import {
  checkGermanAnswer,
  type AnswerStatus,
  type CapitalizationMode,
  type UmlautMode,
} from '../domain/answerChecker';
import { shuffleTokensNotAccepted } from '../domain/shuffle';
import { blobToDataUrl, playFeedbackChime, speakGerman } from '../audio/speech';
import {
  clearLessonProgress,
  db,
  getLessonProgress,
  logUserError,
  markLexemesPresented,
  recordConceptScore,
  recordDailyActivity,
  saveLessonProgress,
  type SpeakingRecordingRecord,
} from '../storage/db';
import { GermanInputBar } from '../components/GermanInputBar';
import { AnswerDiff } from '../components/AnswerDiff';
import { SourceBadge } from '../components/SourceBadge';
import { ChoiceList } from '../components/ChoiceList';
import { ClickableGermanText } from '../components/ClickableGermanText';
import { useChoiceHotkeys } from '../hooks/useChoiceHotkeys';

/** Limite de reprises d'une même question dans une leçon (évite les boucles infinies). */
export const MAX_LESSON_RETRIES = 2;

function fisherYates<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Choisit des distracteurs variés de même nature grammaticale (POS) en priorité,
 * tirés d'abord de la leçon puis des mots déjà vus, toujours mélangés aléatoirement.
 */
export function pickRecognitionDistractors(
  target: Lexeme,
  lessonLexemes: Lexeme[],
  seenPool: Lexeme[] = [],
  count = 2
): string[] {
  const targetFr = target.translationsFr[0];
  const chosen: string[] = [];
  const used = new Set<string>([targetFr.toLowerCase()]);

  const takeFrom = (pool: Lexeme[]) => {
    for (const candidate of fisherYates(pool)) {
      if (chosen.length >= count) break;
      if (candidate.id === target.id) continue;
      const tr = candidate.translationsFr[0];
      if (!tr || used.has(tr.toLowerCase())) continue;
      used.add(tr.toLowerCase());
      chosen.push(tr);
    }
  };

  // 1. Même catégorie grammaticale dans la leçon
  takeFrom(lessonLexemes.filter((l) => l.pos === target.pos));
  // 2. Même catégorie grammaticale dans les mots déjà vus (ou du même niveau)
  if (chosen.length < count) {
    takeFrom(seenPool.filter((l) => l.pos === target.pos));
  }
  // 3. Repli : autres mots de la leçon puis du pool déjà vu
  if (chosen.length < count) {
    takeFrom(lessonLexemes);
  }
  if (chosen.length < count) {
    takeFrom(seenPool);
  }

  return chosen;
}

interface LessonPlayerProps {
  lesson: LessonData;
  capitalizationMode: CapitalizationMode;
  umlautMode?: UmlautMode;
  presentedLexemeIds?: string[];
  speechRate: number;
  autoPlayAudio: boolean;
  soundEffectsEnabled: boolean;
  onQuit: () => void;
  onComplete: (lessonId: string, nextLessonId?: string) => Promise<void>;
}

const STEP_LABELS = [
  '1. Découvrir',
  '2. Reconnaître',
  '3. Comprendre',
  '4. Construire',
  '5. Écouter',
  '6. Parler',
  '7. Bilan',
];

interface RecognitionItem {
  id: string;
  kind: 'meaning' | 'listening_pair';
  promptDe: string;
  audioText: string;
  options: string[];
  correctOption: string;
  hintFr: string;
  explanationFr: string;
  lexemeId?: string;
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lesson,
  capitalizationMode,
  umlautMode = 'tolerant',
  presentedLexemeIds = [],
  speechRate,
  autoPlayAudio,
  soundEffectsEnabled,
  onQuit,
  onComplete,
}) => {
  const lexemes = useMemo(() => getLessonLexemes(lesson), [lesson]);
  const [loadedResume, setLoadedResume] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [itemIndex, setItemIndex] = useState(0);
  const [noGermanVoice, setNoGermanVoice] = useState(false);

  // Step 2 (Reconnaître) queue + retry tracking
  const initialRecItems = useMemo<RecognitionItem[]>(() => {
    const items: RecognitionItem[] = [];
    const subset = lexemes.slice(0, Math.min(5, lexemes.length));
    const seenSet = new Set(presentedLexemeIds);
    const seenLexemes = ALL_LEXICON.filter((l) => seenSet.has(l.id));
    const fallbackLevel = lexemes[0]?.level ?? 'A1';
    const fallbackSameLevel =
      seenLexemes.length >= 6
        ? seenLexemes
        : ALL_LEXICON.filter((l) => l.level === fallbackLevel);

    for (let i = 0; i < subset.length; i++) {
      const target = subset[i];
      const distractors = pickRecognitionDistractors(
        target,
        lexemes,
        seenLexemes.length > 0 ? [...seenLexemes, ...fallbackSameLevel] : fallbackSameLevel,
        2
      );
      const opts = shuffleTokensNotAccepted(
        [target.translationsFr[0], ...distractors],
        []
      );
      const displayDe = target.noun ? `${target.noun.gender} ${target.lemma}` : target.lemma;
      items.push({
        id: `rec-${target.id}`,
        kind: 'meaning',
        promptDe: displayDe,
        audioText: displayDe,
        options: opts,
        correctOption: target.translationsFr[0],
        hintFr: `Indice : regarde l’exemple « ${target.exampleFr} ».`,
        explanationFr: `« ${displayDe} » signifie « ${target.translationsFr.join(', ')} ».`,
        lexemeId: target.id,
      });
    }
    if (lesson.soundPractice.listeningPair) {
      const p = lesson.soundPractice.listeningPair;
      items.push({
        id: `rec-pair-${lesson.id}`,
        kind: 'listening_pair',
        promptDe: 'Écoute attentivement et choisis le mot prononcé :',
        audioText: p.targetDe,
        options: shuffleTokensNotAccepted([p.targetDe, p.distractorDe], []),
        correctOption: p.targetDe,
        hintFr: lesson.soundPractice.tipFr,
        explanationFr: `Tu as entendu « ${p.targetDe} » (${p.targetFr}) — différent de « ${p.distractorDe} » (${p.distractorFr}).`,
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lexemes, lesson]);

  const [recQueue, setRecQueue] = useState<RecognitionItem[]>(initialRecItems);
  const [recFails, setRecFails] = useState<Record<string, number>>({});
  const [recFeedback, setRecFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [recPicked, setRecPicked] = useState<number | null>(null);

  // Step 4 (Construire) queue + retry tracking
  const [buildQueue, setBuildQueue] = useState<LessonBuildTask[]>(lesson.buildTasks);
  const [buildFails, setBuildFails] = useState<Record<string, number>>({});
  const [buildInput, setBuildInput] = useState('');
  const [reorderPicked, setReorderPicked] = useState<string[]>([]);
  const [reorderPool, setReorderPool] = useState<string[]>([]);
  const [buildFeedback, setBuildFeedback] = useState<{
    status: AnswerStatus;
    text: string;
    expected: string;
    userRaw: string;
  } | null>(null);

  // Step 5 (Écouter) — texte masqué au départ
  const [dialogueTextVisible, setDialogueTextVisible] = useState(false);
  const [dialogueAnswer, setDialogueAnswer] = useState<number | null>(null);

  // Step 6 (Parler) — micro facultatif
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [showSpeakingModel, setShowSpeakingModel] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recStartRef = useRef<number>(0);

  // Mots à revoir dans cette leçon
  const [trickyWords, setTrickyWords] = useState<string[]>([]);

  // Charger la position exacte de reprise depuis IndexedDB
  useEffect(() => {
    void (async () => {
      const saved = await getLessonProgress(lesson.id);
      if (saved && saved.stepIndex >= 0 && saved.stepIndex <= 6) {
        setStepIndex(saved.stepIndex);
        setItemIndex(saved.itemIndex);
      }
      setLoadedResume(true);
    })();
  }, [lesson.id]);

  // Sauvegarder automatiquement l'endroit exact à chaque avancée
  useEffect(() => {
    if (!loadedResume) return;
    if (stepIndex < 6) {
      void saveLessonProgress(lesson.id, stepIndex, itemIndex);
    }
  }, [loadedResume, lesson.id, stepIndex, itemIndex]);

  // Étape 1 : marquer le mot courant comme présenté + lecture audio auto si activée
  const currentDiscoverLex: Lexeme | undefined =
    stepIndex === 0 ? lexemes[itemIndex % Math.max(1, lexemes.length)] : undefined;

  useEffect(() => {
    if (!loadedResume || stepIndex !== 0 || !currentDiscoverLex) return;
    void markLexemesPresented([currentDiscoverLex.id]);
    if (autoPlayAudio) {
      const txt = currentDiscoverLex.noun
        ? `${currentDiscoverLex.noun.gender} ${currentDiscoverLex.lemma}`
        : currentDiscoverLex.lemma;
      speakGerman(txt, {
        rate: speechRate,
        onNoGermanVoice: () => setNoGermanVoice(true),
      });
    }
  }, [loadedResume, stepIndex, currentDiscoverLex, autoPlayAudio, speechRate]);

  // Préparer les blocs mélangés à l'étape 4 (Construire)
  const currentBuildTask: LessonBuildTask | undefined =
    stepIndex === 3 ? buildQueue[itemIndex] : undefined;

  useEffect(() => {
    if (stepIndex === 3 && currentBuildTask?.kind === 'reorder' && currentBuildTask.tokens) {
      setReorderPool(
        shuffleTokensNotAccepted(currentBuildTask.tokens, currentBuildTask.accepted)
      );
      setReorderPicked([]);
    }
  }, [stepIndex, currentBuildTask]);

  const playAudio = (text: string, slow = false) => {
    speakGerman(text, {
      rate: slow ? 0.65 : speechRate,
      onNoGermanVoice: () => setNoGermanVoice(true),
    });
  };

  const goToStep = (nextStep: number) => {
    setStepIndex(nextStep);
    setItemIndex(0);
    setRecFeedback(null);
    setBuildFeedback(null);
    setBuildInput('');
  };

  // Actions Étape 1 : Découvrir
  const nextDiscover = () => {
    if (itemIndex + 1 < lexemes.length) {
      setItemIndex((i) => i + 1);
    } else {
      goToStep(1);
    }
  };

  // Actions Étape 2 : Reconnaître
  const currentRec = recQueue[itemIndex];
  const answerRec = async (opt: string) => {
    if (!currentRec || recFeedback) return;
    const ok = opt === currentRec.correctOption;
    playFeedbackChime(ok ? 'success' : 'error', soundEffectsEnabled);

    if (ok) {
      setRecFeedback({ ok: true, text: `Exact ! ${currentRec.explanationFr}` });
      await recordDailyActivity({ exercisesCompleted: 1, pointsEarned: 4 });
    } else {
      const fails = (recFails[currentRec.id] ?? 0) + 1;
      setRecFails((f) => ({ ...f, [currentRec.id]: fails }));
      setTrickyWords((prev) => Array.from(new Set([...prev, currentRec.promptDe])));

      if (fails <= MAX_LESSON_RETRIES) {
        setRecQueue((q) => [...q, currentRec]);
        const msg =
          fails >= 2
            ? `Indice : ${currentRec.hintFr} — Réponse : ${currentRec.explanationFr} (dernière reprise en fin d’étape).`
            : `Pas tout à fait. ${currentRec.explanationFr} Elle reviendra en fin d’étape.`;
        setRecFeedback({ ok: false, text: msg });
      } else {
        await logUserError({
          category: 'vocabulaire',
          prompt: `Sens de « ${currentRec.promptDe} »`,
          expected: currentRec.correctOption,
          actual: opt,
          explanation: currentRec.explanationFr,
        });
        setRecFeedback({
          ok: false,
          text: `On passe à la suite pour aujourd’hui : ce mot est enregistré dans tes erreurs à revoir. ${currentRec.explanationFr}`,
        });
      }
    }
  };

  const nextRec = () => {
    setRecFeedback(null);
    setRecPicked(null);
    if (itemIndex + 1 < recQueue.length) {
      setItemIndex((i) => i + 1);
    } else {
      goToStep(2);
    }
  };

  // Actions Étape 5 : Écouter (question de compréhension)
  const answerDialogue = (oi: number) => {
    if (dialogueAnswer !== null) return;
    const right = oi === lesson.dialogue.correctIndex;
    setDialogueAnswer(oi);
    setDialogueTextVisible(true);
    playFeedbackChime(right ? 'success' : 'error', soundEffectsEnabled);
    void recordDailyActivity({
      exercisesCompleted: 1,
      pointsEarned: right ? 5 : 2,
      completedStep: 'reading',
    });
  };

  // Actions Étape 4 : Construire
  const validateBuild = async () => {
    if (!currentBuildTask || buildFeedback) return;
    const raw =
      currentBuildTask.kind === 'reorder' ? reorderPicked.join(' ') : buildInput;
    const res = checkGermanAnswer(raw, currentBuildTask.accepted, capitalizationMode, {
      pos: currentBuildTask.pos,
      umlautMode,
    });
    playFeedbackChime(
      res.status === 'exact' ? 'success' : res.status === 'almost' ? 'almost' : 'error',
      soundEffectsEnabled
    );

    await recordDailyActivity({
      exercisesCompleted: 1,
      pointsEarned: res.isCorrect ? 5 : 2,
      completedStep: 'grammar',
    });
    await recordConceptScore(lesson.conceptId, res.isCorrect);

    if (res.isAccepted) {
      setBuildFeedback({
        status: res.status,
        text: `${res.feedbackFr} ${currentBuildTask.explanationFr}`,
        expected: currentBuildTask.accepted[0],
        userRaw: raw,
      });
    } else {
      const fails = (buildFails[currentBuildTask.id] ?? 0) + 1;
      setBuildFails((f) => ({ ...f, [currentBuildTask.id]: fails }));
      await logUserError({
        category: currentBuildTask.errorCategory,
        prompt: currentBuildTask.promptFr,
        expected: currentBuildTask.accepted[0],
        actual: raw || '(vide)',
        explanation: currentBuildTask.explanationFr,
      });

      let detail: string;
      if (fails <= MAX_LESSON_RETRIES) {
        setBuildQueue((q) => [...q, currentBuildTask]);
        detail =
          fails >= 2
            ? `Indice : ${currentBuildTask.hintFr} — ${currentBuildTask.explanationFr} (dernière reprise en fin d’étape).`
            : `${res.feedbackFr} ${currentBuildTask.explanationFr}`;
      } else {
        detail = `On passe à la suite pour aujourd’hui : cet exercice est ajouté à tes erreurs à revoir demain. ${currentBuildTask.explanationFr}`;
      }
      setBuildFeedback({
        status: 'wrong',
        text: detail,
        expected: currentBuildTask.accepted[0],
        userRaw: raw,
      });
    }
  };

  const nextBuild = () => {
    setBuildFeedback(null);
    setBuildInput('');
    setReorderPicked([]);
    if (itemIndex + 1 < buildQueue.length) {
      setItemIndex((i) => i + 1);
    } else {
      goToStep(4);
    }
  };

  // Actions Étape 6 : Enregistrement facultatif
  const toggleRecording = async () => {
    setRecError(null);
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setRecError('Micro indisponible ici : entraîne-toi simplement à voix haute !');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const durationSec = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000));
        const url = await blobToDataUrl(blob);
        setRecordedUrl(url);
        const rec: SpeakingRecordingRecord = {
          id: `rec-${Date.now()}`,
          date: Date.now(),
          promptId: lesson.id,
          promptTitle: `Leçon ${lesson.globalNumber} : ${lesson.title}`,
          durationSec,
          audioDataUrl: url,
        };
        await db.recordings.put(rec);
        await recordDailyActivity({ speakingSeconds: durationSec, pointsEarned: 8, completedStep: 'speaking' });
      };
      recStartRef.current = Date.now();
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setRecError('Micro non autorisé : parle simplement à voix haute puis continue.');
    }
  };

  const finishSpeakingStep = async () => {
    await recordDailyActivity({ speakingSeconds: 45, pointsEarned: 6, completedStep: 'speaking' });
    await clearLessonProgress(lesson.id);
    goToStep(6);
  };

  // Raccourcis clavier : 1-4 pour les QCM, Entrée pour valider / continuer (jamais pendant une saisie).
  useChoiceHotkeys({
    enabled: loadedResume,
    optionCount:
      stepIndex === 1 && currentRec && !recFeedback
        ? currentRec.options.length
        : stepIndex === 4 && dialogueAnswer === null
        ? lesson.dialogue.options.length
        : 0,
    onSelect: (idx) => {
      if (stepIndex === 1 && currentRec) {
        setRecPicked(idx);
        void answerRec(currentRec.options[idx]);
      } else if (stepIndex === 4) {
        answerDialogue(idx);
      }
    },
    onEnter:
      stepIndex === 0
        ? () => nextDiscover()
        : stepIndex === 1
        ? recFeedback
          ? () => nextRec()
          : undefined
        : stepIndex === 2
        ? () => goToStep(3)
        : stepIndex === 3
        ? buildFeedback
          ? () => nextBuild()
          : currentBuildTask?.kind === 'reorder' && reorderPicked.length > 0
          ? () => void validateBuild()
          : undefined
        : stepIndex === 4 && dialogueAnswer !== null
        ? () => goToStep(5)
        : undefined,
  });

  const nextLesson = ALL_LESSONS.find((l) => l.globalNumber === lesson.globalNumber + 1);
  const overallProgressPercent = Math.round(((stepIndex + (stepIndex === 6 ? 1 : 0.3)) / 7) * 100);

  return (
    <div className="max-w-xl mx-auto space-y-4">
      {/* En-tête : croix pour quitter + barre de progression */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onQuit}
          aria-label="Quitter la leçon (ta progression est sauvegardée)"
          className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="flex-1 space-y-1 min-w-0">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span className="truncate">{STEP_LABELS[stepIndex]}</span>
            <span>Leçon {lesson.globalNumber}</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${overallProgressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {noGermanVoice && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-3 text-xs text-amber-950 dark:text-amber-200">
          Aucune voix allemande n’est installée sur cet appareil (l’allemand n’est jamais lu avec une voix française). Installe une voix « Allemand » dans les réglages de ton appareil.
        </div>
      )}

      {/* Contenu de l'étape active (1 écran = 1 action = 1 bouton principal) */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-5">
        {/* ========== ÉTAPE 1 : DÉCOUVRIR (aucune question) ========== */}
        {stepIndex === 0 && currentDiscoverLex && (
          <div className="space-y-5 text-center">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <span>
                Mot {itemIndex + 1} / {lexemes.length}
              </span>
              <SourceBadge source={currentDiscoverLex.source} />
            </div>

            <div className="py-3 space-y-2">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {currentDiscoverLex.noun && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-bold ${
                      GENDER_STYLE[currentDiscoverLex.noun.gender].badgeClass
                    }`}
                  >
                    {GENDER_STYLE[currentDiscoverLex.noun.gender].symbol}{' '}
                    {currentDiscoverLex.noun.gender}
                  </span>
                )}
                <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {currentDiscoverLex.lemma}
                </span>
              </div>
              <p className="text-lg font-semibold text-indigo-600 dark:text-indigo-400">
                {currentDiscoverLex.translationsFr.join(', ')}
              </p>

              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    playAudio(
                      currentDiscoverLex.noun
                        ? `${currentDiscoverLex.noun.gender} ${currentDiscoverLex.lemma}`
                        : currentDiscoverLex.lemma
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" /> Écouter
                </button>
                <button
                  type="button"
                  onClick={() =>
                    playAudio(
                      currentDiscoverLex.noun
                        ? `${currentDiscoverLex.noun.gender} ${currentDiscoverLex.lemma}`
                        : currentDiscoverLex.lemma,
                      true
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  <Turtle className="w-4 h-4" /> Lent
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 text-left flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-base text-slate-900 dark:text-white">
                  <ClickableGermanText text={currentDiscoverLex.exampleDe} />
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{currentDiscoverLex.exampleFr}</p>
              </div>
              <button
                type="button"
                onClick={() => playAudio(currentDiscoverLex.exampleDe)}
                aria-label="Écouter la phrase"
                className="shrink-0 w-11 h-11 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-indigo-600 inline-flex items-center justify-center cursor-pointer"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={nextDiscover}
              className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
            >
              {itemIndex + 1 < lexemes.length ? 'Mot suivant →' : 'Passer aux questions →'}
            </button>
          </div>
        )}

        {/* ========== ÉTAPE 2 : RECONNAÎTRE ========== */}
        {stepIndex === 1 && currentRec && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <span>
                Question {itemIndex + 1} / {recQueue.length}
              </span>
              <span>{currentRec.kind === 'listening_pair' ? 'Jeu d’écoute' : 'Reconnaître'}</span>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-5 text-center space-y-3">
              {currentRec.kind === 'listening_pair' ? (
                <>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {currentRec.promptDe}
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => playAudio(currentRec.audioText)}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" /> Écouter le mot
                    </button>
                    <button
                      type="button"
                      onClick={() => playAudio(currentRec.audioText, true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                    >
                      <Turtle className="w-4 h-4" /> Lent
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-500">Choisis le bon sens :</p>
                  <button
                    type="button"
                    onClick={() => playAudio(currentRec.audioText)}
                    className="inline-flex items-center gap-2 text-2xl font-extrabold text-slate-900 dark:text-white hover:text-indigo-600 cursor-pointer"
                  >
                    {currentRec.promptDe}
                    <Volume2 className="w-5 h-5 text-indigo-500" />
                  </button>
                </>
              )}
            </div>

            {(recFails[currentRec.id] ?? 0) >= 2 && !recFeedback && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 shrink-0" /> {currentRec.hintFr}
              </div>
            )}

            <ChoiceList
              options={currentRec.options}
              onSelect={(idx) => {
                setRecPicked(idx);
                void answerRec(currentRec.options[idx]);
              }}
              pickedIndex={recPicked}
              correctIndices={[currentRec.options.indexOf(currentRec.correctOption)]}
              answered={Boolean(recFeedback)}
            />

            {recFeedback && (
              <div className="space-y-3">
                <div
                  className={`flex items-start gap-2 rounded-xl p-3.5 text-sm font-medium ${
                    recFeedback.ok
                      ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                  }`}
                >
                  {recFeedback.ok ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  )}
                  <span>{recFeedback.text}</span>
                </div>
                <button
                  type="button"
                  onClick={nextRec}
                  className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
                >
                  Continuer →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ========== ÉTAPE 3 : COMPRENDRE (1 règle en 3 phrases max) ========== */}
        {stepIndex === 2 && (
          <div className="space-y-5">
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              {lesson.grammarRule.title}
            </h2>
            <ul className="space-y-2.5 text-base text-slate-800 dark:text-slate-200 leading-relaxed">
              {lesson.grammarRule.sentences.map((s, idx) => (
                <li key={idx} className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3.5">
                  {s}
                </li>
              ))}
            </ul>
            <div className="space-y-2">
              {lesson.grammarRule.examples.map((ex) => (
                <div
                  key={ex.de}
                  className="rounded-xl border border-indigo-100 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-3.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-base">
                      <ClickableGermanText text={ex.de} />
                    </p>
                    <p className="text-xs text-slate-500">{ex.fr}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => playAudio(ex.de)}
                    aria-label="Écouter l’exemple"
                    className="w-11 h-11 rounded-xl bg-indigo-600 text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => goToStep(3)}
              className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
            >
              J’ai compris, je pratique →
            </button>
          </div>
        )}

        {/* ========== ÉTAPE 4 : CONSTRUIRE (mots à placer -> trous -> écrit) ========== */}
        {stepIndex === 3 && currentBuildTask && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <span>
                Défi {itemIndex + 1} / {buildQueue.length}
              </span>
              <span>
                {currentBuildTask.kind === 'reorder'
                  ? 'Remettre en ordre'
                  : currentBuildTask.kind === 'cloze'
                  ? 'Compléter'
                  : 'Écrire librement'}
              </span>
            </div>

            <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {currentBuildTask.promptFr}
            </p>

            {currentBuildTask.sentenceWithBlank && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 text-center">
                <p lang="de" className="text-lg font-bold">{currentBuildTask.sentenceWithBlank}</p>
                {currentBuildTask.translationFr && (
                  <p lang="fr" className="mt-1 text-sm italic text-slate-500 dark:text-slate-400">
                    {currentBuildTask.translationFr}
                  </p>
                )}
              </div>
            )}

            {(buildFails[currentBuildTask.id] ?? 0) >= 2 && !buildFeedback && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 shrink-0" /> Indice : {currentBuildTask.hintFr}
              </div>
            )}

            {currentBuildTask.kind === 'reorder' ? (
              <div className="space-y-3">
                <div className="min-h-[3.5rem] rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-3 flex flex-wrap gap-2">
                  {reorderPicked.map((tok, i) => (
                    <button
                      key={`${tok}-${i}`}
                      type="button"
                      disabled={Boolean(buildFeedback)}
                      onClick={() => {
                        setReorderPicked((p) => p.filter((_, idx) => idx !== i));
                        setReorderPool((pool) => [...pool, tok]);
                      }}
                      className="rounded-xl bg-indigo-600 text-white px-3.5 py-2 text-base font-semibold min-h-[44px] cursor-pointer"
                    >
                      {tok}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {reorderPool.map((tok, i) => (
                    <button
                      key={`${tok}-${i}`}
                      type="button"
                      disabled={Boolean(buildFeedback)}
                      onClick={() => {
                        setReorderPicked((p) => [...p, tok]);
                        setReorderPool((pool) => pool.filter((_, idx) => idx !== i));
                      }}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-base font-semibold min-h-[44px] cursor-pointer"
                    >
                      {tok}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <GermanInputBar
                value={buildInput}
                onChange={setBuildInput}
                onSubmit={() => {
                  if (!buildFeedback) void validateBuild();
                  else nextBuild();
                }}
                disabled={Boolean(buildFeedback)}
              />
            )}

            {!buildFeedback ? (
              <button
                type="button"
                onClick={() => void validateBuild()}
                className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
              >
                Vérifier
              </button>
            ) : (
              <div className="space-y-3">
                <div
                  className={`flex items-start gap-2 rounded-xl p-3.5 text-sm font-medium ${
                    buildFeedback.status === 'exact'
                      ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : buildFeedback.status === 'almost'
                      ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                      : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                  }`}
                >
                  {buildFeedback.status === 'exact' ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  ) : buildFeedback.status === 'almost' ? (
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  )}
                  <span>{buildFeedback.text}</span>
                </div>
                {buildFeedback.status !== 'exact' && (
                  <AnswerDiff
                    userAnswer={buildFeedback.userRaw}
                    expectedAnswer={buildFeedback.expected}
                  />
                )}
                <button
                  type="button"
                  onClick={nextBuild}
                  className="w-full rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
                >
                  Continuer →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ========== ÉTAPE 5 : ÉCOUTER (dialogue SANS texte d'abord, puis AVEC) ========== */}
        {stepIndex === 4 && (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold">{lesson.dialogue.title}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Écoute d’abord le dialogue <strong>sans lire le texte</strong>, puis réponds à la question.
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => playAudio(lesson.dialogue.lines.map((l) => l.de).join(' '))}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-3 text-sm font-bold min-h-[48px] cursor-pointer"
              >
                <Volume2 className="w-5 h-5" /> Écouter le dialogue
              </button>
              <button
                type="button"
                onClick={() => playAudio(lesson.dialogue.lines.map((l) => l.de).join(' '), true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold min-h-[48px] cursor-pointer"
              >
                <Turtle className="w-4 h-4" /> Lent
              </button>
            </div>

            {dialogueTextVisible ? (
              <div className="space-y-2">
                {lesson.dialogue.lines.map((line, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-2"
                  >
                    <div>
                      <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                        {line.speaker}
                      </span>
                      <p className="font-semibold text-base">
                        <ClickableGermanText text={line.de} />
                      </p>
                      <p className="text-xs text-slate-500">{line.fr}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => playAudio(line.de)}
                      aria-label="Écouter cette réplique"
                      className="w-10 h-10 rounded-lg text-indigo-600 inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setDialogueTextVisible(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline min-h-[40px] cursor-pointer"
              >
                <Eye className="w-4 h-4" /> Afficher le texte du dialogue
              </button>
            )}

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="font-bold text-base">{lesson.dialogue.questionFr}</p>
              <ChoiceList
                options={lesson.dialogue.options}
                onSelect={answerDialogue}
                pickedIndex={dialogueAnswer}
                correctIndices={[lesson.dialogue.correctIndex]}
                answered={dialogueAnswer !== null}
              />
            </div>

            {dialogueAnswer !== null && (
              <button
                type="button"
                onClick={() => goToStep(5)}
                className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
              >
                Passer à l’oral →
              </button>
            )}
          </div>
        )}

        {/* ========== ÉTAPE 6 : PARLER (Écoute et répète + répondre à voix haute) ========== */}
        {stepIndex === 5 && (
          <div className="space-y-5">
            {/* Mini-écran son sans jargon phonétique */}
            <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 p-4 space-y-2.5">
              <p className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                Écoute et répète (prononciation)
              </p>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-2xl font-extrabold">{lesson.soundPractice.wordDe}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {lesson.soundPractice.wordFr} — {lesson.soundPractice.tipFr}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => playAudio(lesson.soundPractice.wordDe)}
                    aria-label="Écouter le mot"
                    className="w-11 h-11 rounded-xl bg-indigo-600 text-white inline-flex items-center justify-center cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => playAudio(lesson.soundPractice.wordDe, true)}
                    aria-label="Écouter lentement"
                    className="w-11 h-11 rounded-xl border border-indigo-300 dark:border-indigo-700 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Turtle className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Répéter puis répondre à voix haute */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <p className="text-xs font-bold uppercase text-slate-500">À toi de parler</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white">
                {lesson.speaking.promptDe}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {lesson.speaking.promptFr}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => playAudio(lesson.speaking.promptDe)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 text-white px-4 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" /> Écouter la question
                </button>
                <button
                  type="button"
                  onClick={() => void toggleRecording()}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer ${
                    recording
                      ? 'bg-slate-900 text-white animate-pulse'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {recording ? 'Arrêter' : 'M’enregistrer (facultatif)'}
                </button>
              </div>

              {recError && <p className="text-xs text-amber-700 dark:text-amber-300">{recError}</p>}
              {recordedUrl && <audio controls src={recordedUrl} className="w-full h-10" />}

              <button
                type="button"
                onClick={() => setShowSpeakingModel((v) => !v)}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {showSpeakingModel ? 'Masquer l’exemple de réponse' : 'Voir un exemple de réponse'}
              </button>
              {showSpeakingModel && (
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{lesson.speaking.modelDe}</p>
                  <button
                    type="button"
                    onClick={() => playAudio(lesson.speaking.modelDe)}
                    className="w-10 h-10 rounded-lg text-indigo-600 inline-flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label="Écouter l’exemple"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void finishSpeakingStep()}
              className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
            >
              J’ai parlé à voix haute → Voir mon bilan
            </button>
          </div>
        )}

        {/* ========== ÉTAPE 7 : BILAN ========== */}
        {stepIndex === 6 && (
          <div className="text-center space-y-5 py-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Sparkles className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Leçon {lesson.globalNumber} terminée !
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Maintenant, tu sais <strong>{lesson.canDo}</strong>.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 text-left text-sm space-y-2">
              <p>
                <strong>Mots découverts :</strong> {lexemes.length} mots ajoutés à tes révisions.
              </p>
              {trickyWords.length > 0 ? (
                <p>
                  <strong>Mots à revoir :</strong> {trickyWords.join(', ')}
                </p>
              ) : (
                <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                  Très belle précision sur cette leçon !
                </p>
              )}
              {nextLesson && (
                <p className="text-indigo-700 dark:text-indigo-300">
                  <strong>Prochaine leçon :</strong> Leçon {nextLesson.globalNumber} — {nextLesson.title}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => void onComplete(lesson.id, nextLesson?.id)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white py-3.5 text-base font-bold min-h-[48px] cursor-pointer"
            >
              {nextLesson ? 'Valider et passer à la suite' : 'Terminer et revenir au parcours'}
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
