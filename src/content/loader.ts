import a1Week1Raw from '../../content/lexicon/a1-week1.json';
import a1Weeks2to4Raw from '../../content/lexicon/a1-weeks2to4.json';
import a1Unit1Raw from '../../content/curriculum/a1-unit1.json';
import {
  LexiconListSchema,
  UnitContentSchema,
  type Lexeme,
  type UnitContent,
} from '../domain/schemas';

export const A1_WEEK1_LEXICON: Lexeme[] = LexiconListSchema.parse(a1Week1Raw);
export const A1_WEEKS2TO4_LEXICON: Lexeme[] = LexiconListSchema.parse(a1Weeks2to4Raw);
export const ALL_A1_LEXICON: Lexeme[] = [...A1_WEEK1_LEXICON, ...A1_WEEKS2TO4_LEXICON];

export const A1_UNIT1: UnitContent = UnitContentSchema.parse(a1Unit1Raw);

export const LEXICON_BY_LEMMA: Map<string, Lexeme> = new Map(
  ALL_A1_LEXICON.map((item) => [item.lemma.toLowerCase(), item])
);

export const LEXICON_BY_ID: Map<string, Lexeme> = new Map(
  ALL_A1_LEXICON.map((item) => [item.id, item])
);

export function getLexemesForLesson(lessonId: string): Lexeme[] {
  return ALL_A1_LEXICON.filter((item) => item.unit === lessonId);
}

export function getLexemesForWeek(week: number): Lexeme[] {
  const prefix = `s${week}-`;
  return ALL_A1_LEXICON.filter((item) => item.unit.startsWith(prefix));
}

export interface PlacementQuestion {
  id: string;
  level: 'A1' | 'A2' | 'B1';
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
    level: 'A1',
    prompt: 'Choisis la phrase correcte :',
    options: [
      'Heute ich gehe ins Kino.',
      'Heute gehe ich ins Kino.',
      'Gehe heute ich ins Kino.',
      'Ich heute gehe ins Kino.',
    ],
    correctIndex: 1,
  },
  {
    id: 'pl-4',
    level: 'A2',
    prompt: 'Ich helfe ___ Bruder. (der Bruder)',
    options: ['mein', 'meinen', 'meinem', 'meiner'],
    correctIndex: 2,
  },
  {
    id: 'pl-5',
    level: 'A2',
    prompt: 'Ich bleibe zu Hause, ___ ich krank bin.',
    options: ['denn', 'weil', 'aber', 'oder'],
    correctIndex: 1,
  },
  {
    id: 'pl-6',
    level: 'B1',
    prompt: 'Das ist der Mann, ___ ich gestern geholfen habe.',
    options: ['der', 'den', 'dem', 'dessen'],
    correctIndex: 2,
  },
];

export const CURRICULUM_ROADMAP = [
  { level: 'A1', title: 'Découverte & bases solides', units: 12, status: 'Semaines 1 à 4 actives', unlocked: true },
  { level: 'A2', title: 'Autonomie quotidienne', units: 14, status: 'En préparation', unlocked: false },
  { level: 'B1', title: 'Seuil & autonomie complète', units: 16, status: 'En préparation', unlocked: false },
  { level: 'B2', title: 'Nuances & interface en allemand', units: 16, status: 'En préparation', unlocked: false },
  { level: 'C1', title: 'Maîtrise académique & pro', units: 16, status: 'En préparation', unlocked: false },
  { level: 'C2', title: 'Style, idiomes & synthèse', units: 12, status: 'En préparation', unlocked: false },
] as const;

export const GOETHE_REDEMITTEL_A1 = [
  { category: 'Se présenter', de: 'Mein Name ist … / Ich komme aus … / Ich wohne in …', fr: 'Je m’appelle… / Je viens de… / J’habite à…' },
  { category: 'Demander poliment', de: 'Ich hätte gern … / Ich bekomme …, bitte.', fr: 'Je voudrais… / Je prends…, s’il vous plaît.' },
  { category: 'Faire répéter (stratégie)', de: 'Entschuldigung, können Sie das bitte wiederholen?', fr: 'Excusez-moi, pouvez-vous répéter cela ?' },
  { category: 'Gagner du temps', de: 'Einen Moment, bitte … / Also …', fr: 'Un instant, s’il vous plaît… / Alors…' },
  { category: 'Réagir simplement', de: 'Das ist eine gute Idee! / Kein Problem!', fr: 'C’est une bonne idée ! / Pas de problème !' },
  { category: 'Clore un message', de: 'Viele Grüße / Bis bald!', fr: 'Bien cordialement / À bientôt !' },
];
