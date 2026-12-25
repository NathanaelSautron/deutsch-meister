import type { DrillItem } from '../components/DrillRunner';
import type { ErrorCategory, Level, SourceRef } from '../domain/schemas';

export interface GrammarCardData {
  id: string;
  level: Level;
  conceptId: string;
  questionTitle: string;
  technicalHint: string;
  objective: string;
  exampleDe: string;
  exampleFr: string;
  simpleRule: string;
  /** Points à retenir, en plus de la règle principale. */
  rulePoints?: string[];
  miniTableHeaders: string[];
  miniTableRows: string[][];
  frenchTrap: string;
  drills: DrillItem[];
  source?: SourceRef;
}

interface RawGrammarDrill {
  id: string;
  i?: string;
  s?: string;
  cue?: string;
  fr?: string;
  o?: string[];
  a: string[];
  e: string;
  cat: ErrorCategory;
  pos?: 'noun' | 'verb';
}

/** Construit les exercices d'une fiche à partir de leur forme abrégée. */
export function grammarDrills(conceptId: string, raw: RawGrammarDrill[]): DrillItem[] {
  return raw.map((r) => ({
    id: r.id,
    conceptId,
    instruction: r.i ?? (r.o ? 'Choisis la bonne réponse :' : 'Écris le mot manquant :'),
    sentence: r.s,
    cue: r.cue,
    translationFr: r.fr,
    options: r.o,
    accepted: r.a,
    explanation: r.e,
    errorCategory: r.cat,
    pos: r.pos,
  }));
}
