/**
 * Moteur audio :
 * - Priorité aux fichiers audio locaux s'ils existent
 * - Repli sur Web Speech API (voix allemande de-DE / de-AT / de-CH) à vitesse réglable
 * - Enregistrement micro local (MediaRecorder) pour comparaison personnelle, sans fausse note.
 */

export function speakGerman(
  text: string,
  options?: { rate?: number; lang?: 'de-DE' | 'de-AT' | 'de-CH'; audioFile?: string }
): void {
  const rate = options?.rate ?? 0.9;
  const lang = options?.lang ?? 'de-DE';

  if (options?.audioFile) {
    const audio = new Audio(options.audioFile);
    audio.playbackRate = rate;
    audio.play().catch(() => {
      speakWithWebSpeech(text, rate, lang);
    });
    return;
  }

  speakWithWebSpeech(text, rate, lang);
}

function speakWithWebSpeech(text: string, rate: number, lang: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = Math.max(0.5, Math.min(1.5, rate));

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('de'));
  if (preferred) {
    utterance.voice = preferred;
  }
  window.speechSynthesis.speak(utterance);
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
