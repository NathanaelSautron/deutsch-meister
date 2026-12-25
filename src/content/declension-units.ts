import type { DrillItem } from '../components/DrillRunner';
import type { ErrorCategory, Level } from '../domain/schemas';

/**
 * Module « Déclinaisons » : progression A1 → B2, une notion par unité.
 * Chaque phrase porte sa traduction française, qui ne révèle jamais la réponse
 * (ni le genre allemand, ni la forme casuelle) : elle sert uniquement à comprendre le sens.
 * Contenu rédigé par IA et relu (genres, terminaisons, rections vérifiés à la main) — à valider.
 */

export interface DeclensionUnit {
  id: string;
  conceptId: string;
  level: Level;
  title: string;
  technicalHint: string;
  objective: string;
  rule: string[];
  table?: { headers: string[]; rows: string[][] };
  frenchTrap: string;
  /** Unités à connaître avant (recommandation, jamais un blocage). */
  prerequisites: string[];
  drills: DrillItem[];
}

interface RawDrill {
  s: string; // phrase avec ___
  fr: string; // traduction
  a: string[]; // réponses acceptées
  e: string; // règle
  o?: string[]; // options (QCM) ; absent = à écrire
  cue?: string;
  cat?: ErrorCategory;
  i?: string; // consigne
}

const PLURAL_NOUNS = new Set(['Kinder', 'Gäste', 'Eltern']);
const GENDER_LABEL: Record<string, string> = { der: 'masc.', die: 'fém.', das: 'neutre' };

/**
 * « der Kaffee » → « Kaffee · masc. » : l'indice donne le genre sans jamais afficher
 * un article qui pourrait être la réponse (ex. die Tasche → die à l'accusatif).
 */
export function genderCue(cue?: string): string | undefined {
  if (!cue) return cue;
  const m = /^(der|die|das) (\S+)$/.exec(cue);
  if (!m) return cue;
  const [, art, noun] = m;
  if (art === 'die' && PLURAL_NOUNS.has(noun)) return `${noun} · pluriel`;
  return `${noun} · ${GENDER_LABEL[art]}`;
}

function build(conceptId: string, prefix: string, defaultInstruction: string, defaultCat: ErrorCategory, raw: RawDrill[]): DrillItem[] {
  return raw.map((r, idx) => ({
    id: `${prefix}-${idx + 1}`,
    conceptId,
    instruction: r.i ?? (r.o ? defaultInstruction : 'Écris le mot manquant :'),
    sentence: r.s,
    cue: genderCue(r.cue),
    translationFr: r.fr,
    options: r.o,
    accepted: r.a,
    explanation: r.e,
    errorCategory: r.cat ?? defaultCat,
  }));
}

export const DECLENSION_UNITS: DeclensionUnit[] = [
  // ------------------------------------------------------------------ A1
  {
    id: 'u-genre',
    conceptId: 'decl-a1-genre',
    level: 'A1',
    title: 'der, die ou das ? Le genre et le sujet',
    technicalHint: 'genre + nominatif',
    objective: 'Choisir l’article du sujet (nominatif) en repérant le genre du nom.',
    rule: [
      'Chaque nom allemand a un genre : der (masculin ▲), die (féminin ●), das (neutre ■). Au pluriel, toujours die.',
      'Le sujet de la phrase est au nominatif : on utilise l’article tel qu’il est dans le dictionnaire.',
      'Indices fiables : -chen / -lein → das ; -ung, -heit, -keit, -schaft, -ion → die ; mot composé → genre du dernier mot.',
    ],
    table: {
      headers: ['Nominatif', '▲ Masc.', '● Fém.', '■ Neutre', '◆◆ Pluriel'],
      rows: [
        ['défini', 'der', 'die', 'das', 'die'],
        ['indéfini', 'ein', 'eine', 'ein', '—'],
      ],
    },
    frenchTrap: 'Le genre français ne sert à rien : la gare → der Bahnhof, la table → der Tisch, le livre → das Buch. Apprends toujours le nom AVEC son article.',
    prerequisites: [],
    drills: build('decl-a1-genre', 'ug', 'Choisis l’article :', 'genre', [
      { s: '___ Tisch ist groß.', fr: 'La table est grande.', o: ['Der', 'Die', 'Das'], a: ['Der'], e: '« Tisch » est masculin (der Tisch) et sujet → nominatif masculin : der.' },
      { s: '___ Buch ist neu.', fr: 'Le livre est neuf.', o: ['Der', 'Die', 'Das'], a: ['Das'], e: '« Buch » est neutre (das Buch) ; sujet → das.' },
      { s: '___ Zeitung liegt dort.', fr: 'Le journal est posé là-bas.', o: ['Der', 'Die', 'Das'], a: ['Die'], e: 'Les noms en -ung sont toujours féminins : die Zeitung.' },
      { s: '___ Brötchen ist frisch.', fr: 'Le petit pain est frais.', o: ['Der', 'Die', 'Das'], a: ['Das'], e: '-chen, qui forme des diminutifs, donne toujours un neutre : das Brötchen.' },
      { s: 'Wie heißt ___ Mädchen?', fr: 'Comment s’appelle la fillette ?', o: ['der', 'die', 'das'], a: ['das'], e: '-chen → neutre, même pour une fille : das Mädchen.' },
      { s: '___ Haustür ist offen.', fr: 'La porte d’entrée est ouverte.', o: ['Der', 'Die', 'Das'], a: ['Die'], e: 'Dans un mot composé, le dernier élément donne le genre : die Tür → die Haustür.' },
      { s: '___ Freiheit ist wichtig.', fr: 'La liberté est importante.', o: ['Der', 'Die', 'Das'], a: ['Die'], e: 'Les noms en -heit / -keit sont féminins : die Freiheit.' },
      { s: '___ Kinder spielen im Garten.', fr: 'Les enfants jouent dans le jardin.', o: ['Der', 'Die', 'Das'], a: ['Die'], e: 'Au pluriel, l’article du nominatif est toujours die, quel que soit le genre.' },
      { s: 'Wo ist ___ Bahnhof?', fr: 'Où est la gare ?', a: ['der'], e: '« Bahnhof » est masculin (der Bahnhof), même si « gare » est féminin en français.' },
      { s: 'Das ist ___ Lampe.', cue: 'die Lampe', fr: 'C’est une lampe.', a: ['eine'], e: 'Après « sein » (être), on reste au nominatif ; féminin indéfini → eine.' },
    ]),
  },
  {
    id: 'u-akkusativ',
    conceptId: 'decl-a1-akkusativ',
    level: 'A1',
    title: 'Pourquoi der devient den ?',
    technicalHint: 'accusatif : der, ein, kein',
    objective: 'Mettre le complément d’objet direct à l’accusatif (seul le masculin change).',
    rule: [
      'Le complément d’objet direct (ce que l’on voit, achète, a, cherche…) est à l’accusatif.',
      'Seul le masculin change : der → den, ein → einen, kein → keinen. Féminin, neutre et pluriel ne bougent pas.',
      'Après « sein » (être) et « werden », jamais d’accusatif : Das ist ein Tisch.',
      'Verbes courants + accusatif : haben, brauchen, kaufen, sehen, suchen, finden, trinken, essen, es gibt.',
    ],
    table: {
      headers: ['', '▲ Masc.', '● Fém.', '■ Neutre', '◆◆ Pluriel'],
      rows: [
        ['Nominatif', 'der / ein / kein', 'die / eine / keine', 'das / ein / kein', 'die / – / keine'],
        ['Accusatif', 'den / einen / keinen', 'die / eine / keine', 'das / ein / kein', 'die / – / keine'],
      ],
    },
    frenchTrap: 'En français rien ne change entre sujet et complément ; en allemand, le masculin se marque toujours : Ich habe einen Bruder.',
    prerequisites: ['u-genre'],
    drills: build('decl-a1-akkusativ', 'uak', 'Choisis la bonne forme :', 'cas', [
      { s: 'Ich trinke ___ Kaffee.', cue: 'der Kaffee', fr: 'Je bois un café.', o: ['ein', 'eine', 'einen'], a: ['einen'], e: '« trinken » + accusatif ; masculin → einen.' },
      { s: 'Ich finde ___ Schlüssel nicht.', cue: 'der Schlüssel', fr: 'Je ne trouve pas la clé.', o: ['der', 'den', 'dem'], a: ['den'], e: 'Complément d’objet direct masculin → den.' },
      { s: 'Wir haben ___ Auto.', cue: 'das Auto', fr: 'Nous n’avons pas de voiture.', o: ['kein', 'keinen', 'keine'], a: ['kein'], e: 'Neutre : l’accusatif est identique au nominatif → kein.' },
      { s: 'Ich habe ___ Bruder.', cue: 'der Bruder', fr: 'J’ai un frère.', a: ['einen'], e: '« haben » + accusatif ; masculin → einen.' },
      { s: 'Das ist ___ Tisch.', cue: 'der Tisch', fr: 'C’est une table.', o: ['ein', 'einen'], a: ['ein'], e: 'Après « sein », toujours le nominatif : ein Tisch (jamais einen).' },
      { s: 'Es gibt hier ___ Supermarkt.', cue: 'der Supermarkt', fr: 'Il y a un supermarché ici.', a: ['einen'], e: '« es gibt » est toujours suivi de l’accusatif → einen Supermarkt.' },
      { s: 'Ich kaufe ___ Tasche.', cue: 'die Tasche', fr: 'J’achète le sac.', o: ['die', 'den', 'der'], a: ['die'], e: 'Féminin : l’accusatif ne change pas → die Tasche.' },
      { s: 'Siehst du ___ Hund?', cue: 'der Hund', fr: 'Tu vois le chien ?', a: ['den'], e: '« sehen » + accusatif ; masculin défini → den.' },
      { s: 'Ich brauche ___ Stuhl.', cue: 'der Stuhl', fr: 'Je n’ai pas besoin de chaise.', o: ['kein', 'keine', 'keinen'], a: ['keinen'], e: '« kein » se décline comme « ein » : masculin accusatif → keinen.' },
    ]),
  },
  {
    id: 'u-pronoms-akk',
    conceptId: 'decl-a1-pronoms',
    level: 'A1',
    title: 'Le, la, me, te : les pronoms',
    technicalHint: 'pronoms personnels au nominatif et à l’accusatif',
    objective: 'Remplacer un nom par le bon pronom et le mettre à l’accusatif.',
    rule: [
      'Accusatif : ich → mich, du → dich, er → ihn, sie → sie, es → es, wir → uns, ihr → euch, sie / Sie → sie / Sie.',
      'er / sie / es suivent le genre ALLEMAND du nom : der Tisch → er, die Lampe → sie, das Buch → es.',
    ],
    table: {
      headers: ['Nominatif', 'ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'sie / Sie'],
      rows: [['Accusatif', 'mich', 'dich', 'ihn', 'sie', 'es', 'uns', 'euch', 'sie / Sie']],
    },
    frenchTrap: '« La table » se reprend par « er » (der Tisch), pas par « sie ».',
    prerequisites: ['u-akkusativ'],
    drills: build('decl-a1-pronoms', 'upa', 'Choisis le pronom :', 'cas', [
      { s: 'Kennst du ___?', cue: 'moi', fr: 'Tu me connais ?', o: ['ich', 'mich', 'mir'], a: ['mich'], e: '« kennen » + accusatif : ich → mich.' },
      { s: 'Ich liebe ___.', cue: 'toi', fr: 'Je t’aime.', a: ['dich'], e: 'Accusatif de « du » → dich.' },
      { s: 'Der Tisch ist neu. ___ ist schön.', fr: 'La table est neuve. Elle est belle.', o: ['Er', 'Sie', 'Es'], a: ['Er'], e: 'On reprend le genre allemand : der Tisch → er.' },
      { s: 'Wo ist der Schlüssel? Ich finde ___ nicht.', fr: 'Où est la clé ? Je ne la trouve pas.', o: ['er', 'ihn', 'ihm'], a: ['ihn'], e: 'der Schlüssel → er ; complément d’objet direct → accusatif : ihn.' },
      { s: 'Ich kaufe die Lampe. Ich finde ___ schön.', fr: 'J’achète la lampe. Je la trouve belle.', o: ['sie', 'ihn', 'es'], a: ['sie'], e: 'die Lampe → sie ; au féminin, l’accusatif ne change pas.' },
      { s: 'Das Buch? Ich lese ___ heute.', fr: 'Le livre ? Je le lis aujourd’hui.', o: ['er', 'ihn', 'es'], a: ['es'], e: 'das Buch → es (neutre, identique à l’accusatif).' },
      { s: 'Wir besuchen ___ morgen.', cue: 'vous (tutoiement pluriel)', fr: 'Nous venons vous voir demain.', a: ['euch'], e: 'Accusatif de « ihr » → euch.' },
      { s: 'Holst du ___ ab?', cue: 'nous', fr: 'Tu viens nous chercher ?', o: ['wir', 'uns', 'unser'], a: ['uns'], e: 'Accusatif de « wir » → uns.' },
    ]),
  },
  {
    id: 'u-possessifs',
    conceptId: 'decl-a1-possessifs',
    level: 'A1',
    title: 'mein, dein, sein, ihr…',
    technicalHint: 'déterminants possessifs',
    objective: 'Choisir le bon possessif et l’accorder comme « kein ».',
    rule: [
      'mein (mon), dein (ton), sein (son, à lui / à un objet masc. ou neutre), ihr (son, à elle / leur), unser (notre), euer (votre), Ihr (votre, politesse).',
      'Le possesseur choisit le mot (sein ou ihr) ; le nom possédé choisit la terminaison, exactement comme « kein » : meinen Bruder, meine Schwester, mein Kind, meine Eltern.',
      '« euer » perd son e quand il prend une terminaison : eure, euren.',
    ],
    frenchTrap: '« son père » se dit sein Vater (si c’est le père de Paul) mais ihr Vater (si c’est celui d’Anna).',
    prerequisites: ['u-akkusativ'],
    drills: build('decl-a1-possessifs', 'upo', 'Choisis le possessif :', 'terminaison', [
      { s: '___ Schwester lernt auch Deutsch.', cue: 'ma', fr: 'Ma sœur apprend aussi l’allemand.', a: ['Meine'], e: 'die Schwester, sujet → meine (comme keine).' },
      { s: 'Peter sucht ___ Handy.', cue: 'son (à Peter)', fr: 'Peter cherche son portable.', o: ['sein', 'ihr', 'seine'], a: ['sein'], e: 'Possesseur masculin → sein ; das Handy, accusatif neutre → sein (sans terminaison).' },
      { s: 'Anna besucht ___ Vater.', cue: 'son (à Anna)', fr: 'Anna rend visite à son père.', o: ['ihr', 'ihren', 'seinen'], a: ['ihren'], e: 'Possesseur féminin → ihr ; « besuchen » + accusatif, der Vater → ihren.' },
      { s: 'Wo sind ___ Eltern?', cue: 'tes', fr: 'Où sont tes parents ?', o: ['dein', 'deine', 'deinen'], a: ['deine'], e: 'Pluriel nominatif → deine.' },
      { s: 'Wir verkaufen ___ Auto.', cue: 'notre', fr: 'Nous vendons notre voiture.', a: ['unser'], e: 'das Auto, accusatif neutre → unser (sans terminaison).' },
      { s: 'Habt ihr ___ Schlüssel?', cue: 'votre (ihr)', fr: 'Vous avez votre clé ?', o: ['euer', 'euren', 'eure'], a: ['euren'], e: 'der Schlüssel, accusatif → -en ; euer perd son e : euren.' },
      { s: 'Die Kinder lieben ___ Lehrerin.', cue: 'leur', fr: 'Les enfants aiment leur institutrice.', o: ['ihre', 'ihren', 'seine'], a: ['ihre'], e: '« leur » = ihr ; die Lehrerin, accusatif féminin → ihre.' },
    ]),
  },
  // ------------------------------------------------------------------ A2
  {
    id: 'u-dativ',
    conceptId: 'decl-a2-dativ',
    level: 'A2',
    title: 'Quand utiliser dem, der, den (+n) ?',
    technicalHint: 'le datif',
    objective: 'Mettre au datif la personne à qui l’on donne, parle ou rend service.',
    rule: [
      'Le datif marque le destinataire (« à qui ? ») : geben, schenken, zeigen, erklären + datif pour la personne, accusatif pour la chose.',
      'Verbes qui veulent toujours le datif : helfen, danken, antworten, gefallen, gehören, schmecken.',
      'Formes : dem (masc. / neutre), der (fém.), den + -n (pluriel) ; einem / einer / einem ; possessifs : meinem / meiner / meinen.',
    ],
    table: {
      headers: ['Datif', '▲ Masc.', '● Fém.', '■ Neutre', '◆◆ Pluriel'],
      rows: [
        ['défini', 'dem', 'der', 'dem', 'den (+ -n)'],
        ['indéfini / kein', 'einem / keinem', 'einer / keiner', 'einem / keinem', '– / keinen (+ -n)'],
      ],
    },
    frenchTrap: '« Je remercie le prof » est direct en français, mais « danken » veut le datif : Ich danke dem Lehrer.',
    prerequisites: ['u-akkusativ'],
    drills: build('decl-a2-dativ', 'uda', 'Choisis la bonne forme :', 'cas', [
      { s: 'Ich helfe ___ Nachbarn.', cue: 'mein Nachbar', fr: 'J’aide mon voisin.', o: ['mein', 'meinen', 'meinem'], a: ['meinem'], e: '« helfen » + datif ; masculin → meinem (et Nachbar prend -n : dem Nachbarn).' },
      { s: 'Das Auto gehört ___ Frau.', cue: 'die Frau', fr: 'La voiture appartient à la femme.', o: ['die', 'der', 'dem'], a: ['der'], e: '« gehören » + datif ; féminin datif → der.' },
      { s: 'Ich schenke ___ Freundin ein Buch.', cue: 'meine Freundin', fr: 'J’offre un livre à mon amie.', a: ['meiner'], e: 'Destinataire → datif ; féminin → meiner.' },
      { s: 'Er dankt ___ Lehrer.', cue: 'der Lehrer', fr: 'Il remercie le professeur.', o: ['den', 'dem', 'der'], a: ['dem'], e: '« danken » + datif (pas d’accusatif !) ; masculin → dem.' },
      { s: 'Die Suppe schmeckt ___ Kindern.', cue: 'die Kinder', fr: 'Les enfants trouvent la soupe bonne.', o: ['die', 'der', 'den'], a: ['den'], e: 'Datif pluriel = den + nom en -n : den Kindern.' },
      { s: 'Wir antworten ___ Kunden.', cue: 'der Kunde', fr: 'Nous répondons au client.', a: ['dem'], e: '« antworten » + datif ; masculin → dem (et Kunde → Kunden).' },
      { s: 'Ich gebe ___ Kind einen Apfel.', cue: 'das Kind', fr: 'Je donne une pomme à l’enfant.', o: ['das', 'dem', 'den'], a: ['dem'], e: 'Destinataire neutre → dem ; la chose donnée (einen Apfel) est à l’accusatif.' },
      { s: 'Ich zeige ___ Gästen die Stadt.', cue: 'die Gäste', fr: 'Je fais visiter la ville aux invités.', a: ['den'], e: 'Destinataire pluriel → den + -n : den Gästen.' },
    ]),
  },
  {
    id: 'u-pronoms-dat',
    conceptId: 'decl-a2-pronoms-dativ',
    level: 'A2',
    title: 'mir, dir, ihm, ihr…',
    technicalHint: 'pronoms personnels au datif',
    objective: 'Utiliser les pronoms au datif avec helfen, gefallen, gehören, geben…',
    rule: [
      'Datif : ich → mir, du → dir, er → ihm, sie → ihr, es → ihm, wir → uns, ihr → euch, sie → ihnen, Sie → Ihnen.',
      'Expressions très fréquentes : Wie geht es dir ? · Das gefällt mir. · Kannst du mir helfen ?',
    ],
    table: {
      headers: ['Nominatif', 'ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'sie / Sie'],
      rows: [
        ['Accusatif', 'mich', 'dich', 'ihn', 'sie', 'es', 'uns', 'euch', 'sie / Sie'],
        ['Datif', 'mir', 'dir', 'ihm', 'ihr', 'ihm', 'uns', 'euch', 'ihnen / Ihnen'],
      ],
    },
    frenchTrap: '« Tu peux m’aider ? » : en allemand « helfen » veut le datif → Kannst du mir helfen ? (jamais *mich*).',
    prerequisites: ['u-pronoms-akk', 'u-dativ'],
    drills: build('decl-a2-pronoms-dativ', 'upd', 'Choisis le pronom :', 'cas', [
      { s: 'Kannst du ___ helfen?', cue: 'moi', fr: 'Tu peux m’aider ?', o: ['mich', 'mir', 'ich'], a: ['mir'], e: '« helfen » + datif : ich → mir.' },
      { s: 'Das Kleid gefällt ___.', cue: 'elle', fr: 'La robe lui plaît.', o: ['sie', 'ihr', 'ihm'], a: ['ihr'], e: '« gefallen » + datif ; sie → ihr.' },
      { s: 'Ich danke ___ für die Hilfe.', cue: 'vous (politesse)', fr: 'Je vous remercie de votre aide.', a: ['Ihnen'], e: '« danken » + datif ; Sie → Ihnen (avec majuscule).' },
      { s: 'Gehört das Fahrrad ___?', cue: 'lui', fr: 'Ce vélo est à lui ?', o: ['ihn', 'ihm', 'sein'], a: ['ihm'], e: '« gehören » + datif ; er → ihm.' },
      { s: 'Wie geht es ___?', cue: 'vous (tutoiement pluriel)', fr: 'Comment allez-vous ?', o: ['euch', 'ihr', 'euer'], a: ['euch'], e: '« Wie geht es … ? » + datif ; ihr → euch.' },
      { s: 'Der Kuchen schmeckt ___.', cue: 'nous', fr: 'Nous trouvons le gâteau bon.', a: ['uns'], e: '« schmecken » + datif ; wir → uns.' },
      { s: 'Ich gebe ___ das Buch.', cue: 'eux', fr: 'Je leur donne le livre.', o: ['sie', 'ihnen', 'ihr'], a: ['ihnen'], e: 'Destinataire pluriel → ihnen.' },
    ]),
  },
  {
    id: 'u-praepositionen',
    conceptId: 'decl-a2-praepositionen',
    level: 'A2',
    title: 'Après mit, für, in… quel cas ?',
    technicalHint: 'prépositions + accusatif, datif, mixtes',
    objective: 'Choisir le cas imposé par la préposition, et distinguer « où ? » de « vers où ? ».',
    rule: [
      'Toujours accusatif : durch, für, gegen, ohne, um.',
      'Toujours datif : aus, bei, mit, nach, seit, von, zu.',
      'Prépositions mixtes (in, an, auf, über, unter, vor, hinter, neben, zwischen) : position (« wo ? ») → datif ; déplacement vers (« wohin ? ») → accusatif.',
      'Contractions : in dem → im, in das → ins, an dem → am, zu dem → zum, zu der → zur.',
    ],
    table: {
      headers: ['Groupe', 'Prépositions', 'Exemple'],
      rows: [
        ['+ accusatif', 'durch, für, gegen, ohne, um', 'für meinen Vater'],
        ['+ datif', 'aus, bei, mit, nach, seit, von, zu', 'mit dem Bus'],
        ['mixte « wo ? »', 'in, an, auf… + datif', 'Ich bin in der Küche.'],
        ['mixte « wohin ? »', 'in, an, auf… + accusatif', 'Ich gehe in die Küche.'],
      ],
    },
    frenchTrap: 'Le français utilise la même préposition pour « je suis dans la cuisine » et « je vais dans la cuisine » ; l’allemand change de cas : in der Küche / in die Küche.',
    prerequisites: ['u-dativ'],
    drills: build('decl-a2-praepositionen', 'upr', 'Choisis la bonne forme :', 'cas', [
      { s: 'Das Geschenk ist für ___ Vater.', cue: 'mein Vater', fr: 'Le cadeau est pour mon père.', o: ['meinen', 'meinem', 'mein'], a: ['meinen'], e: '« für » + accusatif ; masculin → meinen.' },
      { s: 'Ich fahre mit ___ Bus.', cue: 'der Bus', fr: 'Je prends le bus.', o: ['den', 'dem', 'der'], a: ['dem'], e: '« mit » + datif ; masculin → dem.' },
      { s: 'Das Buch liegt auf ___ Tisch.', cue: 'der Tisch', fr: 'Le livre est posé sur la table.', o: ['den', 'dem', 'der'], a: ['dem'], e: 'Position, sans déplacement (« wo ? ») → datif : auf dem Tisch.' },
      { s: 'Ich lege das Buch auf ___ Tisch.', cue: 'der Tisch', fr: 'Je pose le livre sur la table.', o: ['den', 'dem', 'der'], a: ['den'], e: 'Déplacement vers (« wohin ? ») → accusatif : auf den Tisch.' },
      { s: 'Wir gehen ohne ___ Freund ins Kino.', cue: 'unser Freund', fr: 'Nous allons au cinéma sans notre ami.', a: ['unseren', 'unsren', 'unsern'], e: '« ohne » + accusatif ; masculin → unseren.' },
      { s: 'Ich gehe jetzt in ___ Küche.', cue: 'die Küche', fr: 'Je vais maintenant à la cuisine.', o: ['die', 'der', 'den'], a: ['die'], e: 'Déplacement (« wohin ? ») → accusatif ; féminin → die.' },
      { s: 'Ich bin in ___ Küche.', cue: 'die Küche', fr: 'Je suis à la cuisine.', o: ['die', 'der', 'dem'], a: ['der'], e: 'Position (« wo ? ») → datif ; féminin → der.' },
      { s: 'Sie wohnt seit ___ Jahr in Wien.', cue: 'ein Jahr', fr: 'Elle habite à Vienne depuis un an.', a: ['einem'], e: '« seit » + datif ; neutre → einem.' },
      { s: 'Das Bild hängt an ___ Wand.', cue: 'die Wand', fr: 'Le tableau est accroché au mur.', o: ['die', 'der', 'den'], a: ['der'], e: 'Position (« wo ? ») → datif ; die Wand → an der Wand.' },
      { s: 'Das Buch liegt auf ___ Bett.', cue: 'das Bett', fr: 'Le livre est posé sur le lit.', o: ['das', 'dem', 'den'], a: ['dem'], e: 'Position (« wo ? ») → datif neutre : dem.' },
    ]),
  },
  // ------------------------------------------------------------------ A2 → B1 : adjectifs
  {
    id: 'u-adj-faible',
    conceptId: 'decl-b1-adj-faible',
    level: 'A2',
    title: 'Adjectif après der, die, das',
    technicalHint: 'déclinaison faible de l’adjectif',
    objective: 'Accorder l’adjectif placé après un article défini (-e ou -en).',
    rule: [
      'Après der / die / das (et dieser, jeder, welcher…), l’article porte déjà le genre et le cas : l’adjectif ne prend que -e ou -en.',
      '-e : nominatif singulier (les trois genres) et accusatif féminin et neutre.',
      '-en : partout ailleurs (accusatif masculin, datif, génitif et tout le pluriel).',
    ],
    table: {
      headers: ['Faible', '▲ Masc.', '● Fém.', '■ Neutre', '◆◆ Pluriel'],
      rows: [
        ['Nominatif', 'der alte Mann', 'die alte Frau', 'das alte Haus', 'die alten Leute'],
        ['Accusatif', 'den alten Mann', 'die alte Frau', 'das alte Haus', 'die alten Leute'],
        ['Datif', 'dem alten Mann', 'der alten Frau', 'dem alten Haus', 'den alten Leuten'],
        ['Génitif', 'des alten Mannes', 'der alten Frau', 'des alten Hauses', 'der alten Leute'],
      ],
    },
    frenchTrap: 'L’adjectif épithète se place toujours AVANT le nom et s’accorde ; l’adjectif attribut (après sein) ne s’accorde jamais : Der Mann ist alt.',
    prerequisites: ['u-akkusativ', 'u-dativ'],
    drills: build('decl-b1-adj-faible', 'uaf', 'Choisis la terminaison :', 'terminaison', [
      { s: 'Der ___ Mann wohnt hier.', cue: 'alt', fr: 'Le vieil homme habite ici.', o: ['alte', 'alten', 'alter'], a: ['alte'], e: 'Après der, nominatif singulier → -e.' },
      { s: 'Ich kenne den ___ Mann.', cue: 'alt', fr: 'Je connais le vieil homme.', o: ['alte', 'alten', 'alter'], a: ['alten'], e: 'Accusatif masculin → -en.' },
      { s: 'Die ___ Wohnung ist teuer.', cue: 'neu', fr: 'Le nouvel appartement est cher.', a: ['neue'], e: 'Après die, nominatif singulier → -e (die Wohnung est féminin).' },
      { s: 'Ich helfe dem ___ Kind.', cue: 'klein', fr: 'J’aide le petit enfant.', o: ['kleine', 'kleinen', 'kleines'], a: ['kleinen'], e: 'Datif → toujours -en après un article défini.' },
      { s: 'Die ___ Kinder spielen.', cue: 'klein', fr: 'Les petits enfants jouent.', o: ['kleine', 'kleinen', 'kleiner'], a: ['kleinen'], e: 'Pluriel après die → -en (même au nominatif).' },
      { s: 'Ich nehme das ___ Kleid.', cue: 'rot', fr: 'Je prends la robe rouge.', a: ['rote'], e: 'Accusatif neutre après das → -e (das Kleid est neutre).' },
      { s: 'Mit dieser ___ Methode lernst du schnell.', cue: 'neu', fr: 'Avec cette nouvelle méthode, tu apprends vite.', o: ['neue', 'neuen', 'neuer'], a: ['neuen'], e: '« mit » + datif ; après dieser (comme der) → -en.' },
      { s: 'Das ist die Meinung des ___ Lehrers.', cue: 'jung', fr: 'C’est l’avis du jeune professeur.', o: ['junge', 'jungen', 'junges'], a: ['jungen'], e: 'Génitif → -en après un article défini.' },
    ]),
  },
  {
    id: 'u-adj-mixte',
    conceptId: 'decl-b1-adj-mixte',
    level: 'B1',
    title: 'Adjectif après ein, kein, mein',
    technicalHint: 'déclinaison mixte de l’adjectif',
    objective: 'Accorder l’adjectif après ein / kein / un possessif (-er, -es, -e ou -en).',
    rule: [
      'ein, kein et les possessifs n’ont pas de terminaison au nominatif masculin et au nominatif / accusatif neutre : c’est alors l’adjectif qui montre le genre (-er, -es).',
      'Ailleurs, la règle est celle de la déclinaison faible : -e (nom. / acc. féminin) ou -en.',
    ],
    table: {
      headers: ['Mixte', '▲ Masc.', '● Fém.', '■ Neutre', '◆◆ Pluriel'],
      rows: [
        ['Nominatif', 'ein neuer Tisch', 'eine neue Lampe', 'ein neues Auto', 'keine neuen Autos'],
        ['Accusatif', 'einen neuen Tisch', 'eine neue Lampe', 'ein neues Auto', 'keine neuen Autos'],
        ['Datif', 'einem neuen Tisch', 'einer neuen Lampe', 'einem neuen Auto', 'keinen neuen Autos'],
        ['Génitif', 'eines neuen Tisches', 'einer neuen Lampe', 'eines neuen Autos', 'keiner neuen Autos'],
      ],
    },
    frenchTrap: 'Pense « qui porte le genre ? » : si l’article ne le montre pas (ein), l’adjectif doit le faire (ein neuer Tisch).',
    prerequisites: ['u-adj-faible', 'u-possessifs'],
    drills: build('decl-b1-adj-mixte', 'uam', 'Choisis la terminaison :', 'terminaison', [
      { s: 'Das ist ein ___ Tisch.', cue: 'neu', fr: 'C’est une nouvelle table.', o: ['neue', 'neuen', 'neuer'], a: ['neuer'], e: '« ein » ne montre pas le masculin → l’adjectif prend -er.' },
      { s: 'Ich habe ein ___ Auto.', cue: 'schnell', fr: 'J’ai une voiture rapide.', o: ['schnelle', 'schnellen', 'schnelles'], a: ['schnelles'], e: 'Neutre accusatif après ein → -es.' },
      { s: 'Er hat einen ___ Hund.', cue: 'groß', fr: 'Il a un grand chien.', a: ['großen'], e: 'Accusatif masculin : einen porte déjà la marque → -en.' },
      { s: 'Sie trägt eine ___ Jacke.', cue: 'warm', fr: 'Elle porte une veste chaude.', o: ['warme', 'warmen', 'warmer'], a: ['warme'], e: 'Féminin accusatif → -e.' },
      { s: 'Mein ___ Bruder heißt Paul.', cue: 'klein', fr: 'Mon petit frère s’appelle Paul.', a: ['kleiner'], e: '« mein » ne montre pas le masculin au nominatif → -er.' },
      { s: 'Wir wohnen in einer ___ Stadt.', cue: 'schön', fr: 'Nous habitons dans une belle ville.', o: ['schöne', 'schönen', 'schöner'], a: ['schönen'], e: 'Datif (position avec « in ») → -en.' },
      { s: 'Ich habe keine ___ Ideen.', cue: 'gut', fr: 'Je n’ai pas de bonnes idées.', o: ['gute', 'guten', 'guter'], a: ['guten'], e: 'Pluriel après keine → -en.' },
      { s: 'Das ist das Haus meines ___ Onkels.', cue: 'reich', fr: 'C’est la maison de mon oncle riche.', o: ['reiche', 'reichen', 'reiches'], a: ['reichen'], e: 'Génitif → -en.' },
    ]),
  },
  {
    id: 'u-adj-fort',
    conceptId: 'decl-b1-adj-fort',
    level: 'B1',
    title: 'Adjectif sans article',
    technicalHint: 'déclinaison forte de l’adjectif',
    objective: 'Accorder un adjectif qui n’a aucun article devant lui.',
    rule: [
      'Sans article, l’adjectif prend la terminaison qu’aurait l’article défini : der → guter Wein, die → frische Milch, das → kaltes Wasser, dem → mit kaltem Wasser.',
      'Seule exception : génitif masculin et neutre en -en (trotz schlechten Wetters).',
      'Très fréquent avec les matières, les pluriels sans article et les formules : Mit freundlichen Grüßen.',
    ],
    table: {
      headers: ['Forte', '▲ Masc.', '● Fém.', '■ Neutre', '◆◆ Pluriel'],
      rows: [
        ['Nominatif', '-er', '-e', '-es', '-e'],
        ['Accusatif', '-en', '-e', '-es', '-e'],
        ['Datif', '-em', '-er', '-em', '-en'],
        ['Génitif', '-en', '-er', '-en', '-er'],
      ],
    },
    frenchTrap: '« du lait », « de l’eau » : le français met un article partitif, l’allemand n’en met pas, donc l’adjectif porte toute la marque.',
    prerequisites: ['u-adj-mixte'],
    drills: build('decl-b1-adj-fort', 'uas', 'Choisis la terminaison :', 'terminaison', [
      { s: '___ Wein ist teuer.', cue: 'gut', fr: 'Le bon vin coûte cher.', o: ['Gute', 'Guter', 'Gutes'], a: ['Guter'], e: 'Sans article, masculin nominatif → -er (comme der).' },
      { s: 'Ich trinke ___ Wasser.', cue: 'kalt', fr: 'Je bois de l’eau froide.', o: ['kalte', 'kaltes', 'kalten'], a: ['kaltes'], e: 'das Wasser, accusatif sans article → -es (comme das).' },
      { s: 'Wir kaufen ___ Milch.', cue: 'frisch', fr: 'Nous achetons du lait frais.', a: ['frische'], e: 'die Milch, accusatif sans article → -e (comme die).' },
      { s: 'Er trinkt Tee mit ___ Milch.', cue: 'warm', fr: 'Il boit du thé avec du lait chaud.', o: ['warme', 'warmer', 'warmem'], a: ['warmer'], e: '« mit » + datif ; féminin sans article → -er (comme der).' },
      { s: 'Ich wasche das Gemüse mit ___ Wasser.', cue: 'kalt', fr: 'Je lave les légumes à l’eau froide.', o: ['kaltem', 'kalten', 'kaltes'], a: ['kaltem'], e: 'Datif neutre sans article → -em (comme dem).' },
      { s: 'Hier gibt es ___ Brötchen.', cue: 'frisch, pluriel', fr: 'Ici, il y a des petits pains frais.', a: ['frische'], e: 'Pluriel accusatif sans article → -e (comme die).' },
      { s: 'Ich treffe heute ___ Freunde.', cue: 'alt', fr: 'Je retrouve de vieux amis aujourd’hui.', o: ['alte', 'alten', 'alter'], a: ['alte'], e: 'Pluriel accusatif sans article → -e.' },
      { s: 'Trotz ___ Wetters gehen wir spazieren.', cue: 'schlecht', fr: 'Malgré le mauvais temps, nous allons nous promener.', o: ['schlechtes', 'schlechten', 'schlechtem'], a: ['schlechten'], e: 'Exception : génitif masculin / neutre sans article → -en (le nom porte déjà le -s).' },
      { s: 'Mit ___ Grüßen', cue: 'freundlich', fr: 'Cordialement (formule de fin de lettre)', o: ['freundliche', 'freundlichen', 'freundlicher'], a: ['freundlichen'], e: '« mit » + datif pluriel sans article → -en. C’est la formule habituelle à la fin d’une lettre formelle.' },
    ]),
  },
  {
    id: 'u-genitiv',
    conceptId: 'decl-b1-genitiv',
    level: 'B1',
    title: 'des Vaters, der Mutter : le génitif',
    technicalHint: 'génitif et prépositions wegen, trotz, während',
    objective: 'Exprimer l’appartenance et employer wegen / trotz / während avec le génitif.',
    rule: [
      'Le génitif exprime l’appartenance (« de ») : des + nom en -(e)s (masc. / neutre), der (fém. et pluriel).',
      'Prépositions + génitif : wegen, trotz, während, statt, innerhalb, außerhalb.',
      'À l’oral on entend souvent « von + datif » (das Auto von meinem Vater), mais le génitif est attendu à l’écrit dès B1.',
    ],
    table: {
      headers: ['Génitif', '▲ Masc.', '● Fém.', '■ Neutre', '◆◆ Pluriel'],
      rows: [
        ['défini', 'des Vaters', 'der Mutter', 'des Kindes', 'der Eltern'],
        ['indéfini', 'eines Vaters', 'einer Mutter', 'eines Kindes', '—'],
      ],
    },
    frenchTrap: '« du sac » : on pense « du » = masculin, mais die Tasche est féminin → der Tasche.',
    prerequisites: ['u-dativ'],
    drills: build('decl-b1-genitiv', 'uge', 'Choisis la bonne forme :', 'cas', [
      { s: 'Das ist das Auto ___ Vaters.', cue: 'der Vater', fr: 'C’est la voiture du père.', o: ['des', 'dem', 'der'], a: ['des'], e: 'Génitif masculin → des (+ -s sur le nom : Vaters).' },
      { s: 'Die Farbe ___ Tasche gefällt mir.', cue: 'die Tasche', fr: 'La couleur du sac me plaît.', a: ['der'], e: 'Génitif féminin → der (le nom ne change pas).' },
      { s: 'Wegen ___ Regens bleiben wir zu Hause.', cue: 'der Regen', fr: 'À cause de la pluie, nous restons à la maison.', o: ['dem', 'des', 'den'], a: ['des'], e: '« wegen » + génitif ; masculin → des Regens.' },
      { s: 'Trotz ___ schnellen Entwicklung gibt es noch offene Fragen.', cue: 'die Entwicklung', fr: 'Malgré l’évolution rapide, des questions restent ouvertes.', o: ['die', 'der', 'des'], a: ['der'], e: '« trotz » + génitif ; féminin → der.' },
      { s: 'Während ___ Sommers arbeite ich viel.', cue: 'der Sommer', fr: 'Pendant l’été, je travaille beaucoup.', a: ['des'], e: '« während » + génitif ; masculin → des Sommers.' },
      { s: 'Das ist das Zimmer ___ Kinder.', cue: 'die Kinder', fr: 'C’est la chambre des enfants.', o: ['der', 'den', 'des'], a: ['der'], e: 'Génitif pluriel → der.' },
      { s: 'Wegen ___ langen Staus kamen wir zu spät.', cue: 'der Stau', fr: 'À cause du long embouteillage, nous sommes arrivés en retard.', o: ['dem', 'des', 'der'], a: ['des'], e: '« wegen » + génitif ; masculin → des (langen Staus).' },
    ]),
  },
  // ------------------------------------------------------------------ B2
  {
    id: 'u-n-deklination',
    conceptId: 'decl-b2-n-deklination',
    level: 'B2',
    title: 'dem Kunden, den Studenten : la n-déclinaison',
    technicalHint: 'masculins faibles, n-Deklination',
    objective: 'Ajouter le -(e)n des masculins faibles à tous les cas sauf le nominatif.',
    rule: [
      'Certains masculins prennent -(e)n à l’accusatif, au datif et au génitif singuliers : der Kunde → den / dem / des Kunden.',
      'Qui ? Surtout des êtres vivants : noms en -e (Kunde, Kollege, Experte, Junge), en -ent / -ant / -ist (Student, Praktikant, Journalist), et Mensch, Herr (→ Herrn), Nachbar, Bauer.',
      'Quelques noms abstraits ajoutent -ns au génitif : der Name → des Namens, der Gedanke → des Gedankens.',
    ],
    frenchTrap: 'Au nominatif singulier, PAS de -n : Der Kunde ist zufrieden. C’est l’erreur inverse la plus fréquente à l’examen.',
    prerequisites: ['u-dativ', 'u-genitiv'],
    drills: build('decl-b2-n-deklination', 'und', 'Choisis la forme du nom :', 'terminaison', [
      { s: 'Ich habe dem ___ das Angebot geschickt.', cue: 'der Kunde', fr: 'J’ai envoyé l’offre au client.', a: ['Kunden'], e: 'n-déclinaison : datif singulier → dem Kunden.' },
      { s: 'Kennst du den ___?', cue: 'der Student', fr: 'Tu connais l’étudiant ?', o: ['Student', 'Studenten', 'Students'], a: ['Studenten'], e: 'Nom en -ent → masculin faible : accusatif den Studenten.' },
      { s: 'Wir brauchen einen ___.', cue: 'der Experte', fr: 'Nous avons besoin d’un expert.', o: ['Experte', 'Experten', 'Expertes'], a: ['Experten'], e: 'Nom en -e → accusatif einen Experten.' },
      { s: 'Ich schreibe ___ Schmidt eine E-Mail.', cue: 'Herr Schmidt', fr: 'J’écris un e-mail à M. Schmidt.', a: ['Herrn'], e: '« Herr » → Herrn à l’accusatif, au datif et au génitif.' },
      { s: 'Der Arzt hilft dem ___.', cue: 'der Patient', fr: 'Le médecin aide le patient.', o: ['Patient', 'Patienten', 'Patiente'], a: ['Patienten'], e: '« helfen » + datif ; Patient (-ent) → dem Patienten.' },
      { s: 'Wie lautet die Meinung des ___?', cue: 'der Journalist', fr: 'Quel est l’avis du journaliste ?', o: ['Journalists', 'Journalisten', 'Journalist'], a: ['Journalisten'], e: 'Génitif d’un masculin faible : -en, jamais -s → des Journalisten.' },
      { s: 'Ich kenne seinen ___ nicht.', cue: 'der Name', fr: 'Je ne connais pas son nom.', o: ['Name', 'Namen', 'Namens'], a: ['Namen'], e: 'Accusatif → Namen (le génitif serait des Namens).' },
      { s: 'Der ___ ist sehr nett.', fr: 'Le voisin est très gentil.', o: ['Nachbar', 'Nachbarn'], a: ['Nachbar'], e: 'Nominatif singulier : pas de -n ! Der Nachbar.' },
    ]),
  },
];

export const DECLENSION_UNIT_BY_ID: Record<string, DeclensionUnit> = Object.fromEntries(
  DECLENSION_UNITS.map((u) => [u.id, u])
);
