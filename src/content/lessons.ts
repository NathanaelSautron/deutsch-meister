import { getLexemesForLesson, getLexemesForWeek } from './loader';
import type { ErrorCategory, Lexeme } from '../domain/schemas';

export interface LessonBuildTask {
  id: string;
  kind: 'reorder' | 'cloze' | 'write';
  promptFr: string;
  tokens?: string[];
  sentenceWithBlank?: string;
  /** Traduction française de la phrase complète (style secondaire). Ne révèle jamais la réponse. */
  translationFr?: string;
  accepted: string[];
  hintFr: string;
  explanationFr: string;
  errorCategory: ErrorCategory;
  pos?: 'noun' | 'verb';
}

export interface LessonDialogueLine {
  speaker: string;
  de: string;
  fr: string;
}

export interface LessonData {
  id: string;
  week: number;
  number: number; // 1..6 within week
  globalNumber: number; // 1..24
  title: string;
  durationMin: number;
  isWeekReview?: boolean;
  canDo: string;
  grammarPreview: string;
  speakingPreview: string;
  conceptId: string;
  grammarRule: {
    title: string;
    sentences: string[]; // 3 phrases max
    examples: Array<{ de: string; fr: string }>;
  };
  soundPractice: {
    wordDe: string;
    wordFr: string;
    tipFr: string; // <= 10 mots, zéro phonétique
    listeningPair?: { targetDe: string; distractorDe: string; targetFr: string; distractorFr: string };
  };
  buildTasks: LessonBuildTask[];
  dialogue: {
    title: string;
    lines: LessonDialogueLine[];
    questionFr: string;
    options: string[];
    correctIndex: number;
  };
  speaking: {
    repeatDe: string;
    repeatFr: string;
    promptDe: string;
    promptFr: string;
    modelDe: string;
  };
}

export interface WeekPlan {
  week: number;
  title: string;
  subtitle: string;
  available: boolean;
  lessons: LessonData[];
}

export function getLessonLexemes(lesson: LessonData): Lexeme[] {
  if (lesson.isWeekReview) {
    return getLexemesForWeek(lesson.week).slice(0, 10);
  }
  return getLexemesForLesson(lesson.id);
}

export const COURSE_WEEKS: WeekPlan[] = [
  // ==================== SEMAINE 1 ====================
  {
    week: 1,
    title: 'Semaine 1 — Premiers pas en allemand',
    subtitle: 'Se saluer, se présenter, commander au café, compter 0 à 12',
    available: true,
    lessons: [
      {
        id: 's1-l1',
        week: 1,
        number: 1,
        globalNumber: 1,
        title: 'Dire bonjour et se présenter',
        durationMin: 10,
        canDo: 'saluer quelqu’un, dire oui/non/merci et donner ton prénom',
        grammarPreview: 'ich, du, Sie et le verbe heißen',
        speakingPreview: 'dire bonjour et te présenter à voix haute',
        conceptId: 'gram-a1-present',
        grammarRule: {
          title: 'Se présenter avec « heißen »',
          sentences: [
            'Pour dire ton prénom, utilise « Ich heiße… » (je m’appelle).',
            'Pour tutoyer quelqu’un, demande « Wie heißt du? » ; pour vouvoyer, dis « Wie heißen Sie? ».',
            'En allemand, le nom « der Name » prend toujours une majuscule.',
          ],
          examples: [
            { de: 'Hallo! Ich heiße Clara.', fr: 'Salut ! Je m’appelle Clara.' },
            { de: 'Wie heißen Sie?', fr: 'Comment vous appelez-vous ?' },
          ],
        },
        soundPractice: {
          wordDe: 'Hallo',
          wordFr: 'Salut / Bonjour',
          tipFr: 'Souffle doucement le « h », comme pour faire de la buée.',
          listeningPair: { targetDe: 'Haus', distractorDe: 'aus', targetFr: 'maison', distractorFr: 'de / hors de' },
        },
        buildTasks: [
          {
            id: 's1l1-b1',
            kind: 'reorder',
            promptFr: 'Remets la phrase dans l’ordre : « Je m’appelle Clara. »',
            tokens: ['Ich', 'heiße', 'Clara'],
            accepted: ['Ich heiße Clara'],
            hintFr: 'Commence par « Ich » suivi du verbe « heiße ».',
            explanationFr: 'Le verbe conjugué « heiße » est en 2e position.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's1l1-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « heißen » :',
            sentenceWithBlank: 'Wie ___ du?',
            translationFr: 'Comment tu t’appelles ?',
            accepted: ['heißt'],
            hintFr: 'Avec « du », on ajoute seulement -t après ß.',
            explanationFr: 'On écrit « du heißt » (le radical finit déjà par ß).',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's1l1-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Oui, merci ! »',
            accepted: ['Ja, danke', 'Ja danke'],
            hintFr: 'Utilise « Ja » et « danke ».',
            explanationFr: '« Ja, danke! » est la réponse simple et naturelle.',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Première rencontre',
          lines: [
            { speaker: 'Lukas', de: 'Hallo! Mein Name ist Lukas. Wie heißt du?', fr: 'Salut ! Je m’appelle Lukas. Comment tu t’appelles ?' },
            { speaker: 'Clara', de: 'Hallo Lukas! Ich heiße Clara.', fr: 'Salut Lukas ! Je m’appelle Clara.' },
            { speaker: 'Lukas', de: 'Schön! Tschüss, bis morgen!', fr: 'Super ! Salut, à demain !' },
          ],
          questionFr: 'Comment s’appelle la personne qui répond à Lukas ?',
          options: ['Anna', 'Clara', 'Maria'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Hallo! Mein Name ist Lukas.',
          repeatFr: 'Salut ! Mon nom est Lukas.',
          promptDe: 'Hallo! Wie heißt du?',
          promptFr: 'Réponds à voix haute en donnant ton vrai prénom.',
          modelDe: 'Hallo! Ich heiße …',
        },
      },
      {
        id: 's1-l2',
        week: 1,
        number: 2,
        globalNumber: 2,
        title: 'Être, avoir et salutations',
        durationMin: 10,
        canDo: 'saluer selon le moment de la journée et dire d’où tu viens',
        grammarPreview: 'sein (être), haben (avoir) et der/die/das',
        speakingPreview: 'dire bonjour, d’où tu viens et où tu habites',
        conceptId: 'gram-a1-present',
        grammarRule: {
          title: 'Les deux verbes essentiels : sein et haben',
          sentences: [
            '« sein » (être) : ich bin, du bist, er/sie ist.',
            '« haben » (avoir) : ich habe, du hast, er/sie hat.',
            'Chaque nom a son article : der Tag (▲), die Woche (●), das Haus (■).',
          ],
          examples: [
            { de: 'Ich bin aus Frankreich und wohne in Lyon.', fr: 'Je suis de France et j’habite à Lyon.' },
            { de: 'Guten Morgen! Hast du heute Zeit?', fr: 'Bonjour ! Tu as le temps aujourd’hui ?' },
          ],
        },
        soundPractice: {
          wordDe: 'wohnen',
          wordFr: 'habiter',
          tipFr: 'Le « h » après une voyelle ne s’entend pas : il allonge le « o ».',
        },
        buildTasks: [
          {
            id: 's1l2-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « Je viens de Lyon. »',
            tokens: ['Ich', 'komme', 'aus', 'Lyon'],
            accepted: ['Ich komme aus Lyon'],
            hintFr: 'Sujet + verbe + aus + ville.',
            explanationFr: 'On dit toujours « kommen aus » pour l’origine.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's1l2-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « sein » :',
            sentenceWithBlank: 'Ich ___ aus Frankreich.',
            translationFr: 'Je viens de France.',
            accepted: ['bin'],
            hintFr: '1re personne de « sein ».',
            explanationFr: '« ich bin » = je suis.',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's1l2-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « J’habite à Berlin. »',
            accepted: ['Ich wohne in Berlin'],
            hintFr: 'Utilise le verbe « wohnen » + « in ».',
            explanationFr: '« Ich wohne in Berlin. » (Berlin prend une majuscule).',
            errorCategory: 'verbe',
          },
        ],
        dialogue: {
          title: 'Bonjour le matin',
          lines: [
            { speaker: 'Anna', de: 'Guten Morgen! Woher kommst du?', fr: 'Bonjour ! D’où viens-tu ?' },
            { speaker: 'Marc', de: 'Guten Morgen! Ich komme aus Frankreich, aber ich wohne jetzt in München.', fr: 'Bonjour ! Je viens de France, mais j’habite maintenant à Munich.' },
          ],
          questionFr: 'Où habite Marc maintenant ?',
          options: ['À Lyon', 'À Munich', 'À Berlin'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Guten Morgen! Ich komme aus Frankreich.',
          repeatFr: 'Bonjour ! Je viens de France.',
          promptDe: 'Woher kommst du und wo wohnst du?',
          promptFr: 'Réponds à voix haute : ton pays d’origine et ta ville.',
          modelDe: 'Ich komme aus Frankreich und ich wohne in …',
        },
      },
      {
        id: 's1-l3',
        week: 1,
        number: 3,
        globalNumber: 3,
        title: 'Commander au café',
        durationMin: 10,
        canDo: 'commander une boisson, un petit pain et dire merci',
        grammarPreview: 'einen Kaffee ou ein Wasser ?',
        speakingPreview: 'passer ta commande au café à voix haute',
        conceptId: 'gram-a1-articles',
        grammarRule: {
          title: 'Pourquoi « ein Kaffee » devient « einen Kaffee » ?',
          sentences: [
            'Quand un mot masculin (der ▲) est ce que tu bois ou prends, « ein » devient « einen ».',
            'Le féminin (eine) et le neutre (ein) ne changent jamais.',
            'Exemples : Ich trinke einen Kaffee (der), mais Ich möchte ein Wasser (das).',
          ],
          examples: [
            { de: 'Ich bekomme einen Kaffee und ein Brötchen, bitte.', fr: 'Je prends un café et un petit pain, s’il vous plaît.' },
            { de: 'Der Tee ist heiß.', fr: 'Le thé est chaud.' },
          ],
        },
        soundPractice: {
          wordDe: 'Brötchen',
          wordFr: 'petit pain',
          tipFr: 'Arrondis les lèvres pour « ö », comme dans « feu ».',
          listeningPair: { targetDe: 'schön', distractorDe: 'schon', targetFr: 'beau', distractorFr: 'déjà' },
        },
        buildTasks: [
          {
            id: 's1l3-b1',
            kind: 'reorder',
            promptFr: 'Remets la commande dans l’ordre :',
            tokens: ['Ich', 'trinke', 'einen', 'Kaffee'],
            accepted: ['Ich trinke einen Kaffee'],
            hintFr: 'Sujet + verbe + einen + nom.',
            explanationFr: '« der Kaffee » devient « einen Kaffee » après « trinken ».',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's1l3-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « ein » ou « einen » (der Kaffee) :',
            sentenceWithBlank: 'Ich bekomme ___ Kaffee, bitte.',
            translationFr: 'Je vais prendre un café, s’il vous plaît.',
            accepted: ['einen'],
            hintFr: '« Kaffee » est masculin (der) et c’est ce que tu commandes.',
            explanationFr: 'Au complément, le masculin prend toujours -en : einen Kaffee.',
            errorCategory: 'cas',
          },
          {
            id: 's1l3-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Je bois de l’eau. » (ou « un café »)',
            accepted: ['Ich trinke Wasser', 'Ich trinke ein Wasser', 'Ich trinke einen Kaffee'],
            hintFr: 'Ich trinke + Wasser (avec majuscule).',
            explanationFr: 'Tous les noms allemands prennent une majuscule : Wasser, Kaffee.',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Au café du coin',
          lines: [
            { speaker: 'Serveur', de: 'Guten Tag! Was möchten Sie?', fr: 'Bonjour ! Que désirez-vous ?' },
            { speaker: 'Clara', de: 'Ich bekomme einen Kaffee mit Milch und ein Brötchen, bitte.', fr: 'Je prends un café au lait et un petit pain, s’il vous plaît.' },
            { speaker: 'Serveur', de: 'Gern! Sonst noch etwas?', fr: 'Avec plaisir ! Autre chose ?' },
            { speaker: 'Clara', de: 'Nein, danke!', fr: 'Non, merci !' },
          ],
          questionFr: 'Que commande Clara avec son café ?',
          options: ['Un thé', 'Un petit pain', 'De l’eau'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Ich bekomme einen Kaffee und ein Brötchen, bitte.',
          repeatFr: 'Je prends un café et un petit pain, s’il vous plaît.',
          promptDe: 'Guten Tag! Was trinken Sie?',
          promptFr: 'Passe une commande complète au café à voix haute.',
          modelDe: 'Guten Tag! Ich bekomme einen Tee und ein Wasser, bitte.',
        },
      },
      {
        id: 's1-l4',
        week: 1,
        number: 4,
        globalNumber: 4,
        title: 'Compter de 0 à 12 et payer',
        durationMin: 10,
        canDo: 'compter jusqu’à 12, commander plusieurs boissons et demander l’addition',
        grammarPreview: 'Les nombres 0 à 12 et le pluriel simple',
        speakingPreview: 'commander pour deux personnes et demander l’addition',
        conceptId: 'gram-a1-articles',
        grammarRule: {
          title: 'Compter de 0 à 12',
          sentences: [
            '0 null, 1 eins, 2 zwei, 3 drei, 4 vier, 5 fünf, 6 sechs, 7 sieben, 8 acht, 9 neun, 10 zehn, 11 elf, 12 zwölf.',
            'Devant un nom, « eins » devient « ein/eine » (ein Saft), les autres nombres ne changent pas (zwei Kaffee).',
            'Au restaurant, il suffit de dire « Die Rechnung, bitte! » pour demander l’addition.',
          ],
          examples: [
            { de: 'Ich nehme zwei Säfte und drei Brötchen.', fr: 'Je prends deux jus et trois petits pains.' },
            { de: 'Die Rechnung, bitte!', fr: 'L’addition, s’il vous plaît !' },
          ],
        },
        soundPractice: {
          wordDe: 'zwölf',
          wordFr: 'douze (12)',
          tipFr: 'Prononce « z » comme « ts » : « tsvölf ».',
        },
        buildTasks: [
          {
            id: 's1l4-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « L’addition, s’il vous plaît ! »',
            tokens: ['Die', 'Rechnung', 'bitte'],
            accepted: ['Die Rechnung bitte', 'Die Rechnung, bitte'],
            hintFr: 'Article « Die » + nom + bitte.',
            explanationFr: 'Les noms en -ung (Rechnung) sont toujours féminins (die).',
            errorCategory: 'genre',
          },
          {
            id: 's1l4-b2',
            kind: 'cloze',
            promptFr: 'Écris le nombre 10 en allemand :',
            sentenceWithBlank: 'Ich lerne ___ Wörter pro Tag.',
            translationFr: 'J’apprends dix mots par jour.',
            accepted: ['zehn'],
            hintFr: '10 commence par z et a un h muet.',
            explanationFr: '10 s’écrit « zehn ».',
            errorCategory: 'vocabulaire',
          },
          {
            id: 's1l4-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Deux cafés, s’il vous plaît ! »',
            accepted: ['Zwei Kaffee, bitte', 'Zwei Kaffee bitte', 'Zwei Kaffees, bitte'],
            hintFr: 'Zwei + Kaffee + bitte.',
            explanationFr: 'Pour commander, on dit simplement « Zwei Kaffee, bitte! ».',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Payer au café',
          lines: [
            { speaker: 'Lukas', de: 'Entschuldigung, die Rechnung, bitte!', fr: 'Excusez-moi, l’addition, s’il vous plaît !' },
            { speaker: 'Serveur', de: 'Zwei Kaffee und ein Saft — das sind zehn Euro.', fr: 'Deux cafés et un jus — cela fait dix euros.' },
            { speaker: 'Lukas', de: 'Hier sind zwölf Euro. Stimmt so!', fr: 'Voici douze euros. Gardez la monnaie !' },
          ],
          questionFr: 'Combien coûte l’addition au total ?',
          options: ['5 euros', '10 euros', '12 euros'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Die Rechnung, bitte! Das sind zehn Euro.',
          repeatFr: 'L’addition, s’il vous plaît ! Cela fait dix euros.',
          promptDe: 'Zähl bitte von eins bis zwölf auf Deutsch!',
          promptFr: 'Compte à voix haute de 1 à 12 en allemand, puis demande l’addition.',
          modelDe: 'Eins, zwei, drei, vier, fünf, sechs, sieben, acht, neun, zehn, elf, zwölf. Die Rechnung, bitte!',
        },
      },
      {
        id: 's1-l5',
        week: 1,
        number: 5,
        globalNumber: 5,
        title: 'Ma ville, mes amis et Épisode 1',
        durationMin: 12,
        canDo: 'parler de ta ville, des langues que tu parles et comprendre l’épisode 1',
        grammarPreview: 'sprechen (du sprichst) et les mots composés (die Haustür)',
        speakingPreview: 'dire quelles langues tu parles et demander de parler lentement',
        conceptId: 'gram-a1-present',
        grammarRule: {
          title: 'Le verbe « sprechen » et les mots composés',
          sentences: [
            '« sprechen » (parler) change de voyelle avec du et er/sie : ich spreche, du sprichst, er/sie spricht.',
            'Dans un mot composé (Haus + Tür = Haustür), c’est toujours le dernier mot qui donne le genre : die Tür → die Haustür.',
            'Astuce de survie à l’oral : « Kannst du bitte langsam sprechen? » (Peux-tu parler lentement ?).',
          ],
          examples: [
            { de: 'Meine Freundin spricht gut Deutsch.', fr: 'Mon amie parle bien allemand.' },
            { de: 'Die Haustür ist offen.', fr: 'La porte d’entrée est ouverte.' },
          ],
        },
        soundPractice: {
          wordDe: 'sprechen',
          wordFr: 'parler',
          tipFr: '« sp » au début d’un mot se prononce « chp ».',
        },
        buildTasks: [
          {
            id: 's1l5-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « Peux-tu parler lentement s’il te plaît ? »',
            tokens: ['Kannst', 'du', 'bitte', 'langsam', 'sprechen'],
            accepted: ['Kannst du bitte langsam sprechen'],
            hintFr: 'Question oui/non : le verbe « Kannst » est en 1re position.',
            explanationFr: '« Kannst du bitte langsam sprechen? » est la phrase naturelle en allemand.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's1l5-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « sprechen » :',
            sentenceWithBlank: 'Er ___ Deutsch und Französisch.',
            translationFr: 'Il parle allemand et français.',
            accepted: ['spricht'],
            hintFr: 'Changement de voyelle e → i avec « er ».',
            explanationFr: '« sprechen » donne « du sprichst, er spricht ».',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's1l5-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « La ville est grande et belle. »',
            accepted: ['Die Stadt ist groß und schön'],
            hintFr: 'die Stadt + ist + groß und schön.',
            explanationFr: '« Die Stadt ist groß und schön. » (Stadt est féminin).',
            errorCategory: 'genre',
          },
        ],
        dialogue: {
          title: 'Épisode 1 : Arrivée à Fribourg',
          lines: [
            { speaker: 'Lukas', de: 'Guten Morgen! Bist du Clara? Willkommen in Freiburg!', fr: 'Bonjour ! Tu es Clara ? Bienvenue à Fribourg !' },
            { speaker: 'Clara', de: 'Guten Morgen! Ja, ich heiße Clara. Kannst du bitte langsam sprechen? Ich lerne erst seit einer Woche Deutsch.', fr: 'Bonjour ! Oui, je m’appelle Clara. Peux-tu parler lentement s’il te plaît ? J’apprends l’allemand depuis une semaine seulement.' },
            { speaker: 'Lukas', de: 'Kein Problem! Komm rein. Trinkst du einen Kaffee oder ein Wasser?', fr: 'Pas de problème ! Entre. Tu bois un café ou de l’eau ?' },
          ],
          questionFr: 'Que demande Clara à Lukas ?',
          options: ['De parler plus fort', 'De parler lentement', 'Un verre de lait'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Kannst du bitte langsam sprechen?',
          repeatFr: 'Peux-tu parler lentement s’il te plaît ?',
          promptDe: 'Welche Sprachen sprichst du?',
          promptFr: 'Dis à voix haute quelles langues tu parles et que tu apprends l’allemand.',
          modelDe: 'Ich spreche Französisch und ich lerne Deutsch.',
        },
      },
      {
        id: 's1-l6',
        week: 1,
        number: 6,
        globalNumber: 6,
        title: 'Révision de la semaine 1',
        durationMin: 10,
        isWeekReview: true,
        canDo: 'te présenter, commander au café et compter de 0 à 12 sans hésiter',
        grammarPreview: 'Bilan : sein/haben, der/die/das, einen Kaffee',
        speakingPreview: 'tenir 1 minute en parlant de toi',
        conceptId: 'gram-a1-articles',
        grammarRule: {
          title: 'Les 3 réflexes de ta semaine 1',
          sentences: [
            '1. Apprends toujours un nom avec son article et sa majuscule (der Kaffee, die Stadt, das Buch).',
            '2. Pour commander un nom masculin : « ein » devient « einen » (Ich bekomme einen Kaffee).',
            '3. Ne bloque jamais à l’oral : « Kannst du bitte langsam sprechen? » te garde dans la conversation.',
          ],
          examples: [
            { de: 'Hallo! Ich heiße Marc, ich komme aus Frankreich.', fr: 'Salut ! Je m’appelle Marc, je viens de France.' },
            { de: 'Ich bekomme einen Kaffee und zwei Brötchen, bitte.', fr: 'Je prends un café et deux petits pains, s’il vous plaît.' },
          ],
        },
        soundPractice: {
          wordDe: 'schön',
          wordFr: 'beau',
          tipFr: 'Lèvres rondes pour « ö », différent du « o » de « schon ».',
          listeningPair: { targetDe: 'schon', distractorDe: 'schön', targetFr: 'déjà', distractorFr: 'beau' },
        },
        buildTasks: [
          {
            id: 's1l6-b1',
            kind: 'reorder',
            promptFr: 'Remets la commande dans l’ordre :',
            tokens: ['Ich', 'bekomme', 'einen', 'Kaffee', 'bitte'],
            accepted: ['Ich bekomme einen Kaffee bitte', 'Ich bekomme einen Kaffee, bitte'],
            hintFr: 'Sujet + bekomme + einen Kaffee + bitte.',
            explanationFr: '« bekommen » = recevoir / prendre (jamais « devenir »).',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's1l6-b2',
            kind: 'cloze',
            promptFr: 'Complète avec le bon article (der Freund) :',
            sentenceWithBlank: 'Ich habe ___ Freund in Hamburg.',
            translationFr: 'J’ai un ami à Hambourg.',
            accepted: ['einen'],
            hintFr: '« Freund » est masculin et complément de « haben ».',
            explanationFr: 'Masculin complément → einen Freund.',
            errorCategory: 'cas',
          },
          {
            id: 's1l6-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Bonjour ! Je m’appelle… » (avec ton prénom ou Clara)',
            accepted: ['Hallo! Ich heiße Clara', 'Guten Tag! Ich heiße Clara', 'Ich heiße Clara'],
            hintFr: 'Utilise « Hallo! Ich heiße Clara. »',
            explanationFr: 'Tu sais désormais te présenter naturellement !',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Bilan au café à Fribourg',
          lines: [
            { speaker: 'Clara', de: 'Guten Morgen! Ich bekomme einen Kaffee und ein Brötchen, bitte.', fr: 'Bonjour ! Je prends un café et un petit pain, s’il vous plaît.' },
            { speaker: 'Lukas', de: 'Und ich nehme einen Tee. Das sind zusammen fünf Euro.', fr: 'Et moi je prends un thé. Cela fait cinq euros ensemble.' },
          ],
          questionFr: 'Que prend Lukas ?',
          options: ['Un café', 'Un thé', 'Un jus'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Hallo! Ich komme aus Frankreich und ich wohne in Lyon.',
          repeatFr: 'Salut ! Je viens de France et j’habite à Lyon.',
          promptDe: 'Stell dich bitte vor: Name, Land, Stadt, Sprachen und dein Lieblingsgetränk!',
          promptFr: 'Parle 30 secondes à 1 minute à voix haute pour te présenter et commander ta boisson préférée.',
          modelDe: 'Hallo! Ich heiße … Ich komme aus Frankreich und wohne in … Ich spreche Französisch und lerne Deutsch. Im Café trinke ich gern einen Kaffee.',
        },
      },
    ],
  },

  // ==================== SEMAINE 2 ====================
  {
    week: 2,
    title: 'Semaine 2 — Parler de soi et poser des questions',
    subtitle: 'wer, was, wo, woher, wie, wann · pays, langues, métiers, nombres jusqu’à 100',
    available: true,
    lessons: [
      {
        id: 's2-l1',
        week: 2,
        number: 1,
        globalNumber: 7,
        title: 'Poser des questions (wer, was, wo…)',
        durationMin: 10,
        canDo: 'poser toutes les questions de base : qui, quoi, où, d’où, comment, quand',
        grammarPreview: 'Le mot interrogatif en 1re position, le verbe en 2e',
        speakingPreview: 'poser 3 questions naturelles à quelqu’un',
        conceptId: 'gram-a1-v2',
        grammarRule: {
          title: 'Les questions avec un mot en W-',
          sentences: [
            'Le mot interrogatif (wer, was, wo, woher, wie, wann) se place en 1re position.',
            'Le verbe conjugué est juste derrière, en 2e position : « Wo wohnst du? ».',
            'Pour une question oui/non sans mot en W-, le verbe passe en tête : « Kommst du? ».',
          ],
          examples: [
            { de: 'Woher kommen Sie?', fr: 'D’où venez-vous ?' },
            { de: 'Wann fängt der Kurs an?', fr: 'Quand commence le cours ?' },
          ],
        },
        soundPractice: {
          wordDe: 'woher',
          wordFr: 'd’où',
          tipFr: 'Le « w » allemand se prononce toujours « v ».',
        },
        buildTasks: [
          {
            id: 's2l1-b1',
            kind: 'reorder',
            promptFr: 'Remets la question dans l’ordre : « Où habites-tu ? »',
            tokens: ['Wo', 'wohnst', 'du'],
            accepted: ['Wo wohnst du'],
            hintFr: 'Mot interrogatif + verbe + sujet.',
            explanationFr: 'Le verbe conjugué « wohnst » reste en 2e position.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's2l1-b2',
            kind: 'cloze',
            promptFr: 'Choisis le bon mot interrogatif (D’où viens-tu ?) :',
            sentenceWithBlank: '___ kommst du?',
            translationFr: 'D’où viens-tu ?',
            accepted: ['Woher'],
            hintFr: '« Wo » = où, « Woher » = d’où.',
            explanationFr: '« Woher » sert pour l’origine.',
            errorCategory: 'vocabulaire',
          },
          {
            id: 's2l1-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Qui es-tu ? »',
            accepted: ['Wer bist du'],
            hintFr: 'Wer + bist + du.',
            explanationFr: '« Wer bist du? » (verbe en 2e position).',
            errorCategory: 'ordre_mots',
          },
        ],
        dialogue: {
          title: 'Faire connaissance',
          lines: [
            { speaker: 'Sophie', de: 'Hallo! Wer bist du und woher kommst du?', fr: 'Salut ! Qui es-tu et d’où viens-tu ?' },
            { speaker: 'Tom', de: 'Ich bin Tom und komme aus Berlin. Und was machst du heute?', fr: 'Je suis Tom et je viens de Berlin. Et que fais-tu aujourd’hui ?' },
          ],
          questionFr: 'D’où vient Tom ?',
          options: ['De Vienne', 'De Berlin', 'De Lyon'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Woher kommst du und wo wohnst du?',
          repeatFr: 'D’où viens-tu et où habites-tu ?',
          promptDe: 'Stell mir drei Fragen mit wo, woher und was!',
          promptFr: 'Pose 3 questions à voix haute avec « wo », « woher » et « was ».',
          modelDe: 'Woher kommst du? Wo wohnst du? Was machst du heute?',
        },
      },
      {
        id: 's2-l2',
        week: 2,
        number: 2,
        globalNumber: 8,
        title: 'Pays, langues et apprendre',
        durationMin: 10,
        canDo: 'parler des pays germanophones, lire et écrire en allemand',
        grammarPreview: 'Présent régulier (lernen, schreiben) et lesen (er liest)',
        speakingPreview: 'expliquer comment tu apprends l’allemand',
        conceptId: 'gram-a1-present',
        grammarRule: {
          title: 'Apprendre, lire et écrire au présent',
          sentences: [
            'La plupart des verbes sont réguliers : ich lerne, du lernst, er lernt, wir lernen.',
            '« lesen » (lire) change de voyelle avec du et er/sie : du liest, er liest.',
            'On dit « in Deutschland » (sans article), mais « in der Schweiz » (avec article).',
          ],
          examples: [
            { de: 'Wir lernen jeden Tag Deutsch.', fr: 'Nous apprenons l’allemand chaque jour.' },
            { de: 'Er liest ein Buch auf Deutsch.', fr: 'Il lit un livre en allemand.' },
          ],
        },
        soundPractice: {
          wordDe: 'Buch',
          wordFr: 'livre',
          tipFr: 'Après « u », le « ch » se prononce au fond de la gorge.',
        },
        buildTasks: [
          {
            id: 's2l2-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « Nous apprenons l’allemand chaque jour. »',
            tokens: ['Wir', 'lernen', 'jeden', 'Tag', 'Deutsch'],
            accepted: ['Wir lernen jeden Tag Deutsch', 'Jeden Tag lernen wir Deutsch'],
            hintFr: 'Place « lernen » en 2e position.',
            explanationFr: 'Les deux ordres avec « lernen » en 2e position sont corrects.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's2l2-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « lesen » :',
            sentenceWithBlank: 'Er ___ ein Buch.',
            translationFr: 'Il lit un livre.',
            accepted: ['liest'],
            hintFr: 'Changement e → ie avec er/sie.',
            explanationFr: '« lesen » donne « du liest, er liest ».',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's2l2-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Je ne comprends pas le mot. »',
            accepted: ['Ich verstehe das Wort nicht', 'Das Wort verstehe ich nicht'],
            hintFr: 'Ich verstehe + das Wort + nicht.',
            explanationFr: '« Wort » est neutre (das) et prend une majuscule.',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Apprendre chaque jour',
          lines: [
            { speaker: 'Lukas', de: 'Lernst du jeden Tag Deutsch?', fr: 'Tu apprends l’allemand chaque jour ?' },
            { speaker: 'Clara', de: 'Ja! Ich lese ein kleines Buch und schreibe drei Sätze.', fr: 'Oui ! Je lis un petit livre et j’écris trois phrases.' },
          ],
          questionFr: 'Que fait Clara chaque jour ?',
          options: ['Elle lit un petit livre et écrit', 'Elle voyage en Suisse', 'Elle dort'],
          correctIndex: 0,
        },
        speaking: {
          repeatDe: 'Ich lerne jeden Tag Deutsch und lese ein Buch.',
          repeatFr: 'J’apprends l’allemand chaque jour et je lis un livre.',
          promptDe: 'Wie lernst du Deutsch?',
          promptFr: 'Dis à voix haute ce que tu fais pour apprendre l’allemand.',
          modelDe: 'Ich lerne jeden Tag Deutsch. Ich lese, höre und spreche laut.',
        },
      },
      {
        id: 's2-l3',
        week: 2,
        number: 3,
        globalNumber: 9,
        title: 'Métiers et études',
        durationMin: 10,
        canDo: 'dire ton métier ou tes études et demander celui de quelqu’un',
        grammarPreview: 'Parler de son métier sans article (Ich bin Lehrer)',
        speakingPreview: 'dire ce que tu fais dans la vie',
        conceptId: 'gram-a1-present',
        grammarRule: {
          title: 'Dire son métier en allemand',
          sentences: [
            'Comme en français, on ne met pas d’article devant le métier : « Ich bin Arzt », « Ich arbeite als Lehrerin ».',
            'Le féminin des métiers se forme presque toujours avec -in : der Lehrer → die Lehrerin.',
            '« arbeiten » ajoute un -e- avec du et er/sie : du arbeitest, er arbeitet.',
          ],
          examples: [
            { de: 'Was sind Sie von Beruf?', fr: 'Quel est votre métier ?' },
            { de: 'Sie studiert in Wien.', fr: 'Elle étudie à Vienne.' },
          ],
        },
        soundPractice: {
          wordDe: 'arbeiten',
          wordFr: 'travailler',
          tipFr: '« ei » se prononce toujours « aï ».',
        },
        buildTasks: [
          {
            id: 's2l3-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « Quel est votre métier ? »',
            tokens: ['Was', 'sind', 'Sie', 'von', 'Beruf'],
            accepted: ['Was sind Sie von Beruf'],
            hintFr: 'Was + sind + Sie + von Beruf.',
            explanationFr: 'Formule très courante pour demander le métier.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's2l3-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « arbeiten » :',
            sentenceWithBlank: 'Sie ___ in Berlin.',
            translationFr: 'Elle travaille à Berlin.',
            accepted: ['arbeitet'],
            hintFr: 'Radical en -t → terminaison -et.',
            explanationFr: '« arbeiten » donne « er/sie arbeitet ».',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's2l3-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Mon professeur parle lentement. »',
            accepted: ['Mein Lehrer spricht langsam'],
            hintFr: 'Mein Lehrer + spricht + langsam.',
            explanationFr: '« sprechen » change en « spricht » à la 3e personne.',
            errorCategory: 'verbe',
          },
        ],
        dialogue: {
          title: 'Que fais-tu dans la vie ?',
          lines: [
            { speaker: 'Clara', de: 'Was machst du von Beruf, Lukas?', fr: 'Quel est ton métier, Lukas ?' },
            { speaker: 'Lukas', de: 'Ich bin Student in Freiburg. Und meine Schwester arbeitet als Ärztin.', fr: 'Je suis étudiant à Fribourg. Et ma sœur travaille comme médecin.' },
          ],
          questionFr: 'Que fait Lukas ?',
          options: ['Il est médecin', 'Il est étudiant', 'Il est professeur'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Ich arbeite in einer Firma und meine Arbeit macht Spaß.',
          repeatFr: 'Je travaille dans une entreprise et mon travail me plaît.',
          promptDe: 'Was machen Sie von Beruf?',
          promptFr: 'Dis à voix haute ton métier ou ce que tu étudies.',
          modelDe: 'Ich arbeite als … / Ich bin Student.',
        },
      },
      {
        id: 's2-l4',
        week: 2,
        number: 4,
        globalNumber: 10,
        title: 'Au bureau et coordonnées',
        durationMin: 10,
        canDo: 'donner ton adresse, ton e-mail et ton numéro de téléphone',
        grammarPreview: 'Le verbe en 2e position après un complément de temps',
        speakingPreview: 'épeler ou dicter ton numéro de téléphone',
        conceptId: 'gram-a1-v2',
        grammarRule: {
          title: 'Garder le verbe en 2e position (V2)',
          sentences: [
            'Dans une phrase simple, le verbe conjugué reste toujours en 2e position.',
            'Si tu commences par « Heute » (aujourd’hui), le sujet passe juste après : « Heute arbeite ich im Büro ».',
            'Ne dis jamais « *Heute ich arbeite* » !',
          ],
          examples: [
            { de: 'Heute arbeite ich im Büro.', fr: 'Aujourd’hui je travaille au bureau.' },
            { de: 'Wie ist deine Telefonnummer?', fr: 'Quel est ton numéro de téléphone ?' },
          ],
        },
        soundPractice: {
          wordDe: 'Büro',
          wordFr: 'bureau',
          tipFr: 'Prononce « ü » comme le « u » français de « lune ».',
        },
        buildTasks: [
          {
            id: 's2l4-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre (verbe en 2e position) :',
            tokens: ['Heute', 'arbeite', 'ich', 'im', 'Büro'],
            accepted: ['Heute arbeite ich im Büro', 'Ich arbeite heute im Büro', 'Im Büro arbeite ich heute'],
            hintFr: '« arbeite » doit être le 2e élément.',
            explanationFr: 'Le verbe conjugué reste collé en 2e position.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's2l4-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « suchen » (je cherche) :',
            sentenceWithBlank: 'Ich ___ eine Wohnung.',
            translationFr: 'Je cherche un appartement.',
            accepted: ['suche'],
            hintFr: 'Verbe régulier avec ich → -e.',
            explanationFr: '« ich suche » = je cherche.',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's2l4-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Quelle est ton adresse ? »',
            accepted: ['Wie ist deine Adresse'],
            hintFr: 'En allemand, on utilise « Wie » pour une adresse ou un numéro.',
            explanationFr: 'On dit « Wie ist deine Adresse? » (et non « Was »).',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Échanger ses coordonnées',
          lines: [
            { speaker: 'Kollege', de: 'Wie ist deine E-Mail-Adresse?', fr: 'Quelle est ton adresse e-mail ?' },
            { speaker: 'Clara', de: 'clara@beispiel.de. Und hier ist meine Telefonnummer.', fr: 'clara@beispiel.de. Et voici mon numéro de téléphone.' },
          ],
          questionFr: 'Que demande le collègue à Clara ?',
          options: ['Son âge', 'Son adresse e-mail', 'Son métier'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Heute arbeite ich im Büro.',
          repeatFr: 'Aujourd’hui je travaille au bureau.',
          promptDe: 'Wie ist deine Telefonnummer?',
          promptFr: 'Donne à voix haute un numéro de téléphone fictif chiffre par chiffre en allemand.',
          modelDe: 'Meine Telefonnummer ist null, eins, fünf, zwei, drei, acht.',
        },
      },
      {
        id: 's2-l5',
        week: 2,
        number: 5,
        globalNumber: 11,
        title: 'L’âge et les nombres jusqu’à 100',
        durationMin: 10,
        canDo: 'dire ton âge et comprendre les nombres jusqu’à 100',
        grammarPreview: 'Dire son âge avec « sein » (Ich bin 30 Jahre alt)',
        speakingPreview: 'dire ton âge et demander celui de quelqu’un',
        conceptId: 'gram-a1-present',
        grammarRule: {
          title: 'Dire son âge et compter jusqu’à 100',
          sentences: [
            'En allemand on « est » vieux (verbe sein), on n’« a » pas un âge : « Ich bin dreißig Jahre alt ».',
            'De 21 à 99, on dit d’abord les unités puis « und » puis les dizaines : 21 = einundzwanzig.',
            'Dizaines : 20 zwanzig, 30 dreißig, 40 vierzig, 50 fünfzig, 100 hundert.',
          ],
          examples: [
            { de: 'Wie alt bist du? — Ich bin dreißig Jahre alt.', fr: 'Quel âge as-tu ? — J’ai trente ans.' },
            { de: 'Der Kurs dauert zwanzig Minuten.', fr: 'Le cours dure vingt minutes.' },
          ],
        },
        soundPractice: {
          wordDe: 'dreißig',
          wordFr: 'trente (30)',
          tipFr: '« -ig » à la fin se prononce comme un petit « ich » doux.',
        },
        buildTasks: [
          {
            id: 's2l5-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « J’ai trente ans. »',
            tokens: ['Ich', 'bin', 'dreißig', 'Jahre', 'alt'],
            accepted: ['Ich bin dreißig Jahre alt'],
            hintFr: 'Ich + bin + nombre + Jahre + alt.',
            explanationFr: 'En allemand on utilise « sein » (bin) pour l’âge.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's2l5-b2',
            kind: 'cloze',
            promptFr: 'Complète avec le verbe « sein » (pas haben !) :',
            sentenceWithBlank: 'Wie alt ___ du?',
            translationFr: 'Quel âge as-tu ?',
            accepted: ['bist'],
            hintFr: '2e personne de « sein ».',
            explanationFr: '« Wie alt bist du? » = quel âge as-tu ?',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's2l5-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Je connais cette ville. »',
            accepted: ['Ich kenne diese Stadt', 'Ich kenne die Stadt'],
            hintFr: 'Ich kenne + diese Stadt.',
            explanationFr: '« kennen » = connaître.',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Quel âge as-tu ?',
          lines: [
            { speaker: 'Lukas', de: 'Wie alt bist du, Clara?', fr: 'Quel âge as-tu, Clara ?' },
            { speaker: 'Clara', de: 'Ich bin dreißig Jahre alt. Und dein Bruder?', fr: 'J’ai trente ans. Et ton frère ?' },
            { speaker: 'Lukas', de: 'Er ist zwanzig.', fr: 'Il a vingt ans.' },
          ],
          questionFr: 'Quel âge a le frère de Lukas ?',
          options: ['20 ans', '30 ans', '50 ans'],
          correctIndex: 0,
        },
        speaking: {
          repeatDe: 'Ich bin dreißig Jahre alt.',
          repeatFr: 'J’ai trente ans.',
          promptDe: 'Wie alt bist du?',
          promptFr: 'Réponds à voix haute avec ton âge (ou un âge de ton choix) en utilisant « Ich bin … Jahre alt ».',
          modelDe: 'Ich bin … Jahre alt.',
        },
      },
      {
        id: 's2-l6',
        week: 2,
        number: 6,
        globalNumber: 12,
        title: 'Révision de la semaine 2',
        durationMin: 10,
        isWeekReview: true,
        canDo: 'parler de toi (âge, métier, ville) et poser toutes les questions courantes',
        grammarPreview: 'Bilan : questions en W-, verbe en 2e position, sein pour l’âge',
        speakingPreview: 'faire une mini-interview à voix haute',
        conceptId: 'gram-a1-v2',
        grammarRule: {
          title: 'Bilan Semaine 2',
          sentences: [
            '1. Questions : wer, was, wo, woher, wie, wann + verbe en 2e position.',
            '2. Phrase déclarative : le verbe reste toujours en 2e position (« Heute arbeite ich… »).',
            '3. Âge : on utilise « sein » (« Ich bin dreißig Jahre alt »), jamais « haben ».',
          ],
          examples: [
            { de: 'Woher kommst du und was bist du von Beruf?', fr: 'D’où viens-tu et quel est ton métier ?' },
            { de: 'Heute lerne ich zwanzig Minuten Deutsch.', fr: 'Aujourd’hui j’apprends l’allemand vingt minutes.' },
          ],
        },
        soundPractice: {
          wordDe: 'zwanzig',
          wordFr: 'vingt (20)',
          tipFr: '« z » = « ts », « w » = « v » : « tsvantsich ».',
        },
        buildTasks: [
          {
            id: 's2l6-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre (verbe en 2e position) :',
            tokens: ['Heute', 'lerne', 'ich', 'Deutsch'],
            accepted: ['Heute lerne ich Deutsch', 'Ich lerne heute Deutsch'],
            hintFr: '« lerne » doit être en 2e position.',
            explanationFr: 'Règle d’or : le verbe conjugué est toujours en 2e position.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's2l6-b2',
            kind: 'cloze',
            promptFr: 'Complète la question :',
            sentenceWithBlank: '___ ist deine Telefonnummer?',
            translationFr: 'Quel est ton numéro de téléphone ?',
            accepted: ['Wie'],
            hintFr: 'On demande « Comment est… » pour un numéro.',
            explanationFr: '« Wie ist deine Telefonnummer? ».',
            errorCategory: 'vocabulaire',
          },
          {
            id: 's2l6-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Où travailles-tu ? »',
            accepted: ['Wo arbeitest du'],
            hintFr: 'Wo + arbeitest + du.',
            explanationFr: 'Avec « arbeiten », on intercale un -e- : du arbeitest.',
            errorCategory: 'verbe',
          },
        ],
        dialogue: {
          title: 'Nouveau collègue',
          lines: [
            { speaker: 'Anna', de: 'Hallo! Woher kommst du und wie alt bist du?', fr: 'Salut ! D’où viens-tu et quel âge as-tu ?' },
            { speaker: 'Paul', de: 'Ich komme aus der Schweiz und bin dreißig Jahre alt. Ich arbeite hier im Büro.', fr: 'Je viens de Suisse et j’ai trente ans. Je travaille ici au bureau.' },
          ],
          questionFr: 'D’où vient Paul ?',
          options: ['De France', 'De Suisse', 'D’Allemagne'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Heute arbeite ich im Büro und am Abend lerne ich Deutsch.',
          repeatFr: 'Aujourd’hui je travaille au bureau et le soir j’apprends l’allemand.',
          promptDe: 'Erzähl kurz von dir: Beruf, Alter, Stadt und Sprachen!',
          promptFr: 'Présente-toi en 4 phrases à voix haute (métier, âge, ville, langues).',
          modelDe: 'Ich bin … Jahre alt. Ich wohne in … Ich arbeite als … und ich lerne jeden Tag Deutsch.',
        },
      },
    ],
  },

  // ==================== SEMAINE 3 ====================
  {
    week: 3,
    title: 'Semaine 3 — Famille, courses et quotidien',
    subtitle: 'famille, aliments, objets, prix · den/einen/keinen, nicht et kein',
    available: true,
    lessons: [
      {
        id: 's3-l1',
        week: 3,
        number: 1,
        globalNumber: 13,
        title: 'Présenter sa famille',
        durationMin: 10,
        canDo: 'parler des membres de ta famille et dire « mon / ma »',
        grammarPreview: 'mein / meine / meinen (possessifs) et complément masculin',
        speakingPreview: 'présenter ta famille en 3 phrases',
        conceptId: 'gram-a1-articles',
        grammarRule: {
          title: 'Dire « mon / ma » : mein, meine, meinen',
          sentences: [
            'Devant un nom masculin ou neutre sujet : « mein » (mein Vater, mein Kind).',
            'Devant un nom féminin ou pluriel : « meine » (meine Mutter, meine Schwester).',
            'Si le nom masculin est complément : « meinen » (Ich besuche meinen Bruder).',
          ],
          examples: [
            { de: 'Mein Vater trinkt Tee und meine Mutter kocht.', fr: 'Mon père boit du thé et ma mère cuisine.' },
            { de: 'Ich habe einen Bruder und eine Schwester.', fr: 'J’ai un frère et une sœur.' },
          ],
        },
        soundPractice: {
          wordDe: 'Mutter',
          wordFr: 'mère',
          tipFr: 'Deux consonnes identiques (tt) rendent la voyelle devant plus courte.',
        },
        buildTasks: [
          {
            id: 's3l1-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « J’ai un frère. »',
            tokens: ['Ich', 'habe', 'einen', 'Bruder'],
            accepted: ['Ich habe einen Bruder'],
            hintFr: '« der Bruder » est masculin → einen Bruder.',
            explanationFr: 'Après « haben », le masculin prend toujours -en.',
            errorCategory: 'cas',
          },
          {
            id: 's3l1-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « mein » ou « meine » (die Schwester) :',
            sentenceWithBlank: '___ Schwester lernt auch Deutsch.',
            translationFr: 'Ma sœur apprend aussi l’allemand.',
            accepted: ['Meine'],
            hintFr: '« Schwester » est féminin (die).',
            explanationFr: 'Au féminin, on ajoute -e : meine Schwester.',
            errorCategory: 'genre',
          },
          {
            id: 's3l1-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Ma famille habite en France. »',
            accepted: ['Meine Familie wohnt in Frankreich'],
            hintFr: 'die Familie → Meine Familie + wohnt.',
            explanationFr: '« Familie » est féminin singulier : Meine Familie wohnt.',
            errorCategory: 'genre',
          },
        ],
        dialogue: {
          title: 'Parler de sa famille',
          lines: [
            { speaker: 'Lukas', de: 'Hast du Geschwister, Clara?', fr: 'As-tu des frères et sœurs, Clara ?' },
            { speaker: 'Clara', de: 'Ja, ich habe einen Bruder und eine Schwester. Meine Familie wohnt in Frankreich.', fr: 'Oui, j’ai un frère et une sœur. Ma famille habite en France.' },
          ],
          questionFr: 'Qui Clara a-t-elle dans sa famille ?',
          options: ['Deux frères', 'Un frère et une sœur', 'Une fille'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Ich habe einen Bruder und eine Schwester.',
          repeatFr: 'J’ai un frère et une sœur.',
          promptDe: 'Erzähl kurz von deiner Familie!',
          promptFr: 'Présente 2 ou 3 membres de ta famille à voix haute.',
          modelDe: 'Meine Familie wohnt in Frankreich. Meine Mutter heißt … und mein Vater heißt …',
        },
      },
      {
        id: 's3-l2',
        week: 3,
        number: 2,
        globalNumber: 14,
        title: 'Dire non : kein et nicht',
        durationMin: 10,
        canDo: 'dire ce que tu n’as pas ou ce que tu ne fais pas',
        grammarPreview: 'kein / keine / keinen vs nicht',
        speakingPreview: 'répondre négativement sans hésiter',
        conceptId: 'gram-a1-negation',
        grammarRule: {
          title: 'Choisir entre « kein » et « nicht »',
          sentences: [
            'Devant un nom sans « le/la » (à la place de ein/eine), utilise « kein / keine / keinen ».',
            'Exemples : « Wir haben kein Auto », « Ich habe keinen Bruder ».',
            'Dans tous les autres cas (verbe, adjectif, ou devant der/die/das), utilise « nicht ».',
          ],
          examples: [
            { de: 'Wir haben kein Auto.', fr: 'Nous n’avons pas de voiture.' },
            { de: 'Ich brauche keinen Stuhl.', fr: 'Je n’ai pas besoin de chaise.' },
          ],
        },
        soundPractice: {
          wordDe: 'nicht',
          wordFr: 'ne… pas',
          tipFr: '« ch » après « i » est doux, comme un chat qui souffle.',
        },
        buildTasks: [
          {
            id: 's3l2-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « Nous n’avons pas de voiture. »',
            tokens: ['Wir', 'haben', 'kein', 'Auto'],
            accepted: ['Wir haben kein Auto'],
            hintFr: 'Devant « das Auto », on utilise « kein ».',
            explanationFr: '« Auto » est neutre (das) → kein Auto.',
            errorCategory: 'cas',
          },
          {
            id: 's3l2-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « kein », « keine » ou « keinen » (der Stuhl) :',
            sentenceWithBlank: 'Ich brauche ___ Stuhl.',
            translationFr: 'Je n’ai pas besoin de chaise.',
            accepted: ['keinen'],
            hintFr: '« Stuhl » est masculin (der) et complément.',
            explanationFr: 'Masculin complément → keinen Stuhl.',
            errorCategory: 'cas',
          },
          {
            id: 's3l2-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « La lampe n’est pas neuve. »',
            accepted: ['Die Lampe ist nicht neu'],
            hintFr: 'Devant un adjectif (neu), utilise « nicht ».',
            explanationFr: 'On utilise « nicht » devant un adjectif : nicht neu.',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Dans l’appartement',
          lines: [
            { speaker: 'Lukas', de: 'Habt ihr ein Auto?', fr: 'Avez-vous une voiture ?' },
            { speaker: 'Clara', de: 'Nein, wir haben kein Auto. Aber der Tisch und die Lampe hier sind neu!', fr: 'Non, nous n’avons pas de voiture. Mais la table et la lampe ici sont neuves !' },
          ],
          questionFr: 'Ont-ils une voiture ?',
          options: ['Oui, une neuve', 'Non, ils n’ont pas de voiture', 'Le dialogue ne le dit pas'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Wir haben kein Auto, aber die Stadt ist klein.',
          repeatFr: 'Nous n’avons pas de voiture, mais la ville est petite.',
          promptDe: 'Hast du ein Auto? Hast du heute Zeit?',
          promptFr: 'Réponds négativement à voix haute en utilisant « kein / keine ».',
          modelDe: 'Nein, ich habe kein Auto und heute habe ich keine Zeit.',
        },
      },
      {
        id: 's3-l3',
        week: 3,
        number: 3,
        globalNumber: 15,
        title: 'Faire les courses au supermarché',
        durationMin: 10,
        canDo: 'acheter des fruits, légumes, fromage et dire ce que tu manges',
        grammarPreview: 'essen (du isst, er isst) et le complément masculin (einen Apfel)',
        speakingPreview: 'dire ta liste de courses à voix haute',
        conceptId: 'gram-a1-articles',
        grammarRule: {
          title: 'Acheter et manger (kaufen, essen)',
          sentences: [
            '« kaufen » (acheter) est régulier : ich kaufe, du kaufst, er kauft.',
            '« essen » (manger) change de voyelle avec du et er/sie : ich esse, du isst, er isst.',
            'Avec un aliment masculin (der Apfel, der Käse), on utilise « den / einen » après kaufen/essen.',
          ],
          examples: [
            { de: 'Ich kaufe einen Apfel und Käse.', fr: 'J’achète une pomme et du fromage.' },
            { de: 'Er isst gern Obst und Gemüse.', fr: 'Il aime manger des fruits et des légumes.' },
          ],
        },
        soundPractice: {
          wordDe: 'Gemüse',
          wordFr: 'légumes',
          tipFr: 'Prononce « ü » comme le « u » français et « s » comme « z ».',
        },
        buildTasks: [
          {
            id: 's3l3-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « J’achète une pomme. »',
            tokens: ['Ich', 'kaufe', 'einen', 'Apfel'],
            accepted: ['Ich kaufe einen Apfel'],
            hintFr: '« der Apfel » est masculin → einen Apfel.',
            explanationFr: 'Complément masculin = einen Apfel.',
            errorCategory: 'cas',
          },
          {
            id: 's3l3-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « essen » :',
            sentenceWithBlank: 'Er ___ ein Ei zum Frühstück.',
            translationFr: 'Il mange un œuf au petit-déjeuner.',
            accepted: ['isst'],
            hintFr: 'Changement e → i avec er/sie.',
            explanationFr: '« essen » donne « du isst, er isst ».',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's3l3-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « J’achète du pain et du fromage. »',
            accepted: ['Ich kaufe Brot und Käse', 'Ich kaufe Käse und Brot'],
            hintFr: 'Ich kaufe + Brot und Käse.',
            explanationFr: 'Sans quantité précise, pas besoin d’article partitif en allemand !',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Au supermarché',
          lines: [
            { speaker: 'Clara', de: 'Ich gehe in den Supermarkt. Brauchst du etwas?', fr: 'Je vais au supermarché. Tu as besoin de quelque chose ?' },
            { speaker: 'Lukas', de: 'Ja, bitte! Kaufst du Käse, Obst und einen Apfel?', fr: 'Oui, s’il te plaît ! Tu achètes du fromage, des fruits et une pomme ?' },
          ],
          questionFr: 'Que demande Lukas à Clara d’acheter ?',
          options: ['Du café et du thé', 'Du fromage, des fruits et une pomme', 'Du pain seulement'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Ich gehe in den Supermarkt und kaufe Obst und Gemüse.',
          repeatFr: 'Je vais au supermarché et j’achète des fruits et des légumes.',
          promptDe: 'Was kaufst du heute im Supermarkt?',
          promptFr: 'Cite à voix haute 4 aliments que tu achètes aujourd’hui.',
          modelDe: 'Heute kaufe ich Brot, Käse, einen Apfel und Gemüse.',
        },
      },
      {
        id: 's3-l4',
        week: 3,
        number: 4,
        globalNumber: 16,
        title: 'Cuisiner et demander le prix',
        durationMin: 10,
        canDo: 'demander combien coûte un produit et parler de tes repas',
        grammarPreview: 'Was kostet…? (singulier) vs Was kosten…? (pluriel)',
        speakingPreview: 'demander un prix au marché à voix haute',
        conceptId: 'gram-a1-present',
        grammarRule: {
          title: 'Demander et dire un prix',
          sentences: [
            'Pour un seul objet : « Was kostet der Salat? » → « Er kostet vier Euro ».',
            'Pour plusieurs objets : « Was kosten die Äpfel? » → « Sie kosten drei Euro ».',
            '« Euro » reste invariable après un nombre : vier Euro (pas *Euros*).',
          ],
          examples: [
            { de: 'Was kostet der Kuchen?', fr: 'Combien coûte le gâteau ?' },
            { de: 'Heute koche ich eine Suppe.', fr: 'Aujourd’hui je cuisine une soupe.' },
          ],
        },
        soundPractice: {
          wordDe: 'Euro',
          wordFr: 'euro',
          tipFr: '« eu » se prononce toujours « oï » : « oï-ro ».',
        },
        buildTasks: [
          {
            id: 's3l4-b1',
            kind: 'reorder',
            promptFr: 'Remets la question dans l’ordre : « Combien coûte le gâteau ? »',
            tokens: ['Was', 'kostet', 'der', 'Kuchen'],
            accepted: ['Was kostet der Kuchen'],
            hintFr: 'Was + kostet + der Kuchen.',
            explanationFr: '« der Kuchen » est sujet de « kostet » → il reste « der ».',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's3l4-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « kosten » :',
            sentenceWithBlank: 'Das ___ vier Euro.',
            translationFr: 'Ça coûte quatre euros.',
            accepted: ['kostet'],
            hintFr: 'Sujet singulier « Das » → terminaison -et.',
            explanationFr: '« Das kostet vier Euro. »',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's3l4-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Aujourd’hui je cuisine une soupe. »',
            accepted: ['Heute koche ich eine Suppe', 'Ich koche heute eine Suppe'],
            hintFr: '« die Suppe » est féminin → eine Suppe.',
            explanationFr: 'Verbe « koche » en 2e position : « Heute koche ich eine Suppe. »',
            errorCategory: 'ordre_mots',
          },
        ],
        dialogue: {
          title: 'À la boulangerie',
          lines: [
            { speaker: 'Clara', de: 'Entschuldigung, was kostet der Kuchen?', fr: 'Excusez-moi, combien coûte le gâteau ?' },
            { speaker: 'Vendeuse', de: 'Der Kuchen kostet drei Euro. Möchten Sie auch einen Salat?', fr: 'Le gâteau coûte trois euros. Voulez-vous aussi une salade ?' },
          ],
          questionFr: 'Combien coûte le gâteau ?',
          options: ['3 euros', '4 euros', '10 euros'],
          correctIndex: 0,
        },
        speaking: {
          repeatDe: 'Entschuldigung, was kostet der Salat?',
          repeatFr: 'Excusez-moi, combien coûte la salade ?',
          promptDe: 'Was kochst du gern?',
          promptFr: 'Dis à voix haute ce que tu aimes cuisiner ou manger.',
          modelDe: 'Ich koche gern Suppe und ich esse gern Salat.',
        },
      },
      {
        id: 's3-l5',
        week: 3,
        number: 5,
        globalNumber: 17,
        title: 'Objets du quotidien et adjectifs',
        durationMin: 10,
        canDo: 'décrire des objets (grand, petit, neuf, cher) et dire ce que tu cherches',
        grammarPreview: 'Adjectif après « sein » (invariable !) et « den Schlüssel »',
        speakingPreview: 'décrire 3 objets autour de toi',
        conceptId: 'gram-a1-articles',
        grammarRule: {
          title: 'Les adjectifs après « sein » ne changent pas !',
          sentences: [
            'Bonne nouvelle : placé après « sein » (ist/sind), l’adjectif ne prend aucune terminaison.',
            'Exemples : « Der Tisch ist groß », « Die Tasche ist groß », « Das Haus ist groß ».',
            'Avec « finden » ou « brauchen », le nom masculin prend « den » : « Ich finde den Schlüssel nicht ».',
          ],
          examples: [
            { de: 'Ich finde den Schlüssel nicht.', fr: 'Je ne trouve pas la clé.' },
            { de: 'Die Lampe ist nicht teuer.', fr: 'La lampe n’est pas chère.' },
          ],
        },
        soundPractice: {
          wordDe: 'Schlüssel',
          wordFr: 'clé',
          tipFr: '« sch » se prononce « ch » comme dans « chat ».',
        },
        buildTasks: [
          {
            id: 's3l5-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « Je ne trouve pas la clé. »',
            tokens: ['Ich', 'finde', 'den', 'Schlüssel', 'nicht'],
            accepted: ['Ich finde den Schlüssel nicht', 'Den Schlüssel finde ich nicht'],
            hintFr: '« der Schlüssel » devient « den Schlüssel ».',
            explanationFr: '« der » devient « den » au complément, et « nicht » va à la fin.',
            errorCategory: 'cas',
          },
          {
            id: 's3l5-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « der » ou « den » (der Schlüssel) :',
            sentenceWithBlank: 'Ich suche ___ Schlüssel.',
            translationFr: 'Je cherche la clé.',
            accepted: ['den'],
            hintFr: 'La clé est ce que je cherche (complément masculin).',
            explanationFr: 'Complément masculin → den Schlüssel.',
            errorCategory: 'cas',
          },
          {
            id: 's3l5-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Le café est petit, mais beau. »',
            accepted: ['Das Café ist klein, aber schön', 'Das Café ist klein aber schön'],
            hintFr: 'Das Café ist klein, aber schön.',
            explanationFr: 'Les adjectifs après « ist » restent invariables.',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Où est ma clé ?',
          lines: [
            { speaker: 'Lukas', de: 'Oh nein! Ich finde den Schlüssel nicht!', fr: 'Oh non ! Je ne trouve pas la clé !' },
            { speaker: 'Clara', de: 'Ist er in deiner Tasche? Neben deinem Handy?', fr: 'Est-elle dans ton sac ? À côté de ton téléphone ?' },
            { speaker: 'Lukas', de: 'Ja, hier ist er! Danke!', fr: 'Oui, la voici ! Merci !' },
          ],
          questionFr: 'Où se trouvait la clé de Lukas ?',
          options: ['Sur la table', 'Dans son sac', 'Dans la voiture'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Mein Handy ist neu und meine Tasche ist groß.',
          repeatFr: 'Mon téléphone est neuf et mon sac est grand.',
          promptDe: 'Beschreib drei Dinge in deinem Zimmer!',
          promptFr: 'Décris 3 objets autour de toi (grand, petit, neuf, cher) à voix haute.',
          modelDe: 'Der Tisch ist groß. Die Lampe ist klein und nicht teuer. Mein Handy ist neu.',
        },
      },
      {
        id: 's3-l6',
        week: 3,
        number: 6,
        globalNumber: 18,
        title: 'Révision de la semaine 3',
        durationMin: 10,
        isWeekReview: true,
        canDo: 'parler de ta famille, faire les courses et utiliser den/einen/keinen et nicht',
        grammarPreview: 'Bilan : complément masculin (den/einen/keinen) et négation',
        speakingPreview: 'raconter tes courses et ta famille à voix haute',
        conceptId: 'gram-a1-negation',
        grammarRule: {
          title: 'Bilan Semaine 3',
          sentences: [
            '1. Complément masculin : der → den, ein → einen, kein → keinen.',
            '2. Négation : « kein » devant un nom sans « le/la », sinon « nicht ».',
            '3. Les adjectifs après « sein » (ist/sind) ne changent jamais.',
          ],
          examples: [
            { de: 'Ich kaufe einen Apfel, aber keinen Kuchen.', fr: 'J’achète une pomme, mais pas de gâteau.' },
            { de: 'Ich finde den Schlüssel nicht.', fr: 'Je ne trouve pas la clé.' },
          ],
        },
        soundPractice: {
          wordDe: 'Kuchen',
          wordFr: 'gâteau',
          tipFr: '« ch » grave après « u » (contrairement à « nicht »).',
        },
        buildTasks: [
          {
            id: 's3l6-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre :',
            tokens: ['Ich', 'brauche', 'keinen', 'Schlüssel'],
            accepted: ['Ich brauche keinen Schlüssel'],
            hintFr: 'Sujet + brauche + keinen Schlüssel.',
            explanationFr: '« der Schlüssel » → « keinen Schlüssel ».',
            errorCategory: 'cas',
          },
          {
            id: 's3l6-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « kein » ou « nicht » :',
            sentenceWithBlank: 'Die Suppe ist ___ teuer.',
            translationFr: 'La soupe n’est pas chère.',
            accepted: ['nicht'],
            hintFr: 'Devant un adjectif (teuer), on utilise « nicht ».',
            explanationFr: '« nicht teuer » = pas cher.',
            errorCategory: 'vocabulaire',
          },
          {
            id: 's3l6-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « J’ai un frère et une sœur. »',
            accepted: ['Ich habe einen Bruder und eine Schwester'],
            hintFr: 'einen Bruder (M) + eine Schwester (F).',
            explanationFr: 'Seul le masculin prend -en : einen Bruder, eine Schwester.',
            errorCategory: 'cas',
          },
        ],
        dialogue: {
          title: 'Dîner en famille',
          lines: [
            { speaker: 'Mutter', de: 'Heute koche ich eine Suppe und mache einen Salat.', fr: 'Aujourd’hui je cuisine une soupe et je fais une salade.' },
            { speaker: 'Vater', de: 'Super! Und ich kaufe frisches Brot und Käse.', fr: 'Super ! Et moi j’achète du pain frais et du fromage.' },
          ],
          questionFr: 'Que va acheter le père ?',
          options: ['Du pain et du fromage', 'Des œufs', 'Une soupe'],
          correctIndex: 0,
        },
        speaking: {
          repeatDe: 'Ich kaufe einen Apfel, aber keinen Kuchen.',
          repeatFr: 'J’achète une pomme, mais pas de gâteau.',
          promptDe: 'Was isst du gern und was isst du nicht gern?',
          promptFr: 'Dis à voix haute 2 aliments que tu aimes et 1 que tu n’achètes pas.',
          modelDe: 'Ich esse gern Käse und Salat. Ich kaufe keinen Kuchen.',
        },
      },
    ],
  },

  // ==================== SEMAINE 4 ====================
  {
    week: 4,
    title: 'Semaine 4 — Organiser sa journée',
    subtitle: 'heure, jours, activités, lieux · verbes séparables, möchte et können',
    available: true,
    lessons: [
      {
        id: 's4-l1',
        week: 4,
        number: 1,
        globalNumber: 19,
        title: 'Dire l’heure et prendre rendez-vous',
        durationMin: 10,
        canDo: 'dire l’heure, fixer un rendez-vous et dire quand ça commence',
        grammarPreview: 'um + heure (um acht Uhr) et début des verbes séparables (anfangen)',
        speakingPreview: 'proposer une heure de rendez-vous à voix haute',
        conceptId: 'gram-a1-v2',
        grammarRule: {
          title: 'Dire l’heure avec « um » et « anfangen »',
          sentences: [
            'Pour dire « à telle heure », utilise toujours « um » : « um acht Uhr » (à 8 heures).',
            'Certains verbes se coupent en deux : « anfangen » → « Der Kurs fängt um neun Uhr an ».',
            'Le petit morceau détaché (« an », « auf ») part tout à la fin de la phrase !',
          ],
          examples: [
            { de: 'Es ist acht Uhr.', fr: 'Il est huit heures.' },
            { de: 'Der Kurs fängt um neun Uhr an.', fr: 'Le cours commence à neuf heures.' },
          ],
        },
        soundPractice: {
          wordDe: 'Uhr',
          wordFr: 'heure',
          tipFr: '« u » se prononce « ou », allongé par le « h » muet.',
        },
        buildTasks: [
          {
            id: 's4l1-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre (le préfixe « an » va à la fin) :',
            tokens: ['Der', 'Kurs', 'fängt', 'um', 'neun', 'an'],
            accepted: ['Der Kurs fängt um neun an', 'Um neun fängt der Kurs an'],
            hintFr: 'Le verbe « fängt » est en 2e position et « an » tout à la fin.',
            explanationFr: 'Dans un verbe séparable (anfangen), le préfixe « an » va à la fin.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's4l1-b2',
            kind: 'cloze',
            promptFr: 'Complète avec la bonne préposition pour l’heure :',
            sentenceWithBlank: 'Ich habe einen Termin ___ zehn Uhr.',
            translationFr: 'J’ai un rendez-vous à dix heures.',
            accepted: ['um'],
            hintFr: 'Pour une heure précise, on utilise un mot de 2 lettres.',
            explanationFr: 'Heure précise = toujours « um » (um zehn Uhr).',
            errorCategory: 'vocabulaire',
          },
          {
            id: 's4l1-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Nous faisons maintenant une pause. »',
            accepted: ['Wir machen jetzt eine Pause', 'Jetzt machen wir eine Pause'],
            hintFr: 'die Pause → eine Pause.',
            explanationFr: '« Wir machen jetzt eine Pause. »',
            errorCategory: 'ordre_mots',
          },
        ],
        dialogue: {
          title: 'Prendre rendez-vous',
          lines: [
            { speaker: 'Clara', de: 'Wann fängt der Kurs an?', fr: 'Quand commence le cours ?' },
            { speaker: 'Lukas', de: 'Um neun Uhr. Und um halb elf machen wir eine Pause.', fr: 'À neuf heures. Et à dix heures et demie nous faisons une pause.' },
          ],
          questionFr: 'À quelle heure commence le cours ?',
          options: ['À 8 h', 'À 9 h', 'À 10 h'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Ich habe einen Termin um zehn Uhr.',
          repeatFr: 'J’ai un rendez-vous à dix heures.',
          promptDe: 'Wann fängt deine Arbeit an und wann hörst du auf?',
          promptFr: 'Dis à quelle heure tu commences et termines ta journée.',
          modelDe: 'Meine Arbeit fängt um neun Uhr an und hört um fünf Uhr auf.',
        },
      },
      {
        id: 's4-l2',
        week: 4,
        number: 2,
        globalNumber: 20,
        title: 'Les jours de la semaine',
        durationMin: 10,
        canDo: 'parler de ton planning du lundi au dimanche',
        grammarPreview: 'Tous les jours sont masculins (der) + « am Montag »',
        speakingPreview: 'raconter ton programme de la semaine',
        conceptId: 'gram-a1-v2',
        grammarRule: {
          title: 'Les jours avec « am »',
          sentences: [
            'Bonne astuce : tous les jours de la semaine sont masculins (der Montag, der Dienstag…).',
            'Pour dire « lundi » ou « le week-end », ajoute « am » : « am Montag », « am Wochenende ».',
            'Si « Am Montag » ouvre la phrase, le verbe suit tout de suite : « Am Montag arbeite ich ».',
          ],
          examples: [
            { de: 'Am Mittwoch lerne ich Deutsch.', fr: 'Mercredi j’apprends l’allemand.' },
            { de: 'Am Wochenende habe ich frei.', fr: 'Le week-end je suis libre.' },
          ],
        },
        soundPractice: {
          wordDe: 'Dienstag',
          wordFr: 'mardi',
          tipFr: '« ie » se prononce toujours « i » long (jamais « i-é »).',
        },
        buildTasks: [
          {
            id: 's4l2-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre (verbe en 2e position) :',
            tokens: ['Am', 'Freitag', 'gehen', 'wir', 'ins', 'Kino'],
            accepted: ['Am Freitag gehen wir ins Kino', 'Wir gehen am Freitag ins Kino'],
            hintFr: '« Am Freitag » compte comme 1 seul bloc, donc « gehen » suit aussitôt.',
            explanationFr: '« Am Freitag gehen wir ins Kino. »',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's4l2-b2',
            kind: 'cloze',
            promptFr: 'Complète avec la bonne préposition pour un jour :',
            sentenceWithBlank: '___ Montag arbeite ich im Büro.',
            translationFr: 'Le lundi, je travaille au bureau.',
            accepted: ['Am'],
            hintFr: 'Jour de la semaine = « am ».',
            explanationFr: 'On utilise toujours « am » devant un jour : Am Montag.',
            errorCategory: 'vocabulaire',
          },
          {
            id: 's4l2-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Dimanche je dors longtemps. »',
            accepted: ['Am Sonntag schlafe ich lange', 'Am Sonntag schlafe ich lang', 'Ich schlafe am Sonntag lange', 'Ich schlafe am Sonntag lang'],
            hintFr: 'Am Sonntag + schlafe ich + lang(e).',
            explanationFr: 'Verbe « schlafe » en 2e position juste après « Am Sonntag ».',
            errorCategory: 'ordre_mots',
          },
        ],
        dialogue: {
          title: 'Planifier la semaine',
          lines: [
            { speaker: 'Lukas', de: 'Hast du am Donnerstag Zeit?', fr: 'As-tu le temps jeudi ?' },
            { speaker: 'Clara', de: 'Am Donnerstag arbeite ich lange, aber am Freitag gehe ich gern ins Kino!', fr: 'Jeudi je travaille tard, mais vendredi je vais volontiers au cinéma !' },
          ],
          questionFr: 'Quel jour Clara est-elle disponible pour le cinéma ?',
          options: ['Jeudi', 'Vendredi', 'Dimanche'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Am Montag arbeite ich und am Wochenende habe ich frei.',
          repeatFr: 'Lundi je travaille et le week-end je suis libre.',
          promptDe: 'Was machst du am Samstag und am Sonntag?',
          promptFr: 'Dis à voix haute ce que tu fais samedi et dimanche.',
          modelDe: 'Am Samstag kaufe ich ein und am Sonntag schlafe ich lange.',
        },
      },
      {
        id: 's4-l3',
        week: 4,
        number: 3,
        globalNumber: 21,
        title: 'Ma routine : verbes séparables',
        durationMin: 10,
        canDo: 'raconter ta journée du matin au soir avec des verbes séparables',
        grammarPreview: 'aufstehen, einkaufen, anrufen, fernsehen (préfixe à la fin !)',
        speakingPreview: 'raconter ta journée type à voix haute',
        conceptId: 'gram-a1-v2',
        grammarRule: {
          title: 'Les verbes séparables en action',
          sentences: [
            'Les préfixes « auf- », « ein- », « an- », « fern- » se détachent et partent tout à la fin.',
            'Exemples : « Ich stehe um sieben Uhr auf », « Ich rufe meine Mutter an ».',
            'Attention au changement de voyelle : « schlafen » → er schläft, « fernsehen » → er sieht fern.',
          ],
          examples: [
            { de: 'Ich stehe um sieben Uhr auf.', fr: 'Je me lève à sept heures.' },
            { de: 'Ich rufe meine Mutter an.', fr: 'J’appelle ma mère.' },
          ],
        },
        soundPractice: {
          wordDe: 'aufstehen',
          wordFr: 'se lever',
          tipFr: '« st » après le préfixe se prononce « cht » : « aouf-chté-en ».',
        },
        buildTasks: [
          {
            id: 's4l3-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « Je me lève à sept heures. »',
            tokens: ['Ich', 'stehe', 'um', 'sieben', 'Uhr', 'auf'],
            accepted: ['Ich stehe um sieben Uhr auf', 'Um sieben Uhr stehe ich auf'],
            hintFr: '« stehe » en 2e position, « auf » tout à la fin.',
            explanationFr: '« aufstehen » se sépare en « stehe … auf ».',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's4l3-b2',
            kind: 'cloze',
            promptFr: 'Complète avec le préfixe séparable de « anrufen » :',
            sentenceWithBlank: 'Ich rufe meine Mutter ___.',
            translationFr: 'J’appelle ma mère.',
            accepted: ['an'],
            hintFr: 'Regarde le début de l’infinitif « anrufen ».',
            explanationFr: '« Ich rufe meine Mutter an. »',
            errorCategory: 'verbe',
          },
          {
            id: 's4l3-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Il fait les courses samedi. »',
            accepted: ['Er kauft am Samstag ein', 'Am Samstag kauft er ein'],
            hintFr: 'einkaufen → kauft … ein.',
            explanationFr: 'Le préfixe « ein » part tout à la fin.',
            errorCategory: 'verbe',
          },
        ],
        dialogue: {
          title: 'Une journée bien remplie',
          lines: [
            { speaker: 'Anna', de: 'Wann stehst du morgens auf?', fr: 'À quelle heure te lèves-tu le matin ?' },
            { speaker: 'Marc', de: 'Ich stehe um sieben Uhr auf. Am Abend rufe ich meine Eltern an und lese ein Buch.', fr: 'Je me lève à sept heures. Le soir j’appelle mes parents et je lis un livre.' },
          ],
          questionFr: 'À quelle heure Marc se lève-t-il ?',
          options: ['À 6 h', 'À 7 h', 'À 8 h'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Ich stehe um sieben Uhr auf und kaufe am Samstag ein.',
          repeatFr: 'Je me lève à sept heures et je fais les courses samedi.',
          promptDe: 'Wie ist dein normaler Tag?',
          promptFr: 'Raconte ta journée en 3 phrases avec au moins 1 verbe séparable.',
          modelDe: 'Ich stehe um sieben Uhr auf. Danach arbeite ich. Am Abend rufe ich meine Freunde an.',
        },
      },
      {
        id: 's4-l4',
        week: 4,
        number: 4,
        globalNumber: 22,
        title: 'Se déplacer et les lieux',
        durationMin: 10,
        canDo: 'dire où tu vas, comment tu te déplaces et retrouver des amis',
        grammarPreview: 'Verbes à changement de voyelle : fahren (er fährt), laufen (er läuft), treffen (er trifft)',
        speakingPreview: 'donner un lieu de rendez-vous en ville',
        conceptId: 'gram-a1-present',
        grammarRule: {
          title: 'Les verbes qui changent de voyelle (du / er)',
          sentences: [
            'Avec « du » et « er/sie/es », certains verbes prennent un tréma ou changent de voyelle.',
            'a → ä : fahren → du fährst, er fährt · laufen → er läuft.',
            'e → i : treffen → er trifft · helfen → er hilft.',
          ],
          examples: [
            { de: 'Er fährt mit dem Zug nach Berlin.', fr: 'Il va à Berlin en train.' },
            { de: 'Sie trifft ihre Freunde am Bahnhof.', fr: 'Elle retrouve ses amis à la gare.' },
          ],
        },
        soundPractice: {
          wordDe: 'fährt',
          wordFr: 'il/elle va (en véhicule)',
          tipFr: '« ä » se prononce « è » long ici grâce au « h » muet.',
        },
        buildTasks: [
          {
            id: 's4l4-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre : « Ce soir nous allons au cinéma. »',
            tokens: ['Heute', 'Abend', 'gehen', 'wir', 'ins', 'Kino'],
            accepted: ['Heute Abend gehen wir ins Kino', 'Wir gehen heute Abend ins Kino'],
            hintFr: '« Heute Abend » est le 1er bloc, donc « gehen » vient tout de suite.',
            explanationFr: 'Verbe « gehen » en 2e position.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's4l4-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « fahren » (changement a → ä) :',
            sentenceWithBlank: 'Er ___ nach Berlin.',
            translationFr: 'Il va à Berlin (en véhicule).',
            accepted: ['fährt'],
            hintFr: 'N’oublie pas le tréma sur le ä !',
            explanationFr: '« fahren » donne « du fährst, er fährt ».',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's4l4-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « La gare est calme. » (ou « La rue est calme. »)',
            accepted: ['Der Bahnhof ist ruhig', 'Die Straße ist ruhig'],
            hintFr: 'der Bahnhof / die Straße + ist ruhig.',
            explanationFr: 'N’oublie pas la majuscule sur Bahnhof / Straße.',
            errorCategory: 'genre',
          },
        ],
        dialogue: {
          title: 'Rendez-vous à la gare',
          lines: [
            { speaker: 'Lukas', de: 'Wo treffen wir uns heute Abend?', fr: 'Où nous retrouvons-nous ce soir ?' },
            { speaker: 'Clara', de: 'Am Bahnhof um sieben Uhr! Danach gehen wir in den Park oder ins Kino.', fr: 'À la gare à sept heures ! Ensuite on va au parc ou au cinéma.' },
          ],
          questionFr: 'Où se retrouvent Lukas et Clara ?',
          options: ['Au supermarché', 'À la gare', 'Au bureau'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Wir treffen uns am Bahnhof und gehen ins Kino.',
          repeatFr: 'Nous nous retrouvons à la gare et nous allons au cinéma.',
          promptDe: 'Wo gehst du gern spazieren?',
          promptFr: 'Dis à voix haute où tu aimes aller (parc, cinéma, café, ville).',
          modelDe: 'Ich gehe gern im Park spazieren und am Freitag gehe ich ins Kino.',
        },
      },
      {
        id: 's4-l5',
        week: 4,
        number: 5,
        globalNumber: 23,
        title: 'Envies et possibilités : möchte, können',
        durationMin: 10,
        canDo: 'dire ce que tu voudrais faire, ce que tu sais faire et ce que tu dois faire',
        grammarPreview: 'Verbe de modalité en 2e position + infinitif à la fin !',
        speakingPreview: 'parler de tes loisirs et projets',
        conceptId: 'gram-a1-v2',
        grammarRule: {
          title: 'La structure avec « möchte » et « können »',
          sentences: [
            'Le verbe conjugué (ich möchte, ich kann, ich will, ich muss) se place en 2e position.',
            'Le deuxième verbe reste à l’infinitif tout à la fin de la phrase !',
            'Exemple : « Ich kann schon ein bisschen Deutsch sprechen » (et non *Ich kann sprechen Deutsch*).',
          ],
          examples: [
            { de: 'Ich möchte einen Tee trinken.', fr: 'Je voudrais boire un thé.' },
            { de: 'Ich kann schon Deutsch sprechen.', fr: 'Je sais déjà parler allemand.' },
          ],
        },
        soundPractice: {
          wordDe: 'möchte',
          wordFr: 'je voudrais',
          tipFr: '« ö » comme dans « feu », suivi d’un « ch » doux.',
        },
        buildTasks: [
          {
            id: 's4l5-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre (infinitif à la fin !) :',
            tokens: ['Ich', 'möchte', 'einen', 'Tee', 'trinken'],
            accepted: ['Ich möchte einen Tee trinken'],
            hintFr: '« möchte » en position 2, « trinken » tout à la fin.',
            explanationFr: 'Avec un verbe de modalité, l’infinitif part toujours à la fin.',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's4l5-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « können » (je peux / je sais) :',
            sentenceWithBlank: 'Ich ___ schon ein bisschen Deutsch sprechen.',
            translationFr: 'Je sais déjà parler un peu allemand.',
            accepted: ['kann'],
            hintFr: 'ich kann, du kannst, er kann.',
            explanationFr: '« können » est irrégulier au singulier : ich kann.',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's4l5-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « J’aime écouter de la musique. »',
            accepted: ['Ich höre gern Musik', 'Ich höre gerne Musik'],
            hintFr: 'Ich höre + gern + Musik.',
            explanationFr: 'En allemand, « aimer faire » se dit simplement avec « gern(e) » !',
            errorCategory: 'vocabulaire',
          },
        ],
        dialogue: {
          title: 'Projets du week-end',
          lines: [
            { speaker: 'Clara', de: 'Was willst du am Wochenende machen?', fr: 'Que veux-tu faire ce week-end ?' },
            { speaker: 'Lukas', de: 'Ich möchte Sport machen und am Abend Musik hören. Kannst du am Samstag kochen?', fr: 'Je voudrais faire du sport et écouter de la musique le soir. Tu peux cuisiner samedi ?' },
          ],
          questionFr: 'Que veut faire Lukas le week-end ?',
          options: ['Travailler au bureau', 'Faire du sport et écouter de la musique', 'Aller à Berlin'],
          correctIndex: 1,
        },
        speaking: {
          repeatDe: 'Ich kann schon ein bisschen Deutsch sprechen!',
          repeatFr: 'Je sais déjà parler un peu allemand !',
          promptDe: 'Was möchtest du am Wochenende machen?',
          promptFr: 'Dis à voix haute 2 choses que tu voudrais faire ce week-end avec « Ich möchte … ».',
          modelDe: 'Am Wochenende möchte ich Sport machen und meine Freunde treffen.',
        },
      },
      {
        id: 's4-l6',
        week: 4,
        number: 6,
        globalNumber: 24,
        title: 'Grand bilan des 4 premières semaines',
        durationMin: 12,
        isWeekReview: true,
        canDo: 'tenir une vraie petite conversation A1 : te présenter, commander, organiser ta semaine',
        grammarPreview: 'Bilan complet : verbe V2, séparables, möchte/können, den/einen/keinen',
        speakingPreview: 'parler 1 à 2 minutes sans traduire dans ta tête',
        conceptId: 'gram-a1-v2',
        grammarRule: {
          title: 'Bravo ! Tes 4 grands réflexes A1',
          sentences: [
            '1. Verbe conjugué toujours en 2e position (« Am Samstag kaufe ich ein »).',
            '2. Infinitif ou préfixe séparable tout à la fin (« Ich möchte Deutsch sprechen », « Ich stehe um 7 Uhr auf »).',
            '3. Seul le masculin change en complément : der → den, ein → einen, kein → keinen.',
          ],
          examples: [
            { de: 'Ich stehe um sieben Uhr auf und trinke einen Kaffee.', fr: 'Je me lève à sept heures et je bois un café.' },
            { de: 'Am Wochenende möchte ich im Park laufen.', fr: 'Le week-end je voudrais courir au parc.' },
          ],
        },
        soundPractice: {
          wordDe: 'Wochenende',
          wordFr: 'week-end',
          tipFr: 'Découpe le mot composé : « Wochen » + « Ende ».',
        },
        buildTasks: [
          {
            id: 's4l6-b1',
            kind: 'reorder',
            promptFr: 'Remets dans l’ordre :',
            tokens: ['Ich', 'muss', 'heute', 'früh', 'aufstehen'],
            accepted: ['Ich muss heute früh aufstehen', 'Heute muss ich früh aufstehen'],
            hintFr: '« muss » en 2e position, « aufstehen » collé à la fin !',
            explanationFr: 'Avec un verbe de modalité (muss), le verbe séparable reste collé à l’infinitif à la fin !',
            errorCategory: 'ordre_mots',
          },
          {
            id: 's4l6-b2',
            kind: 'cloze',
            promptFr: 'Complète avec « können » :',
            sentenceWithBlank: '___ du mir bitte helfen?',
            translationFr: 'Tu peux m’aider, s’il te plaît ?',
            accepted: ['Kannst'],
            hintFr: 'Question oui/non avec « du ».',
            explanationFr: '« Kannst du mir bitte helfen? » (Peux-tu m’aider ?).',
            errorCategory: 'verbe',
            pos: 'verb',
          },
          {
            id: 's4l6-b3',
            kind: 'write',
            promptFr: 'Écris en allemand : « Vendredi je voudrais aller au cinéma. »',
            accepted: ['Am Freitag möchte ich ins Kino gehen', 'Ich möchte am Freitag ins Kino gehen'],
            hintFr: 'möchte en 2e position, gehen à la fin.',
            explanationFr: 'Bravo : tu maîtrises la structure complète de la phrase allemande A1 !',
            errorCategory: 'ordre_mots',
          },
        ],
        dialogue: {
          title: 'Épisode 2 : Un samedi à Fribourg',
          lines: [
            { speaker: 'Lukas', de: 'Guten Morgen Clara! Wann stehst du am Samstag auf?', fr: 'Bonjour Clara ! À quelle heure te lèves-tu samedi ?' },
            { speaker: 'Clara', de: 'Um acht Uhr! Zuerst trinke ich einen Kaffee, dann kaufe ich auf dem Markt Obst ein.', fr: 'À huit heures ! D’abord je bois un café, ensuite j’achète des fruits au marché.' },
            { speaker: 'Lukas', de: 'Super! Können wir uns um zwölf Uhr im Park treffen?', fr: 'Super ! Est-ce qu’on peut se retrouver à midi dans le parc ?' },
          ],
          questionFr: 'À quelle heure Lukas propose-t-il de se retrouver au parc ?',
          options: ['À 8 h', 'À 10 h', 'À midi (12 h)'],
          correctIndex: 2,
        },
        speaking: {
          repeatDe: 'Ich kann schon ein bisschen Deutsch sprechen und verstehen!',
          repeatFr: 'Je sais déjà parler et comprendre un peu allemand !',
          promptDe: 'Erzähl von dir, deiner Familie und deinem Wochenende!',
          promptFr: 'Fais ton grand bilan oral (1 minute) : qui tu es, ta famille, ta journée et ton week-end.',
          modelDe: 'Hallo! Ich heiße … Ich wohne in … Ich stehe um sieben Uhr auf und trinke einen Kaffee. Am Wochenende möchte ich Sport machen und meine Freunde treffen.',
        },
      },
    ],
  },
];

import { ADVANCED_LEVEL_PLANS, ALL_ADVANCED_LESSONS } from './lessons-a2-c2';
import type { Level } from '../domain/schemas';

export interface LevelSection {
  level: Level;
  title: string;
  subtitle: string;
  weeks: WeekPlan[];
}

export const LEVEL_CATALOG: LevelSection[] = [
  {
    level: 'A1',
    title: 'Niveau A1 — Bases et vie quotidienne',
    subtitle: '4 semaines · 24 leçons guidées pour démarrer solidement',
    weeks: COURSE_WEEKS,
  },
  ...ADVANCED_LEVEL_PLANS,
];

export const ALL_LESSONS: LessonData[] = [
  ...COURSE_WEEKS.flatMap((w) => w.lessons),
  ...ALL_ADVANCED_LESSONS,
];

export function findLessonById(id: string): LessonData | undefined {
  return ALL_LESSONS.find((l) => l.id === id);
}

export function getLessonsForLevel(level: Level): LessonData[] {
  const section = LEVEL_CATALOG.find((s) => s.level === level);
  return section ? section.weeks.flatMap((w) => w.lessons) : [];
}

