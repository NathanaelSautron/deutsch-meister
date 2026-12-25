import type { LessonData } from '../content/lessons';

export interface ShadowLine {
  de: string;
  fr: string;
  speaker?: string;
}

/** Phrases à répéter d'une leçon : son dialogue, puis sa phrase clé si elle n'y est pas déjà. */
export function shadowLines(lesson: LessonData): ShadowLine[] {
  const lines: ShadowLine[] = lesson.dialogue.lines.map((l) => ({ de: l.de, fr: l.fr, speaker: l.speaker }));
  const key = lesson.speaking.repeatDe;
  if (!lines.some((l) => l.de.includes(key))) lines.push({ de: key, fr: lesson.speaking.repeatFr });
  return lines;
}

/** Durée de lecture estimée (secondes), utilisée si l'appareil ne signale pas la fin de la phrase. */
export function estimateSpeechSeconds(text: string, rate: number): number {
  return Math.max(1, (text.length * 0.07) / Math.max(0.5, rate));
}
