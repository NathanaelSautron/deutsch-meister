# DeutschMeister — Compagnon d'allemand A1 → C2

Plateforme web interactive (PWA hors ligne, stockage local IndexedDB, sans compte ni serveur) conçue pour :
1. **Parler couramment allemand** (oral dès la 1re semaine, réponses éclair 5 s, méthode 3-2-1 min, shadowing, enregistrements vocaux datés).
2. **Viser « sehr gut » (≥ 90/100)** aux examens du Goethe-Institut (Lesen, Hören, Schreiben, Sprechen).

## Lancer l'application sur ton ordinateur (pas à pas)

Assure-toi d'avoir [Node.js](https://nodejs.org/) (version 20 ou 22) installé, puis ouvre un terminal dans ce dossier :

1. **Installer les dépendances** (une seule fois) :
   ```bash
   npm install
   ```
2. **Lancer l'application** :
   ```bash
   npm run dev
   ```
   Ouvre ensuite l'adresse affichée dans le terminal (en général `http://localhost:5173`).

## Autres commandes utiles

- `npm test` : lance les tests automatiques (correcteur allemand, déclinaisons, FSRS, maîtrise honnête).
- `npm run verify:lexicon` : contrôle que 100 % des noms et verbes du dossier `content/lexicon/` correspondent exactement à tes fichiers locaux `sources/donnees/noms.csv` et `verbes.csv`.
- `npm run build` : compile la version finale installable hors ligne (PWA).

## Confidentialité des sources

Le dossier `sources/` (tes CSV, PDF officiels du Goethe-Institut, livres et audios) est ignoré par `.gitignore` et n'est **jamais** envoyé sur GitHub. Si tu veux exécuter `npm run verify:lexicon` sur ton ordinateur, décompresse simplement ton archive `sources.zip` dans un dossier `sources/` à la racine de ce projet.
