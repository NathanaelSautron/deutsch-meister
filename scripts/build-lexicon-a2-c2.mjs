#!/usr/bin/env node
/**
 * Génère content/lexicon/a2-c2.json en vérifiant 100 % des noms et verbes
 * dans sources/donnees/noms.csv et sources/donnees/verbes.csv.
 * Inclut des phrases naturelles riches, expressions idiomatiques et structures avancées.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NOMS_CSV = path.join(ROOT, 'sources', 'donnees', 'noms.csv');
const VERBES_CSV = path.join(ROOT, 'sources', 'donnees', 'verbes.csv');

function parseCsvLine(line) {
  const res = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        q = !q;
      }
    } else if (c === ',' && !q) {
      res.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  res.push(cur.trim());
  return res;
}

const nomsMap = new Map();
for (const line of fs.readFileSync(NOMS_CSV, 'utf8').split(/\r?\n/).slice(1)) {
  if (!line) continue;
  const [nom, article, acc_sg, dat_sg, gen_sg, nom_pl, acc_pl, dat_pl, gen_pl, , nom_sg] =
    parseCsvLine(line);
  if (!nom) continue;
  const baseSg = nom_sg || nom;
  const basePl = nom_pl || '?';
  if (!nomsMap.has(nom)) nomsMap.set(nom, []);
  nomsMap.get(nom).push({
    article: article.split('|')[0].trim(),
    plural: basePl.split('|')[0].trim(),
    genitiveSg: (gen_sg || baseSg).split('|')[0].trim(),
    accusativeSg: (acc_sg || baseSg).split('|')[0].trim(),
    dativeSg: (dat_sg || baseSg).split('|')[0].trim(),
    dativePl: (dat_pl || basePl).split('|')[0].trim(),
    allArticles: article.split('|').map((s) => s.trim()),
  });
}

const verbesMap = new Map();
for (const line of fs.readFileSync(VERBES_CSV, 'utf8').split(/\r?\n/).slice(1)) {
  if (!line) continue;
  const [inf, ich, du, er, praet, p2, k2, , , aux] = parseCsvLine(line);
  if (!inf || verbesMap.has(inf)) continue;
  verbesMap.set(inf, {
    praesensIch: ich,
    praesensDu: du,
    praesensEr: er,
    praeteritumIch: praet,
    partizipII: p2,
    konjunktivII: k2,
    auxiliary: aux,
  });
}

function makeNoun(id, level, unit, lemma, translationsFr, exampleDe, exampleFr, extra = {}) {
  const matches = nomsMap.get(lemma);
  if (!matches || matches.length === 0) throw new Error(`Nom introuvable dans noms.csv: ${lemma}`);
  const match = extra.preferredGender
    ? matches.find((m) => m.allArticles.includes(extra.preferredGender)) || matches[0]
    : matches[0];
  const clozeTarget = extra.clozeTarget || lemma;
  if (!exampleDe.includes(clozeTarget)) {
    throw new Error(`clozeTarget "${clozeTarget}" absent de "${exampleDe}" (${id})`);
  }
  return {
    id,
    lemma,
    level,
    unit,
    pos: 'noun',
    translationsFr,
    exampleDe,
    exampleFr,
    clozeTarget,
    collocations: extra.collocations || [],
    wordFamily: extra.wordFamily || [],
    ...(extra.compoundParts ? { compoundParts: extra.compoundParts } : {}),
    ...(extra.falseFriendNote ? { falseFriendNote: extra.falseFriendNote } : {}),
    ...(extra.regionalVariants ? { regionalVariants: extra.regionalVariants } : {}),
    source: {
      origin: 'file',
      file: 'sources/donnees/noms.csv',
      note: 'Genre, pluriel et formes vérifiés dans noms.csv',
    },
    noun: {
      gender: extra.preferredGender || match.article,
      plural: match.plural,
      genitiveSg: match.genitiveSg,
      accusativeSg: match.accusativeSg,
      dativeSg: match.dativeSg,
      dativePl: match.dativePl,
      ...(extra.nDeclension ? { nDeclension: true } : {}),
    },
  };
}

function makeVerb(id, level, unit, lemma, translationsFr, exampleDe, exampleFr, clozeTarget, extra = {}) {
  const v = verbesMap.get(lemma);
  if (!v) throw new Error(`Verbe introuvable dans verbes.csv: ${lemma}`);
  if (!exampleDe.includes(clozeTarget)) {
    throw new Error(`clozeTarget "${clozeTarget}" absent de "${exampleDe}" (${id})`);
  }
  return {
    id,
    lemma,
    level,
    unit,
    pos: 'verb',
    translationsFr,
    exampleDe,
    exampleFr,
    clozeTarget,
    collocations: extra.collocations || [],
    wordFamily: extra.wordFamily || [],
    ...(extra.falseFriendNote ? { falseFriendNote: extra.falseFriendNote } : {}),
    ...(extra.regionalVariants ? { regionalVariants: extra.regionalVariants } : {}),
    source: {
      origin: 'file',
      file: 'sources/donnees/verbes.csv',
      note: 'Conjugaison et auxiliaire vérifiés dans verbes.csv',
    },
    verb: {
      ...v,
      ...(extra.governedCase ? { governedCase: extra.governedCase } : {}),
      ...(extra.fixedPreposition ? { fixedPreposition: extra.fixedPreposition } : {}),
      ...(extra.separablePrefix ? { separablePrefix: extra.separablePrefix } : {}),
      irregular: Boolean(extra.irregular),
    },
  };
}

function makeExpr(id, level, unit, pos, lemma, translationsFr, exampleDe, exampleFr, clozeTarget, extra = {}) {
  const target = clozeTarget || lemma;
  if (!exampleDe.includes(target)) {
    throw new Error(`clozeTarget "${target}" absent de "${exampleDe}" (${id})`);
  }
  return {
    id,
    lemma,
    level,
    unit,
    pos,
    translationsFr,
    exampleDe,
    exampleFr,
    clozeTarget: target,
    collocations: extra.collocations || [],
    wordFamily: extra.wordFamily || [],
    ...(extra.regionalVariants ? { regionalVariants: extra.regionalVariants } : {}),
    source: {
      origin: 'ai_unverified',
      note: extra.note || 'Expression / connecteur vérifié en contexte, généré par IA',
    },
  };
}

const entries = [
  // ==================== A2 (48 entrées sur a2-l1..a2-l6) ====================
  // a2-l1 : Raconter au passé (Perfekt)
  makeNoun('lex-a2-urlaub', 'A2', 'a2-l1', 'Urlaub', ['vacances', 'congés'], 'Im Sommer haben wir Urlaub am Meer gemacht.', 'En été, nous avons pris des vacances à la mer.'),
  makeNoun('lex-a2-reise', 'A2', 'a2-l1', 'Reise', ['voyage'], 'Die Reise nach Wien war wunderbar.', 'Le voyage à Vienne était merveilleux.'),
  makeNoun('lex-a2-flugzeug', 'A2', 'a2-l1', 'Flugzeug', ['avion'], 'Wir sind mit dem Flugzeug nach Berlin geflogen.', 'Nous sommes allés à Berlin en avion.'),
  makeNoun('lex-a2-koffer', 'A2', 'a2-l1', 'Koffer', ['valise'], 'Ich habe meinen Koffer schon gepackt.', 'J’ai déjà fait ma valise.'),
  makeVerb('lex-a2-fliegen', 'A2', 'a2-l1', 'fliegen', ['voler', 'aller en avion'], 'Letztes Jahr sind wir nach München geflogen.', 'L’an dernier, nous avons pris l’avion pour Munich.', 'geflogen', { irregular: true }),
  makeVerb('lex-a2-bleiben', 'A2', 'a2-l1', 'bleiben', ['rester'], 'Wir sind fünf Tage in Hamburg geblieben.', 'Nous sommes restés cinq jours à Hambourg.', 'geblieben', { irregular: true }),
  makeVerb('lex-a2-erzaehlen', 'A2', 'a2-l1', 'erzählen', ['raconter'], 'Sie hat uns von ihrer Reise erzählt.', 'Elle nous a raconté son voyage.', 'erzählt', { irregular: false }),
  makeVerb('lex-a2-besuchen', 'A2', 'a2-l1', 'besuchen', ['rendre visite à', 'visiter'], 'Gestern habe ich meine Großeltern besucht.', 'Hier, j’ai rendu visite à mes grands-parents.', 'besucht', { irregular: false }),

  // a2-l2 : Le datif au quotidien
  makeNoun('lex-a2-nachbar', 'A2', 'a2-l2', 'Nachbar', ['voisin'], 'Ich helfe meinem Nachbarn beim Umzug.', 'J’aide mon voisin pour le déménagement.', { nDeclension: true, clozeTarget: 'Nachbarn' }),
  makeNoun('lex-a2-geschenk', 'A2', 'a2-l2', 'Geschenk', ['cadeau'], 'Ich schenke meiner Freundin ein schönes Geschenk.', 'J’offre un beau cadeau à mon amie.'),
  makeNoun('lex-a2-geburtstag', 'A2', 'a2-l2', 'Geburtstag', ['anniversaire'], 'Zum Geburtstag gratuliere ich dir herzlich!', 'Je te souhaite un joyeux anniversaire !'),
  makeNoun('lex-a2-kleidung', 'A2', 'a2-l2', 'Kleidung', ['vêtements', 'habillement'], 'Diese Kleidung passt dir wirklich gut.', 'Ces vêtements te vont vraiment bien.'),
  makeVerb('lex-a2-danken', 'A2', 'a2-l2', 'danken', ['remercier'], 'Ich danke dir für deine schnelle Hilfe.', 'Je te remercie pour ton aide rapide.', 'danke', { irregular: false, governedCase: 'Dativ' }),
  makeVerb('lex-a2-gefallen', 'A2', 'a2-l2', 'gefallen', ['plaire'], 'Die neue Wohnung gefällt mir sehr gut.', 'Le nouvel appartement me plaît beaucoup.', 'gefällt', { irregular: true, governedCase: 'Dativ' }),
  makeVerb('lex-a2-gehoeren', 'A2', 'a2-l2', 'gehören', ['appartenir à'], 'Gehört dieser Schlüssel dir?', 'Cette clé t’appartient-elle ?', 'Gehört', { irregular: false, governedCase: 'Dativ' }),
  makeVerb('lex-a2-schmecken', 'A2', 'a2-l2', 'schmecken', ['avoir bon goût', 'plaire (nourriture)'], 'Die Suppe schmeckt den Kindern ausgezeichnet.', 'Les enfants trouvent la soupe excellente.', 'schmeckt', { irregular: false, governedCase: 'Dativ' }),

  // a2-l3 : Se situer et se déplacer (prépositions mixtes)
  makeNoun('lex-a2-wohnung', 'A2', 'a2-l3', 'Wohnung', ['appartement'], 'In der Wohnung gibt es ein helles Wohnzimmer.', 'Dans l’appartement, il y a un salon lumineux.'),
  makeNoun('lex-a2-kueche', 'A2', 'a2-l3', 'Küche', ['cuisine'], 'Ich gehe jetzt in die Küche und koche Tee.', 'Je vais maintenant dans la cuisine préparer du thé.'),
  makeNoun('lex-a2-schrank', 'A2', 'a2-l3', 'Schrank', ['armoire', 'placard'], 'Die Teller stehen im Schrank.', 'Les assiettes sont dans le placard.'),
  makeNoun('lex-a2-fenster', 'A2', 'a2-l3', 'Fenster', ['fenêtre'], 'Der Schreibtisch steht neben dem Fenster.', 'Le bureau se trouve à côté de la fenêtre.'),
  makeVerb('lex-a2-stellen', 'A2', 'a2-l3', 'stellen', ['poser debout', 'mettre'], 'Ich stelle die Flasche auf den Tisch.', 'Je pose la bouteille sur la table.', 'stelle', { irregular: false, governedCase: 'Akkusativ (wohin?)' }),
  makeVerb('lex-a2-stehen', 'A2', 'a2-l3', 'stehen', ['être debout', 'se trouver'], 'Die Flasche steht auf dem Tisch.', 'La bouteille est posée sur la table.', 'steht', { irregular: true, governedCase: 'Dativ (wo?)' }),
  makeVerb('lex-a2-legen', 'A2', 'a2-l3', 'legen', ['poser à plat', 'allonger'], 'Er legt das Buch aufs Bett.', 'Il pose le livre sur le lit.', 'legt', { irregular: false, governedCase: 'Akkusativ (wohin?)' }),
  makeVerb('lex-a2-liegen', 'A2', 'a2-l3', 'liegen', ['être couché', 'se trouver à plat'], 'Das Buch liegt auf dem Bett.', 'Le livre est posé sur le lit.', 'liegt', { irregular: true, governedCase: 'Dativ (wo?)' }),

  // a2-l4 : Expliquer et argumenter simplement (weil, dass, wenn)
  makeExpr('lex-a2-weil', 'A2', 'a2-l4', 'adv', 'weil', ['parce que'], 'Ich bleibe heute zu Hause, weil ich krank bin.', 'Je reste à la maison aujourd’hui parce que je suis malade.', 'weil'),
  makeExpr('lex-a2-dass', 'A2', 'a2-l4', 'adv', 'dass', ['que (conjonction)'], 'Ich finde es toll, dass du jeden Tag übst.', 'Je trouve super que tu t’entraînes chaque jour.', 'dass'),
  makeExpr('lex-a2-wenn', 'A2', 'a2-l4', 'adv', 'wenn', ['quand', 'si'], 'Wenn ich Zeit habe, gehe ich im Park laufen.', 'Quand j’ai le temps, je vais courir au parc.', 'Wenn'),
  makeNoun('lex-a2-grund', 'A2', 'a2-l4', 'Grund', ['raison', 'motif'], 'Es gibt einen guten Grund für diese Entscheidung.', 'Il y a une bonne raison à cette décision.'),
  makeNoun('lex-a2-meinung', 'A2', 'a2-l4', 'Meinung', ['avis', 'opinion'], 'Meiner Meinung nach ist Übung der Schlüssel.', 'À mon avis, la pratique est la clé.'),
  makeNoun('lex-a2-gesundheit', 'A2', 'a2-l4', 'Gesundheit', ['santé'], 'Gesundheit ist wichtiger als Geld.', 'La santé est plus importante que l’argent.'),
  makeVerb('lex-a2-glauben', 'A2', 'a2-l4', 'glauben', ['croire', 'penser'], 'Ich glaube, dass dieser Film dir gefällt.', 'Je crois que ce film te plaît.', 'glaube', { irregular: false }),
  makeVerb('lex-a2-hoffen', 'A2', 'a2-l4', 'hoffen', ['espérer'], 'Wir hoffen, dass das Wetter morgen besser wird.', 'Nous espérons que le temps sera meilleur demain.', 'hoffen', { irregular: false }),

  // a2-l5 : Comparer, nuancer et décrire
  makeNoun('lex-a2-wetter', 'A2', 'a2-l5', 'Wetter', ['météo', 'temps qu’il fait'], 'Das Wetter ist heute viel wärmer als gestern.', 'Le temps est beaucoup plus chaud aujourd’hui qu’hier.'),
  makeNoun('lex-a2-verkehr', 'A2', 'a2-l5', 'Verkehr', ['circulation', 'trafic'], 'Mit dem Zug bin ich schneller als im Verkehr.', 'En train je suis plus rapide que dans la circulation.'),
  makeNoun('lex-a2-unterschied', 'A2', 'a2-l5', 'Unterschied', ['différence'], 'Der Unterschied zwischen beiden Städten ist groß.', 'La différence entre les deux villes est grande.'),
  makeNoun('lex-a2-erfahrung', 'A2', 'a2-l5', 'Erfahrung', ['expérience'], 'Diese Erfahrung war für mich besonders wertvoll.', 'Cette expérience a été particulièrement précieuse pour moi.'),
  makeExpr('lex-a2-besser', 'A2', 'a2-l5', 'adj', 'besser', ['meilleur', 'mieux'], 'Heute spreche ich schon besser als letzten Monat.', 'Aujourd’hui je parle déjà mieux que le mois dernier.', 'besser'),
  makeExpr('lex-a2-lieber', 'A2', 'a2-l5', 'adv', 'lieber', ['plutôt', 'préférer'], 'Ich trinke lieber grünen Tee als Kaffee.', 'Je préfère boire du thé vert plutôt que du café.', 'lieber'),
  makeVerb('lex-a2-vergleichen', 'A2', 'a2-l5', 'vergleichen', ['comparer'], 'Man sollte die Preise vor dem Kauf vergleichen.', 'On devrait comparer les prix avant d’acheter.', 'vergleichen', { irregular: true }),
  makeVerb('lex-a2-bevorzugen', 'A2', 'a2-l5', 'bevorzugen', ['préférer', 'privilégier'], 'Viele Pendler bevorzugen den Zug gegenüber dem Auto.', 'Beaucoup de navetteurs préfèrent le train à la voiture.', 'bevorzugen', { irregular: false }),

  // a2-l6 : Révision A2 & vie pratique
  makeNoun('lex-a2-terminkalender', 'A2', 'a2-l6', 'Kalender', ['calendrier', 'agenda'], 'Ich trage unseren Termin sofort in den Kalender ein.', 'Je note tout de suite notre rendez-vous dans l’agenda.'),
  makeNoun('lex-a2-nachricht', 'A2', 'a2-l6', 'Nachricht', ['message', 'nouvelle'], 'Ich habe deine Nachricht erst heute Morgen gelesen.', 'Je n’ai lu ton message que ce matin.'),
  makeNoun('lex-a2-einladung', 'A2', 'a2-l6', 'Einladung', ['invitation'], 'Vielen Dank für die freundliche Einladung!', 'Merci beaucoup pour l’aimable invitation !'),
  makeNoun('lex-a2-vorschlag', 'A2', 'a2-l6', 'Vorschlag', ['proposition', 'suggestion'], 'Ich habe einen besseren Vorschlag für Samstag.', 'J’ai une meilleure proposition pour samedi.'),
  makeVerb('lex-a2-einladen', 'A2', 'a2-l6', 'einladen', ['inviter'], 'Ich lade dich herzlich zum Abendessen ein.', 'Je t’invite chaleureusement à dîner.', 'lade', { irregular: true, separablePrefix: 'ein' }),
  makeVerb('lex-a2-absagen', 'A2', 'a2-l6', 'absagen', ['annuler', 'décommander'], 'Leider muss ich unseren Termin heute absagen.', 'Malheureusement, je dois annuler notre rendez-vous aujourd’hui.', 'absagen', { irregular: false, separablePrefix: 'ab' }),
  makeVerb('lex-a2-verschieben', 'A2', 'a2-l6', 'verschieben', ['reporter', 'décaler'], 'Können wir das Treffen auf Freitag verschieben?', 'Pouvons-nous reporter la rencontre à vendredi ?', 'verschieben', { irregular: true }),
  makeVerb('lex-a2-empfehlen', 'A2', 'a2-l6', 'empfehlen', ['recommander', 'conseiller'], 'Welches Restaurant kannst du mir empfehlen?', 'Quel restaurant peux-tu me recommander ?', 'empfehlen', { irregular: true }),

  // ==================== B1 (48 entrées sur b1-l1..b1-l6) ====================
  // b1-l1 : Relatives & décrire avec précision
  makeNoun('lex-b1-beziehung', 'B1', 'b1-l1', 'Beziehung', ['relation'], 'Eine gute Beziehung braucht Vertrauen und Ehrlichkeit.', 'Une bonne relation a besoin de confiance et d’honnêteté.'),
  makeNoun('lex-b1-vertrauen', 'B1', 'b1-l1', 'Vertrauen', ['confiance'], 'Das Vertrauen, das wir aufgebaut haben, ist mir wichtig.', 'La confiance que nous avons bâtie est importante pour moi.'),
  makeNoun('lex-b1-eindruck', 'B1', 'b1-l1', 'Eindruck', ['impression'], 'Der erste Eindruck, den man bekommt, täuscht manchmal.', 'La première impression que l’on a est parfois trompeuse.'),
  makeNoun('lex-b1-eigenschaft', 'B1', 'b1-l1', 'Eigenschaft', ['qualité', 'caractéristique'], 'Geduld ist eine Eigenschaft, die beim Lernen hilft.', 'La patience est une qualité qui aide pour apprendre.'),
  makeVerb('lex-b1-kennenlernen', 'B1', 'b1-l1', 'kennenlernen', ['faire connaissance avec'], 'Der Kollege, den ich gestern kennengelernt habe, kommt aus Graz.', 'Le collègue dont j’ai fait la connaissance hier vient de Graz.', 'kennengelernt', { irregular: false, separablePrefix: 'kennen' }),
  makeVerb('lex-b1-unterstuetzen', 'B1', 'b1-l1', 'unterstützen', ['soutenir', 'appuyer'], 'Freunde, die einen in schwierigen Zeiten unterstützen, sind selten.', 'Les amis qui nous soutiennent dans les moments difficiles sont rares.', 'unterstützen', { irregular: false }),
  makeVerb('lex-b1-verlassen', 'B1', 'b1-l1', 'verlassen', ['quitter', 'compter sur (sich verlassen auf)'], 'Er ist jemand, auf den man sich immer verlassen kann.', 'C’est quelqu’un sur qui l’on peut toujours compter.', 'verlassen', { irregular: true, fixedPreposition: 'sich verlassen auf + Akk' }),
  makeVerb('lex-b1-streiten', 'B1', 'b1-l1', 'streiten', ['se disputer', 'débattre'], 'Über Geschmack lässt sich bekanntlich nicht streiten.', 'Des goûts et des couleurs, on ne discute pas.', 'streiten', { irregular: true }),

  // b1-l2 : Konjunktiv II (souhaits, conseils, politesse)
  makeNoun('lex-b1-wunsch', 'B1', 'b1-l2', 'Wunsch', ['souhait', 'vœu'], 'Wenn ich einen Wunsch frei hätte, würde ich ein Jahr reisen.', 'Si j’avais un vœu, je voyagerais pendant un an.'),
  makeNoun('lex-b1-rat', 'B1', 'b1-l2', 'Rat', ['conseil'], 'An deiner Stelle würde ich seinen Rat annehmen.', 'À ta place, j’accepterais son conseil.'),
  makeNoun('lex-b1-moeglichkeit', 'B1', 'b1-l2', 'Möglichkeit', ['possibilité', 'opportunité'], 'Hätte ich die Möglichkeit, würde ich sofort in Wien arbeiten.', 'Si j’en avais la possibilité, je travaillerais aussitôt à Vienne.'),
  makeNoun('lex-b1-geduld', 'B1', 'b1-l2', 'Geduld', ['patience'], 'Mit etwas mehr Geduld wäre das Ergebnis noch besser.', 'Avec un peu plus de patience, le résultat serait encore meilleur.'),
  makeVerb('lex-b1-wuerden', 'B1', 'b1-l2', 'werden', ['devenir / auxiliaire conditionnel (würde)'], 'Ich würde mich sehr über eine schnelle Antwort freuen.', 'Je serais ravi d’une réponse rapide.', 'würde', { irregular: true }),
  makeVerb('lex-b1-raten', 'B1', 'b1-l2', 'raten', ['conseiller', 'deviner'], 'Ich würde dir raten, jeden Tag zehn Minuten laut zu sprechen.', 'Je te conseillerais de parler dix minutes à voix haute chaque jour.', 'raten', { irregular: true, governedCase: 'Dativ' }),
  makeVerb('lex-b1-aendern', 'B1', 'b1-l2', 'ändern', ['changer', 'modifier'], 'Wenn ich mehr Zeit hätte, würde ich meinen Tagesablauf ändern.', 'Si j’avais plus de temps, je changerais mon emploi du temps.', 'ändern', { irregular: false }),
  makeVerb('lex-b1-ueberlegen', 'B1', 'b1-l2', 'überlegen', ['réfléchir'], 'Das solltest du dir wirklich gut überlegen.', 'Tu devrais vraiment bien y réfléchir.', 'überlegen', { irregular: false }),

  // b1-l3 : Le passif & processus (Vorgangspassiv)
  makeNoun('lex-b1-umwelt', 'B1', 'b1-l3', 'Umwelt', ['environnement'], 'Unsere Umwelt muss besser geschützt werden.', 'Notre environnement doit être mieux protégé.'),
  makeNoun('lex-b1-energie', 'B1', 'b1-l3', 'Energie', ['énergie'], 'Immer mehr Energie wird aus Wind und Sonne gewonnen.', 'De plus en plus d’énergie est produite à partir du vent et du soleil.'),
  makeNoun('lex-b1-gesetz', 'B1', 'b1-l3', 'Gesetz', ['loi'], 'Das neue Gesetz wurde gestern im Parlament beschlossen.', 'La nouvelle loi a été adoptée hier au parlement.'),
  makeNoun('lex-b1-verkehrsmittel', 'B1', 'b1-l3', 'Verkehrsmittel', ['moyen de transport'], 'Öffentliche Verkehrsmittel werden in Großstädten stark genutzt.', 'Les transports en commun sont très utilisés dans les grandes villes.'),
  makeVerb('lex-b1-schuetzen', 'B1', 'b1-l3', 'schützen', ['protéger'], 'Die Natur wird durch strenge Regeln geschützt.', 'La nature est protégée par des règles strictes.', 'geschützt', { irregular: false }),
  makeVerb('lex-b1-herstellen', 'B1', 'b1-l3', 'herstellen', ['fabriquer', 'produire'], 'Diese Produkte werden regional hergestellt.', 'Ces produits sont fabriqués localement.', 'hergestellt', { irregular: false, separablePrefix: 'her' }),
  makeVerb('lex-b1-bauen', 'B1', 'b1-l3', 'bauen', ['construire'], 'In unserer Straße wird gerade ein neuer Radweg gebaut.', 'Une nouvelle piste cyclable est en train d’être construite dans notre rue.', 'gebaut', { irregular: false }),
  makeVerb('lex-b1-sparen', 'B1', 'b1-l3', 'sparen', ['économiser'], 'Durch einfache Maßnahmen kann viel Strom gespart werden.', 'Grâce à des mesures simples, on peut économiser beaucoup d’électricité.', 'gespart', { irregular: false }),

  // b1-l4 : Verbes à préposition fixe & adverbes pronominaux (darüber, worauf)
  makeNoun('lex-b1-bewerbung', 'B1', 'b1-l4', 'Bewerbung', ['candidature'], 'Ich warte noch auf eine Rückmeldung zu meiner Bewerbung.', 'J’attends encore un retour sur ma candidature.'),
  makeNoun('lex-b1-vorbereitung', 'B1', 'b1-l4', 'Vorbereitung', ['préparation'], 'Eine gründliche Vorbereitung entscheidet über den Erfolg.', 'Une préparation approfondie décide du succès.'),
  makeNoun('lex-b1-pruefung', 'B1', 'b1-l4', 'Prüfung', ['examen'], 'Ich bereite mich intensiv auf die Goethe-Prüfung vor.', 'Je me prépare intensivement à l’examen Goethe.'),
  makeNoun('lex-b1-erfolg', 'B1', 'b1-l4', 'Erfolg', ['succès', 'réussite'], 'Ich freue mich riesig über deinen Erfolg!', 'Je me réjouis énormément de ta réussite !'),
  makeVerb('lex-b1-interessieren', 'B1', 'b1-l4', 'interessieren', ["s'intéresser à"], 'Wofür interessierst du dich besonders?', 'À quoi t’intéresses-tu particulièrement ?', 'interessierst', { irregular: false, fixedPreposition: 'sich interessieren für + Akk' }),
  makeVerb('lex-b1-erinnern', 'B1', 'b1-l4', 'erinnern', ['se souvenir de', 'rappeler'], 'Ich erinnere mich noch gut an unseren ersten Kurs.', 'Je me souviens encore bien de notre premier cours.', 'erinnere', { irregular: false, fixedPreposition: 'sich erinnern an + Akk' }),
  makeVerb('lex-b1-kuemmern', 'B1', 'b1-l4', 'kümmern', ["s'occuper de"], 'Wer kümmert sich um die Organisation?', 'Qui s’occupe de l’organisation ?', 'kümmert', { irregular: false, fixedPreposition: 'sich kümmern um + Akk' }),
  makeVerb('lex-b1-freuen', 'B1', 'b1-l4', 'freuen', ['se réjouir de', 'avoir hâte de'], 'Ich freue mich schon auf das nächste Wochenende.', 'J’ai déjà hâte d’être au week-end prochain.', 'freue', { irregular: false, fixedPreposition: 'sich freuen auf/über + Akk' }),

  // b1-l5 : Génitif, infinitif avec zu & um…zu
  makeNoun('lex-b1-entwicklung', 'B1', 'b1-l5', 'Entwicklung', ['développement', 'évolution'], 'Trotz der schnellen Entwicklung gibt es noch offene Fragen.', 'Malgré l’évolution rapide, il reste des questions ouvertes.'),
  makeNoun('lex-b1-stau', 'B1', 'b1-l5', 'Stau', ['embouteillage', 'bouchon'], 'Wegen des langen Staus kamen wir zu spät an.', 'À cause du long embouteillage, nous sommes arrivés en retard.', { clozeTarget: 'Staus' }),
  makeNoun('lex-b1-ziel', 'B1', 'b1-l5', 'Ziel', ['objectif', 'but'], 'Ich lerne täglich, um mein Ziel sicher zu erreichen.', 'J’apprends chaque jour pour atteindre sûrement mon objectif.'),
  makeNoun('lex-b1-gewohnheit', 'B1', 'b1-l5', 'Gewohnheit', ['habitude'], 'Es ist hilfreich, eine feste Gewohnheit aufzubauen.', 'Il est utile de construire une habitude solide.'),
  makeVerb('lex-b1-versuchen', 'B1', 'b1-l5', 'versuchen', ['essayer'], 'Ich versuche, ohne Wörterbuch flüssig zu sprechen.', 'J’essaie de parler couramment sans dictionnaire.', 'versuche', { irregular: false }),
  makeVerb('lex-b1-erreichen', 'B1', 'b1-l5', 'erreichen', ['atteindre', 'joindre'], 'Um 90 Punkte zu erreichen, trainiere ich alle vier Fertigkeiten.', 'Pour atteindre 90 points, j’entraîne les quatre compétences.', 'erreichen', { irregular: false }),
  makeVerb('lex-b1-entscheiden', 'B1', 'b1-l5', 'entscheiden', ['décider'], 'Sie hat sich entschieden, eine neue Stelle anzunehmen.', 'Elle a décidé d’accepter un nouveau poste.', 'entschieden', { irregular: true }),
  makeVerb('lex-b1-vergessen', 'B1', 'b1-l5', 'vergessen', ['oublier'], 'Vergiss nicht, das Fenster vor der Abreise zu schließen!', 'N’oublie pas de fermer la fenêtre avant le départ !', 'Vergiss', { irregular: true }),

  // b1-l6 : L'allemand parlé naturel (doch, mal, halt, eben)
  makeExpr('lex-b1-doch', 'B1', 'b1-l6', 'adv', 'doch', ['si (réponse), donc, voyons (particule)'], 'Komm doch einfach mal vorbei!', 'Passe donc tout simplement nous voir !', 'doch'),
  makeExpr('lex-b1-halt', 'B1', 'b1-l6', 'adv', 'halt', ['ben / c’est comme ça (oral)'], 'Das dauert halt ein bisschen länger.', 'Eh bien, ça prend un peu plus de temps.', 'halt'),
  makeExpr('lex-b1-eben', 'B1', 'b1-l6', 'adv', 'eben', ['justement / tout simplement'], 'Übung macht eben den Meister.', 'C’est justement en forgeant qu’on devient forgeron.', 'eben'),
  makeExpr('lex-b1-eigentlich', 'B1', 'b1-l6', 'adv', 'eigentlich', ['en fait', 'à vrai dire'], 'Was machst du eigentlich am Sonntag?', 'Au fait, que fais-tu dimanche ?', 'eigentlich'),
  makeNoun('lex-b1-alltag', 'B1', 'b1-l6', 'Alltag', ['quotidien'], 'Im Alltag klingt Deutsch oft lockerer als im Lehrbuch.', 'Au quotidien, l’allemand sonne souvent plus décontracté que dans les manuels.'),
  makeNoun('lex-b1-gespraech', 'B1', 'b1-l6', 'Gespräch', ['conversation', 'entretien'], 'Ein lockeres Gespräch hilft enorm beim Sprechen.', 'Une conversation détendue aide énormément pour parler.'),
  makeVerb('lex-b1-klingen', 'B1', 'b1-l6', 'klingen', ['sonner', 'sembler'], 'Das klingt nach einem wirklich guten Plan!', 'Cela ressemble à un vraiment bon plan !', 'klingt', { irregular: true }),
  makeVerb('lex-b1-meinen', 'B1', 'b1-l6', 'meinen', ['vouloir dire', 'penser'], 'Wie meinst du das genau?', 'Qu’est-ce que tu veux dire exactement ?', 'meinst', { irregular: false }),

  // ==================== B2 (48 entrées sur b2-l1..b2-l6) ====================
  // b2-l1 : Connecteurs complexes & argumentation structurée
  makeExpr('lex-b2-obwohl', 'B2', 'b2-l1', 'adv', 'obwohl', ['bien que', 'quoique'], 'Obwohl das Thema komplex ist, erklärt sie es sehr anschaulich.', 'Bien que le sujet soit complexe, elle l’explique très clairement.', 'Obwohl'),
  makeExpr('lex-b2-trotzdem', 'B2', 'b2-l1', 'adv', 'trotzdem', ['pourtant', 'malgré tout'], 'Die Prüfung war anspruchsvoll; trotzdem hat er 94 Punkte erreicht.', 'L’examen était exigeant ; pourtant il a obtenu 94 points.', 'trotzdem'),
  makeExpr('lex-b2-waehrend', 'B2', 'b2-l1', 'adv', 'während', ['tandis que', 'pendant que'], 'Während viele im Homeoffice arbeiten, ziehen andere das Büro vor.', 'Tandis que beaucoup travaillent en télétravail, d’autres préfèrent le bureau.', 'Während'),
  makeExpr('lex-b2-stattdessen', 'B2', 'b2-l1', 'adv', 'stattdessen', ['au lieu de cela'], 'Er hat nicht aufgegeben, stattdessen hat er seine Methode angepasst.', 'Il n’a pas abandonné ; au lieu de cela, il a adapté sa méthode.', 'stattdessen'),
  makeNoun('lex-b2-argument', 'B2', 'b2-l1', 'Argument', ['argument'], 'Dein Argument überzeugt mich in diesem Punkt vollkommen.', 'Ton argument me convainc entièrement sur ce point.'),
  makeNoun('lex-b2-vorteil', 'B2', 'b2-l1', 'Vorteil', ['avantage'], 'Ein wesentlicher Vorteil dieser Lösung ist die Flexibilität.', 'Un avantage essentiel de cette solution est la flexibilité.'),
  makeNoun('lex-b2-nachteil', 'B2', 'b2-l1', 'Nachteil', ['inconvénient'], 'Man darf jedoch die möglichen Nachteile nicht übersehen.', 'On ne doit cependant pas négliger les inconvénients possibles.', { clozeTarget: 'Nachteile' }),
  makeVerb('lex-b2-ueberzeugen', 'B2', 'b2-l1', 'überzeugen', ['convaincre'], 'Mit konkreten Beispielen kannst du die Prüfer überzeugen.', 'Avec des exemples concrets, tu peux convaincre les examinateurs.', 'überzeugen', { irregular: false }),

  // b2-l2 : Discours indirect (Konjunktiv I) & médias
  makeNoun('lex-b2-studie', 'B2', 'b2-l2', 'Studie', ['étude'], 'Laut einer aktuellen Studie steige die Nachfrage weiter an.', 'Selon une étude récente, la demande continuerait d’augmenter.'),
  makeNoun('lex-b2-bericht', 'B2', 'b2-l2', 'Bericht', ['rapport', 'reportage'], 'Im Bericht heißt es, die Reform sei dringend notwendig.', 'Dans le rapport, il est dit que la réforme est urgente.'),
  makeNoun('lex-b2-quelle', 'B2', 'b2-l2', 'Quelle', ['source'], 'Man sollte immer prüfen, ob eine Quelle zuverlässig ist.', 'Il faut toujours vérifier si une source est fiable.'),
  makeNoun('lex-b2-forderung', 'B2', 'b2-l2', 'Forderung', ['exigence', 'revendication'], 'Die Ministerin betonte, diese Forderung lasse sich umsetzen.', 'La ministre a souligné que cette exigence pouvait être mise en œuvre.'),
  makeVerb('lex-b2-behaupten', 'B2', 'b2-l2', 'behaupten', ['affirmer', 'prétendre'], 'Der Autor behauptet, das Problem habe tiefere Ursachen.', 'L’auteur affirme que le problème a des causes plus profondes.', 'behauptet', { irregular: false }),
  makeVerb('lex-b2-betonen', 'B2', 'b2-l2', 'betonen', ['souligner', 'insister sur'], 'Die Expertin betonte, Sprachpraxis sei entscheidend.', 'L’experte a souligné que la pratique orale était décisive.', 'betonte', { irregular: false }),
  makeVerb('lex-b2-berichten', 'B2', 'b2-l2', 'berichten', ['rapporter', 'rendre compte de'], 'Die Zeitung berichtet, dass neue Maßnahmen geplant seien.', 'Le journal rapporte que de nouvelles mesures seraient prévues.', 'berichtet', { irregular: false }),
  makeVerb('lex-b2-kritisieren', 'B2', 'b2-l2', 'kritisieren', ['critiquer'], 'Viele Fachleute kritisieren den Mangel an Transparenz.', 'De nombreux spécialistes critiquent le manque de transparence.', 'kritisieren', { irregular: false }),

  // b2-l3 : Groupes verbo-nominaux (Funktionsverbgefüge)
  makeNoun('lex-b2-entscheidung', 'B2', 'b2-l3', 'Entscheidung', ['décision'], 'Wir müssen bis Freitag eine klare Entscheidung treffen.', 'Nous devons prendre une décision claire d’ici vendredi.'),
  makeNoun('lex-b2-verantwortung', 'B2', 'b2-l3', 'Verantwortung', ['responsabilité'], 'Jedes Teammitglied übernimmt Verantwortung für das Projekt.', 'Chaque membre de l’équipe assume la responsabilité du projet.'),
  makeNoun('lex-b2-ruecksicht', 'B2', 'b2-l3', 'Rücksicht', ['égard', 'considération'], 'Im Straßenverkehr muss man auf andere Rücksicht nehmen.', 'Sur la route, il faut tenir compte des autres.'),
  makeNoun('lex-b2-einfluss', 'B2', 'b2-l3', 'Einfluss', ['influence'], 'Soziale Medien üben einen starken Einfluss auf Jugendliche aus.', 'Les réseaux sociaux exercent une forte influence sur les jeunes.'),
  makeNoun('lex-b2-rolle', 'B2', 'b2-l3', 'Rolle', ['rôle'], 'Regelmäßiges Hören spielt eine entscheidende Rolle.', 'L’écoute régulière joue un rôle décisif.'),
  makeNoun('lex-b2-frage', 'B2', 'b2-l3', 'Frage', ['question'], 'Diese veraltete Methode kommt für uns nicht in Frage.', 'Cette méthode dépassée n’entre pas en ligne de compte pour nous.'),
  makeVerb('lex-b2-treffen', 'B2', 'b2-l3', 'treffen', ['prendre (une décision), rencontrer'], 'In Krisenzeiten muss man schnell Entscheidungen treffen.', 'En temps de crise, il faut prendre des décisions rapidement.', 'treffen', { irregular: true }),
  makeVerb('lex-b2-uebernehmen', 'B2', 'b2-l3', 'übernehmen', ['assumer', 'reprendre'], 'Sie übernimmt ab nächstem Monat die Leitung der Abteilung.', 'Elle prend la direction du département à partir du mois prochain.', 'übernimmt', { irregular: true }),

  // b2-l4 : Passif avancé & substituts du passif (sich lassen, -bar)
  makeNoun('lex-b2-loesung', 'B2', 'b2-l4', 'Lösung', ['solution'], 'Für dieses Problem lässt sich sicher eine Lösung finden.', 'On peut certainement trouver une solution à ce problème.'),
  makeNoun('lex-b2-aufwand', 'B2', 'b2-l4', 'Aufwand', ['effort', 'dépense'], 'Mit geringem Aufwand lässt sich viel bewirken.', 'Avec peu d’efforts, on peut accomplir beaucoup.'),
  makeNoun('lex-b2-fehler', 'B2', 'b2-l4', 'Fehler', ['erreur', 'faute'], 'Solche typischen Fehler sind leicht vermeidbar.', 'De telles erreurs typiques sont facilement évitables.'),
  makeNoun('lex-b2-bedingung', 'B2', 'b2-l4', 'Bedingung', ['condition'], 'Unter diesen Bedingungen ist der Vertrag nicht akzeptabel.', 'Dans ces conditions, le contrat n’est pas acceptable.', { clozeTarget: 'Bedingungen' }),
  makeVerb('lex-b2-lassen', 'B2', 'b2-l4', 'lassen', ['laisser / se pouvoir (sich lassen)'], 'Diese Regel lässt sich im Alltag leicht anwenden.', 'Cette règle s’applique facilement au quotidien.', 'lässt', { irregular: true }),
  makeVerb('lex-b2-vermeiden', 'B2', 'b2-l4', 'vermeiden', ['éviter'], 'Missverständnisse lassen sich durch klares Nachfragen vermeiden.', 'Les malentendus peuvent être évités en posant des questions claires.', 'vermeiden', { irregular: true }),
  makeVerb('lex-b2-umsetzen', 'B2', 'b2-l4', 'umsetzen', ['mettre en œuvre', 'appliquer'], 'Gute Ideen sind nur wertvoll, wenn sie umgesetzt werden.', 'Les bonnes idées n’ont de valeur que si elles sont mises en œuvre.', 'umgesetzt', { irregular: false, separablePrefix: 'um' }),
  makeVerb('lex-b2-bewirken', 'B2', 'b2-l4', 'bewirken', ['provoquer', 'produire un effet'], 'Konsequentes Üben kann innerhalb weniger Monate Erstaunliches bewirken.', 'Une pratique régulière peut accomplir des merveilles en quelques mois.', 'bewirken', { irregular: false }),

  // b2-l5 : n-Déclinaison & participes employés comme adjectifs
  makeNoun('lex-b2-mensch', 'B2', 'b2-l5', 'Mensch', ['être humain', 'personne'], 'Wir müssen den Menschen in den Mittelpunkt stellen.', 'Nous devons placer l’humain au centre.', { nDeclension: true, clozeTarget: 'Menschen' }),
  makeNoun('lex-b2-kunde', 'B2', 'b2-l5', 'Kunde', ['client'], 'Ich habe dem Kunden das überarbeitete Angebot geschickt.', 'J’ai envoyé l’offre révisée au client.', { nDeclension: true, clozeTarget: 'Kunden' }),
  makeNoun('lex-b2-experte', 'B2', 'b2-l5', 'Experte', ['expert'], 'Wir haben einen erfahrenen Experten um Rat gebeten.', 'Nous avons demandé conseil à un expert expérimenté.', { nDeclension: true, clozeTarget: 'Experten' }),
  makeNoun('lex-b2-herausforderung', 'B2', 'b2-l5', 'Herausforderung', ['défi'], 'Die wachsende Nachfrage stellt eine große Herausforderung dar.', 'La demande croissante représente un grand défi.'),
  makeNoun('lex-b2-angebot', 'B2', 'b2-l5', 'Angebot', ['offre'], 'Das vorliegende Angebot entspricht genau unseren Erwartungen.', 'La présente offre correspond exactement à nos attentes.'),
  makeNoun('lex-b2-ergebnis', 'B2', 'b2-l5', 'Ergebnis', ['résultat'], 'Das veröffentlichte Ergebnis hat viele überrascht.', 'Le résultat publié en a surpris plus d’un.'),
  makeVerb('lex-b2-wachsen', 'B2', 'b2-l5', 'wachsen', ['croître', 'grandir'], 'Die Zahl der Lernenden wächst kontinuierlich.', 'Le nombre d’apprenants croît continuellement.', 'wächst', { irregular: true }),
  makeVerb('lex-b2-ueberraschen', 'B2', 'b2-l5', 'überraschen', ['surprendre'], 'Die unerwartete Reaktion hat alle überrascht.', 'La réaction inattendue a surpris tout le monde.', 'überrascht', { irregular: false }),

  // b2-l6 : Monde du travail, société & nuance B2
  makeNoun('lex-b2-arbeitsmarkt', 'B2', 'b2-l6', 'Arbeitsmarkt', ['marché du travail'], 'Auf dem Arbeitsmarkt sind Fremdsprachenkenntnisse stark gefragt.', 'Sur le marché du travail, les compétences en langues étrangères sont très recherchées.'),
  makeNoun('lex-b2-gleichgewicht', 'B2', 'b2-l6', 'Gleichgewicht', ['équilibre'], 'Ein gesundes Gleichgewicht zwischen Beruf und Freizeit ist entscheidend.', 'Un équilibre sain entre travail et loisirs est décisif.'),
  makeNoun('lex-b2-kompromiss', 'B2', 'b2-l6', 'Kompromiss', ['compromis'], 'Nach langen Verhandlungen haben beide Seiten einen Kompromiss gefunden.', 'Après de longues négociations, les deux parties ont trouvé un compromis.'),
  makeNoun('lex-b2-wandel', 'B2', 'b2-l6', 'Wandel', ['changement', 'mutation'], 'Der digitale Wandel verändert fast alle Branchen.', 'La mutation numérique transforme presque tous les secteurs.'),
  makeVerb('lex-b2-verhandeln', 'B2', 'b2-l6', 'verhandeln', ['négocier'], 'Sie verhandelt souverän über die neuen Vertragsbedingungen.', 'Elle négocie avec assurance les nouvelles conditions du contrat.', 'verhandelt', { irregular: false }),
  makeVerb('lex-b2-einigen', 'B2', 'b2-l6', 'einigen', ['se mettre d’accord'], 'Am Ende konnten wir uns auf einen fairen Vorschlag einigen.', 'À la fin, nous avons pu nous mettre d’accord sur une proposition équitable.', 'einigen', { irregular: false, fixedPreposition: 'sich einigen auf + Akk' }),
  makeVerb('lex-b2-scheitern', 'B2', 'b2-l6', 'scheitern', ['échouer'], 'Viele Projekte scheitern nicht an der Idee, sondern an der Umsetzung.', 'Beaucoup de projets échouent non pas à cause de l’idée, mais de l’exécution.', 'scheitern', { irregular: false, fixedPreposition: 'scheitern an + Dat' }),
  makeVerb('lex-b2-gelingen', 'B2', 'b2-l6', 'gelingen', ['réussir (impersonnel + Dat)'], 'Es ist uns gelungen, das Problem nachhaltig zu lösen.', 'Nous avons réussi à résoudre le problème durablement.', 'gelungen', { irregular: true, governedCase: 'Dativ' }),

  // ==================== C1 (32 entrées sur c1-l1..c1-l4) ====================
  // c1-l1 : Nominalisation & style académique
  makeNoun('lex-c1-einfuehrung', 'C1', 'c1-l1', 'Einführung', ['introduction', 'mise en place'], 'Nach der Einführung strengerer Grenzwerte sank die Belastung deutlich.', 'Après la mise en place de seuils plus stricts, la pollution a nettement baissé.'),
  makeNoun('lex-c1-beruecksichtigung', 'C1', 'c1-l1', 'Berücksichtigung', ['prise en compte'], 'Unter Berücksichtigung aller Faktoren erscheint diese Strategie sinnvoll.', 'En tenant compte de tous les facteurs, cette stratégie semble pertinente.'),
  makeNoun('lex-c1-zusammenhang', 'C1', 'c1-l1', 'Zusammenhang', ['contexte', 'lien', 'corrélation'], 'In diesem Zusammenhang ist ein weiterer Aspekt hervorzuheben.', 'Dans ce contexte, un autre aspect mérite d’être souligné.'),
  makeNoun('lex-c1-auswirkung', 'C1', 'c1-l1', 'Auswirkung', ['répercussion', 'impact'], 'Die langfristigen Auswirkungen lassen sich derzeit kaum abschätzen.', 'Les répercussions à long terme sont actuellement difficiles à évaluer.', { clozeTarget: 'Auswirkungen' }),
  makeNoun('lex-c1-voraussetzung', 'C1', 'c1-l1', 'Voraussetzung', ['condition préalable', 'prérequis'], 'Kritisches Denken ist eine zentrale Voraussetzung für fundierte Urteile.', 'L’esprit critique est un prérequis central pour des jugements fondés.'),
  makeNoun('lex-c1-massnahme', 'C1', 'c1-l1', 'Maßnahme', ['mesure (action)'], 'Angesichts der Lage sind rasche Maßnahmen unumgänglich.', 'Face à la situation, des mesures rapides sont incontournables.', { clozeTarget: 'Maßnahmen' }),
  makeVerb('lex-c1-hervorheben', 'C1', 'c1-l1', 'hervorheben', ['mettre en relief', 'souligner'], 'Der Bericht hebt insbesondere die Rolle der Bildung hervor.', 'Le rapport souligne en particulier le rôle de l’éducation.', 'hebt', { irregular: true, separablePrefix: 'hervor' }),
  makeVerb('lex-c1-einschaetzen', 'C1', 'c1-l1', 'einschätzen', ['évaluer', 'estimer'], 'Die Folgen dieser Reform lassen sich noch nicht vollständig einschätzen.', 'Les conséquences de cette réforme ne peuvent pas encore être pleinement évaluées.', 'einschätzen', { irregular: false, separablePrefix: 'ein' }),

  // c1-l2 : Sens subjectif des verbes de modalité (muss, dürfte, soll, will)
  makeNoun('lex-c1-vermutung', 'C1', 'c1-l2', 'Vermutung', ['supposition', 'hypothèse'], 'Diese Vermutung dürfte durch die neuen Daten bestätigt werden.', 'Cette supposition devrait vraisemblablement être confirmée par les nouvelles données.'),
  makeNoun('lex-c1-beweis', 'C1', 'c1-l2', 'Beweis', ['preuve'], 'Er muss den Brief erhalten haben — es gibt einen eindeutigen Beweis.', 'Il a forcément dû recevoir la lettre — il y a une preuve claire.'),
  makeNoun('lex-c1-geruecht', 'C1', 'c1-l2', 'Gerücht', ['rumeur'], 'Dem Gerücht zufolge soll das Werk bereits nächstes Jahr schließen.', 'Selon la rumeur, l’usine serait censée fermer dès l’an prochain.'),
  makeNoun('lex-c1-zeuge', 'C1', 'c1-l2', 'Zeuge', ['témoin'], 'Der Zeuge will den Vorfall aus nächster Nähe beobachtet haben.', 'Le témoin prétend avoir observé l’incident de tout près.', { nDeclension: true }),
  makeVerb('lex-c1-duerfen', 'C1', 'c1-l2', 'dürfen', ['devoir probablement (dürfte)'], 'Das dürfte wohl die plausibelste Erklärung sein.', 'C’est sans doute l’explication la plus plausible.', 'dürfte', { irregular: true }),
  makeVerb('lex-c1-sollen', 'C1', 'c1-l2', 'sollen', ['être censé / on dit que (sens subjectif)'], 'Dieser Roman soll zu den besten des Jahrzehnts gehören.', 'On dit que ce roman compte parmi les meilleurs de la décennie.', 'soll', { irregular: true }),
  makeVerb('lex-c1-bestaetigen', 'C1', 'c1-l2', 'bestätigen', ['confirmer'], 'Die Analyse konnte diese Annahme nicht zweifelsfrei bestätigen.', 'L’analyse n’a pas pu confirmer cette hypothèse sans l’ombre d’un doute.', 'bestätigen', { irregular: false }),
  makeVerb('lex-c1-widerlegen', 'C1', 'c1-l2', 'widerlegen', ['réfuter'], 'Mit diesen Fakten lässt sich das Vorurteil leicht widerlegen.', 'Avec ces faits, on peut facilement réfuter ce préjugé.', 'widerlegen', { irregular: false }),

  // c1-l3 : Groupes participiaux étendus (Linksattribute)
  makeNoun('lex-c1-forschung', 'C1', 'c1-l3', 'Forschung', ['recherche'], 'Die seit Jahren intensiv betriebene Forschung trägt nun Früchte.', 'La recherche menée intensivement depuis des années porte désormais ses fruits.'),
  makeNoun('lex-c1-entwurf', 'C1', 'c1-l3', 'Entwurf', ['projet', 'ébauche'], 'Der gestern vom Ausschuss vorgelegte Entwurf stößt auf Kritik.', 'Le projet présenté hier par la commission se heurte à des critiques.'),
  makeNoun('lex-c1-debatte', 'C1', 'c1-l3', 'Debatte', ['débat'], 'Die öffentlich geführte Debatte spiegelt tiefgreifende Sorgen wider.', 'Le débat mené publiquement reflète des inquiétudes profondes.'),
  makeNoun('lex-c1-verfahren', 'C1', 'c1-l3', 'Verfahren', ['procédure', 'procédé'], 'Das neu entwickelte Verfahren reduziert den Energieverbrauch erheblich.', 'Le procédé nouvellement développé réduit considérablement la consommation d’énergie.'),
  makeVerb('lex-c1-vorlegen', 'C1', 'c1-l3', 'vorlegen', ['présenter', 'soumettre'], 'Die Kommission hat einen umfassenden Bericht vorgelegt.', 'La commission a soumis un rapport complet.', 'vorgelegt', { irregular: false, separablePrefix: 'vor' }),
  makeVerb('lex-c1-widerspiegeln', 'C1', 'c1-l3', 'widerspiegeln', ['refléter'], 'Die Zahlen spiegeln den gesellschaftlichen Trend deutlich wider.', 'Les chiffres reflètent clairement la tendance sociétale.', 'spiegeln', { irregular: false, separablePrefix: 'wider' }),
  makeVerb('lex-c1-stossen', 'C1', 'c1-l3', 'stoßen', ['se heurter à (stoßen auf)'], 'Der Vorschlag stößt auf breite Zustimmung.', 'La proposition rencontre une large adhésion.', 'stößt', { irregular: true, fixedPreposition: 'stoßen auf + Akk' }),
  makeVerb('lex-c1-erfordern', 'C1', 'c1-l3', 'erfordern', ['exiger', 'nécessiter'], 'Eine tragfähige Lösung erfordert politisches Augenmaß.', 'Une solution viable exige de la mesure politique.', 'erfordert', { irregular: false }),

  // c1-l4 : Argumentation nuancée & registres C1
  makeNoun('lex-c1-perspektive', 'C1', 'c1-l4', 'Perspektive', ['perspective', 'point de vue'], 'Aus wirtschaftlicher Perspektive greift dieses Argument zu kurz.', 'D’un point de vue économique, cet argument est trop réducteur.'),
  makeNoun('lex-c1-einwand', 'C1', 'c1-l4', 'Einwand', ['objection'], 'Dieser Einwand ist durchaus berechtigt, lässt sich aber entkräften.', 'Cette objection est tout à fait légitime, mais peut être réfutée.'),
  makeNoun('lex-c1-widerspruch', 'C1', 'c1-l4', 'Widerspruch', ['contradiction'], 'Hier besteht ein offensichtlicher Widerspruch zwischen Anspruch und Wirklichkeit.', 'Il existe ici une contradiction évidente entre l’ambition et la réalité.'),
  makeNoun('lex-c1-konsens', 'C1', 'c1-l4', 'Konsens', ['consensus'], 'Trotz kontroverser Positionen zeichnet sich ein tragfähiger Konsens ab.', 'Malgré des positions controversées, un consensus viable se dessine.'),
  makeVerb('lex-c1-abwaegen', 'C1', 'c1-l4', 'abwägen', ['peser le pour et le contre'], 'Bevor man urteilt, sollte man sämtliche Risiken sorgfältig abwägen.', 'Avant de juger, il convient de peser soigneusement tous les risques.', 'abwägen', { irregular: true, separablePrefix: 'ab' }),
  makeVerb('lex-c1-einraeumen', 'C1', 'c1-l4', 'einräumen', ['concéder', 'admettre'], 'Man muss zwar einräumen, dass die Kosten hoch sind, dennoch lohnt sich der Schritt.', 'Il faut certes concéder que les coûts sont élevés, mais la démarche en vaut la peine.', 'einräumen', { irregular: false, separablePrefix: 'ein' }),
  makeVerb('lex-c1-entkraeften', 'C1', 'c1-l4', 'entkräften', ['réfuter', 'affaiblir un argument'], 'Der Redner konnte den zentralen Einwand souverän entkräften.', 'L’orateur a su réfuter avec maîtrise l’objection centrale.', 'entkräften', { irregular: false }),
  makeVerb('lex-c1-differenzieren', 'C1', 'c1-l4', 'differenzieren', ['nuancer', 'différencier'], 'Bei einer so vielschichtigen Frage gilt es genau zu differenzieren.', 'Sur une question aussi complexe, il convient de nuancer précisément.', 'differenzieren', { irregular: false }),

  // ==================== C2 (24 entrées sur c2-l1..c2-l3) ====================
  // c2-l1 : Idiomes & tournures quasi natives
  makeNoun('lex-c2-nagel', 'C2', 'c2-l1', 'Nagel', ['clou (den Nagel auf den Kopf treffen)'], 'Mit dieser Bemerkung hast du den Nagel auf den Kopf getroffen.', 'Avec cette remarque, tu as mis dans le mille.'),
  makeNoun('lex-c2-bahn', 'C2', 'c2-l1', 'Bahn', ['voie (aus der Bahn werfen)'], 'Ein kleiner Rückschlag wirft ihn nicht so leicht aus der Bahn.', 'Un petit revers ne le déstabilise pas si facilement.'),
  makeNoun('lex-c2-blatt', 'C2', 'c2-l1', 'Blatt', ['feuille (kein Blatt vor den Mund nehmen)'], 'Sie nimmt in Diskussionen kein Blatt vor den Mund.', 'Dans les discussions, elle ne mâche pas ses mots.'),
  makeNoun('lex-c2-faden', 'C2', 'c2-l1', 'Faden', ['fil (den roten Faden verlieren)'], 'Selbst bei schwierigen Rückfragen verliert er nie den roten Faden.', 'Même face à des questions difficiles, il ne perd jamais le fil conducteur.'),
  makeNoun('lex-c2-grenze', 'C2', 'c2-l1', 'Grenze', ['limite (sich in Grenzen halten)'], 'Meine Begeisterung für bürokratische Formulare hält sich in Grenzen.', 'Mon enthousiasme pour les formulaires administratifs reste très limité.', { clozeTarget: 'Grenzen' }),
  makeNoun('lex-c2-punkt', 'C2', 'c2-l1', 'Punkt', ['point (etwas auf den Punkt bringen)'], 'Es gelingt ihr stets, komplexe Sachverhalte präzise auf den Punkt zu bringen.', 'Elle parvient toujours à résumer avec précision des faits complexes.'),
  makeVerb('lex-c2-nachvollziehen', 'C2', 'c2-l1', 'nachvollziehen', ['comprendre en profondeur', 'suivre un raisonnement'], 'Deine Skepsis kann ich voll und ganz nachvollziehen.', 'Je comprends tout à fait ton scepticisme.', 'nachvollziehen', { irregular: true, separablePrefix: 'nach' }),
  makeVerb('lex-c2-durchschauen', 'C2', 'c2-l1', 'durchschauen', ['percer à jour', 'voir clair dans'], 'Er hat das rhetorische Manöver auf Anhieb durchschaut.', 'Il a percé à jour la manœuvre rhétorique du premier coup.', 'durchschaut', { irregular: false }),

  // c2-l2 : Ironie, implicite et rhétorique
  makeNoun('lex-c2-unterton', 'C2', 'c2-l2', 'Unterton', ['sous-entendu', 'nuance de ton'], 'Der leicht ironische Unterton war kaum zu überhören.', 'Le ton légèrement ironique était difficile à manquer.'),
  makeNoun('lex-c2-anspielung', 'C2', 'c2-l2', 'Anspielung', ['allusion'], 'Seine subtile Anspielung verstand nur, wer die Vorgeschichte kannte.', 'Seul celui qui connaissait le contexte pouvait comprendre sa subtile allusion.'),
  makeNoun('lex-c2-zuspitzung', 'C2', 'c2-l2', 'Zuspitzung', ['radicalisation', 'exagération rhétorique'], 'Die polemische Zuspitzung lenkt vom eigentlichen Kernproblem ab.', 'L’outrance polémique détourne du véritable problème de fond.'),
  makeNoun('lex-c2-tragweite', 'C2', 'c2-l2', 'Tragweite', ['portée', 'ampleur'], 'Viele unterschätzen die gesellschaftliche Tragweite dieser Entwicklung.', 'Beaucoup sous-estiment la portée sociétale de cette évolution.'),
  makeVerb('lex-c2-relativieren', 'C2', 'c2-l2', 'relativieren', ['relativiser'], 'Die neuen Zahlen relativieren die zunächst alarmistische Prognose.', 'Les nouveaux chiffres relativisent la prévision d’abord alarmiste.', 'relativieren', { irregular: false }),
  makeVerb('lex-c2-unterstellen', 'C2', 'c2-l2', 'unterstellen', ['prêter une intention', 'supposer à tort'], 'Ich möchte niemandem böse Absichten unterstellen.', 'Je ne voudrais prêter de mauvaises intentions à personne.', 'unterstellen', { irregular: false }),
  makeVerb('lex-c2-einwenden', 'C2', 'c2-l2', 'einwenden', ['objecter'], 'Dagegen ließe sich freilich einwenden, dass die Datengrundlage dünn ist.', 'On pourrait certes objecter que la base de données est mince.', 'einwenden', { irregular: true, separablePrefix: 'ein' }),
  makeVerb('lex-c2-bewerten', 'C2', 'c2-l2', 'bewerten', ['évaluer', 'apprécier de façon critique'], 'Man sollte polemische Aussagen stets nüchtern und differenziert bewerten.', 'Il convient toujours d’évaluer les déclarations polémiques avec sang-froid et nuance.', 'bewerten', { irregular: false }),

  // c2-l3 : Synthèse critique & variations D/A/CH
  makeNoun('lex-c2-befund', 'C2', 'c2-l3', 'Befund', ['constat', 'résultat d’examen'], 'Der empirische Befund lässt sich nicht ohne Weiteres verallgemeinern.', 'Le constat empirique ne peut pas être généralisé sans précaution.'),
  makeNoun('lex-c2-abwaegung', 'C2', 'c2-l3', 'Abwägung', ['mise en balance', 'arbitrage'], 'Nach sorgfältiger Abwägung beider Positionen überwiegen die Chancen.', 'Après une mise en balance attentive des deux positions, les opportunités l’emportent.'),
  makeNoun('lex-c2-karenz', 'C2', 'c2-l3', 'Karenz', ['congé parental (AT) / délai de carence'], 'In Österreich spricht man bei der Elternzeit häufig von Karenz.', 'En Autriche, on parle souvent de « Karenz » pour le congé parental.', {
    regionalVariants: { DE: 'die Elternzeit', AT: 'die Karenz', CH: 'der Elternurlaub' },
  }),
  makeNoun('lex-c2-matura', 'C2', 'c2-l3', 'Matura', ['baccalauréat (AT/CH)'], 'Nach der Matura studierte sie Germanistik in Zürich.', 'Après le baccalauréat, elle a étudié les lettres allemandes à Zurich.', {
    regionalVariants: { DE: 'das Abitur', AT: 'die Matura', CH: 'die Matura / Maturität' },
  }),
  makeVerb('lex-c2-synthetisieren', 'C2', 'c2-l3', 'zusammenfassen', ['synthétiser', 'résumer'], 'Im Schlussabschnitt fasse ich die divergierenden Quellen prägnant zusammen.', 'Dans la conclusion, je synthétise de manière concise les sources divergentes.', 'fasse', { irregular: false, separablePrefix: 'zusammen' }),
  makeVerb('lex-c2-verallgemeinern', 'C2', 'c2-l3', 'verallgemeinern', ['généraliser'], 'Einzelbeispiele darf man in einer Analyse nicht unkritisch verallgemeinern.', 'Dans une analyse, il ne faut pas généraliser des cas isolés sans recul.', 'verallgemeinern', { irregular: false }),
  makeVerb('lex-c2-beurteilen', 'C2', 'c2-l3', 'beurteilen', ['juger', 'apprécier'], 'Ohne Kenntnis der Primärquellen lässt sich die These kaum seriös beurteilen.', 'Sans connaissance des sources primaires, la thèse peut difficilement être jugée sérieusement.', 'beurteilen', { irregular: false }),
  makeVerb('lex-c2-untermauern', 'C2', 'c2-l3', 'untermauern', ['étayer', 'consolider'], 'Empirische Belege untermauern diese Einschätzung eindrucksvoll.', 'Des preuves empiriques étayent cette appréciation de manière convaincante.', 'untermauern', { irregular: false }),
];

fs.writeFileSync(
  path.join(ROOT, 'content', 'lexicon', 'a2-c2.json'),
  JSON.stringify(entries, null, 2) + '\n',
  'utf8'
);

console.log(`Généré ${entries.length} entrées vérifiées A2–C2 (A2:${entries.filter(e=>e.level==='A2').length}, B1:${entries.filter(e=>e.level==='B1').length}, B2:${entries.filter(e=>e.level==='B2').length}, C1:${entries.filter(e=>e.level==='C1').length}, C2:${entries.filter(e=>e.level==='C2').length}).`);
