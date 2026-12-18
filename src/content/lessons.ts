export interface LessonPreview {
  id: string;
  week: number;
  number: number;
  title: string;
  durationMin: number;
  canDo: string;
  newWordsCount: number;
  newWordsPreview: string;
  grammarPreview: string;
  speakingPreview: string;
  /** Activité intégrée accessible dès la Phase 2 (déroulé complet 7 écrans en Phase 3) */
  activityKind: 'vocab_intro' | 'grammar_present' | 'cafe_declension' | 'reading_v2' | 'story_speaking' | 'week_review';
  available: boolean;
}

export interface WeekPlan {
  week: number;
  title: string;
  subtitle: string;
  available: boolean;
  lessons: LessonPreview[];
}

export const COURSE_WEEKS: WeekPlan[] = [
  {
    week: 1,
    title: 'Semaine 1 — Premiers pas en allemand',
    subtitle: 'Se saluer, se présenter et commander au café',
    available: true,
    lessons: [
      {
        id: 's1-l1',
        week: 1,
        number: 1,
        title: 'Dire bonjour et se présenter',
        durationMin: 10,
        canDo: 'saluer quelqu’un, dire ton prénom et d’où tu viens',
        newWordsCount: 8,
        newWordsPreview: 'der Tag, der Morgen, der Abend, der Name, heißen, kommen…',
        grammarPreview: 'der, die ou das ? (les genres)',
        speakingPreview: 'dire bonjour et te présenter à voix haute',
        activityKind: 'vocab_intro',
        available: true,
      },
      {
        id: 's1-l2',
        week: 1,
        number: 2,
        title: 'Être, avoir et parler de soi',
        durationMin: 10,
        canDo: 'dire où tu habites, quelles langues tu parles et ton métier',
        newWordsCount: 8,
        newWordsPreview: 'sein, haben, wohnen, sprechen, die Sprache, der Beruf…',
        grammarPreview: 'Comment je conjugue au présent ?',
        speakingPreview: 'répondre en 5 secondes sur toi',
        activityKind: 'grammar_present',
        available: true,
      },
      {
        id: 's1-l3',
        week: 1,
        number: 3,
        title: 'Commander au café',
        durationMin: 10,
        canDo: 'commander une boisson, un petit pain et dire merci',
        newWordsCount: 8,
        newWordsPreview: 'der Kaffee, das Wasser, das Brot, das Brötchen, trinken, bekommen…',
        grammarPreview: 'einen Kaffee ou ein Wasser ? (le complément)',
        speakingPreview: 'passer ta commande à voix haute',
        activityKind: 'cafe_declension',
        available: true,
      },
      {
        id: 's1-l4',
        week: 1,
        number: 4,
        title: 'Un matin à Munich',
        durationMin: 12,
        canDo: 'lire un petit texte du quotidien et placer le verbe au bon endroit',
        newWordsCount: 7,
        newWordsPreview: 'die Stadt, der Freund, die Freundin, der Tisch, das Buch…',
        grammarPreview: 'Où je mets le verbe dans la phrase ?',
        speakingPreview: 'répéter en rythme (shadowing)',
        activityKind: 'reading_v2',
        available: true,
      },
      {
        id: 's1-l5',
        week: 1,
        number: 5,
        title: 'Épisode 1 : Arrivée à Fribourg',
        durationMin: 12,
        canDo: 'suivre un dialogue réel, faire des choix et écrire un court message',
        newWordsCount: 7,
        newWordsPreview: 'das Haus, die Haustür, die Zeit, das Wort, verstehen, fragen…',
        grammarPreview: 'Poser une question simple',
        speakingPreview: 'jouer la scène du café à voix haute',
        activityKind: 'story_speaking',
        available: true,
      },
      {
        id: 's1-l6',
        week: 1,
        number: 6,
        title: 'Révision de la semaine 1',
        durationMin: 10,
        canDo: 'valider tous les mots et réflexes de ta première semaine',
        newWordsCount: 0,
        newWordsPreview: 'Révision des 38 mots et des 4 réflexes clés',
        grammarPreview: 'Bilan genres, présent, complément et place du verbe',
        speakingPreview: 'parler 1 minute en continu de toi',
        activityKind: 'week_review',
        available: true,
      },
    ],
  },
  {
    week: 2,
    title: 'Semaine 2 — Parler de soi et poser des questions',
    subtitle: 'wer, was, wo, woher, pays, métiers, nombres jusqu’à 100',
    available: false,
    lessons: [],
  },
  {
    week: 3,
    title: 'Semaine 3 — Famille, courses et quotidien',
    subtitle: 'famille, aliments, prix, den/einen/keinen, nicht et kein',
    available: false,
    lessons: [],
  },
  {
    week: 4,
    title: 'Semaine 4 — Organiser sa journée',
    subtitle: 'heure, jours, activités, verbes séparables, möchte et können',
    available: false,
    lessons: [],
  },
];
