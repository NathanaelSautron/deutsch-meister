import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Volume2, Timer, Play, ShieldAlert } from 'lucide-react';
import { A1_UNIT1 } from '../content/loader';
import { blobToDataUrl, speakGerman } from '../audio/speech';
import { db, recordDailyActivity, type SpeakingRecordingRecord } from '../storage/db';
import { SourceBadge } from '../components/SourceBadge';

interface SpeakingProps {
  speechRate: number;
  onSpeechRateChange: (rate: number) => void;
}

/** Répéter avec la voix a maintenant son propre module. */
const PROMPTS = A1_UNIT1.speakingPrompts.filter((p) => p.mode !== 'shadowing');

const MINIMAL_PAIRS = [
  { id: 'mp-1', a: 'schon', aFr: 'déjà', b: 'schön', bFr: 'beau', focus: 'o simple vs ö (comme « feu »)' },
  { id: 'mp-2', a: 'Stadt', aFr: 'ville', b: 'Staat', bFr: 'État', focus: 'a court vs a long' },
  { id: 'mp-3', a: 'ich', aFr: 'je', b: 'ach', bFr: 'ah', focus: 'ch doux vs ch plus grave' },
  { id: 'mp-4', a: 'Haus', aFr: 'maison', b: 'aus', bFr: 'de / hors de', focus: 'Souffle le h, comme pour faire de la buée' },
];

export const SpeakingAndListening: React.FC<SpeakingProps> = ({
  speechRate,
  onSpeechRateChange,
}) => {
  const [selectedPromptId, setSelectedPromptId] = useState(PROMPTS[0].id);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [timerModeSec, setTimerModeSec] = useState<number>(180);
  const [recording, setRecording] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recordings, setRecordings] = useState<SpeakingRecordingRecord[]>([]);
  const [showModel, setShowModel] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recStartRef = useRef<number>(0);

  const prompt = PROMPTS.find((p) => p.id === selectedPromptId) ?? PROMPTS[0];

  useEffect(() => {
    void db.recordings.orderBy('date').reverse().toArray().then(setRecordings);
  }, []);

  const startCountdown = (seconds: number) => {
    setCountdown(seconds);
    const id = window.setInterval(() => {
      setCountdown((c) => {
        if (c === null || c <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  };

  const startRecording = async () => {
    setRecError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setRecError('Micro non disponible dans ce navigateur.');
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
        const audioDataUrl = await blobToDataUrl(blob);
        const rec: SpeakingRecordingRecord = {
          id: `rec-${Date.now()}`,
          date: Date.now(),
          promptId: prompt.id,
          promptTitle: prompt.title,
          durationSec,
          audioDataUrl,
        };
        await db.recordings.put(rec);
        await recordDailyActivity({ speakingSeconds: durationSec, pointsEarned: 10 });
        setRecordings(await db.recordings.orderBy('date').reverse().toArray());
      };
      recStartRef.current = Date.now();
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setRecError('Autorisation micro refusée ou aucun micro détecté. Tu peux tout de même t’entraîner à voix haute et noter tes minutes.');
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const logUnrecordedSpeaking = async (sec: number) => {
    await recordDailyActivity({ speakingSeconds: sec, pointsEarned: 6 });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Parler couramment, Écoute & Prononciation
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            L’oral dès la 1re semaine : réponses éclair 5 s, phrases réflexes, 3-2-1 min et enregistrements datés.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
          <span>Vitesse audio : {speechRate.toFixed(2)}×</span>
          <input
            type="range"
            min="0.65"
            max="1.25"
            step="0.05"
            value={speechRate}
            onChange={(e) => onSpeechRateChange(Number(e.target.value))}
          />
        </label>
      </div>

      {/* Sélecteur des modes d'oral */}
      <div className="flex flex-wrap gap-2">
        {PROMPTS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setSelectedPromptId(p.id);
              setShowModel(false);
              setCountdown(null);
            }}
            className={`rounded-xl px-3 py-2 text-xs font-semibold border cursor-pointer ${
              selectedPromptId === p.id
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {p.title}
          </button>
        ))}
      </div>

      {/* Carte d'entraînement oral */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold">{prompt.title}</h3>
          <SourceBadge source={prompt.source} />
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <p className="text-lg font-bold text-slate-900 dark:text-white">{prompt.promptDe}</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">{prompt.promptFr}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => speakGerman(prompt.promptDe, { rate: speechRate })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              <Volume2 className="w-4 h-4" /> Écouter le modèle (DE)
            </button>
            <button
              type="button"
              onClick={() => speakGerman(prompt.promptDe, { rate: Math.max(0.65, speechRate - 0.15) })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm font-medium cursor-pointer"
            >
              <Play className="w-4 h-4" /> Version lente
            </button>
            {prompt.mode === 'flash_5s' && (
              <button
                type="button"
                onClick={() => {
                  speakGerman(prompt.promptDe, { rate: speechRate });
                  startCountdown(5);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                <Timer className="w-4 h-4" /> Lancer chrono 5 s
              </button>
            )}
            {prompt.mode === '3_2_1' && (
              <div className="inline-flex items-center gap-1.5">
                {[180, 120, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setTimerModeSec(sec);
                      startCountdown(sec);
                    }}
                    className={`rounded-xl px-3 py-2 text-xs font-bold border cursor-pointer ${
                      timerModeSec === sec
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {sec / 60} min
                  </button>
                ))}
              </div>
            )}
          </div>
          {countdown !== null && (
            <p className="text-sm font-bold text-amber-600 dark:text-amber-400">
              {countdown > 0 ? `⏱ ${countdown} s restantes — Parle à voix haute !` : '✓ Temps écoulé !'}
            </p>
          )}
        </div>

        {/* Enregistrement micro local */}
        <div className="flex flex-wrap items-center gap-3">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <Mic className="w-4 h-4" /> Enregistrer ma voix
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-sm font-semibold cursor-pointer animate-pulse"
            >
              <Square className="w-4 h-4" /> Arrêter et sauvegarder
            </button>
          )}

          <button
            type="button"
            onClick={() => logUnrecordedSpeaking(60)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            +1 min parlée à voix haute (sans micro)
          </button>

          <button
            type="button"
            onClick={() => setShowModel((v) => !v)}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline ml-auto cursor-pointer"
          >
            {showModel ? 'Masquer la piste de réponse' : 'Voir une piste de réponse'}
          </button>
        </div>

        {recError && (
          <p className="text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 shrink-0" /> {recError}
          </p>
        )}

        {showModel && (
          <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 p-4 text-sm space-y-1">
            <p className="font-semibold text-indigo-950 dark:text-indigo-100">{prompt.modelAnswerDe}</p>
            <p className="text-xs text-indigo-700 dark:text-indigo-300">Conseil : {prompt.tipsFr}</p>
          </div>
        )}

        <p className="text-xs text-slate-500">
          ℹ Aucune fausse note automatique de prononciation n’est affichée : réécoute ta voix face au modèle et compare tes progrès d’un mois à l’autre.
        </p>
      </div>

      {/* Paires minimales & sons difficiles */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h3 className="font-bold text-slate-900 dark:text-white">
          Atelier prononciation : paires proches & sons clés
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {MINIMAL_PAIRS.map((mp) => (
            <div
              key={mp.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
            >
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {mp.focus}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => speakGerman(mp.a, { rate: 0.85 })}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  🔊 {mp.a} <span className="block text-xs font-normal text-slate-500">{mp.aFr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => speakGerman(mp.b, { rate: 0.85 })}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  🔊 {mp.b} <span className="block text-xs font-normal text-slate-500">{mp.bFr}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Historique des enregistrements datés */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h3 className="font-bold text-slate-900 dark:text-white">
          Mes enregistrements datés ({recordings.length})
        </h3>
        {recordings.length === 0 ? (
          <p className="text-xs text-slate-500">
            Aucun enregistrement sauvegardé pour l’instant. Enregistre-toi dès aujourd’hui pour comparer ta voix dans un mois !
          </p>
        ) : (
          <div className="space-y-2">
            {recordings.slice(0, 6).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3"
              >
                <div>
                  <p className="text-sm font-semibold">{r.promptTitle}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(r.date).toLocaleDateString('fr-FR')} · {r.durationSec} s
                  </p>
                </div>
                <audio controls src={r.audioDataUrl} className="h-9" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
