import type { DrillItem } from '../components/DrillRunner';
import type { ErrorCategory, Level, SourceRef } from '../domain/schemas';

/**
 * Production à la phrase : l'apprenant écrit une phrase entière à partir d'une autre.
 * Chaque consigne impose le début ou le mot à employer, pour que les bonnes réponses
 * soient peu nombreuses et la correction automatique fiable.
 * Tous les noms viennent du lexique vérifié (contrôlé par les tests).
 */
export interface ProductionUnit {
  id: string;
  conceptId: string;
  level: Level;
  title: string;
  technicalHint: string;
  objective: string;
  method: string[];
  example: { from: string; to: string };
  frenchTrap: string;
  drills: DrillItem[];
}

export const PRODUCTION_SOURCE: SourceRef = {
  origin: 'ai_unverified',
  note: 'Phrases générées par IA à partir du vocabulaire vérifié',
};

interface RawProduction {
  /** Consigne (inclut le début ou le mot imposé). */
  i: string;
  /** Phrase(s) de départ. */
  s: string;
  /** Sens de la phrase à écrire. */
  fr: string;
  /** Réponses acceptées ; la première sert de modèle. */
  a: string[];
  /** Explication. */
  e: string;
}

function build(conceptId: string, cat: ErrorCategory, raw: RawProduction[]): DrillItem[] {
  return raw.map((r, idx) => ({
    id: `${conceptId}-${idx + 1}`,
    conceptId,
    production: true,
    instruction: r.i,
    sentence: r.s,
    translationFr: r.fr,
    accepted: r.a,
    explanation: r.e,
    errorCategory: cat,
    pos: 'phrase' as const,
  }));
}

/** « Wenn …, würde ich … » : « dann » est facultatif après la virgule. */
function withDann(...sentences: string[]): string[] {
  return sentences.flatMap((s) => [s, s.replace(', ', ', dann ')]);
}

export const PRODUCTION_UNITS: ProductionUnit[] = [
  // ==================== A1 ====================
  {
    id: 'prod-a1-umstellung',
    conceptId: 'prod-a1-umstellung',
    level: 'A1',
    title: 'Commencer la phrase autrement',
    technicalHint: 'verbe en 2e position',
    objective: 'Mettre le moment en tête de phrase et garder le verbe en 2e position.',
    method: [
      'Écris d’abord le mot ou le groupe imposé : il compte pour une seule position.',
      'Mets le verbe conjugué juste après, puis le sujet.',
      'Garde l’infinitif ou la particule (auf, an…) tout à la fin.',
    ],
    example: { from: 'Ich lerne heute Deutsch.', to: 'Heute lerne ich Deutsch.' },
    frenchTrap: 'On ne dit pas « Heute ich lerne » : après « Heute », le verbe vient avant le sujet, sans virgule.',
    drills: build('prod-a1-umstellung', 'ordre_mots', [
      { i: 'Réécris la phrase en commençant par « Heute » :', s: 'Ich trinke heute einen Kaffee.', fr: 'Aujourd’hui, je bois un café.', a: ['Heute trinke ich einen Kaffee.'], e: '« Heute » occupe la 1re position, le verbe la 2e, le sujet suit.' },
      { i: 'Réécris la phrase en commençant par « Am Samstag » :', s: 'Wir gehen am Samstag ins Kino.', fr: 'Samedi, nous allons au cinéma.', a: ['Am Samstag gehen wir ins Kino.'], e: '« Am Samstag » compte pour une seule position : le verbe « gehen » vient juste après.' },
      { i: 'Réécris la phrase en commençant par « Am Montag » :', s: 'Meine Schwester arbeitet am Montag im Büro.', fr: 'Lundi, ma sœur travaille au bureau.', a: ['Am Montag arbeitet meine Schwester im Büro.'], e: 'Le sujet « meine Schwester » passe après le verbe.' },
      { i: 'Réécris la phrase en commençant par « Am Sonntag » :', s: 'Ich stehe am Sonntag um zehn Uhr auf.', fr: 'Dimanche, je me lève à dix heures.', a: ['Am Sonntag stehe ich um zehn Uhr auf.'], e: 'Verbe « aufstehen » : « stehe » en 2e position, « auf » à la fin.' },
      { i: 'Réécris la phrase en commençant par « Morgen » :', s: 'Du musst morgen Brot kaufen.', fr: 'Demain, tu dois acheter du pain.', a: ['Morgen musst du Brot kaufen.'], e: '« musst » est conjugué, donc en 2e position ; l’infinitif « kaufen » reste à la fin.' },
      { i: 'Réécris la phrase en commençant par « Am Abend » :', s: 'Ich rufe am Abend meine Mutter an.', fr: 'Le soir, j’appelle ma mère.', a: ['Am Abend rufe ich meine Mutter an.'], e: 'Verbe « anrufen » : « rufe » en 2e position, « an » à la fin.' },
    ]),
  },
  {
    id: 'prod-a1-fragen',
    conceptId: 'prod-a1-fragen',
    level: 'A1',
    title: 'Poser la bonne question',
    technicalHint: 'questions avec et sans mot interrogatif',
    objective: 'Retrouver la question à partir de la réponse.',
    method: [
      'Avec un mot interrogatif (wo, wann, was…) : mot interrogatif, verbe, sujet.',
      'Pour une question oui / non : commence directement par le verbe.',
      'La réponse dit « ich » : la question dit « du », avec -st au verbe.',
    ],
    example: { from: 'Ich lerne Deutsch.', to: 'Was lernst du?' },
    frenchTrap: 'Pas d’équivalent de « est-ce que » : le verbe prend simplement la première place.',
    drills: build('prod-a1-fragen', 'ordre_mots', [
      { i: 'Pose la question avec « wo » (tu). Voici la réponse :', s: 'Ich wohne in Berlin.', fr: 'Où habites-tu ?', a: ['Wo wohnst du?'], e: 'Mot interrogatif, puis verbe, puis sujet : Wo wohnst du?' },
      { i: 'Pose la question avec « woher » (tu). Voici la réponse :', s: 'Ich komme aus Frankreich.', fr: 'D’où viens-tu ?', a: ['Woher kommst du?'], e: '« aus » indique l’origine : la question se fait avec « woher ».' },
      { i: 'Pose la question avec « wann ». Voici la réponse :', s: 'Der Termin ist am Freitag.', fr: 'Quand est le rendez-vous ?', a: ['Wann ist der Termin?'], e: 'Mot interrogatif, puis « ist », puis le sujet « der Termin ».' },
      { i: 'Pose la question à laquelle on répond par oui (tu) :', s: 'Ja, ich spreche Deutsch.', fr: 'Parles-tu allemand ?', a: ['Sprichst du Deutsch?'], e: 'Question oui / non : le verbe vient en tête. « sprechen » devient « du sprichst ».' },
      { i: 'Pose la question avec « was » (tu). Voici la réponse :', s: 'Ich trinke einen Tee.', fr: 'Que bois-tu ?', a: ['Was trinkst du?'], e: '« was » remplace « einen Tee » et passe en tête.' },
      { i: 'Pose la question à laquelle on répond par oui (tu) :', s: 'Ja, ich habe heute Zeit.', fr: 'As-tu le temps aujourd’hui ?', a: ['Hast du heute Zeit?'], e: 'Le verbe vient en tête : « du hast » donne « Hast du … ? ».' },
    ]),
  },

  // ==================== A2 ====================
  {
    id: 'prod-a2-perfekt',
    conceptId: 'prod-a2-perfekt',
    level: 'A2',
    title: 'Raconter au passé',
    technicalHint: 'du présent au Perfekt',
    objective: 'Transformer une phrase au présent en phrase au passé.',
    method: [
      'Choisis « haben », ou « sein » pour un déplacement, un changement d’état et « bleiben ».',
      'Mets cet auxiliaire conjugué en 2e position.',
      'Mets le participe passé tout à la fin.',
    ],
    example: { from: 'Ich lese ein Buch.', to: 'Ich habe ein Buch gelesen.' },
    frenchTrap: 'Le participe ne suit pas l’auxiliaire comme en français : « j’ai acheté une valise » donne « Ich habe einen Koffer gekauft ».',
    drills: build('prod-a2-perfekt', 'verbe', [
      { i: 'Mets la phrase au passé (Perfekt) :', s: 'Ich kaufe einen Koffer.', fr: 'J’ai acheté une valise.', a: ['Ich habe einen Koffer gekauft.'], e: '« kaufen » : haben + gekauft, avec le participe à la fin.' },
      { i: 'Mets la phrase au passé (Perfekt) :', s: 'Wir fahren nach Berlin.', fr: 'Nous sommes allés à Berlin.', a: ['Wir sind nach Berlin gefahren.'], e: '« fahren » est un déplacement : sein + gefahren.' },
      { i: 'Mets la phrase au passé (Perfekt) :', s: 'Er ruft seine Oma an.', fr: 'Il a appelé sa grand-mère.', a: ['Er hat seine Oma angerufen.'], e: 'Verbe séparable : « ge » se glisse après « an » : angerufen.' },
      { i: 'Mets la phrase au passé (Perfekt) :', s: 'Meine Freundin besucht ihre Familie.', fr: 'Mon amie a rendu visite à sa famille.', a: ['Meine Freundin hat ihre Familie besucht.'], e: 'Les verbes en be- ne prennent pas « ge » : besucht.' },
      { i: 'Mets la phrase au passé (Perfekt) :', s: 'Ich stehe um zehn Uhr auf.', fr: 'Je me suis levé à dix heures.', a: ['Ich bin um zehn Uhr aufgestanden.'], e: '« aufstehen » est un changement d’état : sein + aufgestanden.' },
      { i: 'Mets la phrase au passé (Perfekt) :', s: 'Wir bleiben zu Hause.', fr: 'Nous sommes restés à la maison.', a: ['Wir sind zu Hause geblieben.'], e: '« bleiben » se construit avec sein : geblieben.' },
    ]),
  },
  {
    id: 'prod-a2-verbinden',
    conceptId: 'prod-a2-verbinden',
    level: 'A2',
    title: 'Relier deux idées',
    technicalHint: 'weil, dass, wenn',
    objective: 'Faire une seule phrase à partir de deux, avec le verbe à la bonne place.',
    method: [
      'Mets une virgule entre les deux parties.',
      'Après weil, dass ou wenn, envoie le verbe conjugué tout à la fin.',
      'Si la phrase commence par « Wenn », la deuxième partie commence par le verbe.',
    ],
    example: { from: 'Ich lerne Deutsch. Ich lebe in Berlin. (weil)', to: 'Ich lerne Deutsch, weil ich in Berlin lebe.' },
    frenchTrap: 'En français l’ordre ne change pas après « parce que » ; en allemand le verbe part à la fin.',
    drills: build('prod-a2-verbinden', 'ordre_mots', [
      { i: 'Relie les deux phrases avec « weil » :', s: 'Ich bleibe zu Hause. Ich bin krank.', fr: 'Je reste à la maison parce que je suis malade.', a: ['Ich bleibe zu Hause, weil ich krank bin.'], e: 'Après « weil », le verbe « bin » passe à la fin.' },
      { i: 'Relie les deux phrases avec « weil » :', s: 'Er kommt nicht. Er muss arbeiten.', fr: 'Il ne vient pas parce qu’il doit travailler.', a: ['Er kommt nicht, weil er arbeiten muss.'], e: 'C’est le verbe conjugué « muss » qui ferme la phrase, après l’infinitif.' },
      { i: 'Relie les deux parties avec « dass » :', s: 'Ich hoffe: Das Wetter wird besser.', fr: 'J’espère que le temps va s’améliorer.', a: ['Ich hoffe, dass das Wetter besser wird.'], e: 'Après « dass », le verbe « wird » passe à la fin.' },
      { i: 'Relie les deux parties avec « dass » :', s: 'Ich glaube: Sie hat den Termin vergessen.', fr: 'Je crois qu’elle a oublié le rendez-vous.', a: ['Ich glaube, dass sie den Termin vergessen hat.'], e: 'Au passé, l’auxiliaire « hat » vient après le participe.' },
      { i: 'Relie les deux phrases en commençant par « Wenn » :', s: 'Ich habe Zeit. Ich besuche meine Oma.', fr: 'Quand j’ai le temps, je rends visite à ma grand-mère.', a: withDann('Wenn ich Zeit habe, besuche ich meine Oma.'), e: 'Les deux verbes se touchent autour de la virgule : « …habe, besuche ich… ».' },
      { i: 'Relie les deux phrases avec « weil » :', s: 'Ich bin müde. Ich stehe früh auf.', fr: 'Je suis fatigué parce que je me lève tôt.', a: ['Ich bin müde, weil ich früh aufstehe.'], e: 'À la fin de la phrase, le verbe séparable se recolle : aufstehe.' },
    ]),
  },

  // ==================== B1 ====================
  {
    id: 'prod-b1-passiv',
    conceptId: 'prod-b1-passiv',
    level: 'B1',
    title: 'Passer de l’actif au passif',
    technicalHint: 'werden + participe passé',
    objective: 'Mettre l’action au premier plan sans dire qui agit.',
    method: [
      'Prends le complément (accusatif) : il devient le sujet, au nominatif.',
      'Conjugue « werden » au même temps que la phrase de départ : wird, wurde.',
      'Mets le participe passé à la fin. « man » disparaît ; un auteur précis s’introduit avec « von » + datif.',
    ],
    example: { from: 'Man kauft das Auto.', to: 'Das Auto wird gekauft.' },
    frenchTrap: 'Le passif se fait avec « werden », pas avec « sein » : « le gâteau est fait chaque dimanche » donne « wird gemacht ».',
    drills: build('prod-b1-passiv', 'verbe', [
      { i: 'Mets au passif, en commençant par « Das Auto » :', s: 'Man stellt das Auto in Deutschland her.', fr: 'La voiture est fabriquée en Allemagne.', a: ['Das Auto wird in Deutschland hergestellt.'], e: 'Présent : wird + participe « hergestellt » à la fin.' },
      { i: 'Mets au passif, en commençant par « Hier » :', s: 'Man baut hier ein Haus.', fr: 'Ici, on construit une maison.', a: ['Hier wird ein Haus gebaut.'], e: '« wird » prend la 2e position, « ein Haus » devient le sujet.' },
      { i: 'Mets au passif, en commençant par « Das Gesetz » :', s: 'Man änderte das Gesetz.', fr: 'La loi a été modifiée.', a: ['Das Gesetz wurde geändert.'], e: 'La phrase de départ est au prétérit : wurde + geändert.' },
      { i: 'Mets au passif, en commençant par « Der Termin » :', s: 'Man verschob den Termin.', fr: 'Le rendez-vous a été reporté.', a: ['Der Termin wurde verschoben.'], e: '« den Termin » (accusatif) devient le sujet « der Termin » (nominatif).' },
      { i: 'Mets au passif, en commençant par « Die Umwelt » :', s: 'Man muss die Umwelt schützen.', fr: 'L’environnement doit être protégé.', a: ['Die Umwelt muss geschützt werden.'], e: 'Avec un verbe de modalité : participe + « werden » à l’infinitif, tout à la fin.' },
      { i: 'Mets au passif en gardant l’auteur de l’action. Commence par « Die Familie » :', s: 'Der Nachbar unterstützt die Familie.', fr: 'La famille est soutenue par le voisin.', a: ['Die Familie wird vom Nachbarn unterstützt.', 'Die Familie wird von dem Nachbarn unterstützt.'], e: 'L’auteur s’introduit par « von » + datif ; « der Nachbar » prend un -n : vom Nachbarn.' },
    ]),
  },
  {
    id: 'prod-b1-relativ',
    conceptId: 'prod-b1-relativ',
    level: 'B1',
    title: 'Préciser avec une relative',
    technicalHint: 'der, den, dem, deren…',
    objective: 'Remplacer la deuxième phrase par une relative.',
    method: [
      'Repère le pronom à remplacer (ihn, ihm, sie, es…) : il donne le cas.',
      'Choisis le relatif : même genre que le nom, même cas que ce pronom.',
      'Mets le verbe conjugué tout à la fin.',
    ],
    example: { from: 'Das ist der Arzt. Er wohnt hier.', to: 'Das ist der Arzt, der hier wohnt.' },
    frenchTrap: '« que » ne suffit pas : « l’homme que j’ai aidé » demande le datif, car on dit « ihm helfen ».',
    drills: build('prod-b1-relativ', 'cas', [
      { i: 'Relie les deux phrases avec un pronom relatif :', s: 'Das ist der Kollege. Ich kenne ihn gut.', fr: 'C’est le collègue que je connais bien.', a: ['Das ist der Kollege, den ich gut kenne.', 'Das ist der Kollege, welchen ich gut kenne.'], e: '« ihn » est à l’accusatif masculin : den.' },
      { i: 'Relie les deux phrases avec un pronom relatif :', s: 'Das ist die Frau. Sie arbeitet in meiner Firma.', fr: 'C’est la femme qui travaille dans mon entreprise.', a: ['Das ist die Frau, die in meiner Firma arbeitet.', 'Das ist die Frau, welche in meiner Firma arbeitet.'], e: '« sie » est le sujet, au féminin : die. Le verbe passe à la fin.' },
      { i: 'Relie les deux phrases avec un pronom relatif :', s: 'Das ist der Nachbar. Ich habe ihm geholfen.', fr: 'C’est le voisin que j’ai aidé.', a: ['Das ist der Nachbar, dem ich geholfen habe.', 'Das ist der Nachbar, welchem ich geholfen habe.'], e: '« helfen » demande le datif : ihm devient dem.' },
      { i: 'Relie les deux phrases avec un pronom relatif :', s: 'Das ist das Buch. Ich habe es gelesen.', fr: 'C’est le livre que j’ai lu.', a: ['Das ist das Buch, das ich gelesen habe.', 'Das ist das Buch, welches ich gelesen habe.'], e: '« es » est neutre : das (un seul s). L’auxiliaire ferme la phrase.' },
      { i: 'Relie les deux phrases avec un pronom relatif :', s: 'Das sind die Freunde. Ich habe mit ihnen gesprochen.', fr: 'Ce sont les amis avec qui j’ai parlé.', a: ['Das sind die Freunde, mit denen ich gesprochen habe.', 'Das sind die Freunde, mit welchen ich gesprochen habe.'], e: 'La préposition « mit » passe devant le relatif ; datif pluriel : denen.' },
      { i: 'Relie les deux phrases avec un pronom relatif :', s: 'Das ist die Lehrerin. Ihr Sohn studiert in Berlin.', fr: 'C’est la professeure dont le fils étudie à Berlin.', a: ['Das ist die Lehrerin, deren Sohn in Berlin studiert.'], e: 'La possession (« dont ») au féminin : deren, suivi du nom sans article.' },
    ]),
  },
  {
    id: 'prod-b1-hypothese',
    conceptId: 'prod-b1-hypothese',
    level: 'B1',
    title: 'Imaginer que c’est différent',
    technicalHint: 'Konjunktiv II',
    objective: 'Transformer une réalité en hypothèse, ou une demande directe en demande polie.',
    method: [
      'Inverse la réalité : « je n’ai pas » devient « si j’avais ».',
      'Dans la partie avec « Wenn » : hätte, wäre ou könnte, à la fin.',
      'Dans l’autre partie : würde + infinitif, avec « würde » juste après la virgule.',
    ],
    example: { from: 'Ich habe kein Geld. Ich kaufe das Haus nicht.', to: 'Wenn ich Geld hätte, würde ich das Haus kaufen.' },
    frenchTrap: '« Si j’avais… » : l’imparfait français devient un Konjunktiv II (hätte), jamais « hatte ».',
    drills: build('prod-b1-hypothese', 'verbe', [
      { i: 'Imagine le contraire, en commençant par « Wenn ich Zeit » :', s: 'Ich habe keine Zeit. Ich lerne nicht.', fr: 'Si j’avais le temps, j’apprendrais.', a: withDann('Wenn ich Zeit hätte, würde ich lernen.'), e: '« habe » devient « hätte » ; l’autre verbe : würde + lernen.' },
      { i: 'Imagine le contraire, en commençant par « Wenn ich nicht » :', s: 'Ich bin krank. Ich arbeite nicht.', fr: 'Si je n’étais pas malade, je travaillerais.', a: withDann('Wenn ich nicht krank wäre, würde ich arbeiten.'), e: '« bin » devient « wäre », à la fin de la première partie.' },
      { i: 'Imagine le contraire, en commençant par « Wenn er ein Auto » :', s: 'Er hat kein Auto. Er kommt nicht.', fr: 'S’il avait une voiture, il viendrait.', a: withDann('Wenn er ein Auto hätte, würde er kommen.', 'Wenn er ein Auto hätte, käme er.'), e: '« hat » devient « hätte » ; « würde kommen » ou « käme ».' },
      { i: 'Imagine le contraire, en commençant par « Wenn ich » :', s: 'Ich kann nicht kochen. Ich lade euch nicht ein.', fr: 'Si je savais cuisiner, je vous inviterais.', a: withDann('Wenn ich kochen könnte, würde ich euch einladen.', 'Wenn ich kochen könnte, lüde ich euch ein.'), e: '« kann » devient « könnte », après l’infinitif « kochen ».' },
      { i: 'Imagine le contraire, en commençant par « Wenn das Handy nicht » :', s: 'Das Handy ist teuer. Ich kaufe es nicht.', fr: 'Si le téléphone n’était pas cher, je l’achèterais.', a: withDann('Wenn das Handy nicht teuer wäre, würde ich es kaufen.', 'Wenn das Handy nicht so teuer wäre, würde ich es kaufen.'), e: '« ist » devient « wäre » ; le pronom « es » suit le sujet.' },
      { i: 'Demande poliment, en commençant par « Könntest du » :', s: 'Hilf mir!', fr: 'Pourrais-tu m’aider ?', a: ['Könntest du mir helfen?', 'Könntest du mir bitte helfen?', 'Könntest du mir helfen, bitte?'], e: '« könntest » rend la demande polie ; l’infinitif « helfen » va à la fin.' },
    ]),
  },

  // ==================== B2 ====================
  {
    id: 'prod-b2-indirekt',
    conceptId: 'prod-b2-indirekt',
    level: 'B2',
    title: 'Rapporter les paroles de quelqu’un',
    technicalHint: 'discours indirect, Konjunktiv I',
    objective: 'Rapporter des propos sans les reprendre à son compte.',
    method: [
      'Garde le début, mets une virgule et n’ajoute pas « dass ».',
      'Change la personne : « ich » devient « er » ou « sie ».',
      'Mets le verbe au Konjunktiv I (sei, habe, könne). S’il ressemble au présent (sie haben), prends le Konjunktiv II (hätten).',
    ],
    example: { from: 'Er sagt: „Ich bin müde.“', to: 'Er sagt, er sei müde.' },
    frenchTrap: 'Le français garde l’indicatif (« il dit qu’il est ») ; à l’écrit soigné, l’allemand change de mode.',
    drills: build('prod-b2-indirekt', 'verbe', [
      { i: 'Rapporte ces paroles sans « dass » :', s: 'Der Experte sagt: „Die Lösung ist teuer.“', fr: 'L’expert dit que la solution est chère.', a: ['Der Experte sagt, die Lösung sei teuer.'], e: '« ist » devient « sei ».' },
      { i: 'Rapporte ces paroles sans « dass » (le client est un homme) :', s: 'Der Kunde behauptet: „Ich habe keine Rechnung bekommen.“', fr: 'Le client affirme qu’il n’a pas reçu de facture.', a: ['Der Kunde behauptet, er habe keine Rechnung bekommen.'], e: '« ich habe » devient « er habe ».' },
      { i: 'Rapporte ces paroles sans « dass » :', s: 'Der Bericht betont: „Der Arbeitsmarkt wächst.“', fr: 'Le rapport souligne que le marché du travail croît.', a: ['Der Bericht betont, der Arbeitsmarkt wachse.'], e: 'Radical de l’infinitif + e : wachse, sans changement de voyelle.' },
      { i: 'Rapporte ces paroles sans « dass » :', s: 'Sie sagt: „Ich kann die Verantwortung nicht übernehmen.“', fr: 'Elle dit qu’elle ne peut pas assumer la responsabilité.', a: ['Sie sagt, sie könne die Verantwortung nicht übernehmen.'], e: '« kann » devient « könne » ; « ich » devient « sie ».' },
      { i: 'Rapporte ces paroles sans « dass » :', s: 'Die Experten sagen: „Wir haben eine Lösung gefunden.“', fr: 'Les experts disent qu’ils ont trouvé une solution.', a: ['Die Experten sagen, sie hätten eine Lösung gefunden.'], e: '« sie haben » serait identique au présent : on prend « hätten ».' },
      { i: 'Rapporte ces paroles sans « dass » (le collègue est un homme) :', s: 'Der Kollege sagt: „Ich komme am Montag.“', fr: 'Le collègue dit qu’il vient lundi.', a: ['Der Kollege sagt, er komme am Montag.'], e: '« ich komme » devient « er komme », sans -t.' },
    ]),
  },
  {
    id: 'prod-b2-umformen',
    conceptId: 'prod-b2-umformen',
    level: 'B2',
    title: 'Dire la même chose autrement',
    technicalHint: 'obwohl, trotzdem, sich lassen, um … zu',
    objective: 'Varier les tournures sans changer le sens.',
    method: [
      '« obwohl » envoie le verbe à la fin ; « trotzdem » et « stattdessen » sont suivis du verbe.',
      '« kann … werden » se remplace par « lässt sich » + infinitif.',
      'Un but avec le même sujet : « um … zu » + infinitif, sans répéter le sujet.',
    ],
    example: { from: 'Das Ziel kann erreicht werden.', to: 'Das Ziel lässt sich erreichen.' },
    frenchTrap: '« bien que » = obwohl (verbe à la fin), « pourtant » = trotzdem (verbe juste après) : ne mélange pas les deux ordres.',
    drills: build('prod-b2-umformen', 'ordre_mots', [
      { i: 'Fais une seule phrase en commençant par « Obwohl » :', s: 'Der Aufwand ist groß. Trotzdem wollen wir das Ziel erreichen.', fr: 'Bien que l’effort soit grand, nous voulons atteindre l’objectif.', a: ['Obwohl der Aufwand groß ist, wollen wir das Ziel erreichen.'], e: '« ist » passe à la fin, puis « wollen » suit la virgule.' },
      { i: 'Fais deux phrases avec « Trotzdem » au début de la deuxième :', s: 'Obwohl er krank war, hat er gearbeitet.', fr: 'Il était malade. Il a pourtant travaillé.', a: ['Er war krank. Trotzdem hat er gearbeitet.'], e: '« Trotzdem » occupe la 1re position : le verbe « hat » suit.' },
      { i: 'Réécris avec « sich lassen » :', s: 'Dieser Fehler kann vermieden werden.', fr: 'Cette erreur peut être évitée.', a: ['Dieser Fehler lässt sich vermeiden.'], e: '« kann … werden » devient « lässt sich » + infinitif.' },
      { i: 'Réécris avec « sich lassen » :', s: 'Die Entscheidung kann leicht umgesetzt werden.', fr: 'La décision peut facilement être appliquée.', a: ['Die Entscheidung lässt sich leicht umsetzen.'], e: 'Le participe « umgesetzt » redevient l’infinitif « umsetzen ».' },
      { i: 'Fais une seule phrase avec « um … zu » :', s: 'Ich lerne Deutsch. Ich will in Berlin arbeiten.', fr: 'J’apprends l’allemand pour travailler à Berlin.', a: ['Ich lerne Deutsch, um in Berlin zu arbeiten.', 'Ich lerne Deutsch, um in Berlin arbeiten zu können.'], e: 'Même sujet : « um … zu ». « will » disparaît, le but est déjà exprimé.' },
      { i: 'Garde la première phrase et commence la deuxième par « Stattdessen » :', s: 'Er lernt nicht. Er sieht fern.', fr: 'Il n’apprend pas. Au lieu de cela, il regarde la télévision.', a: ['Er lernt nicht. Stattdessen sieht er fern.'], e: '« Stattdessen » occupe la 1re position ; « fern » reste à la fin.' },
    ]),
  },

  // ==================== C1 ====================
  {
    id: 'prod-c1-nominal',
    conceptId: 'prod-c1-nominal',
    level: 'C1',
    title: 'Condenser une idée dans un nom',
    technicalHint: 'nominalisation',
    objective: 'Remplacer une subordonnée par une préposition et un nom.',
    method: [
      'Choisis la préposition : weil → wegen, obwohl → trotz, nachdem → nach, bevor → vor.',
      'Transforme le verbe ou l’adjectif en groupe nominal ; son complément passe au génitif.',
      'Le groupe entier occupe la 1re position : le verbe suit, sans virgule.',
    ],
    example: { from: 'Weil der Stau lang war, kam er spät.', to: 'Wegen des langen Staus kam er spät.' },
    frenchTrap: 'Après un groupe nominal en tête, pas de virgule, contrairement au français : « Trotz des Aufwands ist … ».',
    drills: build('prod-c1-nominal', 'cas', [
      { i: 'Condense la subordonnée en commençant par « Nach der Einführung » :', s: 'Nachdem das Verfahren eingeführt worden war, gab es weniger Fehler.', fr: 'Après l’introduction de la procédure, il y a eu moins d’erreurs.', a: ['Nach der Einführung des Verfahrens gab es weniger Fehler.'], e: '« das Verfahren » devient un génitif : des Verfahrens.' },
      { i: 'Condense la subordonnée en commençant par « Wegen » :', s: 'Weil das Wetter schlecht war, blieben wir zu Hause.', fr: 'À cause du mauvais temps, nous sommes restés à la maison.', a: ['Wegen des schlechten Wetters blieben wir zu Hause.', 'Wegen schlechten Wetters blieben wir zu Hause.'], e: '« wegen » + génitif : des schlechten Wetters.' },
      { i: 'Condense la subordonnée en commençant par « Trotz » :', s: 'Obwohl der Aufwand groß war, ist das Verfahren gescheitert.', fr: 'Malgré l’effort important, la procédure a échoué.', a: ['Trotz des großen Aufwands ist das Verfahren gescheitert.', 'Trotz des großen Aufwandes ist das Verfahren gescheitert.', 'Trotz großen Aufwands ist das Verfahren gescheitert.', 'Trotz großen Aufwandes ist das Verfahren gescheitert.'], e: '« trotz » + génitif : des großen Aufwands.' },
      { i: 'Condense la subordonnée en commençant par « Unter Berücksichtigung » :', s: 'Wenn man alle Argumente berücksichtigt, ist der Vorschlag gut.', fr: 'Compte tenu de tous les arguments, la proposition est bonne.', a: ['Unter Berücksichtigung aller Argumente ist der Vorschlag gut.'], e: '« alle Argumente » devient un génitif pluriel : aller Argumente.' },
      { i: 'Condense la subordonnée en commençant par « Vor » :', s: 'Bevor wir uns entscheiden, brauchen wir mehr Zeit.', fr: 'Avant la décision, nous avons besoin de plus de temps.', a: ['Vor der Entscheidung brauchen wir mehr Zeit.', 'Vor unserer Entscheidung brauchen wir mehr Zeit.'], e: '« sich entscheiden » donne « die Entscheidung » ; « vor » + datif : der Entscheidung.' },
      { i: 'Condense la subordonnée en commençant par « Während der Vorbereitung » :', s: 'Während sie sich auf die Prüfung vorbereitete, schlief sie wenig.', fr: 'Pendant la préparation de l’examen, elle dormait peu.', a: ['Während der Vorbereitung auf die Prüfung schlief sie wenig.'], e: 'Le nom garde la préposition du verbe : sich vorbereiten auf, die Vorbereitung auf.' },
    ]),
  },
  {
    id: 'prod-c1-modal',
    conceptId: 'prod-c1-modal',
    level: 'C1',
    title: 'Nuancer sa certitude',
    technicalHint: 'modaux au sens subjectif',
    objective: 'Exprimer la rumeur, la prétention ou la probabilité avec un seul verbe.',
    method: [
      'Rumeur (« on dit que ») : sollen. Prétention du sujet : wollen.',
      'Probable : dürfte. Quasi certain : müssen. Impossible : können + nicht.',
      'Pour un fait passé, termine par le participe + « haben » ou « sein ».',
    ],
    example: { from: 'Angeblich hat er das Haus verlassen.', to: 'Er soll das Haus verlassen haben.' },
    frenchTrap: '« Er will es gesehen haben » ne veut pas dire « il veut », mais « il prétend l’avoir vu ».',
    drills: build('prod-c1-modal', 'verbe', [
      { i: 'Réécris avec « sollen » (le mot « angeblich » disparaît) :', s: 'Angeblich hat die Firma den Entwurf geändert.', fr: 'L’entreprise aurait modifié le projet.', a: ['Die Firma soll den Entwurf geändert haben.'], e: 'Rumeur : soll ; fait passé : geändert haben.' },
      { i: 'Réécris avec « wollen » :', s: 'Der Zeuge behauptet, alles gesehen zu haben.', fr: 'Le témoin prétend avoir tout vu.', a: ['Der Zeuge will alles gesehen haben.'], e: 'Le sujet le prétend lui-même : will + gesehen haben.' },
      { i: 'Réécris avec « dürfte » :', s: 'Wahrscheinlich ist die Vermutung richtig.', fr: 'La supposition est probablement juste.', a: ['Die Vermutung dürfte richtig sein.'], e: 'Probabilité : dürfte + infinitif, sans « wahrscheinlich ».' },
      { i: 'Réécris avec « müssen », en commençant par « Er » :', s: 'Ganz sicher hat er den Termin vergessen.', fr: 'Il a forcément oublié le rendez-vous.', a: ['Er muss den Termin vergessen haben.'], e: 'Quasi-certitude sur le passé : muss + vergessen haben.' },
      { i: 'Réécris avec « können », en commençant par « Er » :', s: 'Es ist unmöglich, dass er das Gerücht kennt.', fr: 'Il ne peut pas connaître la rumeur.', a: ['Er kann das Gerücht nicht kennen.'], e: 'Impossibilité : kann … nicht + infinitif.' },
      { i: 'Réécris avec « sollen » (le mot « angeblich » disparaît) :', s: 'Angeblich ist der Experte krank.', fr: 'L’expert serait malade.', a: ['Der Experte soll krank sein.'], e: 'Rumeur sur le présent : soll + infinitif simple.' },
    ]),
  },
];

const ITEM_BY_MODEL = new Map(
  PRODUCTION_UNITS.flatMap((u) => u.drills).map((d) => [d.accepted[0], d])
);

/**
 * Retrouve l'exercice d'une phrase du carnet d'erreurs, pour y accepter les mêmes
 * variantes que dans la série (le carnet n'enregistre que la phrase modèle).
 */
export function findProductionItem(modelSentence: string): DrillItem | undefined {
  return ITEM_BY_MODEL.get(modelSentence);
}
