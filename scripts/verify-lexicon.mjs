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

let checkedNouns = 0;
let checkedVerbs = 0;
let errors = 0;

for (const file of fs.readdirSync(LEXICON_DIR)) {
  if (!file.endsWith('.json')) continue;
  const fullPath = path.join(LEXICON_DIR, file);
  const items = JSON.parse(fs.readFileSync(fullPath, 'utf8'));

  for (const item of items) {
    if (item.pos === 'noun') {
      checkedNouns++;
      const matches = nomsIndex.get(item.lemma);
      if (!matches || matches.length === 0) {
        console.error(`[ERREUR NOM] "${item.lemma}" introuvable dans noms.csv (${file})`);
        errors++;
        continue;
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
      const expectedPlurals = match.nom_pl.split('|').map((s) => s.trim());
      if (item.noun.plural !== '?' && !expectedPlurals.includes(item.noun.plural)) {
        console.error(
          `[ERREUR PLURIEL] "${item.lemma}": attendu "${match.nom_pl}", trouvé "${item.noun.plural}"`
        );
        errors++;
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
  `Vérification terminée : ${checkedNouns} noms et ${checkedVerbs} verbes contrôlés contre sources/donnees/. Erreurs : ${errors}.`
);
process.exit(errors > 0 ? 1 : 0);
