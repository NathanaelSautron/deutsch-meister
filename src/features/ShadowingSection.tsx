import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Mic, Play, RotateCcw, Save, Square, Volume2 } from 'lucide-react';
import { blobToDataUrl, speakGerman, speakGermanToEnd, stopSpeaking } from '../audio/speech';
import { ClickableGermanText } from '../components/ClickableGermanText';
import { LevelFilter } from '../components/LevelFilter';
import { NoVoiceNotice } from '../components/NoVoiceNotice';
import { SourceBadge } from '../components/SourceBadge';
import { getLessonsForLevel, type LessonData } from '../content/lessons';
import type { Level } from '../domain/schemas';
import { shadowLines, type ShadowLine } from '../domain/shadowing';
import { useGermanVoice } from '../hooks/useGermanVoice';
import { useMicClip } from '../hooks/useMicClip';
import { db, recordDailyActivity } from '../storage/db';

const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-default text-white px-5 py-3 text-sm font-bold min-h-[48px] cursor-pointer';
const SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-50 disabled:cursor-default px-4 py-3 text-sm font-semibold min-h-[44px] cursor-pointer';
const BACK =
  'inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer';

interface ShadowingSectionProps {
  level: Level;
  speechRate: number;
}

/** Répéter en même temps que la voix, à partir des dialogues des leçons. */
export const ShadowingSection: React.FC<ShadowingSectionProps> = ({ level: startLevel, speechRate }) => {
  const [level, setLevel] = useState<Level>(startLevel);
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const voice = useGermanVoice();

  if (lesson) {
    return (
      <ShadowPlayer
        key={lesson.id}
        lines={shadowLines(lesson)}
        title={lesson.title}
        recordingId={`shadow-${lesson.id}`}
        speechRate={speechRate}
        onExit={() => setLesson(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Parler avec la voix</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Écoute une phrase, puis dis-la en même temps que la voix pour copier son rythme et sa mélodie. À la fin, tout le dialogue d’une traite.
          </p>
        </div>
        <SourceBadge source={{ origin: 'ai_unverified' }} />
      </div>

      {voice.status === 'missing' && <NoVoiceNotice onRetry={voice.recheck} />}

      <LevelFilter levels={LEVELS} value={level} onChange={setLevel} />

      <ul className="space-y-2">
        {getLessonsForLevel(level).map((l) => (
          <li key={l.id}>
            <button
              type="button"
              disabled={voice.status !== 'ready'}
              onClick={() => setLesson(l)}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-left min-h-[56px] cursor-pointer disabled:cursor-default disabled:opacity-60 hover:border-indigo-300"
            >
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 dark:text-white">{l.title}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{shadowLines(l).length} phrases</span>
              </span>
              <Play className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

type Playing = 'model' | 'along' | 'all' | null;

interface ShadowPlayerProps {
  lines: ShadowLine[];
  title: string;
  recordingId: string;
  speechRate: number;
  onExit?: () => void;
  /** Dans une séance plus longue : appelé après la dernière phrase, sans dialogue entier ni bilan. */
  onFinished?: (practisedAny: boolean) => void;
}

export const ShadowPlayer: React.FC<ShadowPlayerProps> = ({
  lines: initialLines,
  title,
  recordingId,
  speechRate,
  onExit,
  onFinished,
}) => {
  const [lines] = useState(initialLines);
  /** Index de la phrase ; `lines.length` = dialogue entier ; au-delà = bilan. */
  const [pos, setPos] = useState(0);
  const [slow, setSlow] = useState(false);
  const [showText, setShowText] = useState(true);
  const [useMic, setUseMic] = useState(false);
  const [micProblem, setMicProblem] = useState(false);
  const [playing, setPlaying] = useState<Playing>(null);
  const [currentLine, setCurrentLine] = useState<number | null>(null);
  const [practised, setPractised] = useState(false);
  const [hard, setHard] = useState<number[]>([]);
  const [spokenSec, setSpokenSec] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string; seconds: number; title: string; kept: boolean } | null>(null);
  const mic = useMicClip();
  const aliveRef = useRef(true);

  const rate = slow ? Math.max(0.6, speechRate - 0.2) : speechRate;
  const line = lines[pos];

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      stopSpeaking();
    };
  }, []);

  useEffect(() => () => {
    if (clip) URL.revokeObjectURL(clip.url);
  }, [clip?.url]);

  const listen = async () => {
    if (!line || playing) return;
    setPlaying('model');
    await speakGermanToEnd(line.de, { rate });
    if (aliveRef.current) setPlaying(null);
  };

  /** Joue les phrases pendant que l'apprenant parle ; seul le temps réellement parlé est compté. */
  const speakAlong = async (kind: 'along' | 'all') => {
    if (playing) return;
    setPlaying(kind);
    setClip(null);
    const recording = useMic && (await mic.start());
    if (!aliveRef.current) {
      void mic.stop();
      return;
    }
    setMicProblem(useMic && !recording);

    let seconds = 0;
    let completed = true;
    for (const [idx, l] of kind === 'all' ? [...lines.entries()] : [[pos, line] as const]) {
      setCurrentLine(idx);
      const res = await speakGermanToEnd(l.de, { rate });
      if (!res.completed) {
        completed = false;
        break;
      }
      seconds += res.seconds;
    }
    // Laisse finir la dernière syllabe avant de couper le micro.
    if (recording && completed) await new Promise((r) => window.setTimeout(r, 700));
    const blob = recording ? await mic.stop() : null;
    if (seconds > 0) {
      await recordDailyActivity({ speakingSeconds: Math.max(1, Math.round(seconds)), pointsEarned: 2 });
    }
    if (!aliveRef.current) return;
    setSpokenSec((s) => s + seconds);
    setCurrentLine(null);
    setPlaying(null);
    if (completed) setPractised(true);
    if (blob && completed) {
      setClip({ blob, url: URL.createObjectURL(blob), seconds: Math.max(1, Math.round(seconds)), title, kept: false });
    }
  };

  const keepClip = async () => {
    if (!clip || clip.kept) return;
    await db.recordings.put({
      id: `rec-${Date.now()}`,
      date: Date.now(),
      promptId: recordingId,
      promptTitle: `Avec la voix : ${clip.title}`,
      durationSec: clip.seconds,
      audioDataUrl: await blobToDataUrl(clip.blob),
    });
    if (aliveRef.current) setClip((c) => (c ? { ...c, kept: true } : c));
  };

  const goNext = (difficult?: boolean) => {
    stopSpeaking();
    if (onFinished && pos + 1 >= lines.length) {
      onFinished(spokenSec > 0);
      return;
    }
    setHard((h) => (difficult ? [...new Set([...h, pos])] : h.filter((i) => i !== pos)));
    setPos((p) => p + 1);
    setPractised(false);
    setClip(null);
  };

  const restart = () => {
    setPos(0);
    setHard([]);
    setSpokenSec(0);
    setPractised(false);
    setClip(null);
  };

  const back = onExit && (
    <button type="button" onClick={onExit} className={BACK}>
      <ArrowLeft className="w-4 h-4" /> Retour aux dialogues
    </button>
  );
  const CARD = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-5';

  if (pos > lines.length) {
    return (
      <div className="space-y-4 max-w-2xl mx-auto">
        {back}
        <div className={CARD}>
          <div className="text-center space-y-2" role="status">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500" />
            <h2 className="text-xl font-bold">Bien parlé !</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {Math.round(spokenSec)} s de parole, ajoutées à tes minutes parlées.
            </p>
          </div>
          {hard.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold">Phrases à reprendre</h3>
              <ul className="space-y-2">
                {hard.map((i) => (
                  <li key={i} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-sm">
                    <span lang="de" className="font-semibold">{lines[i].de}</span>
                    <button
                      type="button"
                      onClick={() => speakGerman(lines[i].de, { rate })}
                      aria-label={`Écouter : ${lines[i].de}`}
                      className="shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={restart} className={SECONDARY}>
              <RotateCcw className="w-4 h-4" /> Recommencer
            </button>
            <button type="button" onClick={onExit} className={PRIMARY}>
              Choisir un autre dialogue
            </button>
          </div>
        </div>
      </div>
    );
  }

  const whole = pos === lines.length;
  const shown = whole ? lines : [line];

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {back}
      <div className={CARD}>
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
          <span className="truncate">{title}</span>
          <span className="shrink-0">{whole ? 'D’une traite' : `${pos + 1} / ${lines.length}`}</span>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-4 py-3.5 space-y-3">
          {showText ? (
            shown.map((l, i) => (
              <div
                key={l.de}
                className={whole && currentLine === i ? 'border-l-4 border-indigo-600 pl-3' : whole ? 'border-l-4 border-transparent pl-3' : ''}
              >
                {l.speaker && <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{l.speaker}</p>}
                <p lang="de" className={`${whole ? 'text-base' : 'text-lg sm:text-xl'} font-bold text-slate-900 dark:text-white break-words`}>
                  <ClickableGermanText text={l.de} />
                </p>
                {!whole && <p className="text-sm text-slate-500 dark:text-slate-400 italic">{l.fr}</p>}
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-300">Texte masqué : fais confiance à ton oreille.</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={slow} onClick={() => setSlow((v) => !v)} disabled={playing !== null} className={SECONDARY}>
            Vitesse : {slow ? 'lente' : 'normale'}
          </button>
          <button type="button" onClick={() => setShowText((v) => !v)} className={SECONDARY}>
            {showText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />} {showText ? 'Masquer le texte' : 'Voir le texte'}
          </button>
          <button type="button" aria-pressed={useMic} onClick={() => setUseMic((v) => !v)} disabled={playing !== null} className={SECONDARY}>
            <Mic className="w-4 h-4" /> {useMic ? 'M’enregistrer : oui' : 'M’enregistrer : non'}
          </button>
        </div>
        {useMic && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mets un casque : sinon, ton enregistrement contiendra aussi la voix modèle.
          </p>
        )}
        {micProblem && (
          <p role="status" className="text-sm text-amber-800 dark:text-amber-300">
            Micro absent ou non autorisé : tu peux continuer à parler sans t’enregistrer.
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          {!whole && (
            <button type="button" onClick={() => void listen()} disabled={playing !== null} className={SECONDARY}>
              <Volume2 className="w-4 h-4" /> {playing === 'model' ? 'Écoute…' : '1. Écouter'}
            </button>
          )}
          {playing === 'along' || playing === 'all' ? (
            <button type="button" onClick={stopSpeaking} className={`${PRIMARY} flex-1`}>
              <Square className="w-4 h-4" /> Parle maintenant ! (arrêter)
            </button>
          ) : (
            <button type="button" onClick={() => void speakAlong(whole ? 'all' : 'along')} disabled={playing !== null} className={`${PRIMARY} flex-1`}>
              <Play className="w-4 h-4 fill-current" /> {whole ? 'Tout dire avec la voix' : '2. Parler avec la voix'}
            </button>
          )}
        </div>

        {clip && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
            <p className="text-sm font-semibold">Ta voix : compare le rythme avec le modèle.</p>
            <audio controls src={clip.url} className="w-full h-11" />
            <button type="button" onClick={() => void keepClip()} disabled={clip.kept} className={SECONDARY}>
              <Save className="w-4 h-4" /> {clip.kept ? 'Gardé dans tes enregistrements' : 'Garder cet enregistrement'}
            </button>
          </div>
        )}

        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-wrap gap-2">
          {whole ? (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setPos(lines.length + 1);
              }}
              disabled={playing !== null}
              className={`${SECONDARY} flex-1`}
            >
              {practised ? 'Terminer' : 'Terminer sans le faire'}
            </button>
          ) : practised ? (
            <>
              <button type="button" onClick={() => goNext(true)} disabled={playing !== null} className={`${SECONDARY} flex-1`}>
                Encore difficile
              </button>
              <button type="button" onClick={() => goNext()} disabled={playing !== null} className={`${SECONDARY} flex-1`}>
                C’est fluide
              </button>
            </>
          ) : (
            <button type="button" onClick={() => goNext()} disabled={playing !== null} className={`${SECONDARY} flex-1`}>
              Passer cette phrase
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
