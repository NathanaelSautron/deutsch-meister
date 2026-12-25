import { z } from 'zod';

export const LevelSchema = z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
export type Level = z.infer<typeof LevelSchema>;

export const GenderSchema = z.enum(['der', 'die', 'das']);
export type Gender = z.infer<typeof GenderSchema>;

export const CaseSchema = z.enum(['Nominativ', 'Akkusativ', 'Dativ', 'Genitiv']);
export type GrammaticalCase = z.infer<typeof CaseSchema>;

export const ErrorCategorySchema = z.enum([
  'genre',
  'cas',
  'terminaison',
  'ordre_mots',
  'verbe',
  'vocabulaire',
]);
export type ErrorCategory = z.infer<typeof ErrorCategorySchema>;

export const SourceRefSchema = z.object({
  origin: z.enum(['file', 'ai_unverified', 'user']),
  file: z.string().optional(),
  page: z.string().optional(),
  note: z.string().optional(),
});
export type SourceRef = z.infer<typeof SourceRefSchema>;

export const NounDataSchema = z.object({
  gender: GenderSchema,
  plural: z.string(),
  genitiveSg: z.string(),
  accusativeSg: z.string(),
  dativeSg: z.string(),
  dativePl: z.string(),
  nDeclension: z.boolean().optional(),
});

export const VerbDataSchema = z.object({
  praesensIch: z.string(),
  praesensDu: z.string(),
  praesensEr: z.string(),
  praeteritumIch: z.string(),
  partizipII: z.string(),
  konjunktivII: z.string(),
  auxiliary: z.enum(['haben', 'sein', 'haben/sein']),
  governedCase: z.string().optional(),
  fixedPreposition: z.string().optional(),
  separablePrefix: z.string().optional(),
  irregular: z.boolean(),
});

export const LexemeSchema = z.object({
  id: z.string(),
  lemma: z.string(),
  level: LevelSchema,
  unit: z.string(),
  pos: z.enum(['noun', 'verb', 'adj', 'adv', 'phrase']),
  translationsFr: z.array(z.string()).min(1),
  exampleDe: z.string(),
  exampleFr: z.string(),
  clozeTarget: z.string(),
  audioFile: z.string().optional(),
  collocations: z.array(z.string()).default([]),
  wordFamily: z.array(z.string()).default([]),
  compoundParts: z
    .array(z.object({ part: z.string(), meaning: z.string() }))
    .optional(),
  falseFriendNote: z.string().optional(),
  grammarNote: z.string().optional(),
  regionalVariants: z
    .object({
      DE: z.string().optional(),
      AT: z.string().optional(),
      CH: z.string().optional(),
    })
    .optional(),
  source: SourceRefSchema,
  noun: NounDataSchema.optional(),
  verb: VerbDataSchema.optional(),
});
export type Lexeme = z.infer<typeof LexemeSchema>;
export const LexiconListSchema = z.array(LexemeSchema);

export const GrammarTopicSchema = z.object({
  id: z.string(),
  level: LevelSchema,
  unit: z.string(),
  title: z.string(),
  shortRule: z.string(),
  schema: z.array(z.string()),
  examples: z.array(z.object({ de: z.string(), fr: z.string(), highlight: z.string().optional() })),
  frenchTrap: z.string(),
  prerequisites: z.array(z.string()).default([]),
  source: SourceRefSchema,
});
export type GrammarTopic = z.infer<typeof GrammarTopicSchema>;

export const ExerciseSchema = z.object({
  id: z.string(),
  unitId: z.string(),
  conceptId: z.string(),
  skill: z.enum(['grammar', 'vocabulary', 'declension', 'conjugation', 'listening', 'reading']),
  type: z.enum([
    'cloze',
    'mcq',
    'reorder',
    'transform',
    'translate',
    'error_fix',
    'dictation',
    'minimal_pair',
  ]),
  prompt: z.string(),
  contextDe: z.string().optional(),
  options: z.array(z.string()).optional(),
  tokens: z.array(z.string()).optional(),
  acceptedAnswers: z.array(z.string()).min(1),
  explanation: z.string(),
  errorCategory: ErrorCategorySchema,
  source: SourceRefSchema,
});
export type Exercise = z.infer<typeof ExerciseSchema>;

export const StoryChoiceSchema = z.object({
  id: z.string(),
  labelDe: z.string(),
  labelFr: z.string(),
  outcomeDe: z.string(),
  outcomeFr: z.string(),
});

export const StoryEpisodeSchema = z.object({
  id: z.string(),
  unitId: z.string(),
  episodeNumber: z.number(),
  titleDe: z.string(),
  titleFr: z.string(),
  location: z.string(),
  paragraphs: z.array(
    z.object({
      speaker: z.string().optional(),
      de: z.string(),
      fr: z.string(),
    })
  ),
  choices: z.array(StoryChoiceSchema),
  source: SourceRefSchema,
});
export type StoryEpisode = z.infer<typeof StoryEpisodeSchema>;

export const ReadingTextSchema = z.object({
  id: z.string(),
  unitId: z.string(),
  title: z.string(),
  level: LevelSchema,
  paragraphs: z.array(z.string()),
  questions: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      options: z.array(z.string()),
      correctIndex: z.number(),
      explanation: z.string(),
    })
  ),
  summaryPrompt: z.string(),
  source: SourceRefSchema,
});
export type ReadingText = z.infer<typeof ReadingTextSchema>;

export const SpeakingPromptSchema = z.object({
  id: z.string(),
  unitId: z.string(),
  mode: z.enum(['flash_5s', 'reflex', 'case_drill', '3_2_1', 'shadowing', 'scenario']),
  title: z.string(),
  promptDe: z.string(),
  promptFr: z.string(),
  modelAnswerDe: z.string(),
  tipsFr: z.string(),
  source: SourceRefSchema,
});
export type SpeakingPrompt = z.infer<typeof SpeakingPromptSchema>;

export const WritingTaskSchema = z.object({
  id: z.string(),
  unitId: z.string(),
  level: LevelSchema,
  title: z.string(),
  instructionsFr: z.string(),
  minSentences: z.number(),
  checklist: z.array(z.string()),
  modelAnswerDe: z.string(),
  criteria: z.array(z.string()),
  source: SourceRefSchema,
});
export type WritingTask = z.infer<typeof WritingTaskSchema>;

export const UnitContentSchema = z.object({
  id: z.string(),
  level: LevelSchema,
  week: z.number(),
  title: z.string(),
  canDoGoal: z.string(),
  grammarTopics: z.array(GrammarTopicSchema),
  exercises: z.array(ExerciseSchema).min(20),
  readingText: ReadingTextSchema,
  speakingPrompts: z.array(SpeakingPromptSchema),
  writingTask: WritingTaskSchema,
  storyEpisode: StoryEpisodeSchema,
});
export type UnitContent = z.infer<typeof UnitContentSchema>;

/**
 * Constantes visuelles : couleur ET symbole constants pour der / die / das / Pluriel
 * (l'information n'est jamais transmise par la couleur seule).
 */
export const GENDER_STYLE = {
  der: {
    label: 'der (M)',
    symbol: '▲',
    badgeClass:
      'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-700',
    textClass: 'text-sky-700 dark:text-sky-300',
  },
  die: {
    label: 'die (F)',
    symbol: '●',
    badgeClass:
      'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700',
    textClass: 'text-rose-700 dark:text-rose-300',
  },
  das: {
    label: 'das (N)',
    symbol: '■',
    badgeClass:
      'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700',
    textClass: 'text-emerald-700 dark:text-emerald-300',
  },
  plural: {
    label: 'die (Pl.)',
    symbol: '◆◆',
    badgeClass:
      'bg-violet-100 text-violet-900 border-violet-300 dark:bg-violet-950/70 dark:text-violet-200 dark:border-violet-700',
    textClass: 'text-violet-700 dark:text-violet-300',
  },
} as const;
