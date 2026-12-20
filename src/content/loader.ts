import a1Week1Raw from '../../content/lexicon/a1-week1.json';
import a1Weeks2to4Raw from '../../content/lexicon/a1-weeks2to4.json';
import a2toC2Raw from '../../content/lexicon/a2-c2.json';
import a1Unit1Raw from '../../content/curriculum/a1-unit1.json';
import {
  LexiconListSchema,
  UnitContentSchema,
  type Level,
  type Lexeme,
  type UnitContent,
} from '../domain/schemas';

export const A1_WEEK1_LEXICON: Lexeme[] = LexiconListSchema.parse(a1Week1Raw);
export const A1_WEEKS2TO4_LEXICON: Lexeme[] = LexiconListSchema.parse(a1Weeks2to4Raw);
export const A2_C2_LEXICON: Lexeme[] = LexiconListSchema.parse(a2toC2Raw);

export const ALL_A1_LEXICON: Lexeme[] = [...A1_WEEK1_LEXICON, ...A1_WEEKS2TO4_LEXICON];
export const ALL_LEXICON: Lexeme[] = [...ALL_A1_LEXICON, ...A2_C2_LEXICON];

export const A1_UNIT1: UnitContent = UnitContentSchema.parse(a1Unit1Raw);

export const LEXICON_BY_LEMMA: Map<string, Lexeme> = new Map(
  ALL_LEXICON.map((item) => [item.lemma.toLowerCase(), item])
);

export const LEXICON_BY_ID: Map<string, Lexeme> = new Map(
  ALL_LEXICON.map((item) => [item.id, item])
);

export function getLexemesForLesson(lessonId: string): Lexeme[] {
  return ALL_LEXICON.filter((item) => item.unit === lessonId);
}

export function getLexemesForWeek(week: number): Lexeme[] {
  const prefix = `s${week}-`;
  return ALL_LEXICON.filter((item) => item.unit.startsWith(prefix));
}

export function getLexemesByLevel(level: Level | 'ALL'): Lexeme[] {
  if (level === 'ALL') return ALL_LEXICON;
  return ALL_LEXICON.filter((item) => item.level === level);
}

export interface PlacementQuestion {
  id: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  prompt: string;
  options: string[];
  correctIndex: number;
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'pl-1',
    level: 'A1',
    prompt: 'Wie ___ Sie?',
    options: ['heiße', 'heißt', 'heißen', 'heiß'],
    correctIndex: 2,
  },
  {
    id: 'pl-2',
    level: 'A1',
    prompt: 'Ich trinke ___ Kaffee.',
    options: ['ein', 'eine', 'einen', 'einem'],
    correctIndex: 2,
  },
  {
    id: 'pl-3',
    level: 'A2',
    prompt: 'Ich helfe ___ Bruder. (der Bruder)',
    options: ['mein', 'meinen', 'meinem', 'meiner'],
    correctIndex: 2,
  },
  {
    id: 'pl-4',
    level: 'A2',
    prompt: 'Ich bleibe zu Hause, ___ ich krank bin.',
    options: ['denn', 'weil', 'aber', 'oder'],
    correctIndex: 1,
  },
  {
    id: 'pl-5',
    level: 'B1',
    prompt: 'Das ist der Mann, ___ ich gestern geholfen habe.',
    options: ['der', 'den', 'dem', 'dessen'],
    correctIndex: 2,
  },
  {
    id: 'pl-6',
    level: 'B2',
    prompt: 'Im Bericht heißt es, die Reform ___ dringend notwendig.',
    options: ['ist', 'sei', 'wäre', 'wird'],
    correctIndex: 1,
  },
];

export const CURRICULUM_ROADMAP = [
  { level: 'A1' as Level, title: 'Bases & vie quotidienne', units: 24, status: '24 leçons actives', unlocked: true },
  { level: 'A2' as Level, title: 'Passé, datif & subordonnées', units: 6, status: '6 leçons actives', unlocked: true },
  { level: 'B1' as Level, title: 'Relatives, passif, Konjunktiv II & oral', units: 6, status: '6 leçons actives', unlocked: true },
  { level: 'B2' as Level, title: 'Débat, discours indirect & nuances', units: 6, status: '6 leçons actives', unlocked: true },
  { level: 'C1' as Level, title: 'Nominalisation, modaux subjectifs & style', units: 4, status: '4 leçons actives', unlocked: true },
  { level: 'C2' as Level, title: 'Idiomes, ironie, synthèse & D/A/CH', units: 3, status: '3 leçons actives', unlocked: true },
];

export const GOETHE_REDEMITTEL_A1 = [
  { category: 'Se présenter (A1)', de: 'Mein Name ist … / Ich komme aus … / Ich wohne in …', fr: 'Je m’appelle… / Je viens de… / J’habite à…' },
  { category: 'Donner son avis (A2–B1)', de: 'Meiner Meinung nach … / Ich bin überzeugt, dass …', fr: 'À mon avis… / Je suis convaincu(e) que…' },
  { category: 'Nuancer un argument (B2)', de: 'Einerseits …, andererseits … / Man darf jedoch nicht übersehen, dass …', fr: 'D’une part…, d’autre part… / Il ne faut cependant pas oublier que…' },
  { category: 'Réfuter avec finesse (C1–C2)', de: 'Dieser Einwand ist berechtigt, greift aber zu kurz, da …', fr: 'Cette objection est légitime, mais trop réductrice, car…' },
  { category: 'Stratégie à l’oral', de: 'Wie meinst du das genau? / Lassen Sie mich das anders formulieren …', fr: 'Que veux-tu dire exactement ? / Laissez-moi reformuler cela…' },
  { category: 'Conclure un exposé', de: 'Zusammenfassend lässt sich festhalten, dass …', fr: 'En résumé, on peut retenir que…' },
];
