import React, { useState } from 'react';
import {
  Volume2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Play,
  ArrowLeft,
} from 'lucide-react';
import { checkGermanAnswer, type CapitalizationMode } from '../domain/answerChecker';
import { DECLENSION_TABLES, PERSONAL_PRONOUNS } from '../domain/declensions';
import { GENDER_STYLE, type ErrorCategory, type GrammaticalCase, type Level } from '../domain/schemas';
import { logUserError, recordConceptScore, recordDailyActivity } from '../storage/db';
import { speakGerman } from '../audio/speech';
import { GermanInputBar } from '../components/GermanInputBar';

interface DrillQuestion {
  id: string;
  prompt: string;
  options?: string[];
  accepted: string[];
  explanation: string;
  errorCategory: ErrorCategory;
  pos?: 'noun' | 'verb';
}

interface GrammarCardData {
  id: string;
  level: Level;
  conceptId: string;
  questionTitle: string;
  technicalHint: string;
  exampleDe: string;
  exampleFr: string;
  simpleRule: string;
  miniTableHeaders: string[];
  miniTableRows: string[][];
  frenchTrap: string;
  drills: DrillQuestion[];
}

const GRAMMAR_CARDS: GrammarCardData[] = [
  // ==================== A1 ====================
  {
    id: 'card-genres',
    level: 'A1',
    conceptId: 'gram-a1-articles',
    questionTitle: '« der, die ou das ? »',
    technicalHint: 'les genres',
    exampleDe: 'Der Tisch ist groß, die Stadt ist schön, das Buch ist neu.',
    exampleFr: 'La table est grande, la ville est belle, le livre est neuf.',
    simpleRule:
      'Chaque nom allemand a un genre (der ▲, die ●, das ■) et s’écrit toujours avec une majuscule.',
    miniTableHeaders: ['Genre', 'Le / La', 'Un / Une', 'Exemple'],
    miniTableRows: [
      ['▲ Masculin', 'der', 'ein', 'der Tisch (la table)'],
      ['● Féminin', 'die', 'eine', 'die Stadt (la ville)'],
      ['■ Neutre', 'das', 'ein', 'das Buch (le livre)'],
      ['◆◆ Pluriel', 'die', '—', 'die Bücher (les livres)'],
    ],
    frenchTrap:
      'Le genre ne suit pas le français : « la table » est masculin (der Tisch) et « le livre » est neutre (das Buch).',
    drills: [
      { id: 'dg-1', prompt: 'Quel est le bon article ? ___ Tisch ist groß.', options: ['Der', 'Die', 'Das'], accepted: ['Der'], explanation: '« Tisch » est masculin : der Tisch.', errorCategory: 'genre' },
      { id: 'dg-2', prompt: 'Quel est le bon article ? ___ Buch ist neu.', options: ['Der', 'Die', 'Das'], accepted: ['Das'], explanation: '« Buch » est neutre : das Buch.', errorCategory: 'genre' },
      { id: 'dg-3', prompt: 'Quel est le genre de « Haustür » (Haus + die Tür) ?', options: ['der Haustür', 'die Haustür', 'das Haustür'], accepted: ['die Haustür'], explanation: 'Le dernier élément donne toujours le genre : die Tür → die Haustür.', errorCategory: 'genre' },
      { id: 'dg-4', prompt: 'Quel est le bon article ? ___ Brötchen ist frisch.', options: ['Der', 'Die', 'Das'], accepted: ['Das'], explanation: 'Les mots en -chen sont toujours neutres : das Brötchen.', errorCategory: 'genre' },
      { id: 'dg-5', prompt: 'Complète : Das ist ___ Sprache. (die Sprache)', options: ['ein', 'eine'], accepted: ['eine'], explanation: '« Sprache » est féminin : eine Sprache.', errorCategory: 'genre' },
    ],
  },
  {
    id: 'card-complement',
    level: 'A1',
    conceptId: 'gram-a1-articles',
    questionTitle: '« Pourquoi der devient den ? »',
    technicalHint: 'sujet (nominatif) et complément (accusatif)',
    exampleDe: 'Der Kaffee ist heiß. Ich trinke einen Kaffee.',
    exampleFr: 'Le café est chaud. Je bois un café.',
    simpleRule:
      'Quand un nom masculin reçoit l’action du verbe (complément), seul le masculin change : der → den, ein → einen, kein → keinen.',
    miniTableHeaders: ['Genre', 'Sujet (nominatif)', 'Complément (accusatif)'],
    miniTableRows: [
      ['▲ Masculin', 'der / ein / kein', 'den / einen / keinen'],
      ['● Féminin', 'die / eine / keine', 'die / eine / keine'],
      ['■ Neutre', 'das / ein / kein', 'das / ein / kein'],
    ],
    frenchTrap:
      'Après « sein » (être), pas de changement : « Das ist ein Kaffee » (jamais *einen*).',
    drills: [
      { id: 'dk-1', prompt: 'Complète : Ich trinke ___ Kaffee. (der Kaffee)', options: ['ein', 'eine', 'einen'], accepted: ['einen'], explanation: 'Complément masculin → einen Kaffee.', errorCategory: 'cas' },
      { id: 'dk-2', prompt: 'Complète : Ich finde ___ Schlüssel nicht. (der Schlüssel)', options: ['der', 'den', 'dem'], accepted: ['den'], explanation: 'Complément masculin défini → den Schlüssel.', errorCategory: 'cas' },
      { id: 'dk-3', prompt: 'Complète : Wir haben ___ Auto. (das Auto)', options: ['kein', 'keinen', 'keine'], accepted: ['kein'], explanation: '« Auto » est neutre → kein Auto.', errorCategory: 'cas' },
      { id: 'dk-4', prompt: 'Complète : Ich habe ___ Bruder. (der Bruder)', accepted: ['einen'], explanation: '« Bruder » est masculin complément → einen.', errorCategory: 'cas' },
      { id: 'dk-5', prompt: 'Complète : Das ist ___ Tisch. (der Tisch)', options: ['ein', 'einen'], accepted: ['ein'], explanation: 'Après « sein », toujours nominatif : ein Tisch.', errorCategory: 'cas' },
    ],
  },
  {
    id: 'card-verbe',
    level: 'A1',
    conceptId: 'gram-a1-v2',
    questionTitle: '« Où je mets le verbe ? »',
    technicalHint: 'verbe en 2e position (V2)',
    exampleDe: 'Heute gehe ich ins Café.',
    exampleFr: 'Aujourd’hui, je vais au café.',
    simpleRule:
      'Dans une phrase simple, le verbe conjugué reste en 2e position ; l’infinitif ou le préfixe séparable part tout à la fin.',
    miniTableHeaders: ['Type', 'Pos. 1', 'Pos. 2 (Verbe)', 'Suite / Fin'],
    miniTableRows: [
      ['Phrase normale', 'Heute', 'gehe', 'ich ins Café.'],
      ['Avec modal', 'Ich', 'möchte', 'einen Tee trinken.'],
      ['Verbe séparable', 'Ich', 'stehe', 'um sieben Uhr auf.'],
    ],
    frenchTrap:
      'Ne dis jamais « *Heute ich gehe…* » : colle toujours le verbe en 2e position (« Heute gehe ich… »).',
    drills: [
      { id: 'dv-1', prompt: 'Choisis la phrase correcte :', options: ['Heute ich gehe ins Café.', 'Heute gehe ich ins Café.', 'Gehe heute ich ins Café.'], accepted: ['Heute gehe ich ins Café.'], explanation: 'Verbe en 2e position.', errorCategory: 'ordre_mots' },
      { id: 'dv-2', prompt: 'Complète (aufstehen) : Ich stehe um sieben Uhr ___.', accepted: ['auf'], explanation: 'Le préfixe séparable part à la fin.', errorCategory: 'verbe' },
      { id: 'dv-3', prompt: 'Transforme en question : « Du kommst aus Frankreich. »', accepted: ['Kommst du aus Frankreich'], explanation: 'Question oui/non : verbe en tête.', errorCategory: 'ordre_mots' },
      { id: 'dv-4', prompt: 'Choisis la bonne place de l’infinitif :', options: ['Ich möchte trinken einen Tee.', 'Ich möchte einen Tee trinken.'], accepted: ['Ich möchte einen Tee trinken.'], explanation: 'Avec möchte/können, l’infinitif ferme la phrase.', errorCategory: 'ordre_mots' },
      { id: 'dv-5', prompt: 'Commence par « Morgen » : « Ich arbeite morgen zu Hause. »', accepted: ['Morgen arbeite ich zu Hause'], explanation: 'Inversion sujet-verbe pour garder le verbe en 2e position.', errorCategory: 'ordre_mots' },
    ],
  },

  // ==================== A2 ====================
  {
    id: 'card-a2-dativ',
    level: 'A2',
    conceptId: 'gram-a2-dativ',
    questionTitle: '« Quand utiliser dem, der, den (+n) ? »',
    technicalHint: 'le datif et les prépositions mixtes',
    exampleDe: 'Ich helfe meinem Bruder. Die Flasche steht auf dem Tisch.',
    exampleFr: 'J’aide mon frère. La bouteille est posée sur la table.',
    simpleRule:
      'Le datif répond à « à qui ? » (helfen, danken, gefallen, schmecken) et à « où ? » (position fixe sans changement de lieu).',
    miniTableHeaders: ['Genre', 'Défini (Datif)', 'Indéfini (Datif)', 'Exemple'],
    miniTableRows: [
      ['▲ Masc. / ■ Neutre', 'dem', 'einem / meinem', 'dem Tisch, meinem Bruder'],
      ['● Féminin', 'der', 'einer / meiner', 'in der Küche, meiner Freundin'],
      ['◆◆ Pluriel', 'den (+ -n)', 'meinen (+ -n)', 'den Kindern, mit Freunden'],
    ],
    frenchTrap:
      'Ne confonds pas « Ich gehe in die Küche » (mouvement = accusatif) et « Ich bin in der Küche » (position = datif).',
    drills: [
      { id: 'da2-1', prompt: 'Complète : Ich helfe ___ Nachbarn. (mein Nachbar, M)', options: ['mein', 'meinen', 'meinem'], accepted: ['meinem'], explanation: '« helfen » régit le datif masculin → meinem.', errorCategory: 'cas' },
      { id: 'da2-2', prompt: 'Position fixe : Das Buch liegt auf ___ Bett. (das Bett, N)', options: ['das', 'dem', 'den'], accepted: ['dem'], explanation: 'Position fixe (wo?) → datif neutre = dem.', errorCategory: 'cas' },
      { id: 'da2-3', prompt: 'Mouvement : Er legt das Buch auf ___ Tisch. (der Tisch, M)', options: ['der', 'den', 'dem'], accepted: ['den'], explanation: 'Mouvement (wohin?) → accusatif masculin = den.', errorCategory: 'cas' },
      { id: 'da2-4', prompt: 'Complète : Die Wohnung gefällt ___ sehr gut. (à moi)', options: ['mich', 'mir', 'ich'], accepted: ['mir'], explanation: '« gefallen » demande le datif : mir.', errorCategory: 'cas' },
      { id: 'da2-5', prompt: 'Datif pluriel : Die Suppe schmeckt ___ Kindern.', options: ['die', 'der', 'den'], accepted: ['den'], explanation: 'Datif pluriel = den + nom en -n (den Kindern).', errorCategory: 'cas' },
    ],
  },
  {
    id: 'card-a2-sub',
    level: 'A2',
    conceptId: 'gram-a2-subordonnees',
    questionTitle: '« Pourquoi le verbe part à la fin après weil / dass / wenn ? »',
    technicalHint: 'les subordonnées (Nebensätze)',
    exampleDe: 'Ich bleibe zu Hause, weil ich krank bin.',
    exampleFr: 'Je reste à la maison parce que je suis malade.',
    simpleRule:
      'Après weil, dass, wenn, ob, obwohl, le verbe conjugué ferme la proposition ; si la subordonnée commence la phrase, on obtient « verbe, verbe ».',
    miniTableHeaders: ['Connecteur', 'Sens', 'Exemple'],
    miniTableRows: [
      ['weil', 'parce que', '…, weil ich Zeit habe.'],
      ['dass', 'que', 'Ich glaube, dass er kommt.'],
      ['wenn', 'quand / si', 'Wenn ich Zeit habe, gehe ich laufen.'],
    ],
    frenchTrap:
      'Contrairement à « denn » (qui ne change pas l’ordre), « weil » envoie toujours le verbe tout à la fin.',
    drills: [
      { id: 'ds2-1', prompt: 'Choisis l’ordre correct :', options: ['…, weil ich bin müde.', '…, weil ich müde bin.'], accepted: ['…, weil ich müde bin.'], explanation: 'Après « weil », le verbe conjugué ferme la subordonnée.', errorCategory: 'ordre_mots' },
      { id: 'ds2-2', prompt: 'Complète : Wenn ich Zeit habe, ___ ich ins Kino.', options: ['ich gehe', 'gehe'], accepted: ['gehe'], explanation: 'La subordonnée occupe la position 1, donc le verbe « gehe » suit la virgule.', errorCategory: 'ordre_mots' },
      { id: 'ds2-3', prompt: 'Complète : Ich hoffe, ___ das Wetter besser wird.', accepted: ['dass'], explanation: '« dass » = que (conjonction).', errorCategory: 'vocabulaire' },
      { id: 'ds2-4', prompt: 'Choisis le bon mot (comparatif de gut) : Heute spreche ich ___ als gestern.', options: ['guter', 'besser', 'mehr gut'], accepted: ['besser'], explanation: 'gut → besser (jamais *mehr gut*).', errorCategory: 'vocabulaire' },
      { id: 'ds2-5', prompt: 'Perfekt de « fliegen » : Wir ___ nach Wien geflogen.', options: ['haben', 'sind'], accepted: ['sind'], explanation: 'Déplacement → auxiliaire sein.', errorCategory: 'verbe', pos: 'verb' },
    ],
  },

  // ==================== B1 ====================
  {
    id: 'card-b1-rel-konj',
    level: 'B1',
    conceptId: 'gram-b1-relativ',
    questionTitle: '« Relatives, Konjunktiv II, Passif et Génitif »',
    technicalHint: 'les 4 piliers B1 (Goethe B1 ≥ 90)',
    exampleDe: 'Der Mann, dem ich geholfen habe, würde sofort ja sagen.',
    exampleFr: 'L’homme que j’ai aidé dirait oui tout de suite.',
    simpleRule:
      'Relatives : genre de l’antécédent + cas dans la relative. Passif : werden + Participe II. Konjunktiv II : wäre/hätte/könnte ou würde + infinitif.',
    miniTableHeaders: ['Structure B1', 'Formule clé', 'Exemple'],
    miniTableRows: [
      ['Relative', 'der/den/dem/dessen + … + verbe', 'der Kollege, den ich kenne'],
      ['Konjunktiv II', 'wäre / hätte / würde + inf.', 'An deiner Stelle würde ich…'],
      ['Passif', 'wird / wurde + Participe II', 'Das Gesetz wurde beschlossen.'],
      ['Génitif', 'wegen / trotz + des (+s) / der', 'wegen des langen Staus'],
    ],
    frenchTrap:
      'En français on dit « l’homme QUE j’ai aidé », mais en allemand « helfen » régit le datif → « der Mann, DEM ich geholfen habe ».',
    drills: [
      { id: 'db1-1', prompt: 'Relative : Das ist der Mann, ___ ich gestern geholfen habe.', options: ['der', 'den', 'dem', 'dessen'], accepted: ['dem'], explanation: 'Antécédent M + helfen (datif) → dem.', errorCategory: 'cas' },
      { id: 'db1-2', prompt: 'Passif passé : Das neue Gesetz ___ gestern beschlossen.', options: ['wird', 'wurde', 'hat'], accepted: ['wurde'], explanation: 'Prétérit passif singulier = wurde.', errorCategory: 'verbe', pos: 'verb' },
      { id: 'db1-3', prompt: 'Génitif : Trotz ___ schnellen Entwicklung gibt es Fragen. (die Entwicklung)', options: ['die', 'der', 'des'], accepted: ['der'], explanation: 'Génitif féminin = der.', errorCategory: 'cas' },
      { id: 'db1-4', prompt: 'Konjunktiv II : Mit mehr Geduld ___ das Ergebnis besser.', options: ['würde sein', 'wäre', 'ist'], accepted: ['wäre'], explanation: 'On utilise toujours « wäre » (pas *würde sein*).', errorCategory: 'verbe', pos: 'verb' },
      { id: 'db1-5', prompt: 'Infinitif séparable (aufbauen) : Es ist gut, eine Gewohnheit ___.', options: ['zu aufbauen', 'aufzubauen'], accepted: ['aufzubauen'], explanation: '« zu » s’insère entre le préfixe et le verbe.', errorCategory: 'verbe' },
    ],
  },

  // ==================== B2 ====================
  {
    id: 'card-b2-core',
    level: 'B2',
    conceptId: 'gram-b2-konj1',
    questionTitle: '« Konjunktiv I, substituts du passif et n-déclinaison »',
    technicalHint: 'précision stylistique B2',
    exampleDe: 'Laut Studie sei die Methode wirksam und lasse sich leicht umsetzen.',
    exampleFr: 'Selon l’étude, la méthode serait efficace et pourrait facilement être appliquée.',
    simpleRule:
      'Le Konjunktiv I (sei, habe, steige) rapporte neutrement des propos ; « sich lassen + inf. » remplace « kann … werden » ; la n-déclinaison ajoute -(e)n à der Mensch/Kunde/Experte.',
    miniTableHeaders: ['Outil B2', 'Usage', 'Exemple'],
    miniTableRows: [
      ['Konjunktiv I', 'Discours indirect neutre', 'Er betonte, es sei dringend.'],
      ['sich lassen + inf.', 'Substitut élégant du passif', 'Das Problem lässt sich lösen.'],
      ['n-Déclinaison', 'M en -e (Kunde, Experte…)', 'Ich antworte dem Kunden.'],
      ['trotzdem / stattdessen', 'Position 1 → inversion V2', 'Trotzdem hat er gewonnen.'],
    ],
    frenchTrap:
      'Ne jamais oublier le -n de la n-déclinaison au singulier : « einen erfahrenen Experten » (pas *einen Experte*).',
    drills: [
      { id: 'db2-1', prompt: 'Konjunktiv I : Der Bericht betont, die Reform ___ notwendig.', options: ['ist', 'sei', 'war'], accepted: ['sei'], explanation: 'Discours indirect soutenu : sein → sei.', errorCategory: 'verbe', pos: 'verb' },
      { id: 'db2-2', prompt: 'Substitut du passif : Mit wenig Aufwand ___ sich viel bewirken.', accepted: ['lässt'], explanation: '« lässt sich bewirken » = peut être accompli.', errorCategory: 'verbe', pos: 'verb' },
      { id: 'db2-3', prompt: 'n-Déclinaison (der Kunde) : Ich habe dem ___ geschrieben.', accepted: ['Kunden'], explanation: 'Datif singulier de der Kunde = dem Kunden.', errorCategory: 'terminaison' },
      { id: 'db2-4', prompt: 'Connecteur : Die Prüfung war schwer; ___ hat sie 94 Punkte.', options: ['obwohl', 'trotzdem'], accepted: ['trotzdem'], explanation: 'Verbe en 2e position juste après → adverbe connecteur trotzdem.', errorCategory: 'ordre_mots' },
      { id: 'db2-5', prompt: 'Collocation B2 : Wir müssen eine klare Entscheidung ___.', options: ['machen', 'treffen', 'tun'], accepted: ['treffen'], explanation: 'Funktionsverbgefüge fixe : eine Entscheidung treffen.', errorCategory: 'vocabulaire', pos: 'verb' },
    ],
  },

  // ==================== C1 & C2 ====================
  {
    id: 'card-c1c2-core',
    level: 'C1',
    conceptId: 'gram-c1-modal-subj',
    questionTitle: '« Modaux subjectifs, Linksattribute et rhétorique C1–C2 »',
    technicalHint: 'maîtrise académique & nuances quasi natives',
    exampleDe: 'Der gestern vorgelegte Entwurf dürfte auf breite Zustimmung stoßen.',
    exampleFr: 'Le projet soumis hier devrait vraisemblablement rencontrer une large adhésion.',
    simpleRule:
      'Sens subjectif : muss (quasi certain), dürfte (probable), soll (rumeur), will (prétend). Les Linksattribute compressent une relative devant le nom.',
    miniTableHeaders: ['Nuance C1–C2', 'Valeur exacte', 'Exemple'],
    miniTableRows: [
      ['muss … haben', 'Certitude logique (~95 %)', 'Er muss den Brief erhalten haben.'],
      ['dürfte', 'Forte probabilité (~75 %)', 'Das dürfte die beste Lösung sein.'],
      ['soll / will', 'Ouï-dire vs prétention propre', 'Der Zeuge will alles gesehen haben.'],
      ['Linksattribut', 'Relative compactée avant nom', 'die seit Jahren betriebene Forschung'],
    ],
    frenchTrap:
      '« Er will das gesehen haben » ne veut PAS dire « il veut avoir vu », mais « il prétend l’avoir vu » (avec doute du locuteur) !',
    drills: [
      { id: 'dc1-1', prompt: 'Le témoin prétend l’avoir vu (avec doute) : Der Zeuge ___ es gesehen haben.', options: ['muss', 'will', 'darf'], accepted: ['will'], explanation: '« wollen » subjectif = prétendre de soi-même.', errorCategory: 'vocabulaire', pos: 'verb' },
      { id: 'dc1-2', prompt: 'Forte probabilité : Das ___ wohl die plausibelste Erklärung sein.', options: ['dürfte', 'soll', 'will'], accepted: ['dürfte'], explanation: '« dürfte » exprime une probabilité nuancée.', errorCategory: 'verbe', pos: 'verb' },
      { id: 'dc1-3', prompt: 'Collocation C1 : Der Entwurf ___ auf breite Kritik.', options: ['stößt', 'fällt', 'macht'], accepted: ['stößt'], explanation: 'auf Kritik / Zustimmung stoßen.', errorCategory: 'vocabulaire', pos: 'verb' },
      { id: 'dc1-4', prompt: 'Idiome C2 : Sie nimmt in Debatten kein ___ vor den Mund.', accepted: ['Blatt'], explanation: 'kein Blatt vor den Mund nehmen = ne pas mâcher ses mots.', errorCategory: 'vocabulaire' },
      { id: 'dc1-5', prompt: 'Variante Autriche/Suisse : Comment s’appelle le baccalauréat à Vienne et Zurich ?', options: ['die Matura', 'die Pause', 'der Befund'], accepted: ['die Matura'], explanation: 'DE : das Abitur · AT/CH : die Matura.', errorCategory: 'vocabulaire' },
    ],
  },
];

interface GrammarHubProps {
  completedLessonIds: string[];
  capitalizationMode: CapitalizationMode;
  speechRate: number;
}

const GRAMMAR_LEVELS: Array<Level | 'ALL'> = ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1'];

export const GrammarHub: React.FC<GrammarHubProps> = ({
  capitalizationMode,
  speechRate,
}) => {
  const [levelFilter, setLevelFilter] = useState<Level | 'ALL'>('ALL');
  const [openCardId, setOpenCardId] = useState<string>('card-genres');
  const [showFullTable, setShowFullTable] = useState(false);

  const [activeDrillCard, setActiveDrillCard] = useState<GrammarCardData | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState<{ status: 'exact' | 'almost' | 'wrong'; text: string } | null>(
    null
  );
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const visibleCards =
    levelFilter === 'ALL'
      ? GRAMMAR_CARDS
      : GRAMMAR_CARDS.filter((c) => c.level === levelFilter);

  const startDrill = (card: GrammarCardData) => {
    setActiveDrillCard(card);
    setQIdx(0);
    setUserInput('');
    setFeedback(null);
    setScore(0);
    setFinished(false);
  };

  const handleValidate = async (forced?: string) => {
    if (!activeDrillCard) return;
    const q = activeDrillCard.drills[qIdx];
    const raw = forced ?? userInput;
    const res = checkGermanAnswer(raw, q.accepted, capitalizationMode, { pos: q.pos });
    setFeedback({ status: res.status, text: `${res.feedbackFr} ${q.explanation}` });
    if (res.isAccepted) setScore((s) => s + 1);

    await recordDailyActivity({
      exercisesCompleted: 1,
      pointsEarned: res.isCorrect ? 5 : 2,
      completedStep: 'grammar',
    });
    await recordConceptScore(activeDrillCard.conceptId, res.isCorrect);

    if (res.status === 'wrong') {
      await logUserError({
        category: q.errorCategory,
        prompt: q.prompt,
        expected: q.accepted[0],
        actual: raw || '(vide)',
        explanation: q.explanation,
      });
    }
  };

  const handleNext = () => {
    if (!activeDrillCard) return;
    if (qIdx + 1 >= activeDrillCard.drills.length) {
      setFinished(true);
    } else {
      setQIdx((i) => i + 1);
      setUserInput('');
      setFeedback(null);
    }
  };

  if (activeDrillCard) {
    const q = activeDrillCard.drills[qIdx];
    return (
      <div className="space-y-5 max-w-2xl mx-auto">
        <button
          type="button"
          onClick={() => setActiveDrillCard(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 min-h-[44px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Retour aux fiches
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-5">
          {finished ? (
            <div className="text-center py-6 space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <h3 className="text-xl font-bold">
                Entraînement terminé : {score} / {activeDrillCard.drills.length}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Tes réponses ont été enregistrées sur cet appareil.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => startDrill(activeDrillCard)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  Recommencer
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrillCard(null)}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  Retour à la grammaire
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                <span>
                  {activeDrillCard.level} · {activeDrillCard.questionTitle}
                </span>
                <span>
                  Question {qIdx + 1} / {activeDrillCard.drills.length}
                </span>
              </div>

              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all"
                  style={{ width: `${((qIdx + (feedback ? 1 : 0)) / activeDrillCard.drills.length) * 100}%` }}
                />
              </div>

              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {q.prompt}
              </p>

              {q.options ? (
                <div className="grid gap-2.5">
                  {q.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => void handleValidate(opt)}
                      className="w-full text-left rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-base font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950 min-h-[48px] cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <GermanInputBar
                    value={userInput}
                    onChange={setUserInput}
                    onSubmit={() => {
                      if (!feedback) void handleValidate();
                      else handleNext();
                    }}
                    disabled={Boolean(feedback)}
                  />
                  {!feedback && (
                    <button
                      type="button"
                      onClick={() => void handleValidate()}
                      className="w-full sm:w-auto rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                    >
                      Vérifier
                    </button>
                  )}
                </div>
              )}

              {feedback && (
                <div className="space-y-3">
                  <div
                    className={`flex items-start gap-2 rounded-xl p-3.5 text-sm font-medium ${
                      feedback.status === 'exact'
                        ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : feedback.status === 'almost'
                        ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                        : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                    }`}
                  >
                    {feedback.status === 'exact' ? (
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    ) : feedback.status === 'almost' ? (
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="w-full rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 py-3 text-sm font-semibold min-h-[44px] cursor-pointer"
                  >
                    {qIdx + 1 >= activeDrillCard.drills.length ? 'Voir mon résultat' : 'Continuer →'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Grammaire & Déclinaisons (A1 → C2)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Chaque fiche va droit à l’essentiel : exemple audio, règle claire, mini-tableau, piège francophone et 5 questions.
        </p>
      </div>

      {/* Filtre par niveau */}
      <div className="flex flex-wrap items-center gap-1.5">
        {GRAMMAR_LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => setLevelFilter(lvl)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold border min-h-[36px] cursor-pointer ${
              levelFilter === lvl
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {lvl === 'ALL' ? 'Tous niveaux' : lvl === 'C1' ? 'C1–C2' : lvl}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {(['der', 'die', 'das', 'plural'] as const).map((g) => (
          <span
            key={g}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold ${GENDER_STYLE[g].badgeClass}`}
          >
            <span aria-hidden="true">{GENDER_STYLE[g].symbol}</span> {GENDER_STYLE[g].label}
          </span>
        ))}
      </div>

      <div className="space-y-3">
        {visibleCards.map((card) => {
          const isOpen = openCardId === card.id;
          return (
            <section
              key={card.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm"
            >
              <button
                type="button"
                onClick={() => setOpenCardId(isOpen ? '' : card.id)}
                className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left min-h-[56px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 px-2 py-0.5 text-[11px] font-extrabold">
                      {card.level === 'C1' ? 'C1–C2' : card.level}
                    </span>
                    <p className="font-bold text-base text-slate-900 dark:text-white truncate">
                      {card.questionTitle}
                    </p>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    ({card.technicalHint})
                  </p>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-1 space-y-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 p-3.5 flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-base text-slate-900 dark:text-white break-words">
                        {card.exampleDe}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{card.exampleFr}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakGerman(card.exampleDe, { rate: speechRate })}
                      aria-label="Écouter l’exemple"
                      className="shrink-0 w-11 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>

                  <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
                    {card.simpleRule}
                  </p>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950/60 text-left text-slate-600 dark:text-slate-300">
                          {card.miniTableHeaders.map((h) => (
                            <th key={h} className="px-3 py-2 font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {card.miniTableRows.map((row, idx) => (
                          <tr key={idx} className="border-t border-slate-100 dark:border-slate-800">
                            {row.map((cell, ci) => (
                              <td key={ci} className={`px-3 py-2 ${ci === 0 ? 'font-semibold' : ''}`}>
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                    <strong>Attention (piège francophone) :</strong> {card.frenchTrap}
                  </div>

                  <button
                    type="button"
                    onClick={() => startDrill(card)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    M’entraîner (5 questions)
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={() => setShowFullTable((v) => !v)}
          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline min-h-[44px] cursor-pointer"
        >
          {showFullTable ? 'Masquer le tableau complet des déclinaisons' : 'Voir le tableau complet des déclinaisons'}
        </button>

        {showFullTable && (
          <div className="mt-2 space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            {DECLENSION_TABLES.map((table) => (
              <div key={table.id} className="space-y-2">
                <h3 className="font-bold text-sm">{table.title}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                        <th className="py-1.5 pr-2">Cas</th>
                        <th className="py-1.5 px-2">▲ M</th>
                        <th className="py-1.5 px-2">● F</th>
                        <th className="py-1.5 px-2">■ N</th>
                        <th className="py-1.5 px-2">◆◆ Pl</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(['Nominativ', 'Akkusativ', 'Dativ', 'Genitiv'] as GrammaticalCase[]).map(
                        (c) => (
                          <tr key={c} className="border-b border-slate-100 dark:border-slate-800/70">
                            <td className="py-1.5 pr-2 font-semibold">{c}</td>
                            <td className="py-1.5 px-2">{table.rows[c].M}</td>
                            <td className="py-1.5 px-2">{table.rows[c].F}</td>
                            <td className="py-1.5 px-2">{table.rows[c].N}</td>
                            <td className="py-1.5 px-2">{table.rows[c].Pl}</td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
            <div className="space-y-2 pt-2">
              <h3 className="font-bold text-sm">Pronoms personnels</h3>
              <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5 text-xs">
                {PERSONAL_PRONOUNS.map((p) => (
                  <div
                    key={p.nom}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-1.5 text-center"
                  >
                    <div className="font-bold">{p.nom}</div>
                    <div>{p.akk}</div>
                    <div className="text-indigo-600 dark:text-indigo-400">{p.dat}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
