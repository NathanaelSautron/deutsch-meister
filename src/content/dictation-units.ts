import type { DrillItem } from '../components/DrillRunner';
import type { ErrorCategory, Level, SourceRef } from '../domain/schemas';

/**
 * Dictées ciblées : chaque série travaille une différence que l'oreille francophone entend mal.
 * Phrases rédigées par IA à partir du vocabulaire vérifié, à faire relire. Chaque phrase doit
 * s'écrire d'une seule façon à l'écoute (les variantes légitimes sont dans `a`).
 */
export interface DictationUnit {
  id: string;
  conceptId: string;
  level: Level;
  title: string;
  /** Ce qu'on entraîne, en quelques mots allemands. */
  contrast: string;
  objective: string;
  /** Conseils d'écoute, consultables pendant la dictée. */
  tips: string[];
  drills: DrillItem[];
}

export const DICTATION_SOURCE: SourceRef = {
  origin: 'ai_unverified',
  note: 'Phrases générées par IA à partir du vocabulaire vérifié',
};

interface RawDictation {
  /** Phrase dictée. */
  de: string;
  fr: string;
  /** Ce qu'il fallait entendre. */
  e: string;
  /** Autres écritures acceptées. */
  a?: string[];
}

function build(conceptId: string, cat: ErrorCategory, raw: RawDictation[], instruction = 'Écoute, puis écris la phrase :'): DrillItem[] {
  return raw.map((r, idx) => ({
    id: `${conceptId}-${idx + 1}`,
    conceptId,
    production: true,
    dictation: true,
    instruction,
    translationFr: r.fr,
    accepted: [r.de, ...(r.a ?? [])],
    explanation: r.e,
    errorCategory: cat,
    pos: 'phrase' as const,
  }));
}

export const DICTATION_UNITS: DictationUnit[] = [
  {
    id: 'dict-a1-ei-ie',
    conceptId: 'dict-a1-ei-ie',
    level: 'A1',
    title: 'ei ou ie ?',
    contrast: 'heißen, viele',
    objective: 'Écrire sans hésiter les deux sons que le français écrit autrement.',
    tips: ['ei se lit comme « aïe » : heißen, Arbeit.', 'ie est un long « i » : viele, Dienstag.'],
    drills: build('dict-a1-ei-ie', 'vocabulaire', [
      { de: 'Wie heißt du?', fr: 'Comment t’appelles-tu ?', e: 'Wie : long « i » → ie. heißt : « aïe » → ei.' },
      { de: 'Ich arbeite heute nicht.', fr: 'Je ne travaille pas aujourd’hui.', e: 'arbeite : « aïe » → ei.' },
      { de: 'Wie viele Kinder haben Sie?', fr: 'Combien d’enfants avez-vous ?', e: 'Wie, viele, Sie : trois fois le long « i » → ie.' },
      { de: 'Wir bleiben hier.', fr: 'Nous restons ici.', e: 'bleiben : ei ; hier : ie.' },
      { de: 'Die Reise ist teuer.', fr: 'Le voyage est cher.', e: 'Die : ie ; Reise : ei.' },
      { de: 'Ich liebe meine Arbeit.', fr: 'J’aime mon travail.', e: 'liebe : ie ; meine, Arbeit : ei.' },
      { de: 'Vier Brötchen, bitte!', fr: 'Quatre petits pains, s’il vous plaît !', a: ['4 Brötchen, bitte!'], e: 'vier : ie ; bitte : i court, donc i simple et deux t.' },
    ]),
  },
  {
    id: 'dict-a1-umlaute',
    conceptId: 'dict-a1-umlaute',
    level: 'A1',
    title: 'Avec ou sans tréma ?',
    contrast: 'schon, schön',
    objective: 'Entendre la différence entre o et ö, u et ü, a et ä.',
    tips: ['ö se dit comme « eu » dans « feu » : schön.', 'ü se dit comme le « u » français : müde.', 'Le tréma marque souvent le pluriel : der Sohn → die Söhne.'],
    drills: build('dict-a1-umlaute', 'vocabulaire', [
      { de: 'Das Wetter ist schön.', fr: 'Il fait beau.', e: 'schön (beau) se dit avec « eu » ; schon (déjà) avec « o ».' },
      { de: 'Ich bin schon müde.', fr: 'Je suis déjà fatigué.', e: 'schon : « o », sans tréma ; müde : « u » français → ü.' },
      { de: 'Die Brötchen sind frisch.', fr: 'Les petits pains sont frais.', e: 'Brötchen : « eu » → ö.' },
      { de: 'Wir frühstücken um sieben Uhr.', fr: 'Nous prenons le petit-déjeuner à sept heures.', a: ['Wir frühstücken um 7 Uhr.'], e: 'frühstücken : deux fois ü. um, Uhr : « ou », sans tréma.' },
      { de: 'Wo sind die Schlüssel?', fr: 'Où sont les clés ?', e: 'Schlüssel : « u » français → ü.' },
      { de: 'Ich möchte Käse und Gemüse.', fr: 'Je voudrais du fromage et des légumes.', e: 'möchte : ö ; Käse : ä ; Gemüse : ü.' },
      { de: 'Mein Bruder hat zwei Söhne.', fr: 'Mon frère a deux fils.', a: ['Mein Bruder hat 2 Söhne.'], e: 'Le tréma marque le pluriel : ein Sohn, zwei Söhne.' },
    ]),
  },
  {
    id: 'dict-a1-zahlen',
    conceptId: 'dict-a1-zahlen',
    level: 'A1',
    title: '35 ou 53 ?',
    contrast: 'les nombres à l’envers',
    objective: 'Noter un prix ou un âge du premier coup, sans inverser les chiffres.',
    tips: ['L’unité se dit avant la dizaine : fünfunddreißig = cinq et trente = 35.', 'Attends la fin du nombre avant d’écrire.', '-zehn (13 à 19) et -zig (20 à 90) se ressemblent : écoute bien la fin.'],
    drills: build(
      'dict-a1-zahlen',
      'vocabulaire',
      [
        { de: 'Der Koffer kostet fünfunddreißig Euro.', fr: 'La valise coûte un certain prix.', a: ['Der Koffer kostet 35 Euro.', 'Der Koffer kostet 35 €.'], e: 'fünf und dreißig : cinq et trente → 35.' },
        { de: 'Meine Oma ist vierundachtzig Jahre alt.', fr: 'Ma grand-mère a un certain âge.', a: ['Meine Oma ist 84 Jahre alt.'], e: 'vier und achtzig : quatre et quatre-vingts → 84.' },
        { de: 'Wir haben einundzwanzig Stühle.', fr: 'Nous avons un certain nombre de chaises.', a: ['Wir haben 21 Stühle.'], e: 'ein und zwanzig : un et vingt → 21.' },
        { de: 'Mein Vater ist zweiundfünfzig.', fr: 'Mon père a un certain âge.', a: ['Mein Vater ist 52.'], e: 'zwei und fünfzig : deux et cinquante → 52.' },
        { de: 'Das Buch kostet sechzehn Euro.', fr: 'Le livre coûte un certain prix.', a: ['Das Buch kostet 16 Euro.', 'Das Buch kostet 16 €.'], e: 'sechzehn finit par -zehn → 16. sechzig serait 60.' },
        { de: 'Meine Lehrerin ist sechzig Jahre alt.', fr: 'Ma professeure a un certain âge.', a: ['Meine Lehrerin ist 60 Jahre alt.'], e: 'sechzig finit par -zig → 60. sechzehn serait 16.' },
        { de: 'Das Büro hat die Nummer dreiundvierzig.', fr: 'Le bureau porte un certain numéro.', a: ['Das Büro hat die Nummer 43.'], e: 'drei und vierzig : trois et quarante → 43.' },
      ],
      'Écoute, puis écris la phrase (le nombre en chiffres ou en lettres) :'
    ),
  },
  {
    id: 'dict-a2-endungen',
    conceptId: 'dict-a2-endungen',
    level: 'A2',
    title: 'Entendre les petites terminaisons',
    contrast: 'meinen, meinem, einer',
    objective: 'Distinguer -en, -em et -er, qui portent le cas.',
    tips: ['À l’oral, -en et -em se réduisent presque à « n » et « m » : écoute la dernière consonne.', '-er en fin de mot ressemble à un « a » très bref.', 'Vérifie avec la grammaire : mit + datif, besuchen + accusatif.'],
    drills: build('dict-a2-endungen', 'terminaison', [
      { de: 'Ich fahre mit meinem Bruder.', fr: 'Je pars avec mon frère.', e: 'mit + datif : meinem, avec un m final.' },
      { de: 'Ich besuche meinen Bruder.', fr: 'Je rends visite à mon frère.', e: 'besuchen + accusatif : meinen, avec un n final.' },
      { de: 'Er hilft einer Freundin.', fr: 'Il aide une amie.', e: 'helfen + datif féminin : einer.' },
      { de: 'Wir gehen in den Park.', fr: 'Nous allons au parc.', e: 'Déplacement → accusatif : in den Park.' },
      { de: 'Das Handy liegt in der Tasche.', fr: 'Le portable est dans le sac.', e: 'Position → datif féminin : in der Tasche.' },
      { de: 'Sie spricht mit ihrem Arzt.', fr: 'Elle parle avec son médecin.', e: 'mit + datif masculin : ihrem, avec un m final.' },
      { de: 'Ich habe keinen Termin.', fr: 'Je n’ai pas de rendez-vous.', e: 'haben + accusatif masculin : keinen.' },
    ]),
  },
  {
    id: 'dict-b1-kurz-lang',
    conceptId: 'dict-b1-kurz-lang',
    level: 'B1',
    title: 'Voyelle courte ou longue ?',
    contrast: 'den, denn · im, ihm · wen, wenn',
    objective: 'Entendre la longueur de la voyelle, qui change le mot et son orthographe.',
    tips: ['Voyelle courte : souvent une consonne double (denn, wenn).', 'Voyelle longue : consonne simple ou h (den, ihm, ihn).', 'im et in sont courts ; ihm et ihn sont longs.'],
    drills: build('dict-b1-kurz-lang', 'vocabulaire', [
      { de: 'Ich kenne ihn aus Berlin.', fr: 'Je le connais de Berlin.', e: 'ihn (le) a un « i » long ; in (dans) un « i » court.' },
      { de: 'Wenn ich Zeit habe, lese ich.', fr: 'Quand j’ai le temps, je lis.', e: 'wenn (quand) : « e » court → deux n.' },
      { de: 'Wen besuchst du am Sonntag?', fr: 'À qui rends-tu visite dimanche ?', e: 'wen (qui) : « e » long → un seul n.' },
      { de: 'Ich gebe ihm das Buch.', fr: 'Je lui donne le livre.', e: 'ihm (lui) a un « i » long ; im (dans le) un « i » court.' },
      { de: 'Wir bleiben im Büro, denn es ist kalt.', fr: 'Nous restons au bureau, car il fait froid.', e: 'im : court. denn (car) : « e » court → deux n.' },
      { de: 'Den Kuchen hat meine Oma gemacht.', fr: 'Le gâteau, c’est ma grand-mère qui l’a fait.', e: 'den (article) : « e » long → un seul n.' },
      { de: 'Er wohnt in der Stadt.', fr: 'Il habite en ville.', e: 'Stadt : « a » court → dt. Staat (État) aurait un « a » long.' },
    ]),
  },
  {
    id: 'dict-b1-das-dass',
    conceptId: 'dict-b1-das-dass',
    level: 'B1',
    title: 'Même son, deux orthographes',
    contrast: 'das, dass · seid, seit',
    objective: 'Choisir l’orthographe grâce au sens, quand l’oreille ne suffit pas.',
    tips: ['Si tu peux dire dieses ou welches à la place : das. Sinon : dass.', 'seit = depuis. seid = « vous êtes », avec ihr.', 'Une virgule s’entend souvent comme une petite pause.'],
    drills: build('dict-b1-das-dass', 'vocabulaire', [
      { de: 'Ich glaube, dass er morgen kommt.', fr: 'Je crois qu’il vient demain.', e: 'dass = que, après glauben. « dieses » serait impossible ici.' },
      { de: 'Das ist das Buch, das ich suche.', fr: 'C’est le livre que je cherche.', e: 'Le dernier das reprend das Buch : on pourrait dire welches → das.' },
      { de: 'Ich weiß, dass das nicht stimmt.', fr: 'Je sais que ce n’est pas vrai.', e: 'D’abord dass = que, puis das = cela.' },
      { de: 'Wir sind seit Montag hier.', fr: 'Nous sommes ici depuis lundi.', e: 'seit = depuis, avec t.' },
      { de: 'Seid ihr heute im Büro?', fr: 'Êtes-vous au bureau aujourd’hui ?', e: 'ihr seid = vous êtes, avec d.' },
      { de: 'Das Kind, das dort spielt, ist mein Sohn.', fr: 'L’enfant qui joue là-bas est mon fils.', e: 'Le deuxième das reprend das Kind : on pourrait dire welches → das.' },
      { de: 'Wir hoffen, dass das Wetter schön bleibt.', fr: 'Nous espérons que le temps restera beau.', e: 'dass = que, puis das = l’article de Wetter.' },
    ]),
  },
  {
    id: 'dict-b2-tatsache-wunsch',
    conceptId: 'dict-b2-tatsache-wunsch',
    level: 'B2',
    title: 'Réel ou imaginé ?',
    contrast: 'hatte, hätte · wurde, würde · konnten, könnten',
    objective: 'Entendre le tréma qui fait passer du passé à l’hypothèse.',
    tips: ['Sans tréma : passé réel (hatte = avait).', 'Avec tréma : hypothèse ou politesse (hätte = aurait).', 'Les mots autour aident : gestern annonce le passé, gern le souhait.'],
    drills: build('dict-b2-tatsache-wunsch', 'verbe', [
      { de: 'Ich hätte gern mehr Zeit.', fr: 'J’aimerais avoir plus de temps.', e: 'Souhait → hätte, avec ä.' },
      { de: 'Er hatte gestern keine Zeit.', fr: 'Il n’avait pas le temps hier.', e: 'Passé réel → hatte, sans tréma.' },
      { de: 'Der Vorschlag wurde gestern geändert.', fr: 'La proposition a été modifiée hier.', e: 'Passif au passé → wurde, sans tréma.' },
      { de: 'Ich würde den Vorschlag ändern.', fr: 'Je modifierais la proposition.', e: 'Hypothèse → würde, avec ü.' },
      { de: 'Wir könnten morgen anrufen.', fr: 'Nous pourrions appeler demain.', e: 'Possibilité → könnten, avec ö.' },
      { de: 'Wir konnten gestern nicht kommen.', fr: 'Nous n’avons pas pu venir hier.', e: 'Passé réel → konnten, sans tréma.' },
      { de: 'Das wäre eine gute Lösung.', fr: 'Ce serait une bonne solution.', e: 'Hypothèse → wäre, avec ä.' },
      { de: 'Er war mit der Lösung zufrieden.', fr: 'Il était satisfait de la solution.', e: 'Passé réel → war.' },
    ]),
  },
  {
    id: 'dict-b2-lange-woerter',
    conceptId: 'dict-b2-lange-woerter',
    level: 'B2',
    title: 'Découper les longs mots',
    contrast: 'Voraussetzung, Verantwortung',
    objective: 'Écrire d’un trait les grands noms abstraits des débats.',
    tips: ['Découpe : Vor-aus-setz-ung, Ver-antwort-ung.', 'Les noms en -ung sont féminins : die Voraussetzung, die Verantwortung.', 'Un nom composé s’écrit en un seul mot : Arbeitsmarkt.'],
    drills: build('dict-b2-lange-woerter', 'vocabulaire', [
      { de: 'Die Entscheidung hat Auswirkungen auf die Umwelt.', fr: 'La décision a des effets sur l’environnement.', e: 'Ent-scheid-ung ; Aus-wirk-ungen.' },
      { de: 'Der Arbeitsmarkt verändert sich schnell.', fr: 'Le marché du travail change vite.', e: 'Arbeit-s-markt : un seul mot, avec un s de liaison.' },
      { de: 'Wir müssen die Verantwortung übernehmen.', fr: 'Nous devons assumer la responsabilité.', e: 'Ver-antwort-ung ; über-nehmen.' },
      { de: 'Die Voraussetzungen haben sich geändert.', fr: 'Les conditions préalables ont changé.', e: 'Vor-aus-setz-ungen : un seul r, deux s.' },
      { de: 'Das Ergebnis der Studie überrascht viele Experten.', fr: 'Le résultat de l’étude surprend beaucoup d’experts.', e: 'Er-geb-nis ; über-rascht : deux r.' },
      { de: 'Diese Herausforderung erfordert viel Geduld.', fr: 'Ce défi demande beaucoup de patience.', e: 'Her-aus-forder-ung ; er-fordert.' },
    ]),
  },
  {
    id: 'dict-c1-lange-saetze',
    conceptId: 'dict-c1-lange-saetze',
    level: 'C1',
    title: 'Garder une longue phrase en tête',
    contrast: 'phrases d’article ou de conférence',
    objective: 'Retenir une phrase dense et la restituer sans perdre les terminaisons.',
    tips: ['Écoute une fois sans écrire, pour comprendre la structure.', 'À la deuxième écoute, note les mots qui portent le sens.', 'Complète les articles et les terminaisons avec la grammaire.'],
    drills: build('dict-c1-lange-saetze', 'terminaison', [
      { de: 'Der von der Firma vorgelegte Entwurf stößt auf Widerspruch.', fr: 'Le projet présenté par l’entreprise se heurte à des objections.', e: 'der … Entwurf encadre le groupe : von der Firma vorgelegte.' },
      { de: 'Trotz aller Einwände wurde das Verfahren nicht geändert.', fr: 'Malgré toutes les objections, la procédure n’a pas été modifiée.', e: 'trotz + génitif pluriel : aller Einwände.' },
      { de: 'Er behauptet, von dem Fehler nichts gewusst zu haben.', fr: 'Il affirme n’avoir rien su de l’erreur.', e: 'von + datif : dem ; à la fin, participe + zu haben.' },
      { de: 'Zwar ist der Aufwand groß, aber das Ergebnis überzeugt.', fr: 'L’effort est certes important, mais le résultat est convaincant.', e: 'zwar …, aber : la seconde partie porte l’idée principale.' },
      { de: 'Je mehr Quellen man vergleicht, desto klarer wird der Zusammenhang.', fr: 'Plus on compare de sources, plus le lien devient clair.', e: 'je + verbe à la fin ; desto + comparatif + verbe.' },
      { de: 'Die Experten dürften sich auf einen Kompromiss einigen.', fr: 'Les experts devraient vraisemblablement s’accorder sur un compromis.', e: 'dürften, avec ü : forte probabilité ; auf + accusatif : einen.' },
    ]),
  },
];

const ITEM_BY_MODEL = new Map(DICTATION_UNITS.flatMap((u) => u.drills).map((d) => [d.accepted[0], d]));

/** Retrouve la dictée d'une phrase du carnet d'erreurs, pour pouvoir la réécouter. */
export function findDictationItem(modelSentence: string): DrillItem | undefined {
  return ITEM_BY_MODEL.get(modelSentence);
}
