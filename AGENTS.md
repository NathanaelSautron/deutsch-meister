# AGENTS.md — Règles de développement et d'évolution (DeutschMeister)

Ce fichier définit les règles pédagogiques, éditoriales et techniques que tout agent doit respecter lors des évolutions de la plateforme.

## 1. Principe directeur & objectifs
- **Utilisateur :** francophone grand débutant, seul devant son écran, souvent sur téléphone. Il ne connaît ni les cas, ni le vocabulaire grammatical allemand.
- **Principe directeur :** l'utilisateur ouvre le site, appuie sur un seul bouton, et la plateforme décide de la suite.
- **Objectifs :**
  1. Parler couramment allemand (oral dès la 1re semaine et à chaque séance).
  2. Réussir les examens du Goethe-Institut (objectif ≥ 90/100 ; reste discret/replié dans Progrès tant que A1 n'est pas terminé).
- **Zéro jargon technique dans l'interface :** ne jamais afficher *FSRS*, *IndexedDB*, *noms.csv*, *verbes.csv*, *mind map*, *carte de chaleur*, *Phase 3*, ni aucun alphabet phonétique ou terme comme *ich-Laut*, *guttural*, *o fermé*. Utiliser des termes simples (« révisions », « sauvegardé sur cet appareil », « tes points à travailler »).

## 2. Git, déploiement et confidentialité
- **Branche de travail :** travailler sur `refonte-parcours` (ou une branche dédiée). **Ne jamais pousser sur `main` sans accord explicite**, car chaque push sur `main` publie sur GitHub Pages.
- Conserver `.github/workflows/deploy.yml`. Le site est servi sous `/deutsch-meister/` : toujours utiliser `import.meta.env.BASE_URL` ou des chemins relatifs, jamais de chemin absolu en dur.
- Le dépôt est **public** : `sources/` et les extractions brutes restent dans `.gitignore` et ne sont jamais publiés. Seul `public/audio/` est autorisé pour des enregistrements libres de droits avec crédits et licence documentés.

## 3. Sources et fiabilité
- `sources/donnees/noms.csv` fait foi pour le genre, le pluriel et les cas des noms. `sources/donnees/verbes.csv` fait foi pour les formes verbales et l'auxiliaire. Ne jamais charger `noms.csv` en entier dans l'app : extraire uniquement les mots utilisés et lancer `npm run verify:lexicon`.
- Tout contenu porte sa source (affichée discrètement derrière une petite icône d'information), ou la mention « Généré par IA, à vérifier ».
- Ne jamais deviner un format d'examen Goethe : toujours le tirer des documents officiels dans `sources/examens/`.
- Chaque entrée du lexique comporte un `clozeTarget` exact présent dans `exampleDe` (jamais d'infinitif introuvable dans une phrase à trous).

## 4. Progression, persistance et qualité
- **Ne jamais perdre la progression utilisateur :** toute évolution d'IndexedDB passe par une nouvelle version Dexie avec migration testée. Mettre à jour le profil uniquement par patch partiel (`patchProfile`), jamais par réécriture complète d'une copie locale périmée.
- **Dates locales uniquement :** utiliser `toLocalDateIso()` (heure locale), jamais `toISOString().slice(0, 10)` (UTC).
- **Maîtrise honnête :** regrouper les réponses par notion et par jour local (≥ 5 réponses pour compter comme une séance valide). « Maîtrisé » exige ≥ 85 % lors des deux dernières séances valides, espacées d'au moins 7 jours, et peut se perdre.
- **Carnet d'erreurs actif :** une erreur n'est résolue qu'après 2 réussites à des jours locaux différents.
- **Correcteur à 3 niveaux (`exact`, `almost`, `wrong`) :** ignorer la ponctuation, distinguer article manquant (`almost`) vs erreur de genre (`wrong`), distinguer majuscule de début de phrase vs majuscule sur un nom vs majuscules en trop, comparer des mots entiers en DE → FR.
- **Accessibilité & mobile :** zones tactiles ≥ 44 px, texte ≥ 16 px dans les exercices, contraste AA, aucun débordement horizontal à 360 px, navigation clavier, `prefers-reduced-motion` respecté.

---

## Commandes d'évolution

### 1. « Intègre le nouveau fichier »
1. Inspecter les nouveaux fichiers déposés dans `sources/` (type, niveau, qualité, licence ; proposer OCR si scanné ; ne contourner aucune protection).
2. Intégrer sans doublon dans `content/` en vérifiant 100 % des noms et verbes avec `npm run verify:lexicon`.
3. Lancer `npm run verify:lexicon && npm test && npm run build -- --base=/deutsch-meister/`.

### 2. « Prépare le niveau suivant »
1. Présenter d'abord la liste détaillée des leçons pour validation avant d'écrire le contenu.
2. Vérifier 100 % du lexique avec `npm run verify:lexicon` et valider tous les schémas Zod + tests.

### 3. « Analyse mes erreurs »
1. Lire le fichier JSON d'export utilisateur, regrouper les erreurs par catégorie et générer un lot ciblé d'exercices vérifiés.

### 4. « Prépare mon examen »
1. Vérifier la présence des PDF officiels dans `sources/examens/` (ne jamais deviner un format) et générer le plan de 8 semaines.
