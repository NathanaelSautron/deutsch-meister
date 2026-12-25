import type { Level, SourceRef } from '../domain/schemas';
import { A1_UNIT1 } from './loader';

/**
 * Lecture graduée : textes courts et inventés, rédigés par IA à partir des noms du lexique
 * vérifié, à faire relire. Ils n'imitent aucune épreuve officielle.
 */
export interface ReadingQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  /** Passage exact du texte qui justifie la réponse. */
  proof?: string;
}

export interface GlossaryEntry {
  /** Forme telle qu'elle apparaît dans le texte. */
  form: string;
  /** Forme de base, si elle est différente. */
  base?: string;
  fr: string;
}

export interface GradedText {
  id: string;
  level: Level;
  title: string;
  topicFr: string;
  paragraphs: string[];
  questions: ReadingQuestion[];
  /** Mots absents du dictionnaire de l'application, ou d'un niveau supérieur au texte. */
  glossary: GlossaryEntry[];
  summaryPrompt: string;
  source: SourceRef;
}

const SOURCE: SourceRef = {
  origin: 'ai_unverified',
  note: 'Texte inventé, généré par IA à partir du vocabulaire vérifié',
};

function parseEntry(raw: string): GlossaryEntry {
  const [left, fr] = raw.split('=');
  const [form, base] = left.split('>');
  return { form, base, fr };
}

/** Petits mots courants, sans fiche dans le dictionnaire : traduits quand on les touche. */
const COMMON_WORDS: GlossaryEntry[] = [
  'ab=à partir de', 'aber=mais', 'alle=tous, toutes', 'allem=tout', 'allen=tous (datif)',
  'alles=tout', 'als=comme ; que (comparaison) ; quand (passé)', 'also=donc', 'am=au, à la ; le (jour)', 'an=à, sur',
  'andere=autre(s)', 'anderen=autre(s)', 'anderer=autre', 'anderes=autre chose', 'auch=aussi',
  'auf=sur, à', 'aus=de, hors de', 'außerdem=de plus', 'bei=chez, lors de', 'beide=les deux',
  'beiden=les deux', 'beim=chez le, lors du', 'bis=jusqu’à', 'da=là', 'dabei=en cela, dans ce cas',
  'daran=à cela', 'darauf=à cela, sur cela', 'daraus=de cela', 'darin=en cela', 'das=le, la, cela',
  'dem=le, la, au (datif)', 'den=le ; les (accusatif, datif)', 'denn=donc ; car', 'der=le, la (article)', 'deshalb=c’est pourquoi',
  'die=la, les', 'dies=ceci', 'diese=cette, ces', 'diesem=ce, cet (datif)', 'dieser=ce, cette',
  'dieses=ce, cet', 'dir=à toi, te', 'du=tu', 'dann=ensuite, alors', 'durch=à travers, par',
  'ebenso=tout aussi', 'ein=un', 'eine=une', 'einem=un (datif)', 'einen=un (accusatif)',
  'einer=une (datif) ; un, l’un', 'eines=d’un ; une chose', 'einmal=une fois', 'er=il', 'erst=seulement, d’abord',
  'erste=premier, première', 'ersten=premier(s), première(s)', 'es=il, cela, le', 'etwa=par exemple ; environ', 'etwas=quelque chose',
  'euch=vous (accusatif, datif)', 'fast=presque', 'früh=tôt', 'früher=plus tôt ; autrefois', 'für=pour',
  'ganz=tout à fait, très', 'ganzen=tout entier', 'gleich=tout de suite ; du même coup', 'gut=bien, bon', 'gab>geben=donner',
  'guten=bon', 'heute=aujourd’hui', 'hier=ici', 'hin=là-bas, vers là', 'ich=je',
  'ihm=lui, à lui', 'ihn=le, lui (accusatif)', 'ihnen=à eux, leur', 'ihr=son, sa ; lui (à elle) ; vous', 'ihre=sa, ses ; leur(s)',
  'ihren=son, sa, ses ; leur(s)', 'ihrer=sa, ses ; leur(s)', 'im=dans le, en', 'immer=toujours', 'in=dans, en',
  'ins=dans le, au', 'je=jamais', 'jede=chaque', 'jeden=chaque', 'jeder=chacun, chaque',
  'jedes=chaque', 'jemand=quelqu’un', 'jetzt=maintenant', 'kein=pas de, aucun', 'keine=pas de, aucune',
  'keinen=pas de, aucun', 'keiner=aucun, personne', 'kurz=court, bref', 'kürzer=plus court', 'lang=long ; pendant',
  'lange=longtemps', 'längst=depuis longtemps', 'leicht=facilement', 'manchmal=parfois', 'man=on',
  'mehr=plus', 'mein=mon', 'meiner=ma, mes', 'mich=me', 'mir=à moi, me',
  'mit=avec', 'miteinander=l’un avec l’autre', 'möglich=possible', 'nach=après ; vers', 'nämlich=en effet',
  'nicht=ne … pas', 'nichts=rien', 'nie=jamais', 'niemand=personne', 'niemanden=personne (accusatif)',
  'noch=encore', 'nun=maintenant, or', 'nur=seulement', 'ob=si (question)', 'oder=ou',
  'offen=ouvert', 'offenes=ouvert, franc', 'oft=souvent', 'ohne=sans', 'pro=par',
  'schwierig=difficile', 'schon=déjà', 'sehr=très', 'sei>sein=soit, serait (discours rapporté)', 'seit=depuis',
  'selbst=même ; soi-même', 'selten=rarement', 'sich=se', 'sie=elle, ils, elles ; vous (Sie)', 'so=ainsi, si',
  'sondern=mais (au contraire)', 'spät=tard', 'still=silencieux', 'um=à (heure) ; autour de', 'umgekehrt=inversement',
  'und=et', 'uns=nous', 'unter=sous, parmi', 'überhaupt=au juste, vraiment', 'über=sur, au sujet de',
  'viel=beaucoup', 'viele=beaucoup de', 'vielen=beaucoup de', 'vier=quatre', 'vom=du',
  'von=de', 'vor=avant, devant ; il y a (durée)', 'vorher=auparavant', 'war>sein=était', 'waren>sein=étaient',
  'warten=attendre', 'wartet>warten=attendre', 'weniger=moins', 'wir=nous', 'wurde>werden=est devenu ; a été (passif)',
  'wurden>werden=sont devenus ; ont été (passif)', 'zu=trop ; à, pour', 'zum=au, pour le', 'zur=à la, vers la', 'zusammen=ensemble',
  'nett=gentil', 'weit=loin', 'genug=assez', 'interessant=intéressant', 'gibt>geben=donner',
  'angekommen>ankommen=arriver', 'sind>sein=sont', 'nehme>nehmen=prendre', 'sitzen=être assis', 'sollten>sollen=devaient',
  'konnten>können=pouvaient', 'ihres=de son, de leur',
  'nervöser>nervös=plus nerveux', 'einfach=simplement', 'neben=à côté de', 'des=du, de la (génitif)', 'schließlich=finalement',
  'halbe=demi', 'kaum=à peine', 'jedoch=cependant', 'sehen=voir', 'genommen>nehmen=pris',
  'statt=au lieu de', 'meist=le plus souvent', 'schlecht=mal', 'gerade=justement ; en ce moment', 'sein=son, sa ; être',
  'seine=son, sa, ses', 'seiner=son, sa, ses', 'meine=mon, ma, mes', 'morgens=le matin', 'Deutsch=l’allemand',
  'Clara=prénom', 'Claire=prénom', 'Claires=de Claire', 'Lukas=prénom', 'Paul=prénom',
  'Berlin=Berlin', 'München=Munich', 'Lyon=Lyon', 'Frankreich=la France',
].map(parseEntry);

/** [question, bonne réponse, autres réponses, passage du texte, explication] */
type RawQuestion = [string, string, string[], string, string];

function text(
  id: string,
  level: Level,
  title: string,
  topicFr: string,
  paragraphs: string[],
  questions: RawQuestion[],
  /** « forme=traduction » ou « forme>forme de base=traduction ». */
  glossary: string[],
  summaryPrompt: string
): GradedText {
  return {
    id,
    level,
    title,
    topicFr,
    paragraphs,
    summaryPrompt,
    source: SOURCE,
    questions: questions.map(([question, right, wrong, proof, explanation], i) => ({
      id: `${id}-q${i + 1}`,
      question,
      options: [right, ...wrong],
      correctIndex: 0,
      proof,
      explanation,
    })),
    glossary: glossary.map(parseEntry),
  };
}

const first = A1_UNIT1.readingText;

export const READING_TEXTS: GradedText[] = [
  {
    id: first.id,
    level: first.level,
    title: first.title,
    topicFr: 'Une première présentation.',
    paragraphs: first.paragraphs,
    questions: first.questions,
    glossary: [{ form: 'sitzen', fr: 'être assis' }, { form: 'Manchmal', fr: 'parfois' }, { form: 'sofort', fr: 'tout de suite' }, { form: 'Café', fr: 'le café (lieu)' }],
    summaryPrompt: first.summaryPrompt,
    source: first.source,
  },
  text(
    'read-a1-wochenende', 'A1', 'Claras Wochenende', 'Ce que Clara fait samedi et dimanche.',
    [
      'Clara wohnt in Berlin. Am Samstag hat sie Zeit. Sie steht um zehn Uhr auf und trinkt einen Kaffee. Dann geht sie in den Supermarkt. Sie kauft Brot, Käse und Obst.',
      'Am Abend kommt ihr Bruder Paul. Clara kocht eine Suppe und Paul macht einen Salat. Sie essen zusammen und hören Musik.',
      'Am Sonntag arbeitet Clara nicht. Sie schläft lange. Dann trifft sie eine Freundin im Park. Am Abend ruft sie ihre Mutter an.',
    ],
    [
      ['À quelle heure Clara se lève-t-elle samedi ?', 'À dix heures', ['À deux heures', 'À douze heures'], 'Sie steht um zehn Uhr auf', '« aufstehen » veut dire « se lever » ; « zehn », c’est dix.'],
      ['Qui est Paul ?', 'Son frère', ['Son père', 'Son collègue'], 'Am Abend kommt ihr Bruder Paul.', '« ihr Bruder » : son frère (à elle).'],
      ['Qui prépare la salade ?', 'Paul', ['Clara', 'Une amie'], 'Paul macht einen Salat', 'Clara prépare la soupe, et Paul la salade.'],
      ['Que fait Clara dimanche ?', 'Elle voit une amie au parc.', ['Elle travaille.', 'Elle fait les courses.'], 'Dann trifft sie eine Freundin im Park.', 'Elle ne travaille pas le dimanche, et les courses étaient samedi.'],
    ],
    [
      'zusammen=ensemble', 'lange=longtemps', 'steht>aufstehen=se lever (steht … auf)', 'ruft>anrufen=téléphoner à (ruft … an)',
    ],
    'Raconte en 3 phrases le week-end de Clara, puis une chose que tu fais le samedi.'
  ),
  text(
    'read-a1-email', 'A1', 'Eine E-Mail von Lukas', 'Lukas donne des nouvelles et propose une sortie.',
    [
      'Hallo Clara, wie geht es dir? Ich habe eine neue Arbeit! Die Firma ist klein und meine Kollegen sind sehr nett. Ich arbeite von Montag bis Donnerstag. Am Freitag lerne ich Französisch.',
      'Das Büro ist nicht weit. Ich fahre nicht mit dem Auto. Ich laufe zwanzig Minuten.',
      'Am Samstag gehe ich ins Kino. Kommst du mit? Es kostet zehn Euro. Ruf mich bitte an! Tschüss, Lukas',
    ],
    [
      ['Quel jour Lukas ne travaille-t-il pas ?', 'Le vendredi', ['Le lundi', 'Le jeudi'], 'Ich arbeite von Montag bis Donnerstag.', 'Il travaille du lundi au jeudi ; le vendredi, il apprend le français.'],
      ['Comment va-t-il au bureau ?', 'À pied', ['En voiture', 'En train'], 'Ich laufe zwanzig Minuten.', 'Ici, « laufen » veut dire « marcher ».'],
      ['Que propose-t-il à Clara ?', 'D’aller au cinéma', ['De manger ensemble', 'D’apprendre le français'], 'Am Samstag gehe ich ins Kino. Kommst du mit?', '« Kommst du mit? » : tu viens avec moi ?'],
      ['Que doit faire Clara ?', 'Téléphoner à Lukas', ['Lui écrire un e-mail', 'Passer à son bureau'], 'Ruf mich bitte an!', '« anrufen » veut dire « téléphoner » ; « an » va à la fin.'],
    ],
    [
      'nett=gentil, sympathique', 'weit=loin', 'laufe>laufen=marcher, aller à pied', 'Kommst>mitkommen=venir avec (kommst … mit)',
      'Ruf>anrufen=téléphoner à (ruf … an)', 'meine>mein=mes', 'Französisch=le français',
    ],
    'Réponds à Lukas en 3 phrases : tu viens ou non, et pourquoi.'
  ),
  text(
    'read-a2-wohnung', 'A2', 'Die neue Wohnung', 'Claire vient d’emménager et rencontre son voisin.',
    [
      'Seit einer Woche wohnt Claire in einer neuen Wohnung. Die alte Wohnung war zu klein und zu teuer. Die neue ist hell und hat eine große Küche. Nur der Schrank passt nicht in die Küche. Jetzt steht er neben einem Fenster.',
      'Am ersten Abend hat Claire ihren Nachbarn getroffen. Er heißt Paul und wohnt schon zwanzig Jahre in diesem Haus. Claires Lampe hat nicht funktioniert, und Paul hat sie repariert. Claire hat ihm mit einem Kuchen gedankt.',
      'Am Samstag möchte Claire ihre Freunde einladen. Weil es am Abend laut werden kann, hat sie den Nachbarn eine Nachricht geschrieben: „Liebe Nachbarn, am Samstag habe ich Geburtstag. Wenn Sie Zeit haben, kommen Sie bitte auch! Es gibt Kaffee und Kuchen.“',
    ],
    [
      ['Pourquoi Claire a-t-elle changé d’appartement ?', 'L’ancien était trop petit et trop cher.', ['L’ancien était trop bruyant.', 'L’ancien était loin de son travail.'], 'Die alte Wohnung war zu klein und zu teuer.', '« zu » devant un adjectif veut dire « trop ».'],
      ['Où est l’armoire maintenant ?', 'À côté d’une fenêtre', ['Dans la cuisine', 'Chez le voisin'], 'Jetzt steht er neben einem Fenster.', '« er » remplace « der Schrank », qui n’entre pas dans la cuisine.'],
      ['Comment Paul a-t-il aidé Claire ?', 'Il a réparé sa lampe.', ['Il a porté son armoire.', 'Il a fait un gâteau.'], 'Claires Lampe hat nicht funktioniert, und Paul hat sie repariert.', 'Le gâteau, c’est Claire qui l’offre pour le remercier.'],
      ['Que propose Claire aux voisins ?', 'De venir à son anniversaire', ['De partir samedi soir', 'De l’aider à déménager'], 'Wenn Sie Zeit haben, kommen Sie bitte auch!', 'Elle prévient du bruit et invite aussi les voisins.'],
    ],
    [
      'alte>alt=vieux, ancien', 'hell=clair, lumineux', 'passt>passen=aller, convenir (en taille)', 'neben=à côté de',
      'funktioniert>funktionieren=fonctionner', 'repariert>reparieren=réparer', 'laut=bruyant', 'werden=devenir', 'Liebe>lieb=cher (début de message)',
      'gibt>geben=es gibt : il y a',
    ],
    'Écris en 3 ou 4 phrases un message à tes voisins pour les inviter.'
  ),
  text(
    'read-a2-reise', 'A2', 'Urlaub ohne Koffer', 'Cette année, Lukas voyage autrement.',
    [
      'Letztes Jahr ist Lukas im Urlaub nach Frankreich geflogen. Die Reise war kurz, aber sein Koffer ist nicht angekommen. Drei Tage hatte er keine andere Kleidung.',
      'Dieses Jahr möchte er nicht fliegen. Er fährt mit der Bahn nach Lyon und besucht seine Freundin Claire. Die Reise dauert zehn Stunden. Das findet Lukas nicht schlimm, denn er kann lesen, schlafen und aus dem Fenster sehen.',
      'Claire hat ihm geschrieben: „Das Wetter ist schön, aber am Abend ist es kalt. Nimm bitte warme Kleidung mit!“ Lukas hat schon alles in eine kleine Tasche gelegt. Einen Koffer nimmt er nicht mehr mit.',
    ],
    [
      ['Quel problème Lukas a-t-il eu l’an dernier ?', 'Sa valise n’est pas arrivée.', ['Son avion n’est pas parti.', 'Il a perdu son argent.'], 'sein Koffer ist nicht angekommen', '« ankommen » veut dire « arriver ».'],
      ['Que pense-t-il des dix heures de train ?', 'Cela ne le dérange pas.', ['C’est beaucoup trop long.', 'C’est moins cher.'], 'Das findet Lukas nicht schlimm', 'Il peut lire, dormir et regarder par la fenêtre.'],
      ['Que conseille Claire ?', 'De prendre des vêtements chauds', ['De venir en avion', 'De prendre une grande valise'], 'Nimm bitte warme Kleidung mit!', 'Il fait beau, mais froid le soir.'],
      ['Avec quoi Lukas voyage-t-il cette fois ?', 'Un petit sac', ['Une valise', 'Rien du tout'], 'Lukas hat schon alles in eine kleine Tasche gelegt.', '« Einen Koffer nimmt er nicht mehr mit » : il n’emporte plus de valise.'],
    ],
    [
      'Letztes>letzter=dernier', 'Bahn=le train', 'angekommen>ankommen=arriver', 'dauert>dauern=durer',
      'schlimm=grave', 'denn=car', 'schön=beau', 'kalt=froid',
      'warme>warm=chaud', 'Nimm>mitnehmen=emporter (nimm … mit)', 'nimmt>mitnehmen=emporter (nimmt … mit)', 'sehen=voir, regarder',
      'gelegt>legen=mettre, poser',
    ],
    'Raconte en 4 phrases un voyage : comment, avec qui, et un petit problème.'
  ),
  text(
    'read-b1-auto', 'B1', 'Ein Jahr ohne Auto', 'Paul a vendu sa voiture. Regrette-t-il ?',
    [
      'Vor einem Jahr hat Paul sein Auto verkauft. Seine Kollegen konnten das nicht verstehen. „Wie willst du denn einkaufen?“, haben sie gefragt. Eigentlich war der Grund ganz einfach: Das Auto stand fast immer nur auf der Straße, kostete ihn aber jedes Jahr viel Geld.',
      'Die ersten Wochen waren schwierig. Paul musste seine Gewohnheiten ändern und früher aufstehen. Einmal kam er zu spät zu einem wichtigen Termin, weil er die Bahn verpasst hatte. An diesem Tag wollte er schon aufgeben.',
      'Heute möchte er kein Auto mehr haben. Er steht nicht mehr im Stau und liest morgens in der Bahn. Mit dem Geld, das er gespart hat, ist er mit seiner Tochter in den Urlaub gefahren. Nur wenn er viel einkaufen muss, leiht ihm sein Nachbar das Auto. Dafür kümmert sich Paul um dessen Wohnung, wenn der Nachbar verreist.',
    ],
    [
      ['Warum hat Paul sein Auto verkauft?', 'Er hat es selten gebraucht, und es war teuer.', ['Es war alt und kaputt.', 'Seine Kollegen haben es ihm geraten.'], 'Das Auto stand fast immer nur auf der Straße, kostete ihn aber jedes Jahr viel Geld.', 'La voiture restait presque toujours garée, mais lui coûtait cher.'],
      ['Was war in den ersten Wochen schwierig?', 'Er musste vieles anders machen.', ['Er hatte zu wenig Geld.', 'Sein Nachbar wollte ihm nicht helfen.'], 'Paul musste seine Gewohnheiten ändern und früher aufstehen.', 'Il a dû changer ses habitudes et se lever plus tôt.'],
      ['Was hat Paul mit dem gesparten Geld gemacht?', 'Er ist in den Urlaub gefahren.', ['Er hat es seiner Tochter geschenkt.', 'Er hat ein kleineres Auto gekauft.'], 'ist er mit seiner Tochter in den Urlaub gefahren', 'Sa fille est partie avec lui, il ne lui a pas donné l’argent.'],
      ['Was macht Paul, wenn er doch ein Auto braucht?', 'Er bekommt das Auto von seinem Nachbarn.', ['Er fragt seine Kollegen.', 'Er kauft lieber nichts.'], 'leiht ihm sein Nachbar das Auto', '« leihen » : prêter. En échange, Paul s’occupe de l’appartement.'],
    ],
    [
      'verkauft>verkaufen=vendre', 'einfach=simple', 'schwierig=difficile', 'spät=tard',
      'wichtigen>wichtig=important', 'Bahn=le train', 'verpasst>verpassen=rater, manquer', 'aufgeben=abandonner',
      'leiht>leihen=prêter', 'Dafür=en échange', 'dessen=de celui-ci, son', 'verreist>verreisen=partir en voyage',
    ],
    'Et toi, pourrais-tu vivre sans voiture ? Donne ton avis en 4 ou 5 phrases, avec « weil » et « wenn ».'
  ),
  text(
    'read-b1-pruefung', 'B1', 'Ein überraschender Rat', 'Claire prépare un examen et perd confiance.',
    [
      'Drei Wochen vor ihrer Prüfung hatte Claire den Eindruck, dass sie alles vergessen hatte. Je mehr sie lernte, desto nervöser wurde sie. Sie schlief schlecht und wollte die Prüfung absagen.',
      'Dann sprach sie mit ihrer Lehrerin. Diese gab ihr einen überraschenden Rat: „Lernen Sie weniger, aber jeden Tag. Dreißig Minuten sind genug. Und sprechen Sie laut, auch wenn niemand zuhört!“ Claire war nicht überzeugt, aber sie versuchte es. Jeden Abend erzählte sie in der Küche, was sie am Tag gemacht hatte.',
      'Nach zwei Wochen fühlte sie sich sicherer. In der Prüfung machte sie zwar einige Fehler, doch sie sprach einfach weiter. Das Ergebnis war gut. Noch wichtiger ist für sie aber etwas anderes: Sie spricht jetzt gern Deutsch, auch wenn nicht alles richtig ist.',
    ],
    [
      ['Wie ging es Claire drei Wochen vor der Prüfung?', 'Sie war nervös und schlief schlecht.', ['Sie war sicher, dass sie gut ist.', 'Sie hatte keine Zeit für Deutsch.'], 'Sie schlief schlecht und wollte die Prüfung absagen.', 'Plus elle travaillait, plus elle devenait nerveuse.'],
      ['Was hat die Lehrerin geraten?', 'Jeden Tag kurz lernen und laut sprechen.', ['Die Prüfung verschieben.', 'Jeden Tag mehrere Stunden lernen.'], 'Lernen Sie weniger, aber jeden Tag.', 'Moins à la fois, mais tous les jours, et à voix haute.'],
      ['Was hat Claire am Abend in der Küche gemacht?', 'Sie hat von ihrem Tag erzählt.', ['Sie hat mit Freunden gekocht.', 'Sie hat mit ihrer Lehrerin gesprochen.'], 'Jeden Abend erzählte sie in der Küche, was sie am Tag gemacht hatte.', 'Elle suit le conseil : parler à voix haute, même seule.'],
      ['Was ist für Claire am wichtigsten?', 'Dass sie jetzt gern Deutsch spricht.', ['Dass sie keine Fehler gemacht hat.', 'Dass sie nicht mehr lernen muss.'], 'Sie spricht jetzt gern Deutsch, auch wenn nicht alles richtig ist.', 'Elle a fait quelques fautes, mais elle a continué à parler.'],
    ],
    [
      'Je=je … desto : plus … plus', 'desto=je … desto : plus … plus', 'schlecht=mal', 'genug=assez',
      'laut=à voix haute', 'zuhört>zuhören=écouter', 'niemand=personne', 'fühlte>fühlen=sich fühlen : se sentir',
      'sicherer>sicher=sûr de soi', 'zwar=certes', 'einige=quelques', 'weiter=weitersprechen : continuer à parler',
      'wichtiger>wichtig=important', 'gern=volontiers, avec plaisir', 'richtig=juste, correct', 'überraschenden>überraschend=surprenant',
      'Ergebnis=le résultat', 'Fehler=la faute, l’erreur', 'überzeugt=convaincu',
    ],
    'Quel conseil donnerais-tu à quelqu’un qui apprend l’allemand ? Écris 4 ou 5 phrases.'
  ),
  text(
    'read-b2-vier-tage', 'B2', 'Vier Tage sind genug', 'Une petite entreprise essaie la semaine de quatre jours.',
    [
      'Soll man nur noch vier Tage pro Woche arbeiten und trotzdem genauso viel verdienen? Über diese Frage wird in vielen Firmen gestritten. Wer dafür ist, betont vor allem die Vorteile für die Gesundheit: Wer mehr Zeit für Familie und Sport habe, sei seltener krank.',
      'Eine kleine Firma in Berlin hat es ein Jahr lang ausprobiert. Das Ergebnis war überraschend, denn die Kollegen erledigten in vier Tagen fast genauso viel wie vorher in fünf. Möglich wurde das allerdings nur, weil man auf viele unnötige Termine verzichtete. Außerdem wurden die Pausen kürzer, was nicht allen gefiel.',
      'Auch die Kunden waren nicht immer zufrieden: Wer am Freitag anrief, erreichte oft niemanden. Die Firma fand schließlich einen Kompromiss. Nun haben die einen am Montag frei, die anderen am Freitag.',
      'Ob sich diese Lösung auf andere Berufe übertragen lässt, bleibt offen. In einem Büro kann man Termine streichen; eine Lehrerin oder ein Arzt kann das nicht so leicht.',
    ],
    [
      ['Was hat das gute Ergebnis möglich gemacht?', 'Es gab weniger unnötige Termine.', ['Die Firma suchte neue Kollegen.', 'Die Kunden riefen seltener an.'], 'weil man auf viele unnötige Termine verzichtete', '« auf etwas verzichten » : renoncer à quelque chose.'],
      ['Was gefiel nicht allen?', 'Dass die Pausen kürzer wurden.', ['Dass sie weniger verdienten.', 'Dass sie am Montag arbeiten mussten.'], 'Außerdem wurden die Pausen kürzer, was nicht allen gefiel.', '« was » reprend toute la phrase précédente.'],
      ['Was hat die Firma für die Kunden geändert?', 'Nicht alle haben am selben Tag frei.', ['Am Freitag arbeiten wieder alle.', 'Die Kunden dürfen nur noch schreiben.'], 'Nun haben die einen am Montag frei, die anderen am Freitag.', 'Il y a donc toujours quelqu’un pour répondre.'],
      ['Welche Meinung passt zum Text?', 'Die Lösung passt vielleicht nicht zu jedem Beruf.', ['Vier Tage sind für alle Berufe besser.', 'Die Firma hat einen Fehler gemacht.'], 'Ob sich diese Lösung auf andere Berufe übertragen lässt, bleibt offen.', '« bleibt offen » : la question n’est pas tranchée.'],
    ],
    [
      'Soll>sollen=devoir (faut-il… ?)', 'genauso=tout autant', 'verdienen=gagner (de l’argent)', 'dafür=pour, favorable',
      'ausprobiert>ausprobieren=essayer, tester', 'seltener>selten=rarement', 'krank=malade', 'überraschend=surprenant', 'erledigten>erledigen=accomplir, faire',
      'allerdings=cependant, toutefois', 'unnötige>unnötig=inutile', 'verzichtete>verzichten=auf etwas verzichten : renoncer à', 'zufrieden=satisfait', 'anrief>anrufen=téléphoner',
      'erreichte>erreichen=joindre (quelqu’un)', 'schließlich=finalement', 'frei=libre, en congé', 'übertragen=transposer',
      'streichen=supprimer, rayer', 'leicht=facile', 'gefiel>gefallen=plaire', 'gestritten>streiten=se disputer, débattre',
      'vor=vor allem : surtout',
    ],
    'Pour ou contre la semaine de quatre jours ? Donne un avantage, un inconvénient et ton avis.'
  ),
  text(
    'read-b2-handy', 'B2', 'Drei Stunden ohne Handy', 'Une famille range ses téléphones le dimanche.',
    [
      'Kaum jemand legt sein Handy heute ganz weg. Es liegt auf dem Tisch, neben der Suppe, und sobald es klingelt, schauen alle hin. Viele behaupten, das störe sie nicht. Während man miteinander spricht, überlegt man jedoch ständig, ob man eine Nachricht verpasst hat, und hört nur noch halb zu.',
      'In meiner Familie haben wir deshalb etwas ausprobiert: Am Sonntag sollten alle Handys in einer Tasche an der Haustür bleiben. Meine Tochter fand den Vorschlag furchtbar. Mein Sohn verhandelte: eine Stunde statt des ganzen Tages. Schließlich einigten wir uns auf drei Stunden.',
      'Die erste halbe Stunde war still, fast unangenehm. Dann begann mein Vater, von seiner ersten Arbeit zu erzählen, und niemand unterbrach ihn. Stattdessen stellten die Kinder Fragen, die ich ihnen nie zugetraut hätte. Obwohl der Vorschlag von mir kam, war ausgerechnet ich es, der nach zwei Stunden heimlich zur Tasche ging.',
    ],
    [
      ['Warum hört man laut Text nur halb zu?', 'Weil man an mögliche Nachrichten denkt.', ['Weil das Handy zu laut klingelt.', 'Weil die Gespräche zu lange dauern.'], 'überlegt man jedoch ständig, ob man eine Nachricht verpasst hat', 'L’attention reste sur le téléphone, même silencieux.'],
      ['Worauf hat sich die Familie geeinigt?', 'Auf drei Stunden ohne Handy.', ['Auf eine Stunde ohne Handy.', 'Auf einen ganzen Tag ohne Handy.'], 'Schließlich einigten wir uns auf drei Stunden.', 'Une heure était la proposition du fils, un jour entier celle du départ.'],
      ['Was taten die Kinder, als ihr Opa erzählte?', 'Sie stellten überraschend gute Fragen.', ['Sie unterbrachen ihn.', 'Sie holten ihre Handys.'], 'stellten die Kinder Fragen, die ich ihnen nie zugetraut hätte', '« jemandem etwas zutrauen » : croire quelqu’un capable de quelque chose.'],
      ['Was ist an diesem Sonntag besonders überraschend?', 'Der Vater selbst hielt nicht drei Stunden durch.', ['Die Tochter wollte länger ohne Handy bleiben.', 'Der Opa hatte auch ein Handy.'], 'war ausgerechnet ich es, der nach zwei Stunden heimlich zur Tasche ging', '« ausgerechnet ich » : moi, justement, qui avais eu l’idée.'],
    ],
    [
      'ausprobiert>ausprobieren=essayer, tester', 'Kaum=à peine, presque pas', 'sobald=dès que', 'klingelt>klingeln=sonner', 'störe>stören=déranger',
      'jedoch=cependant', 'ständig=sans arrêt', 'verpasst>verpassen=manquer', 'halb=à moitié',
      'furchtbar=affreux', 'einigten>einigen=sich einigen auf : se mettre d’accord sur', 'hört>zuhören=écouter (hört … zu)', 'Fragen>Frage=questions', 'statt=au lieu de', 'unangenehm=désagréable', 'unterbrach>unterbrechen=interrompre',
      'zugetraut>zutrauen=croire capable de', 'ausgerechnet=justement, précisément', 'heimlich=en cachette', 'begann>beginnen=commencer',
      'still=silencieux', 'schauen=regarder', 'weg=weglegen : ranger, mettre de côté',
      'stellten>stellen=eine Frage stellen : poser une question', 'kam>kommen=venir', 'ging>gehen=aller',
    ],
    'Quand ranges-tu ton téléphone ? Écris 5 phrases, avec « obwohl » et « während ».'
  ),
  text(
    'read-c1-geruecht', 'C1', 'Ein Gerücht im Büro', 'Comment une rumeur circule, et ce qu’on peut y faire.',
    [
      'Ein Gerücht braucht keine Beweise; es genügt, dass es plausibel klingt. In einer Firma, in der gerade über neue Verfahren verhandelt wird, reicht mitunter ein leerer Stuhl, und schon heißt es, der Kollege habe gekündigt. Dass er lediglich einen Termin beim Arzt hatte, erfährt man erst, wenn die Vermutung längst durch alle Büros gewandert ist.',
      'Bemerkenswert ist dabei weniger das Gerücht selbst als die Rolle derer, die es weitergeben. Kaum jemand behauptet etwas; man habe es nur gehört. So übernimmt niemand die Verantwortung, und gerade das macht es so schwierig, eine solche Vermutung zu widerlegen.',
      'Naheliegend wäre es, zu schweigen, bis sich alles von selbst erledigt. Wer jedoch schweigt, scheint zu bestätigen, was erzählt wird. Wirksamer dürfte es sein, früh und offen zu berichten, selbst wenn noch keine Entscheidung gefallen ist. Eingeräumt sei allerdings: Auch das offenste Gespräch beendet nicht jedes Gerücht.',
    ],
    [
      ['Was reicht laut Text aus, damit ein Gerücht entsteht?', 'Dass es glaubwürdig klingt.', ['Dass es einen Zeugen gibt.', 'Dass die Firma etwas bestätigt.'], 'es genügt, dass es plausibel klingt', '« plausibel » et « glaubwürdig » : crédible. Une preuve n’est pas nécessaire.'],
      ['Warum ist es schwierig, ein Gerücht zu widerlegen?', 'Weil niemand die Verantwortung dafür übernimmt.', ['Weil die Kollegen darüber schweigen.', 'Weil es meistens stimmt.'], 'So übernimmt niemand die Verantwortung', 'Chacun dit seulement l’avoir entendu : personne n’affirme rien.'],
      ['Was hält der Text für die bessere Lösung?', 'Früh und offen zu informieren.', ['Zu warten, bis die Entscheidung gefallen ist.', 'Die Kollegen zu kritisieren.'], 'Wirksamer dürfte es sein, früh und offen zu berichten', '« dürfte » exprime une probabilité : ce serait sans doute plus efficace.'],
      ['Was räumt der Text ein?', 'Dass auch offene Gespräche nicht immer helfen.', ['Dass jedes Gerücht nützlich ist.', 'Dass es besser wäre, zu schweigen.'], 'Auch das offenste Gespräch beendet nicht jedes Gerücht.', '« Eingeräumt sei allerdings » introduit une concession.'],
    ],
    [
      'genügt>genügen=suffire', 'plausibel=plausible, crédible', 'reicht>reichen=suffire', 'mitunter=parfois',
      'leerer>leer=vide', 'gekündigt>kündigen=démissionner', 'lediglich=seulement', 'erfährt>erfahren=apprendre (une nouvelle)',
      'längst=depuis longtemps', 'gewandert>wandern=circuler, se promener', 'Bemerkenswert=remarquable', 'weitergeben=transmettre',
      'derer=de ceux', 'solche>solch=un tel', 'Naheliegend=évident, qui vient à l’esprit', 'schweigen=se taire',
      'schweigt>schweigen=se taire', 'erledigt>erledigen=sich von selbst erledigen : se régler tout seul', 'scheint>scheinen=sembler', 'Wirksamer>wirksam=efficace',
      'offen=ouvertement', 'offenste>offen=ouvert, franc', 'allerdings=toutefois', 'beendet>beenden=mettre fin à',
      'gerade=justement ; en ce moment', 'gefallen=eine Entscheidung ist gefallen : une décision a été prise', 'heißt>heißen=es heißt : on dit que', 'Eingeräumt>einräumen=admettre, concéder',
      'dürfte>dürfen=devrait (probabilité)',
    ],
    'Résume la thèse du texte en 5 phrases, puis nuance-la avec « allerdings » ou « zwar … aber ».'
  ),
  text(
    'read-c1-strasse', 'C1', 'Eine Straße ohne Autos', 'Fermer une rue aux voitures : deux points de vue.',
    [
      'Wird eine Straße für Autos gesperrt, lässt die Debatte nicht lange auf sich warten. Die einen sehen darin eine längst überfällige Maßnahme, die anderen halten sie für ungerecht. Beide Perspektiven verdienen es, ernst genommen zu werden, denn beide beruhen auf Erfahrungen.',
      'Ein häufiger Einwand lautet, dass die Kunden ausbleiben, sobald sie nicht mehr vor der Haustür parken können. Ob dieser Zusammenhang tatsächlich besteht, ist umstritten; nicht selten wird er vorausgesetzt statt geprüft. Zu berücksichtigen wäre nämlich auch, wer überhaupt mit dem Auto kommt und wie lange die Menschen in einer ruhigen Straße bleiben.',
      'Ebenso einseitig wäre es freilich, jeden Einwand als bloße Gewohnheit abzutun. Wer auf sein Auto angewiesen ist, etwa weil er seine Mutter pflegt, braucht keine Ratschläge, sondern eine Lösung. Eine Maßnahme überzeugt erst dann, wenn auch jene sie nachvollziehen können, die ihretwegen auf etwas verzichten müssen.',
    ],
    [
      ['Wie bewertet der Text die beiden Perspektiven?', 'Er nimmt beide ernst.', ['Er hält nur die erste für richtig.', 'Er hält beide für ungerecht.'], 'Beide Perspektiven verdienen es, ernst genommen zu werden', 'Le texte ne prend pas parti : les deux reposent sur des expériences.'],
      ['Was kritisiert der Text an dem Einwand mit den Kunden?', 'Der Zusammenhang wird oft nicht geprüft.', ['Der Einwand kommt zu spät.', 'Die Kunden wurden nicht gefragt.'], 'nicht selten wird er vorausgesetzt statt geprüft', '« nicht selten » : assez souvent. On suppose au lieu de vérifier.'],
      ['Wer braucht laut Text eine Lösung?', 'Menschen, die nicht ohne Auto leben können.', ['Menschen, die gern in der Stadt einkaufen.', 'Menschen, die eine ruhige Wohnung suchen.'], 'Wer auf sein Auto angewiesen ist', '« auf etwas angewiesen sein » : dépendre de quelque chose, en avoir absolument besoin.'],
      ['Wann überzeugt eine Maßnahme?', 'Wenn auch die sie verstehen, die verzichten müssen.', ['Wenn sie schnell umgesetzt wird.', 'Wenn niemand auf etwas verzichten muss.'], 'wenn auch jene sie nachvollziehen können, die ihretwegen auf etwas verzichten müssen', 'Le texte admet qu’il faudra renoncer à quelque chose, mais la raison doit être comprise.'],
    ],
    [
      'gesperrt>sperren=fermer (à la circulation)', 'lässt>lassen=auf sich warten lassen : se faire attendre', 'darin=là-dedans', 'überfällige>überfällig=qui aurait dû être fait depuis longtemps',
      'längst=depuis longtemps', 'ungerecht=injuste', 'verdienen=mériter', 'ernst=ernst nehmen : prendre au sérieux', 'genommen>nehmen=ernst nehmen : prendre au sérieux',
      'beruhen=auf etwas beruhen : reposer sur', 'häufiger>häufig=fréquent', 'lautet>lauten=être (contenu d’une phrase)', 'ausbleiben=ne pas venir',
      'parken=se garer', 'tatsächlich=réellement', 'umstritten=controversé', 'vorausgesetzt>voraussetzen=supposer',
      'geprüft>prüfen=vérifier', 'berücksichtigen=prendre en compte', 'einseitig=partial, unilatéral', 'freilich=certes, bien sûr',
      'bloße>bloß=simple, pur', 'abzutun>abtun=balayer, minimiser', 'angewiesen=auf etwas angewiesen sein : dépendre de', 'pflegt>pflegen=s’occuper de, soigner',
      'jene=ceux-là', 'ihretwegen=à cause d’elle', 'verzichten=renoncer', 'ruhigen>ruhig=calme',
      'nachvollziehen=comprendre (les raisons)', 'halten=halten für : tenir pour, juger', 'besteht>bestehen=exister', 'sobald=dès que',
    ],
    'Prends position sur la fermeture d’une rue de ta ville : un argument, une objection, ta réponse.'
  ),
  text(
    'read-c2-unterton', 'C2', 'Der Unterton', 'Dire sans dire : petite réflexion sur le sous-entendu.',
    [
      '„Das ist ja interessant“ – wer das nach einem Vorschlag zu hören bekommt, tut gut daran, sich nicht zu früh zu freuen. Nicht das Wort trägt hier die Nachricht, sondern der Unterton, und der lässt sich bekanntlich nicht zitieren. Eben darin liegt sein Vorteil: Wer nur andeutet, kann jederzeit versichern, es sei nicht so gemeint gewesen.',
      'Man mag das für feige halten. Indes griffe es zu kurz, jede Anspielung so zu deuten. Zuweilen zeugt sie vielmehr von Rücksicht: Sie lässt dem anderen die Möglichkeit, sich zu korrigieren, ohne dass der Fehler je auf den Tisch käme. Man spinnt, wenn man so will, einen Faden, den der andere aufnehmen darf, aber nicht muss.',
      'Heikel wird es erst, wo der eine nichts bemerkt und der andere ihm eben das übel nimmt. Dann stehen beide da, der eine ahnungslos, der andere gekränkt, und jeder wartet darauf, dass der andere den Punkt anspricht. Ein offenes Wort hätte genügt. Aber offen gesprochen wird ja meist erst, wenn der Faden längst gerissen ist.',
    ],
    [
      ['Was bedeutet „Das ist ja interessant“ hier wahrscheinlich?', 'Der Vorschlag hat nicht wirklich überzeugt.', ['Der Vorschlag wurde sofort angenommen.', 'Der Vorschlag wurde nicht verstanden.'], 'tut gut daran, sich nicht zu früh zu freuen', 'Mieux vaut ne pas se réjouir trop vite : la politesse cache une réserve.'],
      ['Welchen Vorteil hat der Unterton?', 'Man kann später alles abstreiten.', ['Man wird immer richtig verstanden.', 'Man kann ihn leicht zitieren.'], 'kann jederzeit versichern, es sei nicht so gemeint gewesen', 'Ce qui n’est que suggéré peut toujours être nié.'],
      ['Wann zeugt eine Anspielung von Rücksicht?', 'Wenn der andere seinen Fehler unauffällig korrigieren kann.', ['Wenn der andere sie gar nicht bemerkt.', 'Wenn sie den Fehler deutlich nennt.'], 'ohne dass der Fehler je auf den Tisch käme', '« auf den Tisch kommen » : être évoqué ouvertement.'],
      ['Was bedauert der Text?', 'Dass man oft zu spät offen miteinander spricht.', ['Dass man heute zu offen spricht.', 'Dass niemand mehr einen Unterton hört.'], 'Aber offen gesprochen wird ja meist erst, wenn der Faden längst gerissen ist.', 'Le fil rompu, c’est la relation abîmée : la franchise arrive trop tard.'],
    ],
    [
      'tut=gut daran tun : avoir intérêt à', 'trägt>tragen=porter', 'bekanntlich=comme on sait', 'zitieren=citer',
      'Eben=justement', 'andeutet>andeuten=suggérer, laisser entendre', 'jederzeit=à tout moment', 'versichern=assurer, affirmer',
      'gemeint>meinen=vouloir dire', 'feige=lâche', 'Indes=cependant (soutenu)', 'griffe>greifen=zu kurz greifen : être trop simpliste',
      'deuten=interpréter', 'Zuweilen=parfois (soutenu)', 'zeugt>zeugen=von etwas zeugen : témoigner de', 'vielmehr=plutôt',
      'korrigieren=corriger', 'käme>kommen=viendrait', 'spinnt>spinnen=filer (un fil)', 'aufnehmen=reprendre, ramasser',
      'Heikel=délicat, épineux', 'bemerkt>bemerken=remarquer', 'übel=übel nehmen : en vouloir de', 'nimmt=übel nehmen : en vouloir de',
      'ahnungslos=qui ne se doute de rien', 'gekränkt=vexé', 'anspricht>ansprechen=aborder (un sujet)', 'genügt>genügen=suffire',
      'längst=depuis longtemps', 'gerissen>reißen=se rompre', 'mag>mögen=man mag … : on peut bien …', 'Rücksicht=les égards, la considération',
      'halten=halten für : tenir pour, juger',
    ],
    'Raconte en 6 phrases un malentendu dû à un sous-entendu, et ce que tu en retiens.'
  ),
  text(
    'read-c2-berichte', 'C2', 'Eine Studie, zwei Berichte', 'Pourquoi deux articles tirent des conclusions opposées.',
    [
      'Zwei Berichte über ein und dieselbe Studie – und man könnte meinen, es handle sich um zwei verschiedene. Der eine spricht von einem Erfolg, der andere warnt vor den Auswirkungen. Gelogen hat vermutlich keiner von beiden. Man hat lediglich weggelassen, was nicht zum eigenen Argument passte.',
      'Nun wäre es wohlfeil, daraus zu schließen, jeder Bericht sei ohnehin nur eine Meinung unter vielen. Wer so argumentiert, relativiert den Befund gleich mit und erspart sich die Arbeit, ihn zu beurteilen. Es ist eines, eine Quelle kritisch zu lesen, und etwas anderes, ihr von vornherein zu misstrauen.',
      'Redlicher wäre es, nach den Bedingungen zu fragen: Wer wurde befragt, wer nicht, und was sollte überhaupt untersucht werden? Das ist mühsam und eignet sich schlecht zur Zuspitzung. Womöglich liegt gerade darin die Tragweite der ganzen Debatte: Nicht an Quellen mangelt es uns, sondern an der Geduld, sie ganz zu lesen.',
    ],
    [
      ['Warum klingen die beiden Berichte so verschieden?', 'Beide haben etwas weggelassen.', ['Einer von beiden hat gelogen.', 'Es ging um zwei verschiedene Studien.'], 'Man hat lediglich weggelassen, was nicht zum eigenen Argument passte.', 'Personne n’a sans doute menti : chacun a choisi ce qui l’arrangeait.'],
      ['Was hält der Text für zu einfach?', 'Jeden Bericht nur für eine Meinung zu halten.', ['Eine Quelle kritisch zu lesen.', 'Nach den Bedingungen einer Studie zu fragen.'], 'Nun wäre es wohlfeil, daraus zu schließen, jeder Bericht sei ohnehin nur eine Meinung unter vielen.', '« wohlfeil » : facile, à bon compte (péjoratif).'],
      ['Was wäre laut Text redlicher?', 'Zu fragen, wie die Studie gemacht wurde.', ['Beiden Berichten zu misstrauen.', 'Nur den ersten Bericht zu lesen.'], 'Redlicher wäre es, nach den Bedingungen zu fragen', 'Qui a été interrogé, qui ne l’a pas été, et que cherchait-on ?'],
      ['Was fehlt uns laut Text?', 'Die Geduld, Quellen ganz zu lesen.', ['Gute und verschiedene Quellen.', 'Eine eigene Meinung.'], 'Nicht an Quellen mangelt es uns, sondern an der Geduld, sie ganz zu lesen.', '« es mangelt an » + datif : il manque.'],
    ],
    [
      'dieselbe=la même', 'handle>handeln=sich handeln um : s’agir de', 'warnt>warnen=mettre en garde', 'Gelogen>lügen=mentir',
      'vermutlich=probablement', 'lediglich=seulement', 'weggelassen>weglassen=omettre', 'passte>passen=convenir, aller avec',
      'wohlfeil=facile, à bon compte (soutenu)', 'schließen=conclure', 'ohnehin=de toute façon', 'argumentiert>argumentieren=argumenter',
      'erspart>ersparen=sich etwas ersparen : s’épargner', 'kritisch=de façon critique', 'vornherein=von vornherein : d’emblée', 'misstrauen=se méfier de',
      'Redlicher>redlich=honnête, loyal', 'befragt>befragen=interroger', 'untersucht>untersuchen=étudier, examiner', 'mühsam=pénible, laborieux',
      'eignet>eignen=sich eignen : se prêter à', 'Womöglich=peut-être bien', 'mangelt>mangeln=es mangelt an : il manque', 'liegt>liegen=darin liegen : résider en cela',
      'eigenen>eigen=propre, à soi', 'verschiedene>verschieden=différent',
    ],
    'Résume le texte en 5 phrases, puis dis si tu partages sa conclusion.'
  ),
];

/** Sens d'un mot dans ce texte : son vocabulaire d'abord, puis les petits mots courants. */
export function glossWord(text: GradedText, word: string): GlossaryEntry | undefined {
  const same = (g: GlossaryEntry) => g.form.toLowerCase() === word.toLowerCase();
  return text.glossary.find((g) => g.form === word) ?? text.glossary.find(same) ?? COMMON_WORDS.find(same);
}

export const readingWordCount = (text: GradedText): number =>
  text.paragraphs.join(' ').split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
