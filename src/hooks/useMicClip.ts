import { useCallback, useEffect, useRef } from 'react';

/** Enregistre un court extrait au micro, gardé en mémoire : rien n'est sauvegardé ici. */
export function useMicClip() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  /** Vrai si le micro enregistre ; faux s'il est absent ou refusé. */
  const start = useCallback(async (): Promise<boolean> => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.start();
      recorderRef.current = mr;
      return true;
    } catch {
      return false;
    }
  }, []);

  const stop = useCallback((): Promise<Blob | null> => {
    const mr = recorderRef.current;
    recorderRef.current = null;
    if (!mr || mr.state === 'inactive') return Promise.resolve(null);
    return new Promise((resolve) => {
      mr.onstop = () => {
        mr.stream.getTracks().forEach((t) => t.stop());
        resolve(chunksRef.current.length ? new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' }) : null);
      };
      mr.stop();
    });
  }, []);

  // Quitter l'écran éteint toujours le micro.
  useEffect(() => () => void stop(), [stop]);

  return { start, stop };
}
