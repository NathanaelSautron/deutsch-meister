import { useCallback, useEffect, useState } from 'react';
import { findBestGermanVoice, waitForGermanVoice } from '../audio/speech';

/** Indique si l'appareil a une voix allemande : sans elle, une dictée n'a pas de son. */
export function useGermanVoice(): { status: 'checking' | 'ready' | 'missing'; recheck: () => void } {
  const [status, setStatus] = useState<'checking' | 'ready' | 'missing'>('checking');

  const recheck = useCallback(() => {
    setStatus('checking');
    void waitForGermanVoice(1500).then((v) => setStatus(v ? 'ready' : 'missing'));
  }, []);

  useEffect(() => {
    recheck();
    // Certains navigateurs chargent leurs voix bien après l'ouverture de la page.
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    const onVoices = () => {
      if (findBestGermanVoice()) setStatus('ready');
    };
    synth?.addEventListener?.('voiceschanged', onVoices);
    return () => synth?.removeEventListener?.('voiceschanged', onVoices);
  }, [recheck]);

  return { status, recheck };
}
