import type { PlacementLevel, PlacementQuestion } from '../domain/placement';

/**
 * Banque du test de positionnement : 9 questions par niveau, rédigées par IA à partir du
 * vocabulaire vérifié, à faire relire. La bonne réponse est toujours écrite en premier ici ;
 * l'ordre est mélangé à l'affichage. Une seule option doit être juste.
 */
interface RawQuestion {
  /** Consigne en français ; par défaut « Complète la phrase ». */
  i?: string;
  /** Phrase ou court texte en allemand. */
  de?: string;
  o: [string, string, string, string];
}

const CORRECT = 'Choisis la phrase correcte :';

const RAW: Record<PlacementLevel, RawQuestion[]> = {
  A1: [
    { de: 'Wie ___ Sie?', o: ['heißen', 'heiße', 'heißt', 'heiß'] },
    { de: 'Ich trinke ___ Kaffee.', o: ['einen', 'ein', 'eine', 'einem'] },
    { de: 'Meine Schwester ___ in Berlin.', o: ['wohnt', 'wohne', 'wohnst', 'wohnen'] },
    { de: 'Ich habe heute ___ Zeit.', o: ['keine', 'nicht', 'kein', 'nein'] },
    { i: CORRECT, o: ['Am Montag arbeite ich im Büro.', 'Am Montag ich arbeite im Büro.', 'Ich am Montag arbeite im Büro.', 'Arbeite am Montag ich im Büro.'] },
    { de: '___ kommst du? – Aus Frankreich.', o: ['Woher', 'Wo', 'Wohin', 'Wer'] },
    { de: 'Kannst du gut ___?', o: ['kochen', 'kochst', 'kocht', 'gekocht'] },
    { i: 'Comment dit-on 35 ?', o: ['fünfunddreißig', 'dreiundfünfzig', 'dreißigfünf', 'fünfzigdrei'] },
    { i: 'Quand cette personne vient-elle ?', de: 'Am Freitag habe ich leider keine Zeit, aber am Samstag komme ich gern.', o: ['Samedi', 'Vendredi', 'Les deux jours', 'Aucun des deux jours'] },
  ],
  A2: [
    { de: 'Ich helfe ___ Bruder.', o: ['meinem', 'meinen', 'mein', 'meiner'] },
    { de: 'Ich bleibe zu Hause, ___ ich krank bin.', o: ['weil', 'denn', 'deshalb', 'aber'] },
    { de: 'Wir ___ gestern nach Berlin gefahren.', o: ['sind', 'haben', 'werden', 'wollen'] },
    { i: CORRECT, o: ['Ich glaube, dass er heute arbeiten muss.', 'Ich glaube, dass er muss heute arbeiten.', 'Ich glaube, dass er heute muss arbeiten.', 'Ich glaube, dass muss er heute arbeiten.'] },
    { de: 'Das Buch liegt auf ___ Tisch.', o: ['dem', 'den', 'der', 'das'] },
    { de: 'Hast du deine Oma schon ___?', o: ['angerufen', 'anrufen', 'geanruft', 'anruft'] },
    { de: 'Dieses Auto ist ___ als das andere.', o: ['teurer', 'teuer', 'mehr teuer', 'am teuersten'] },
    { de: '___ ich Zeit habe, besuche ich meine Familie.', o: ['Wenn', 'Wann', 'Ob', 'Dass'] },
    { i: 'Qu’ont-ils fait samedi ?', de: 'Wir wollten am Samstag ins Kino gehen. Weil das Wetter so gut war, sind wir aber im Park geblieben.', o: ['Ils sont restés au parc', 'Ils ont vu un film', 'Ils sont restés à la maison', 'Ils sont allés au parc, puis au cinéma'] },
  ],
  B1: [
    { de: 'Das ist der Mann, ___ ich gestern geholfen habe.', o: ['dem', 'den', 'der', 'dessen'] },
    { de: 'Das Gesetz ___ letztes Jahr geändert.', o: ['wurde', 'wird', 'hat', 'hatte'] },
    { de: 'Wenn ich mehr Geld ___, würde ich ein Haus kaufen.', o: ['hätte', 'habe', 'hatte', 'würde'] },
    { de: 'Ich lerne Deutsch, ___ in Berlin zu arbeiten.', o: ['um', 'für', 'damit', 'dass'] },
    { de: 'Ich freue mich sehr ___ das Wochenende.', o: ['auf', 'an', 'für', 'mit'] },
    { de: 'Er interessiert sich ___ Musik.', o: ['für', 'an', 'über', 'auf'] },
    { de: 'Die Frau, ___ Sohn in Berlin studiert, ist Lehrerin.', o: ['deren', 'dessen', 'die', 'der'] },
    { de: 'Ich habe vergessen, meine Mutter ___.', o: ['anzurufen', 'zu anrufen', 'anrufen', 'angerufen'] },
    { i: 'Que comprend-on ?', de: 'Eigentlich wollte Paul mit dem Auto fahren. Da es aber viele Staus gab, hat er sich anders entschieden und war sogar früher zu Hause als sonst.', o: ['Paul n’a pas pris la voiture', 'Paul est resté dans les embouteillages', 'Paul est rentré plus tard que d’habitude', 'Paul n’est pas rentré chez lui'] },
  ],
  B2: [
    { i: 'Complète au discours indirect soutenu :', de: 'Der Experte sagt, die Lösung ___ zu teuer.', o: ['sei', 'ist', 'war', 'sein'] },
    { de: 'Der Aufwand war groß; ___ haben wir das Ziel erreicht.', o: ['trotzdem', 'obwohl', 'weil', 'sondern'] },
    { de: 'Wir müssen heute eine Entscheidung ___.', o: ['treffen', 'machen', 'nehmen', 'geben'] },
    { de: 'Dieser Fehler ___ sich leicht vermeiden.', o: ['lässt', 'kann', 'wird', 'macht'] },
    { de: '___ des schlechten Wetters blieben wir zu Hause.', o: ['Wegen', 'Weil', 'Obwohl', 'Seit'] },
    { de: 'Je mehr man spricht, ___ besser versteht man die Sprache.', o: ['desto', 'als', 'so', 'wie'] },
    { de: 'Die Firma muss die Verantwortung ___ den Fehler übernehmen.', o: ['für', 'über', 'auf', 'von'] },
    { de: 'Er hat den Vorschlag kritisiert, ohne eine bessere Lösung ___.', o: ['zu haben', 'haben', 'hat', 'gehabt'] },
    { i: 'Quel est l’avis de l’auteur ?', de: 'Der Vorschlag klingt überzeugend. Solange der Aufwand jedoch nicht bekannt ist, wäre eine Entscheidung verfrüht.', o: ['Il faut attendre avant de décider', 'Il faut accepter tout de suite', 'Il faut refuser la proposition', 'L’effort demandé est trop grand'] },
  ],
  C1: [
    { i: 'Complète pour dire « on raconte que l’entreprise a modifié le projet » :', de: 'Die Firma ___ den Entwurf geändert haben.', o: ['soll', 'will', 'muss', 'darf'] },
    { i: 'Complète pour dire « le témoin prétend avoir tout vu » :', de: 'Der Zeuge ___ alles gesehen haben.', o: ['will', 'soll', 'dürfte', 'muss'] },
    { de: '___ Berücksichtigung aller Argumente ist der Vorschlag gut.', o: ['Unter', 'Auf', 'Zu', 'Um'] },
    { de: 'Die seit Jahren ___ Maßnahme wird endlich umgesetzt.', o: ['geplante', 'planende', 'geplant', 'planen'] },
    { de: 'Der Entwurf ist auf viele Einwände ___.', o: ['gestoßen', 'gelaufen', 'gefallen', 'geworden'] },
    { de: 'Er spricht, als ___ er der einzige Experte.', o: ['wäre', 'ist', 'war', 'sein'] },
    { de: 'Dieses Verfahren gilt ___ besonders sicher.', o: ['als', 'wie', 'zu', 'auf'] },
    { de: 'Dafür bedarf es ___ Entscheidung.', o: ['einer klaren', 'eine klare', 'einem klaren', 'eines klaren'] },
    { i: 'Que pense l’expert ?', de: 'Dass die Studie keinen Beweis liefert, räumt selbst der Experte ein. Von einem Widerspruch zu sprechen, hält er dennoch für übertrieben.', o: ['La preuve manque, mais parler de contradiction est exagéré', 'L’étude apporte une preuve suffisante', 'L’étude se contredit clairement', 'La preuve existe, mais elle est exagérée'] },
  ],
};

export const PLACEMENT_BANK: PlacementQuestion[] = (Object.keys(RAW) as PlacementLevel[]).flatMap((level) =>
  RAW[level].map((r, idx) => ({
    id: `pos-${level.toLowerCase()}-${idx + 1}`,
    level,
    instruction: r.i ?? 'Complète la phrase :',
    textDe: r.de,
    options: [...r.o],
    correctIndex: 0,
  }))
);
