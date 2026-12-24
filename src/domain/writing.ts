import type { WritingTask } from './schemas';

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Nombre de phrases, d'après la ponctuation finale. Une dernière phrase sans point compte aussi. */
export function countSentences(text: string): number {
  return text.split(/[.!?…]+(?=\s|$)/).filter((s) => /[A-Za-zÄÖÜäöüß]/.test(s)).length;
}

/** Texte prêt à coller pour demander une correction à un professeur ou à un assistant. */
export function buildCorrectionRequest(task: WritingTask, text: string): string {
  return [
    'Peux-tu corriger mon texte en allemand ?',
    `Niveau visé : ${task.level}`,
    `Sujet : ${task.title}`,
    `Consigne : ${task.instructionsFr}`,
    'Critères :',
    ...task.criteria.map((c) => `- ${c}`),
    '',
    'Mon texte :',
    text.trim(),
    '',
    'Merci de corriger mes erreurs (genre, cas, place du verbe, naturel), de les expliquer brièvement en français, puis de proposer une version naturelle.',
  ].join('\n');
}
