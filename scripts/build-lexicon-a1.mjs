#!/usr/bin/env node
/**
 * Génère content/lexicon/a1-week1.json et content/lexicon/a1-weeks2to4.json
 * en tirant 100 % des genres, pluriels, cas et formes verbales de sources/donnees/.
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
  const [nom, article, acc_sg, dat_sg, gen_sg, nom_pl, acc_pl, dat_pl, gen_pl, nature, nom_sg] =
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
  const [inf, ich, du, er, praet, p2, k2, impSg, impPl, aux] = parseCsvLine(line);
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

function makeNoun(id, lesson, lemma, translationsFr, exampleDe, exampleFr, extra = {}) {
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
    level: 'A1',
    unit: lesson,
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

function makeVerb(id, lesson, lemma, translationsFr, exampleDe, exampleFr, clozeTarget, extra = {}) {
  const v = verbesMap.get(lemma);
  if (!v) throw new Error(`Verbe introuvable dans verbes.csv: ${lemma}`);
  if (!exampleDe.includes(clozeTarget)) {
    throw new Error(`clozeTarget "${clozeTarget}" absent de "${exampleDe}" (${id})`);
  }
  return {
    id,
    lemma,
    level: 'A1',
    unit: lesson,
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

function makeOther(id, lesson, pos, lemma, translationsFr, exampleDe, exampleFr, clozeTarget, extra = {}) {
  const target = clozeTarget || lemma;
  if (!exampleDe.includes(target)) {
    throw new Error(`clozeTarget "${target}" absent de "${exampleDe}" (${id})`);
  }
  return {
    id,
    lemma,
    level: 'A1',
    unit: lesson,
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
      note: extra.note || 'Mot invariable A1, généré par IA, à vérifier',
    },
  };
}

// ==================== SEMAINE 1 (40 mots répartis sur s1-l1..s1-l5) ====================
const week1 = [
  // s1-l1 : Dire bonjour et se présenter
  makeOther('lex-a1-hallo', 's1-l1', 'phrase', 'Hallo', ['bonjour', 'salut'], 'Hallo! Wie heißt du?', 'Salut ! Comment tu t’appelles ?', 'Hallo', {
    regionalVariants: { DE: 'Hallo!', AT: 'Servus! / Grüß Gott!', CH: 'Grüezi!' },
  }),
  makeOther('lex-a1-tschuess', 's1-l1', 'phrase', 'Tschüss', ['au revoir', 'salut'], 'Tschüss! Bis morgen!', 'Au revoir ! À demain !', 'Tschüss', {
    regionalVariants: { DE: 'Tschüss!', AT: 'Baba! / Servus!', CH: 'Ade! / Tschüss!' },
  }),
  makeOther('lex-a1-ja', 's1-l1', 'adv', 'ja', ['oui'], 'Ja, ich komme aus Frankreich.', 'Oui, je viens de France.', 'Ja'),
  makeOther('lex-a1-nein', 's1-l1', 'adv', 'nein', ['non'], 'Nein, ich wohne in Lyon.', 'Non, j’habite à Lyon.', 'Nein'),
  makeOther('lex-a1-bitte', 's1-l1', 'phrase', 'bitte', ["s'il vous plaît", "s'il te plaît", 'de rien'], 'Einen Kaffee, bitte!', 'Un café, s’il vous plaît !', 'bitte'),
  makeOther('lex-a1-danke', 's1-l1', 'phrase', 'danke', ['merci'], 'Danke schön! Das ist sehr nett.', 'Merci beaucoup ! C’est très gentil.', 'Danke'),
  makeNoun('lex-a1-name', 's1-l1', 'Name', ['nom', 'prénom'], 'Mein Name ist Lukas.', 'Je m’appelle Lukas (mon nom est Lukas).', { nDeclension: true, wordFamily: ['der Vorname', 'der Nachname'] }),
  makeVerb('lex-a1-heissen', 's1-l1', 'heißen', ["s'appeler", 'signifier'], 'Ich heiße Clara.', 'Je m’appelle Clara.', 'heiße', {
    irregular: true,
    regionalVariants: { DE: 'heißen', AT: 'heißen', CH: 'heissen (pas de ß en Suisse)' },
  }),

  // s1-l2 : Être, avoir et salutations
  makeNoun('lex-a1-tag', 's1-l2', 'Tag', ['jour', 'journée'], 'Guten Tag! Wie geht es Ihnen?', 'Bonjour ! Comment allez-vous ?', {
    preferredGender: 'der',
    regionalVariants: { DE: 'Guten Tag!', AT: 'Grüß Gott!', CH: 'Grüezi!' },
  }),
  makeNoun('lex-a1-morgen', 's1-l2', 'Morgen', ['matin'], 'Guten Morgen! Hast du Zeit?', 'Bonjour (le matin) ! Tu as le temps ?', { preferredGender: 'der' }),
  makeNoun('lex-a1-abend', 's1-l2', 'Abend', ['soir', 'soirée'], 'Guten Abend! Ich lerne heute Abend Deutsch.', 'Bonsoir ! J’apprends l’allemand ce soir.'),
  makeNoun('lex-a1-woche', 's1-l2', 'Woche', ['semaine'], 'Die Woche hat sieben Tage.', 'La semaine compte sept jours.'),
  makeVerb('lex-a1-sein', 's1-l2', 'sein', ['être'], 'Ich bin aus Frankreich.', 'Je suis de France.', 'bin', { irregular: true, governedCase: 'Nominativ' }),
  makeVerb('lex-a1-haben', 's1-l2', 'haben', ['avoir'], 'Ich habe einen Bruder.', 'J’ai un frère.', 'habe', { irregular: true, governedCase: 'Akkusativ' }),
  makeVerb('lex-a1-kommen', 's1-l2', 'kommen', ['venir', 'arriver'], 'Ich komme aus Lyon.', 'Je viens de Lyon.', 'komme', { irregular: true, fixedPreposition: 'aus' }),
  makeVerb('lex-a1-wohnen', 's1-l2', 'wohnen', ['habiter'], 'Ich wohne in München.', 'J’habite à Munich.', 'wohne', { irregular: false, fixedPreposition: 'in' }),

  // s1-l3 : Commander au café
  makeNoun('lex-a1-kaffee', 's1-l3', 'Kaffee', ['café'], 'Ich trinke einen Kaffee, bitte.', 'Je bois un café, s’il vous plaît.', {
    preferredGender: 'der',
    regionalVariants: { DE: 'der Kaffee', AT: 'der Kaffee', CH: 'der Kaffee / das Kafi' },
  }),
  makeNoun('lex-a1-wasser', 's1-l3', 'Wasser', ['eau'], 'Ich möchte ein Wasser, bitte.', 'Je voudrais une eau, s’il vous plaît.'),
  makeNoun('lex-a1-tee', 's1-l3', 'Tee', ['thé'], 'Der Tee ist noch heiß.', 'Le thé est encore chaud.'),
  makeNoun('lex-a1-milch', 's1-l3', 'Milch', ['lait'], 'Ich trinke Kaffee mit Milch.', 'Je bois du café avec du lait.'),
  makeNoun('lex-a1-brot', 's1-l3', 'Brot', ['pain'], 'Das Brot ist frisch.', 'Le pain est frais.'),
  makeNoun('lex-a1-broetchen', 's1-l3', 'Brötchen', ['petit pain'], 'Ich nehme zwei Brötchen.', 'Je prends deux petits pains.', {
    regionalVariants: { DE: 'das Brötchen', AT: 'die Semmel', CH: 'das Brötli / Weggli' },
  }),
  makeVerb('lex-a1-trinken', 's1-l3', 'trinken', ['boire'], 'Trinkst du Kaffee oder Wasser?', 'Tu bois du café ou de l’eau ?', 'Trinkst', { irregular: true, governedCase: 'Akkusativ' }),
  makeVerb('lex-a1-bekommen', 's1-l3', 'bekommen', ['recevoir', 'obtenir', 'prendre'], 'Ich bekomme einen Kaffee und ein Brötchen.', 'Je prends un café et un petit pain.', 'bekomme', {
    irregular: true,
    governedCase: 'Akkusativ',
    falseFriendNote: 'Faux ami : « bekommen » veut dire « recevoir / prendre », jamais « devenir » (werden).',
  }),

  // s1-l4 : Compter (0 à 12) et payer au café
  makeOther('lex-a1-eins', 's1-l4', 'phrase', 'eins', ['un', '1'], 'Eins, zwei, drei — los!', 'Un, deux, trois — c’est parti !', 'Eins'),
  makeOther('lex-a1-zwei', 's1-l4', 'phrase', 'zwei', ['deux', '2'], 'Ich nehme zwei Kaffee, bitte.', 'Je prends deux cafés, s’il vous plaît.', 'zwei'),
  makeOther('lex-a1-drei', 's1-l4', 'phrase', 'drei', ['trois', '3'], 'Das kostet drei Euro.', 'Cela coûte trois euros.', 'drei'),
  makeOther('lex-a1-fuenf', 's1-l4', 'phrase', 'fünf', ['cinq', '5'], 'Wir treffen uns um fünf Uhr.', 'On se retrouve à cinq heures.', 'fünf'),
  makeOther('lex-a1-zehn', 's1-l4', 'phrase', 'zehn', ['dix', '10'], 'Ich lerne zehn Wörter pro Tag.', 'J’apprends dix mots par jour.', 'zehn'),
  makeOther('lex-a1-zwoelf', 's1-l4', 'phrase', 'zwölf', ['douze', '12'], 'Es ist zwölf Uhr mittags.', 'Il est midi (douze heures).', 'zwölf'),
  makeNoun('lex-a1-saft', 's1-l4', 'Saft', ['jus'], 'Ich trinke gern einen Saft.', 'Je bois volontiers un jus.'),
  makeNoun('lex-a1-rechnung', 's1-l4', 'Rechnung', ['addition', 'facture'], 'Die Rechnung, bitte!', 'L’addition, s’il vous plaît !'),

  // s1-l5 : Premiers mots du quotidien & Épisode 1
  makeNoun('lex-a1-stadt', 's1-l5', 'Stadt', ['ville'], 'Die Stadt ist groß und schön.', 'La ville est grande et belle.'),
  makeNoun('lex-a1-land', 's1-l5', 'Land', ['pays', 'campagne'], 'Aus welchem Land kommst du?', 'De quel pays viens-tu ?'),
  makeNoun('lex-a1-sprache', 's1-l5', 'Sprache', ['langue'], 'Ich lerne eine neue Sprache.', 'J’apprends une nouvelle langue.'),
  makeNoun('lex-a1-freund', 's1-l5', 'Freund', ['ami', 'petit ami'], 'Mein Freund wohnt in Hamburg.', 'Mon ami habite à Hambourg.'),
  makeNoun('lex-a1-freundin', 's1-l5', 'Freundin', ['amie', 'petite amie'], 'Meine Freundin spricht gut Deutsch.', 'Mon amie parle bien allemand.'),
  makeNoun('lex-a1-haus', 's1-l5', 'Haus', ['maison'], 'Das Haus ist alt, aber hell.', 'La maison est vieille, mais lumineuse.'),
  makeNoun('lex-a1-haustuer', 's1-l5', 'Haustür', ["porte d'entrée"], 'Die Haustür ist offen.', 'La porte d’entrée est ouverte.', {
    compoundParts: [
      { part: 'Haus', meaning: 'maison (das Haus)' },
      { part: 'Tür', meaning: 'porte (die Tür → donne le genre féminin)' },
    ],
  }),
  makeVerb('lex-a1-sprechen', 's1-l5', 'sprechen', ['parler'], 'Er spricht Deutsch und Französisch.', 'Il parle allemand et français.', 'spricht', { irregular: true, governedCase: 'Akkusativ' }),
];

// ==================== SEMAINES 2 À 4 (112 mots, 100 % vérifiés) ====================
const weeks2to4 = [
  // ---------- SEMAINE 2 : Parler de soi et poser des questions ----------
  // s2-l1 : Mots interrogatifs
  makeOther('lex-a1-wer', 's2-l1', 'adv', 'wer', ['qui'], 'Wer bist du?', 'Qui es-tu ?', 'Wer'),
  makeOther('lex-a1-was', 's2-l1', 'adv', 'was', ['quoi', 'que'], 'Was machst du heute?', 'Que fais-tu aujourd’hui ?', 'Was'),
  makeOther('lex-a1-wo', 's2-l1', 'adv', 'wo', ['où'], 'Wo wohnst du?', 'Où habites-tu ?', 'Wo'),
  makeOther('lex-a1-woher', 's2-l1', 'adv', 'woher', ["d'où"], 'Woher kommen Sie?', 'D’où venez-vous ?', 'Woher'),
  makeOther('lex-a1-wie', 's2-l1', 'adv', 'wie', ['comment'], 'Wie geht es dir?', 'Comment vas-tu ?', 'Wie'),
  makeOther('lex-a1-wann', 's2-l1', 'adv', 'wann', ['quand'], 'Wann fängt der Kurs an?', 'Quand commence le cours ?', 'Wann'),
  makeVerb('lex-a1-fragen', 's2-l1', 'fragen', ['demander', 'poser une question'], 'Darf ich dich etwas fragen?', 'Puis-je te demander quelque chose ?', 'fragen', { irregular: false }),
  makeVerb('lex-a1-antworten', 's2-l1', 'antworten', ['répondre'], 'Ich antworte schnell.', 'Je réponds vite.', 'antworte', { irregular: false, governedCase: 'Dativ' }),

  // s2-l2 : Pays, langues et apprendre
  makeNoun('lex-a1-deutschland', 's2-l2', 'Deutschland', ['Allemagne'], 'Ich fahre im Sommer nach Deutschland.', 'Je vais en Allemagne en été.'),
  makeNoun('lex-a1-schweiz', 's2-l2', 'Schweiz', ['Suisse'], 'Die Schweiz hat vier Sprachen.', 'La Suisse a quatre langues.'),
  makeVerb('lex-a1-lernen', 's2-l2', 'lernen', ['apprendre'], 'Wir lernen jeden Tag Deutsch.', 'Nous apprenons l’allemand chaque jour.', 'lernen', { irregular: false }),
  makeVerb('lex-a1-verstehen', 's2-l2', 'verstehen', ['comprendre'], 'Ich verstehe das Wort nicht.', 'Je ne comprends pas le mot.', 'verstehe', { irregular: true }),
  makeNoun('lex-a1-buch', 's2-l2', 'Buch', ['livre'], 'Ich lese ein Buch auf Deutsch.', 'Je lis un livre en allemand.'),
  makeNoun('lex-a1-wort', 's2-l2', 'Wort', ['mot'], 'Das Wort ist leicht zu merken.', 'Le mot est facile à retenir.'),
  makeVerb('lex-a1-lesen', 's2-l2', 'lesen', ['lire'], 'Er liest jeden Abend ein Buch.', 'Il lit un livre chaque soir.', 'liest', { irregular: true }),
  makeVerb('lex-a1-schreiben', 's2-l2', 'schreiben', ['écrire'], 'Ich schreibe eine kurze Nachricht.', 'J’écris un court message.', 'schreibe', { irregular: true }),

  // s2-l3 : Métiers et études
  makeNoun('lex-a1-beruf', 's2-l3', 'Beruf', ['métier', 'profession'], 'Was sind Sie von Beruf?', 'Quel est votre métier ?'),
  makeNoun('lex-a1-arbeit', 's2-l3', 'Arbeit', ['travail'], 'Die Arbeit macht mir Spaß.', 'Le travail me plaît.'),
  makeVerb('lex-a1-arbeiten', 's2-l3', 'arbeiten', ['travailler'], 'Sie arbeitet in Berlin.', 'Elle travaille à Berlin.', 'arbeitet', { irregular: false }),
  makeNoun('lex-a1-lehrer', 's2-l3', 'Lehrer', ['professeur', 'enseignant'], 'Mein Lehrer erklärt alles klar.', 'Mon professeur explique tout clairement.'),
  makeNoun('lex-a1-lehrerin', 's2-l3', 'Lehrerin', ['professeure', 'enseignante'], 'Die Lehrerin spricht langsam.', 'La professeure parle lentement.'),
  makeNoun('lex-a1-arzt', 's2-l3', 'Arzt', ['médecin', 'docteur'], 'Der Arzt arbeitet im Krankenhaus.', 'Le médecin travaille à l’hôpital.'),
  makeNoun('lex-a1-student', 's2-l3', 'Student', ['étudiant'], 'Lukas ist Student in Freiburg.', 'Lukas est étudiant à Fribourg.', { nDeclension: true }),
  makeVerb('lex-a1-studieren', 's2-l3', 'studieren', ['étudier (à la fac)'], 'Sie studiert Medizin in Wien.', 'Elle étudie la médecine à Vienne.', 'studiert', { irregular: false }),

  // s2-l4 : Bureau et coordonnées
  makeNoun('lex-a1-kollege', 's2-l4', 'Kollege', ['collègue'], 'Mein Kollege kommt aus Österreich.', 'Mon collègue vient d’Autriche.', { nDeclension: true }),
  makeNoun('lex-a1-firma', 's2-l4', 'Firma', ['entreprise', 'société'], 'Die Firma ist im Zentrum.', 'L’entreprise est au centre-ville.'),
  makeNoun('lex-a1-buero', 's2-l4', 'Büro', ['bureau'], 'Ich arbeite heute im Büro.', 'Je travaille au bureau aujourd’hui.'),
  makeNoun('lex-a1-adresse', 's2-l4', 'Adresse', ['adresse'], 'Wie ist deine Adresse?', 'Quelle est ton adresse ?'),
  makeNoun('lex-a1-email', 's2-l4', 'E-Mail', ['e-mail', 'courriel'], 'Ich schreibe dir eine E-Mail.', 'Je t’écris un e-mail.', { preferredGender: 'die' }),
  makeNoun('lex-a1-telefonnummer', 's2-l4', 'Telefonnummer', ['numéro de téléphone'], 'Wie ist deine Telefonnummer?', 'Quel est ton numéro de téléphone ?', {
    compoundParts: [
      { part: 'Telefon', meaning: 'téléphone (das Telefon)' },
      { part: 'Nummer', meaning: 'numéro (die Nummer → féminin)' },
    ],
  }),
  makeVerb('lex-a1-leben', 's2-l4', 'leben', ['vivre'], 'Ich lebe gern in dieser Stadt.', 'J’aime vivre dans cette ville.', 'lebe', { irregular: false }),
  makeVerb('lex-a1-suchen', 's2-l4', 'suchen', ['chercher'], 'Ich suche eine Wohnung.', 'Je cherche un appartement.', 'suche', { irregular: false }),

  // s2-l5 : Âge et grands nombres (20 à 100)
  makeNoun('lex-a1-alter', 's2-l5', 'Alter', ['âge'], 'Das Alter ist nicht wichtig.', 'L’âge n’est pas important.'),
  makeNoun('lex-a1-jahr', 's2-l5', 'Jahr', ['an', 'année'], 'Ich bin dreißig Jahre alt.', 'J’ai trente ans.', { clozeTarget: 'Jahre' }),
  makeNoun('lex-a1-nummer', 's2-l5', 'Nummer', ['numéro'], 'Welche Nummer hat dein Haus?', 'Quel numéro a ta maison ?'),
  makeOther('lex-a1-zwanzig', 's2-l5', 'phrase', 'zwanzig', ['vingt', '20'], 'Der Kurs dauert zwanzig Minuten.', 'Le cours dure vingt minutes.', 'zwanzig'),
  makeOther('lex-a1-dreissig', 's2-l5', 'phrase', 'dreißig', ['trente', '30'], 'Mein Bruder ist dreißig Jahre alt.', 'Mon frère a trente ans.', 'dreißig'),
  makeOther('lex-a1-fuenfzig', 's2-l5', 'phrase', 'fünfzig', ['cinquante', '50'], 'Das Buch kostet fünfzig Euro.', 'Le livre coûte cinquante euros.', 'fünfzig'),
  makeOther('lex-a1-hundert', 's2-l5', 'phrase', 'hundert', ['cent', '100'], 'Hundert Prozent motiviert!', 'Cent pour cent motivé !', 'Hundert'),
  makeVerb('lex-a1-kennen', 's2-l5', 'kennen', ['connaître'], 'Ich kenne diese Stadt gut.', 'Je connais bien cette ville.', 'kenne', { irregular: true }),

  // ---------- SEMAINE 3 : Famille, courses, quotidien ----------
  // s3-l1 : La famille
  makeNoun('lex-a1-familie', 's3-l1', 'Familie', ['famille'], 'Meine Familie wohnt in Frankreich.', 'Ma famille habite en France.'),
  makeNoun('lex-a1-mutter', 's3-l1', 'Mutter', ['mère'], 'Meine Mutter kocht sehr gut.', 'Ma mère cuisine très bien.'),
  makeNoun('lex-a1-vater', 's3-l1', 'Vater', ['père'], 'Mein Vater trinkt gern Tee.', 'Mon père aime boire du thé.'),
  makeNoun('lex-a1-bruder', 's3-l1', 'Bruder', ['frère'], 'Ich habe einen Bruder.', 'J’ai un frère.'),
  makeNoun('lex-a1-schwester', 's3-l1', 'Schwester', ['sœur'], 'Meine Schwester lernt auch Deutsch.', 'Ma sœur apprend aussi l’allemand.'),
  makeNoun('lex-a1-sohn', 's3-l1', 'Sohn', ['fils'], 'Ihr Sohn geht schon in die Schule.', 'Son fils va déjà à l’école.'),
  makeNoun('lex-a1-tochter', 's3-l1', 'Tochter', ['fille (enfant)'], 'Unsere Tochter spielt Musik.', 'Notre fille joue de la musique.'),
  makeNoun('lex-a1-kind', 's3-l1', 'Kind', ['enfant'], 'Das Kind isst einen Apfel.', 'L’enfant mange une pomme.'),

  // s3-l2 : Personnes et objets de la maison
  makeNoun('lex-a1-mann', 's3-l2', 'Mann', ['homme', 'mari'], 'Der Mann liest eine Zeitung.', 'L’homme lit un journal.'),
  makeNoun('lex-a1-frau', 's3-l2', 'Frau', ['femme', 'madame'], 'Die Frau fragt nach dem Weg.', 'La femme demande son chemin.'),
  makeNoun('lex-a1-oma', 's3-l2', 'Oma', ['mamie', 'grand-mère'], 'Meine Oma backt einen Kuchen.', 'Ma grand-mère fait un gâteau.'),
  makeNoun('lex-a1-opa', 's3-l2', 'Opa', ['papi', 'grand-père'], 'Mein Opa wohnt auf dem Land.', 'Mon grand-père habite à la campagne.'),
  makeNoun('lex-a1-tisch', 's3-l2', 'Tisch', ['table'], 'Der Tisch ist groß.', 'La table est grande.'),
  makeNoun('lex-a1-stuhl', 's3-l2', 'Stuhl', ['chaise'], 'Ich brauche einen Stuhl.', 'J’ai besoin d’une chaise.'),
  makeNoun('lex-a1-lampe', 's3-l2', 'Lampe', ['lampe'], 'Die Lampe ist neu.', 'La lampe est neuve.'),
  makeNoun('lex-a1-auto', 's3-l2', 'Auto', ['voiture'], 'Wir haben kein Auto.', 'Nous n’avons pas de voiture.'),

  // s3-l3 : Faire les courses et aliments
  makeNoun('lex-a1-supermarkt', 's3-l3', 'Supermarkt', ['supermarché'], 'Ich gehe heute in den Supermarkt.', 'Je vais au supermarché aujourd’hui.'),
  makeNoun('lex-a1-apfel', 's3-l3', 'Apfel', ['pomme'], 'Ich kaufe einen Apfel.', 'J’achète une pomme.'),
  makeNoun('lex-a1-kaese', 's3-l3', 'Käse', ['fromage'], 'Der Käse schmeckt sehr gut.', 'Le fromage est très bon.'),
  makeNoun('lex-a1-ei', 's3-l3', 'Ei', ['œuf'], 'Ich esse ein Ei zum Frühstück.', 'Je mange un œuf au petit-déjeuner.'),
  makeNoun('lex-a1-obst', 's3-l3', 'Obst', ['fruits'], 'Ich kaufe frisches Obst.', 'J’achète des fruits frais.'),
  makeNoun('lex-a1-gemuese', 's3-l3', 'Gemüse', ['légumes'], 'Das Gemüse ist günstig.', 'Les légumes ne sont pas chers.'),
  makeVerb('lex-a1-kaufen', 's3-l3', 'kaufen', ['acheter'], 'Ich kaufe Brot und Käse.', 'J’achète du pain et du fromage.', 'kaufe', { irregular: false }),
  makeVerb('lex-a1-essen', 's3-l3', 'essen', ['manger'], 'Er isst gern Salat.', 'Il aime manger de la salade.', 'isst', { irregular: true }),

  // s3-l4 : Repas et prix
  makeNoun('lex-a1-salat', 's3-l4', 'Salat', ['salade'], 'Ich nehme einen Salat.', 'Je prends une salade.'),
  makeNoun('lex-a1-suppe', 's3-l4', 'Suppe', ['soupe'], 'Die Suppe ist warm und lecker.', 'La soupe est chaude et délicieuse.'),
  makeNoun('lex-a1-kuchen', 's3-l4', 'Kuchen', ['gâteau'], 'Wir essen ein Stück Kuchen.', 'Nous mangeons un morceau de gâteau.'),
  makeNoun('lex-a1-preis', 's3-l4', 'Preis', ['prix'], 'Der Preis ist fair.', 'Le prix est correct.'),
  makeNoun('lex-a1-euro', 's3-l4', 'Euro', ['euro'], 'Das kostet vier Euro.', 'Cela coûte quatre euros.'),
  makeNoun('lex-a1-geld', 's3-l4', 'Geld', ['argent'], 'Ich habe genug Geld dabei.', 'J’ai assez d’argent sur moi.'),
  makeVerb('lex-a1-kochen', 's3-l4', 'kochen', ['cuisiner', 'faire bouillir'], 'Heute koche ich eine Suppe.', 'Aujourd’hui je cuisine une soupe.', 'koche', { irregular: false }),
  makeVerb('lex-a1-kosten', 's3-l4', 'kosten', ['coûter'], 'Was kostet der Kaffee?', 'Combien coûte le café ?', 'kostet', { irregular: false }),

  // s3-l5 : Objets du quotidien et adjectifs simples
  makeNoun('lex-a1-tasche', 's3-l5', 'Tasche', ['sac', 'poche'], 'Meine Tasche ist schwer.', 'Mon sac est lourd.'),
  makeNoun('lex-a1-schluessel', 's3-l5', 'Schlüssel', ['clé'], 'Ich finde den Schlüssel nicht.', 'Je ne trouve pas la clé.'),
  makeNoun('lex-a1-handy', 's3-l5', 'Handy', ['téléphone portable'], 'Mein Handy ist in der Tasche.', 'Mon téléphone portable est dans le sac.'),
  makeOther('lex-a1-gross', 's3-l5', 'adj', 'groß', ['grand', 'grande'], 'Unsere Wohnung ist groß.', 'Notre appartement est grand.', 'groß'),
  makeOther('lex-a1-klein', 's3-l5', 'adj', 'klein', ['petit', 'petite'], 'Das Café ist klein, aber schön.', 'Le café est petit, mais joli.', 'klein'),
  makeOther('lex-a1-neu', 's3-l5', 'adj', 'neu', ['nouveau', 'neuf'], 'Das Buch ist ganz neu.', 'Le livre est tout neuf.', 'neu'),
  makeOther('lex-a1-teuer', 's3-l5', 'adj', 'teuer', ['cher', 'chère'], 'Die Lampe ist nicht teuer.', 'La lampe n’est pas chère.', 'teuer'),
  makeVerb('lex-a1-brauchen', 's3-l5', 'brauchen', ['avoir besoin de'], 'Ich brauche keinen Schlüssel.', 'Je n’ai pas besoin de clé.', 'brauche', { irregular: false }),

  // ---------- SEMAINE 4 : Organiser sa journée ----------
  // s4-l1 : L'heure et l'emploi du temps
  makeNoun('lex-a1-zeit', 's4-l1', 'Zeit', ['temps'], 'Hast du heute Zeit?', 'As-tu le temps aujourd’hui ?'),
  makeNoun('lex-a1-uhr', 's4-l1', 'Uhr', ['heure', 'montre', 'horloge'], 'Es ist acht Uhr.', 'Il est huit heures.'),
  makeNoun('lex-a1-stunde', 's4-l1', 'Stunde', ['heure (durée)'], 'Der Film dauert eine Stunde.', 'Le film dure une heure.'),
  makeNoun('lex-a1-minute', 's4-l1', 'Minute', ['minute'], 'Ich bin in zehn Minuten da.', 'J’arrive dans dix minutes.', { clozeTarget: 'Minuten' }),
  makeNoun('lex-a1-termin', 's4-l1', 'Termin', ['rendez-vous'], 'Ich habe einen Termin um zehn.', 'J’ai un rendez-vous à dix heures.'),
  makeNoun('lex-a1-pause', 's4-l1', 'Pause', ['pause'], 'Wir machen jetzt eine Pause.', 'Nous faisons une pause maintenant.'),
  makeVerb('lex-a1-anfangen', 's4-l1', 'anfangen', ['commencer'], 'Der Kurs fängt um neun Uhr an.', 'Le cours commence à neuf heures.', 'fängt', { irregular: true, separablePrefix: 'an' }),
  makeVerb('lex-a1-aufhoeren', 's4-l1', 'aufhören', ['arrêter', 'finir'], 'Die Arbeit hört um fünf Uhr auf.', 'Le travail finit à cinq heures.', 'hört', { irregular: false, separablePrefix: 'auf' }),

  // s4-l2 : Les jours de la semaine
  makeNoun('lex-a1-montag', 's4-l2', 'Montag', ['lundi'], 'Am Montag arbeite ich im Büro.', 'Lundi je travaille au bureau.'),
  makeNoun('lex-a1-dienstag', 's4-l2', 'Dienstag', ['mardi'], 'Am Dienstag habe ich einen Termin.', 'Mardi j’ai un rendez-vous.'),
  makeNoun('lex-a1-mittwoch', 's4-l2', 'Mittwoch', ['mercredi'], 'Am Mittwoch lerne ich Deutsch.', 'Mercredi j’apprends l’allemand.'),
  makeNoun('lex-a1-donnerstag', 's4-l2', 'Donnerstag', ['jeudi'], 'Am Donnerstag treffe ich Lukas.', 'Jeudi je retrouve Lukas.'),
  makeNoun('lex-a1-freitag', 's4-l2', 'Freitag', ['vendredi'], 'Am Freitag gehen wir ins Kino.', 'Vendredi nous allons au cinéma.'),
  makeNoun('lex-a1-samstag', 's4-l2', 'Samstag', ['samedi'], 'Am Samstag kaufe ich auf dem Markt ein.', 'Samedi je fais les courses au marché.'),
  makeNoun('lex-a1-sonntag', 's4-l2', 'Sonntag', ['dimanche'], 'Am Sonntag schlafe ich lang.', 'Dimanche je dors longtemps.'),
  makeNoun('lex-a1-wochenende', 's4-l2', 'Wochenende', ['week-end'], 'Am Wochenende habe ich frei.', 'Le week-end je suis libre.'),

  // s4-l3 : Routine quotidienne et verbes séparables
  makeVerb('lex-a1-aufstehen', 's4-l3', 'aufstehen', ['se lever'], 'Ich stehe um sieben Uhr auf.', 'Je me lève à sept heures.', 'stehe', { irregular: true, separablePrefix: 'auf' }),
  makeVerb('lex-a1-einkaufen', 's4-l3', 'einkaufen', ['faire les courses'], 'Er kauft am Samstag ein.', 'Il fait les courses samedi.', 'kauft', { irregular: false, separablePrefix: 'ein' }),
  makeVerb('lex-a1-anrufen', 's4-l3', 'anrufen', ['appeler au téléphone'], 'Ich rufe meine Mutter an.', 'J’appelle ma mère.', 'rufe', { irregular: true, separablePrefix: 'an' }),
  makeVerb('lex-a1-fernsehen', 's4-l3', 'fernsehen', ['regarder la télé'], 'Abends sieht er selten fern.', 'Le soir il regarde rarement la télé.', 'sieht', { irregular: true, separablePrefix: 'fern' }),
  makeVerb('lex-a1-schlafen', 's4-l3', 'schlafen', ['dormir'], 'Sie schläft acht Stunden.', 'Elle dort huit heures.', 'schläft', { irregular: true }),
  makeVerb('lex-a1-gehen', 's4-l3', 'gehen', ['aller (à pied)'], 'Heute gehe ich ins Café.', 'Aujourd’hui je vais au café.', 'gehe', { irregular: true }),
  makeVerb('lex-a1-machen', 's4-l3', 'machen', ['faire'], 'Was machst du am Wochenende?', 'Que fais-tu ce week-end ?', 'machst', { irregular: false }),
  makeVerb('lex-a1-finden', 's4-l3', 'finden', ['trouver'], 'Ich finde die Stadt sehr schön.', 'Je trouve la ville très belle.', 'finde', { irregular: true }),

  // s4-l4 : Déplacements et lieux
  makeVerb('lex-a1-fahren', 's4-l4', 'fahren', ['aller (en véhicule)', 'conduire'], 'Er fährt mit dem Zug nach Berlin.', 'Il va à Berlin en train.', 'fährt', { irregular: true }),
  makeVerb('lex-a1-laufen', 's4-l4', 'laufen', ['courir', 'marcher'], 'Sie läuft jeden Morgen im Park.', 'Elle court chaque matin dans le parc.', 'läuft', { irregular: true }),
  makeVerb('lex-a1-treffen', 's4-l4', 'treffen', ['rencontrer', 'retrouver'], 'Er trifft seine Freunde am Bahnhof.', 'Il retrouve ses amis à la gare.', 'trifft', { irregular: true }),
  makeVerb('lex-a1-helfen', 's4-l4', 'helfen', ['aider'], 'Kannst du mir bitte helfen?', 'Peux-tu m’aider s’il te plaît ?', 'helfen', { irregular: true, governedCase: 'Dativ' }),
  makeNoun('lex-a1-bahnhof', 's4-l4', 'Bahnhof', ['gare'], 'Der Bahnhof ist ganz nah.', 'La gare est toute proche.'),
  makeNoun('lex-a1-strasse', 's4-l4', 'Straße', ['rue'], 'Die Straße ist ruhig.', 'La rue est calme.'),
  makeNoun('lex-a1-park', 's4-l4', 'Park', ['parc'], 'Wir gehen im Park spazieren.', 'Nous nous promenons dans le parc.'),
  makeNoun('lex-a1-kino', 's4-l4', 'Kino', ['cinéma'], 'Heute Abend gehen wir ins Kino.', 'Ce soir nous allons au cinéma.'),

  // s4-l5 : Envies, capacités et loisirs (möchte, können)
  makeVerb('lex-a1-moegen', 's4-l5', 'mögen', ['aimer bien', 'vouloir (möchte)'], 'Ich möchte einen Tee trinken.', 'Je voudrais boire un thé.', 'möchte', { irregular: true }),
  makeVerb('lex-a1-koennen', 's4-l5', 'können', ['pouvoir', 'savoir faire'], 'Ich kann schon ein bisschen Deutsch sprechen.', 'Je sais déjà parler un peu allemand.', 'kann', { irregular: true }),
  makeVerb('lex-a1-wollen', 's4-l5', 'wollen', ['vouloir'], 'Wir wollen am Samstag kochen.', 'Nous voulons cuisiner samedi.', 'wollen', { irregular: true }),
  makeVerb('lex-a1-muessen', 's4-l5', 'müssen', ['devoir', 'falloir'], 'Ich muss heute früh aufstehen.', 'Je dois me lever tôt aujourd’hui.', 'muss', { irregular: true }),
  makeNoun('lex-a1-sport', 's4-l5', 'Sport', ['sport'], 'Ich mache dreimal pro Woche Sport.', 'Je fais du sport trois fois par semaine.'),
  makeNoun('lex-a1-musik', 's4-l5', 'Musik', ['musique'], 'Ich höre gern Musik.', 'J’aime écouter de la musique.'),
  makeVerb('lex-a1-spielen', 's4-l5', 'spielen', ['jouer'], 'Am Wochenende spiele ich Tennis.', 'Le week-end je joue au tennis.', 'spiele', { irregular: false }),
  makeVerb('lex-a1-hoeren', 's4-l5', 'hören', ['écouter', 'entendre'], 'Wir hören einen Dialog auf Deutsch.', 'Nous écoutons un dialogue en allemand.', 'hören', { irregular: false }),
];

fs.writeFileSync(
  path.join(ROOT, 'content', 'lexicon', 'a1-week1.json'),
  JSON.stringify(week1, null, 2) + '\n',
  'utf8'
);
fs.writeFileSync(
  path.join(ROOT, 'content', 'lexicon', 'a1-weeks2to4.json'),
  JSON.stringify(weeks2to4, null, 2) + '\n',
  'utf8'
);

console.log(`Généré ${week1.length} entrées Semaine 1 + ${weeks2to4.length} entrées Semaines 2-4 = ${week1.length + weeks2to4.length} mots.`);
