/**
 * Moteur audio amélioré :
 * - Priorité aux enregistrements réels dans `${import.meta.env.BASE_URL}audio/`
 * - Sélection de la meilleure voix allemande après `voiceschanged`
 * - Ne lit JAMAIS de l'allemand avec une voix française : signale l'absence de voix allemande
 * - Sons discrets de réussite (Web Audio API), désactivables
 */

import { estimateSpeechSeconds } from '../domain/shadowing';

export interface SpeakResult {
  ok: boolean;
  reason?: 'no_speech_api' | 'no_german_voice';
}

let cachedGermanVoice: SpeechSynthesisVoice | null = null;
let voicesInitialized = false;
/** Change à chaque nouvelle lecture ou arrêt : une lecture remplacée n'est pas « terminée ». */
let playbackId = 0;
/** Référence gardée exprès : sans elle, certains navigateurs n'annoncent jamais la fin. */
let currentUtterance: SpeechSynthesisUtterance | null = null;

function scoreGermanVoice(v: SpeechSynthesisVoice, preferredLang: string): number {
  const lang = v.lang.toLowerCase();
  if (!lang.startsWith('de')) return -1;
  let score = 10;
  if (lang === preferredLang.toLowerCase()) score += 20;
  if (lang === 'de-de') score += 10;
  if (/google|microsoft|anna|helena|petra|katja|natural|online/i.test(v.name)) score += 15;
  if (v.localService) score += 3;
  return score;
}

export function findBestGermanVoice(preferredLang = 'de-DE'): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return cachedGermanVoice;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const v of voices) {
    const s = scoreGermanVoice(v, preferredLang);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  cachedGermanVoice = best;
  voicesInitialized = true;
  return best;
}

export function waitForGermanVoice(timeoutMs = 600): Promise<SpeechSynthesisVoice | null> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve(null);
  }
  const immediate = findBestGermanVoice();
  if (immediate || (voicesInitialized && window.speechSynthesis.getVoices().length > 0)) {
    return Promise.resolve(immediate);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', onVoices);
      resolve(findBestGermanVoice());
    };
    const onVoices = () => finish();
    window.speechSynthesis.addEventListener?.('voiceschanged', onVoices);
    window.setTimeout(finish, timeoutMs);
  });
}

export async function speakGermanAsync(
  text: string,
  options?: { rate?: number; lang?: 'de-DE' | 'de-AT' | 'de-CH'; audioFile?: string; onEnd?: () => void }
): Promise<SpeakResult> {
  const rate = options?.rate ?? 0.9;
  const lang = options?.lang ?? 'de-DE';

  if (options?.audioFile) {
    const base = import.meta.env.BASE_URL || '/';
    const cleanFile = options.audioFile.replace(/^\/+/, '');
    const url = `${base}audio/${cleanFile}`;
    try {
      const audio = new Audio(url);
      audio.playbackRate = rate;
      await audio.play();
      return { ok: true };
    } catch {
      // Repli sur la voix allemande du navigateur
    }
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { ok: false, reason: 'no_speech_api' };
  }

  const voice = await waitForGermanVoice();
  if (!voice) {
    // Ne jamais lire de l'allemand avec une voix française !
    return { ok: false, reason: 'no_german_voice' };
  }

  playbackId += 1;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice.lang || lang;
  utterance.voice = voice;
  utterance.rate = Math.max(0.55, Math.min(1.4, rate));
  if (options?.onEnd) {
    utterance.onend = options.onEnd;
    utterance.onerror = options.onEnd;
  }
  currentUtterance = utterance;
  window.speechSynthesis.speak(currentUtterance);
  return { ok: true };
}

let resolveCurrent: (() => void) | null = null;

/** Coupe la lecture en cours. */
export function stopSpeaking(): void {
  playbackId += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  resolveCurrent?.();
}

/**
 * Lit la phrase et attend la fin. `completed` est faux si la lecture a été coupée ou n'a pas eu lieu ;
 * `seconds` est la durée réellement écoulée.
 */
export async function speakGermanToEnd(
  text: string,
  options?: { rate?: number }
): Promise<{ completed: boolean; seconds: number }> {
  const rate = options?.rate ?? 0.9;
  let finish = () => {};
  const ended = new Promise<void>((resolve) => {
    finish = resolve;
  });
  resolveCurrent = finish;
  const before = playbackId;
  const res = await speakGermanAsync(text, { rate, onEnd: finish });
  // Une lecture ajoute 1 ; tout autre changement signifie un arrêt ou un remplacement entre-temps.
  const mine = before + 1;
  if (!res.ok || playbackId !== mine) return { completed: false, seconds: 0 };

  const startedAt = Date.now();
  const estimate = estimateSpeechSeconds(text, rate);
  let timedOut = false;
  const guard = window.setTimeout(() => {
    timedOut = true;
    finish();
  }, (estimate * 2.5 + 4) * 1000);
  await ended;
  window.clearTimeout(guard);
  if (playbackId !== mine) return { completed: false, seconds: 0 };
  return { completed: true, seconds: timedOut ? estimate : (Date.now() - startedAt) / 1000 };
}

export function speakGerman(
  text: string,
  options?: {
    rate?: number;
    lang?: 'de-DE' | 'de-AT' | 'de-CH';
    audioFile?: string;
    onNoGermanVoice?: () => void;
  }
): void {
  void speakGermanAsync(text, options).then((res) => {
    if (!res.ok && res.reason === 'no_german_voice' && options?.onNoGermanVoice) {
      options.onNoGermanVoice();
    }
  });
}

/**
 * Petit son discret de réussite (désactivable et silencieux si reduced-motion).
 */
export function playFeedbackChime(kind: 'success' | 'almost' | 'error', enabled = true): void {
  if (!enabled || typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    // Le nombre de sorties audio ouvertes est limité : on ferme celle-ci dès la fin du son.
    osc.onended = () => void ctx.close().catch(() => undefined);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.06, now);
    if (kind === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (kind === 'almost') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  } catch {
    // Ignore si l'audio est bloqué avant interaction
  }
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
