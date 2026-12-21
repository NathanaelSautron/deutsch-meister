#!/usr/bin/env node
/**
 * Script local de vérification et d'extraction lexicale.
 * Lit sources/donnees/noms.csv et sources/donnees/verbes.csv (jamais embarqués
 * en entier dans l'application) pour vérifier 100 % des noms et verbes utilisés
 * dans content/lexicon/.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NOMS_CSV = path.join(ROOT, 'sources', 'donnees', 'noms.csv');
const VERBES_CSV = path.join(ROOT, 'sources', 'donnees', 'verbes.csv');
const LEXICON_DIR = path.join(ROOT, 'content', 'lexicon');

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function loadNomsIndex() {
  const raw = fs.readFileSync(NOMS_CSV, 'utf8');
  const lines = raw.split(/\r?\n/);
  const map = new Map();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    const [
      nom,
      article,
      acc_sg,
      dat_sg,
      gen_sg,
      nom_pl,
      acc_pl,
      dat_pl,
      gen_pl,
      nature,
      nom_sg,
    ] = cols;
    if (!nom) continue;
    const baseSg = nom_sg || nom;
    const basePl = nom_pl || '';
    const entry = {
      nom,
      article,
      nom_sg: baseSg,
      acc_sg: acc_sg || baseSg,
      dat_sg: dat_sg || baseSg,
      gen_sg: gen_sg || baseSg,
      nom_pl: basePl,
      acc_pl: acc_pl || basePl,
      dat_pl: dat_pl || basePl,
      gen_pl: gen_pl || basePl,
      nature: nature || '',
    };
    if (!map.has(nom)) {
      map.set(nom, []);
    }
    map.get(nom).push(entry);
  }
  return map;
}

function loadVerbesIndex() {
  const raw = fs.readFileSync(VERBES_CSV, 'utf8');
  const lines = raw.split(/\r?\n/);
  const map = new Map();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    const [
      infinitive,
      ich,
      du,
      erSieEs,
      praeteritum,
      partizipII,
      konjunktivII,
      imperativSg,
      imperativPl,
      hilfsverb,
    ] = cols;
    if (!infinitive) continue;
    if (!map.has(infinitive)) {
      map.set(infinitive, {
        infinitive,
        ich,
        du,
        erSieEs,
        praeteritum,
        partizipII,
        konjunktivII,
        imperativSg,
        imperativPl,
        hilfsverb,
      });
    }
  }
  return map;
}

const args = process.argv.slice(2);

if (args[0] === '--lookup') {
  const noms = loadNomsIndex();
  const verbes = loadVerbesIndex();
  const nounsToFind = (args[1] || '').split(',').filter(Boolean);
  const verbsToFind = (args[2] || '').split(',').filter(Boolean);
  const out = { nouns: {}, verbs: {} };
  for (const n of nounsToFind) {
    out.nouns[n] = noms.get(n) || null;
  }
  for (const v of verbsToFind) {
    out.verbs[v] = verbes.get(v) || null;
  }
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
}

// Default mode: verify all JSON files in content/lexicon/
if (!fs.existsSync(LEXICON_DIR)) {
  console.error('Aucun dossier content/lexicon/ trouvé.');
  process.exit(1);
}

const nomsIndex = loadNomsIndex();
const verbesIndex = loadVerbesIndex();

/**
 * Homonymes présents sur plusieurs lignes dans noms.csv :
 * chacun DOIT être arbitré explicitement (genre + pluriel du sens enseigné),
 * sinon le script échoue pour empêcher qu'une génération automatique prenne
 * la mauvaise ligne (ex. der Alter au lieu de das Alter).
 */
const REVIEWED_HOMONYMS = {
  Tag: { gender: 'der', plural: 'Tage', note: 'le jour (et non das Tag informatique)' },
  Morgen: { gender: 'der', plural: 'Morgen', note: 'le matin (et non das Morgen)' },
  Kaffee: { gender: 'der', plural: 'Kaffees', note: 'le café (der Kaffee, usage standard)' },
  Tee: { gender: 'der', plural: 'Tees', note: 'le thé (der Tee, usage standard)' },
  Wort: { gender: 'das', plural: 'Wörter', note: 'mots isolés (Wörter, et non Worte = paroles)' },
  Alter: { gender: 'das', plural: '—', note: 'l’âge (das Alter, indénombrable au sens courant)' },
  Mutter: { gender: 'die', plural: 'Mütter', note: 'la mère (et non Muttern = écrous)' },
  Euro: { gender: 'der', plural: 'Euros', note: 'la monnaie (der Euro)' },
  Wetter: { gender: 'das', plural: 'Wetter', note: 'la météo (das Wetter, et non der Wetter minier)' },
  Rolle: { gender: 'die', plural: 'Rollen', note: 'le rôle (die Rolle)' },
  Mensch: { gender: 'der', plural: 'Menschen', note: 'l’être humain (der Mensch)' },
  Kunde: { gender: 'der', plural: 'Kunden', note: 'le client (der Kunde, et non die Kunde = nouvelle)' },
};

/**
 * Noms indénombrables ou à pluriel supplétif usuel dont noms.csv contient
 * soit « ? », soit un pluriel rare/technique (Deutschländer, Milche, Verkehre…).
 * Le genre reste vérifié strictement dans noms.csv.
 */
const CURATED_PLURALS = {
  Milch: '—',
  Deutschland: '—',
  Schweiz: '—',
  Alter: '—',
  Obst: '—',
  Sport: 'Sportarten',
  Musik: '—',
  Kleidung: '—',
  Gesundheit: '—',
  Verkehr: '—',
  Vertrauen: '—',
  Rat: 'Ratschläge',
  Geduld: '—',
  Umwelt: '—',
  Alltag: '—',
  Rücksicht: '—',
  Wandel: '—',
  Berücksichtigung: '—',
  Tragweite: '—',
};

let checkedNouns = 0;
let checkedVerbs = 0;
let checkedHomonyms = 0;
let errors = 0;

for (const file of fs.readdirSync(LEXICON_DIR).sort()) {
  if (!file.endsWith('.json')) continue;
  const fullPath = path.join(LEXICON_DIR, file);
  const items = JSON.parse(fs.readFileSync(fullPath, 'utf8'));

  for (const item of items) {
    if (item.clozeTarget && item.exampleDe && !item.exampleDe.includes(item.clozeTarget)) {
      console.error(
        `[ERREUR CLOZE] "${item.id}": clozeTarget "${item.clozeTarget}" absent de exampleDe "${item.exampleDe}" (${file})`
      );
      errors++;
    }

    if (item.pos === 'noun') {
      checkedNouns++;
      const matches = nomsIndex.get(item.lemma);
      if (!matches || matches.length === 0) {
        console.error(`[ERREUR NOM] "${item.lemma}" introuvable dans noms.csv (${file})`);
        errors++;
        continue;
      }

      if (item.noun.plural === '?') {
        console.error(`[ERREUR PLURIEL] "${item.lemma}": pluriel "?" interdit (${file})`);
        errors++;
      }

      // Contrôle strict des homonymes dans noms.csv
      if (matches.length > 1) {
        checkedHomonyms++;
        const disamb = REVIEWED_HOMONYMS[item.lemma];
        if (!disamb) {
          console.error(
            `[ERREUR HOMONYME NON ARBITRÉ] "${item.lemma}" a ${matches.length} lignes dans noms.csv (${matches
              .map((m) => `${m.article} / pl:${m.nom_pl}`)
              .join(' ; ')}) — arbitrer dans REVIEWED_HOMONYMS (${file})`
          );
          errors++;
          continue;
        }
        if (item.noun.gender !== disamb.gender) {
          console.error(
            `[ERREUR HOMONYME GENRE] "${item.lemma}": attendu "${disamb.gender}" (${disamb.note}), trouvé "${item.noun.gender}"`
          );
          errors++;
        }
      }

      const match = matches.find((m) =>
        m.article.split('|').map((s) => s.trim()).includes(item.noun.gender)
      );
      if (!match) {
        console.error(
          `[ERREUR GENRE] "${item.lemma}": attendu ${matches.map((m) => m.article).join(' / ')}, trouvé "${item.noun.gender}"`
        );
        errors++;
        continue;
      }

      if (Object.prototype.hasOwnProperty.call(CURATED_PLURALS, item.lemma)) {
        const expectedCurated = CURATED_PLURALS[item.lemma];
        if (item.noun.plural !== expectedCurated) {
          console.error(
            `[ERREUR PLURIEL USUEL] "${item.lemma}": attendu "${expectedCurated}", trouvé "${item.noun.plural}"`
          );
          errors++;
        }
      } else {
        const expectedPlurals = match.nom_pl
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean);
        if (expectedPlurals.includes('?') || expectedPlurals.length === 0) {
          console.error(
            `[ERREUR PLURIEL INDÉTERMINÉ] "${item.lemma}" a "${match.nom_pl}" dans noms.csv — vérifier et inscrire dans CURATED_PLURALS`
          );
          errors++;
        } else if (!expectedPlurals.includes(item.noun.plural)) {
          console.error(
            `[ERREUR PLURIEL] "${item.lemma}": attendu "${match.nom_pl}", trouvé "${item.noun.plural}"`
          );
          errors++;
        }
      }
    } else if (item.pos === 'verb') {
      checkedVerbs++;
      const match = verbesIndex.get(item.lemma);
      if (!match) {
        console.error(`[ERREUR VERBE] "${item.lemma}" introuvable dans verbes.csv (${file})`);
        errors++;
        continue;
      }
      const checks = [
        ['praesensIch', match.ich],
        ['praesensDu', match.du],
        ['praesensEr', match.erSieEs],
        ['praeteritumIch', match.praeteritum],
        ['partizipII', match.partizipII],
        ['auxiliary', match.hilfsverb],
      ];
      for (const [field, expected] of checks) {
        if (item.verb[field] !== expected) {
          console.error(
            `[ERREUR VERBE] "${item.lemma}".${field}: attendu "${expected}", trouvé "${item.verb[field]}"`
          );
          errors++;
        }
      }
    }
  }
}

console.log(
  `Vérification terminée : ${checkedNouns} noms (dont ${checkedHomonyms} homonymes arbitrés) et ${checkedVerbs} verbes contrôlés contre sources/donnees/. Erreurs : ${errors}.`
);
process.exit(errors > 0 ? 1 : 0);

