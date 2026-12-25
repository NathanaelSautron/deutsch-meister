import type { DrillItem } from '../components/DrillRunner';
import type { Level, SourceRef } from '../domain/schemas';

/**
 * Faux amis : mots allemands qui ressemblent à un mot français sans en avoir le sens.
 * Chaque mot donne deux phrases à compléter avec les mêmes propositions : l'une demande le
 * faux ami, l'autre le mot allemand qui traduit vraiment le mot français.
 */
export interface FalseFriend {
  id: string;
  /** Mot allemand, avec son article pour un nom. */
  de: string;
  /** Ce qu'il veut dire. */
  means: string;
  /** Mot français auquel il fait penser à tort. */
  lookalike: string;
  /** Comment dire ce mot français en allemand. */
  real: string;
  note?: string;
  example: { de: string; fr: string };
  contrast: { de: string; fr: string };
}

export interface FalseFriendUnit {
  id: string;
  conceptId: string;
  level: Level;
  title: string;
  objective: string;
  words: FalseFriend[];
  drills: DrillItem[];
}

export const FALSE_FRIENDS_SOURCE: SourceRef = {
  origin: 'ai_unverified',
  note: 'Mots choisis et phrases générées par IA',
};

interface RawFalseFriend extends Pick<FalseFriend, 'id' | 'de' | 'means' | 'lookalike' | 'real' | 'note'> {
  /** Propositions : [réponse de la phrase 1, réponse de la phrase 2, intrus]. */
  o: [string, string, string];
  /** Phrase qui demande le faux ami, puis sa traduction. */
  s1: [string, string];
  /** Phrase qui demande le vrai équivalent, puis sa traduction. */
  s2: [string, string];
}

function unit(level: Level, slug: string, title: string, raw: RawFalseFriend[]): FalseFriendUnit {
  const conceptId = `ami-${slug}`;
  const words = raw.map(({ o, s1, s2, ...w }) => ({
    ...w,
    example: { de: s1[0].replace('___', o[0]), fr: s1[1] },
    contrast: { de: s2[0].replace('___', o[1]), fr: s2[1] },
  }));
  const pairs = raw.map((r): DrillItem[] => {
    const explanation = [`« ${r.de} » veut dire « ${r.means} ». Pour « ${r.lookalike} », on dit « ${r.real} ».`, r.note]
      .filter(Boolean)
      .join(' ');
    return [r.s1, r.s2].map(([sentence, translationFr], i) => ({
      id: `${conceptId}-${r.id}-${i + 1}`,
      conceptId,
      instruction: 'Choisis le mot qui correspond à la traduction :',
      sentence,
      translationFr,
      options: r.o,
      accepted: [r.o[i]],
      explanation,
      errorCategory: 'vocabulaire',
    }));
  });
  // Les deux phrases d'un même mot sont éloignées, sinon la première donnerait la réponse de la seconde.
  const drills = [...pairs.map((p, i) => p[i % 2]), ...pairs.map((p, i) => p[1 - (i % 2)])];
  return {
    id: slug,
    conceptId,
    level,
    title,
    objective: 'Ne plus confondre ces mots avec le mot français qui leur ressemble.',
    words,
    drills,
  };
}

export const FALSE_FRIEND_UNITS: FalseFriendUnit[] = [
  unit('A1', 'a1-premiers', 'Les premiers pièges', [
    { id: 'bekommen', de: 'bekommen', means: 'recevoir', lookalike: 'devenir', real: 'werden', o: ['bekommt', 'wird', 'kommt'], s1: ['Sie ___ eine E-Mail.', 'Elle reçoit un e-mail.'], s2: ['Mein Bruder ___ Arzt.', 'Mon frère devient médecin.'] },
    { id: 'brief', de: 'der Brief', means: 'la lettre', lookalike: 'bref', real: 'kurz', o: ['ein Brief', 'kurz', 'ein Buch'], s1: ['Hier ist ___ für dich.', 'Voici une lettre pour toi.'], s2: ['Das Gespräch ist ___.', 'La conversation est brève.'] },
    { id: 'chef', de: 'der Chef', means: 'le patron', lookalike: 'chef (cuisinier)', real: 'der Koch', o: ['Chef', 'Koch', 'Lehrer'], s1: ['Mein ___ leitet die Firma.', 'Mon patron dirige l’entreprise.'], s2: ['Der ___ macht eine Suppe.', 'Le chef prépare une soupe.'] },
    { id: 'dose', de: 'die Dose', means: 'la boîte de conserve, la canette', lookalike: 'dose', real: 'die Dosis', o: ['Eine Dose', 'Eine Dosis', 'Eine Tasse'], s1: ['___ Tomaten kostet einen Euro.', 'Une boîte de tomates coûte un euro.'], s2: ['___ am Tag ist genug.', 'Une dose par jour suffit.'] },
    { id: 'gymnasium', de: 'das Gymnasium', means: 'le lycée', lookalike: 'gymnase', real: 'die Turnhalle', note: 'Selon les régions, on y entre dès 10 ou 12 ans.', o: ['das Gymnasium', 'die Turnhalle', 'das Kino'], s1: ['Meine Tochter besucht ___.', 'Ma fille va au lycée.'], s2: ['Für den Sport suchen wir ___.', 'Pour le sport, nous cherchons le gymnase.'] },
    { id: 'bluse', de: 'die Bluse', means: 'le chemisier', lookalike: 'blouse', real: 'der Kittel', o: ['eine Bluse', 'einen Kittel', 'eine Tasche'], s1: ['Meine Mutter kauft ___ aus Seide.', 'Ma mère achète un chemisier en soie.'], s2: ['Der Arzt trägt ___.', 'Le médecin porte une blouse.'] },
  ]),
  unit('A2', 'a2-maison', 'Maison, table et vêtements', [
    { id: 'regal', de: 'das Regal', means: 'l’étagère', lookalike: 'régal', real: 'der Genuss', o: ['ein Regal', 'ein Genuss', 'ein Geschenk'], s1: ['Hier steht ___ für die Bücher.', 'Il y a ici une étagère pour les livres.'], s2: ['Dieser Kuchen ist ___.', 'Ce gâteau est un régal.'] },
    { id: 'serviette', de: 'die Serviette', means: 'la serviette de table', lookalike: 'serviette (de bain)', real: 'das Handtuch', o: ['eine Serviette', 'ein Handtuch', 'eine Tasse'], s1: ['Auf dem Teller liegt ___ aus Papier.', 'Sur l’assiette, il y a une serviette en papier.'], s2: ['Nach dem Duschen brauche ich ___.', 'Après la douche, j’ai besoin d’une serviette.'] },
    { id: 'kostuem', de: 'das Kostüm', means: 'le déguisement, le tailleur (de femme)', lookalike: 'costume (d’homme)', real: 'der Anzug', o: ['ein Kostüm', 'einen Anzug', 'eine Tasche'], s1: ['Das Kind trägt zum Karneval ___.', 'Pour le carnaval, l’enfant porte un déguisement.'], s2: ['Mein Vater trägt im Büro ___.', 'Au bureau, mon père porte un costume.'] },
    { id: 'rosine', de: 'die Rosine', means: 'le raisin sec', lookalike: 'raisin', real: 'die Traube', o: ['Rosinen', 'Trauben', 'Äpfel'], s1: ['Im Kuchen sind ___.', 'Dans le gâteau, il y a des raisins secs.'], s2: ['Für Wein braucht man ___.', 'Pour faire du vin, il faut du raisin.'] },
    { id: 'koffer', de: 'der Koffer', means: 'la valise', lookalike: 'coffre (de voiture)', real: 'der Kofferraum', o: ['Der Koffer', 'Der Kofferraum', 'Der Schrank'], s1: ['___ ist schon gepackt.', 'La valise est déjà faite.'], s2: ['___ von meinem Auto ist groß.', 'Le coffre de ma voiture est grand.'] },
    { id: 'tablette', de: 'die Tablette', means: 'le comprimé', lookalike: 'tablette (de chocolat)', real: 'die Tafel', note: 'La tablette numérique se dit « das Tablet ».', o: ['eine Tablette', 'eine Tafel', 'eine Flasche'], s1: ['Gegen die Schmerzen nehme ich ___.', 'Contre la douleur, je prends un comprimé.'], s2: ['Ich kaufe ___ Schokolade.', 'J’achète une tablette de chocolat.'] },
  ]),
  unit('B1', 'b1-decrire', 'Décrire et agir', [
    { id: 'brav', de: 'brav', means: 'sage (pour un enfant)', lookalike: 'brave, courageux', real: 'mutig', o: ['brav', 'mutig', 'müde'], s1: ['Die Kinder waren heute sehr ___.', 'Les enfants ont été très sages aujourd’hui.'], s2: ['Sie sagt immer ihre Meinung, sie ist ___.', 'Elle dit toujours son avis, elle est courageuse.'] },
    { id: 'serioes', de: 'seriös', means: 'fiable, digne de confiance', lookalike: 'sérieux (qui ne rit pas)', real: 'ernst', o: ['seriös', 'ernst', 'neu'], s1: ['Diese Firma ist ___, du kannst ihr vertrauen.', 'Cette entreprise est fiable, tu peux lui faire confiance.'], s2: ['Er lacht nie, er ist immer ___.', 'Il ne rit jamais, il est toujours sérieux.'] },
    { id: 'kurios', de: 'kurios', means: 'bizarre, étrange', lookalike: 'curieux (qui veut savoir)', real: 'neugierig', o: ['kurios', 'neugierig', 'traurig'], s1: ['Diese Geschichte ist wirklich ___.', 'Cette histoire est vraiment bizarre.'], s2: ['Mein Sohn fragt immer viel, er ist ___.', 'Mon fils pose toujours beaucoup de questions, il est curieux.'] },
    { id: 'dezent', de: 'dezent', means: 'discret', lookalike: 'décent', real: 'anständig', o: ['dezent', 'anständig', 'laut'], s1: ['Die Musik im Restaurant ist ___.', 'La musique du restaurant est discrète.'], s2: ['Das Gehalt ist nicht hoch, aber ___.', 'Le salaire n’est pas élevé, mais il est décent.'] },
    { id: 'spenden', de: 'spenden', means: 'faire un don', lookalike: 'dépenser', real: 'ausgeben', o: ['spenden', 'ausgeben', 'finden'], s1: ['Wir möchten Geld für kranke Kinder ___.', 'Nous voudrions faire un don pour des enfants malades.'], s2: ['Im Urlaub möchte ich nicht zu viel Geld ___.', 'En vacances, je ne veux pas dépenser trop d’argent.'] },
    { id: 'reklamieren', de: 'reklamieren', means: 'faire une réclamation', lookalike: 'réclamer, exiger', real: 'verlangen', o: ['reklamieren', 'verlangen', 'vergessen'], s1: ['Das Gerät ist kaputt, wir müssen es ___.', 'L’appareil est cassé, nous devons faire une réclamation.'], s2: ['Die Arbeiter ___ mehr Geld.', 'Les ouvriers réclament plus d’argent.'] },
  ]),
  unit('B1', 'b1-objets', 'Objets, lieux et santé', [
    { id: 'plakat', de: 'das Plakat', means: 'l’affiche', lookalike: 'placard', real: 'der Schrank', o: ['ein Plakat', 'ein Schrank', 'ein Fenster'], s1: ['An der Wand hängt ___ für das Konzert.', 'Au mur, il y a une affiche pour le concert.'], s2: ['In der Küche steht ___ für die Teller.', 'Dans la cuisine, il y a un placard pour les assiettes.'] },
    { id: 'tresor', de: 'der Tresor', means: 'le coffre-fort', lookalike: 'trésor', real: 'der Schatz', o: ['Der Tresor', 'Der Schatz', 'Der Schlüssel'], s1: ['___ der Bank ist leer.', 'Le coffre-fort de la banque est vide.'], s2: ['___ liegt auf einer Insel.', 'Le trésor se trouve sur une île.'] },
    { id: 'figur', de: 'die Figur', means: 'la silhouette, le personnage', lookalike: 'figure, visage', real: 'das Gesicht', o: ['die Figur', 'das Gesicht', 'die Stimme'], s1: ['Am besten gefällt mir ___ des Lehrers.', 'C’est le personnage du professeur que je préfère.'], s2: ['Du musst dir ___ waschen.', 'Tu dois te laver la figure.'] },
    { id: 'notiz', de: 'die Notiz', means: 'la note (écrite)', lookalike: 'notice', real: 'die Gebrauchsanweisung', o: ['eine Notiz', 'die Gebrauchsanweisung', 'eine Zeitung'], s1: ['Ich schreibe mir schnell ___.', 'Je prends vite une note.'], s2: ['Das Gerät ist neu, ich lese zuerst ___.', 'L’appareil est neuf, je lis d’abord la notice.'] },
    { id: 'kompass', de: 'der Kompass', means: 'la boussole', lookalike: 'compas', real: 'der Zirkel', o: ['einen Kompass', 'einen Zirkel', 'einen Schlüssel'], s1: ['Im Wald benutze ich ___, um den Weg zu finden.', 'En forêt, j’utilise une boussole pour trouver mon chemin.'], s2: ['Für den Kreis brauchst du ___.', 'Pour le cercle, il te faut un compas.'] },
    { id: 'infusion', de: 'die Infusion', means: 'la perfusion', lookalike: 'infusion, tisane', real: 'der Kräutertee', o: ['eine Infusion', 'einen Kräutertee', 'eine Suppe'], s1: ['Im Krankenhaus bekommt er ___.', 'À l’hôpital, on lui pose une perfusion.'], s2: ['Am Abend trinke ich gern ___.', 'Le soir, j’aime boire une infusion.'] },
  ]),
  unit('B2', 'b2-societe', 'Opinion et société', [
    { id: 'konsequent', de: 'konsequent', means: 'cohérent, qui s’y tient', lookalike: 'conséquent, important', real: 'beträchtlich', o: ['konsequent', 'beträchtlich', 'freundlich'], s1: ['Sie handelt ___ und hält sich an ihre Regeln.', 'Elle agit de façon cohérente et s’en tient à ses règles.'], s2: ['Die Kosten sind ___ gestiegen.', 'Les coûts ont augmenté de façon conséquente.'] },
    { id: 'lokal', de: 'das Lokal', means: 'le café, le restaurant', lookalike: 'local (pièce)', real: 'der Raum', o: ['ein Lokal', 'ein Raum', 'ein Park'], s1: ['An der Ecke ist ___ mit guter Küche.', 'Au coin, il y a un restaurant où l’on mange bien.'], s2: ['Im Keller ist ___ für die Fahrräder.', 'Au sous-sol, il y a un local pour les vélos.'] },
    { id: 'blamage', de: 'die Blamage', means: 'l’humiliation, le ridicule', lookalike: 'blâme', real: 'der Tadel', o: ['eine Blamage', 'ein Tadel', 'ein Erfolg'], s1: ['Das 0:7 war ___ für die Mannschaft.', 'Ce 0-7 a été une humiliation pour l’équipe.'], s2: ['Die Bemerkung des Lehrers war ___.', 'La remarque du professeur était un blâme.'] },
    { id: 'parole', de: 'die Parole', means: 'le slogan, le mot d’ordre', lookalike: 'parole', real: 'das Wort', o: ['Die Parole', 'Das Wort', 'Der Preis'], s1: ['___ der Demonstranten stand auf jedem Plakat.', 'Le slogan des manifestants figurait sur chaque affiche.'], s2: ['___ hat jetzt unser Gast.', 'La parole est maintenant à notre invité.'] },
    { id: 'akademiker', de: 'der Akademiker', means: 'le diplômé de l’université', lookalike: 'académicien', real: 'das Mitglied der Akademie', o: ['Akademiker', 'Mitglied der Akademie', 'Lehrer'], s1: ['In dieser Familie sind alle ___.', 'Dans cette famille, tous sont diplômés de l’université.'], s2: ['Der Schriftsteller ist seit einem Jahr ___.', 'L’écrivain est académicien depuis un an.'] },
    { id: 'ordinaer', de: 'ordinär', means: 'vulgaire', lookalike: 'ordinaire', real: 'alltäglich', o: ['ordinär', 'alltäglich', 'elegant'], s1: ['Seine Witze finde ich ___.', 'Je trouve ses blagues vulgaires.'], s2: ['So ein Stau ist hier ganz ___.', 'Un bouchon pareil est tout à fait ordinaire ici.'] },
  ]),
  unit('C1', 'c1-formel', 'Études, droit et langue soutenue', [
    { id: 'konkurs', de: 'der Konkurs', means: 'la faillite', lookalike: 'concours', real: 'der Wettbewerb', o: ['Konkurs', 'Wettbewerb', 'Urlaub'], s1: ['Die Firma steht kurz vor dem ___.', 'L’entreprise est au bord de la faillite.'], s2: ['Sie hat bei diesem ___ den ersten Preis gewonnen.', 'Elle a remporté le premier prix de ce concours.'] },
    { id: 'pathetisch', de: 'pathetisch', means: 'grandiloquent, trop solennel', lookalike: 'pathétique, pitoyable', real: 'erbärmlich', o: ['pathetisch', 'erbärmlich', 'sachlich'], s1: ['Seine feierliche Rede klang etwas ___.', 'Son discours solennel semblait un peu grandiloquent.'], s2: ['Der Zustand des Hauses war ___.', 'L’état de la maison était pathétique.'] },
    { id: 'dissertation', de: 'die Dissertation', means: 'la thèse de doctorat', lookalike: 'dissertation', real: 'der Aufsatz', o: ['eine Dissertation', 'einen Aufsatz', 'einen Brief'], s1: ['Für den Doktortitel schreibt sie ___.', 'Pour obtenir son doctorat, elle rédige une thèse.'], s2: ['In der Schule schreiben wir heute ___.', 'À l’école, nous faisons aujourd’hui une dissertation.'] },
    { id: 'promotion', de: 'die Promotion', means: 'le doctorat (son obtention)', lookalike: 'promotion (au travail)', real: 'die Beförderung', o: ['Promotion', 'Beförderung', 'Entlassung'], s1: ['Nach der ___ darf sie den Doktortitel tragen.', 'Après son doctorat, elle a le droit de porter le titre de docteur.'], s2: ['Nach der ___ leitet er die Abteilung.', 'Après sa promotion, il dirige le service.'] },
    { id: 'akte', de: 'die Akte', means: 'le dossier (administratif, judiciaire)', lookalike: 'acte (action)', real: 'die Tat', note: 'L’acte d’une pièce de théâtre se dit « der Akt ».', o: ['Die Akte', 'Die Tat', 'Die Frage'], s1: ['___ liegt auf dem Schreibtisch des Richters.', 'Le dossier est sur le bureau du juge.'], s2: ['___ war mutig.', 'L’acte était courageux.'] },
    { id: 'etat', de: 'der Etat', means: 'le budget', lookalike: 'État', real: 'der Staat', o: ['Der Etat', 'Der Staat', 'Der Vertrag'], s1: ['___ des Ministeriums wurde gekürzt.', 'Le budget du ministère a été réduit.'], s2: ['___ muss seine Bürger schützen.', 'L’État doit protéger ses citoyens.'] },
  ]),
];
