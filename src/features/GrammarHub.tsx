import React, { useCallback, useEffect, useState } from 'react';
import { Volume2, ChevronDown, ChevronUp, Play, ArrowRight } from 'lucide-react';
import type { CapitalizationMode, UmlautMode } from '../domain/answerChecker';
import type { Level } from '../domain/schemas';
import { computeMasteryStatus, type ConceptMasteryRecord } from '../domain/mastery';
import { db } from '../storage/db';
import { speakGerman } from '../audio/speech';
import { DrillRunner } from '../components/DrillRunner';
import { ClickableGermanText } from '../components/ClickableGermanText';
import { SourceBadge } from '../components/SourceBadge';
import { ADVANCED_B2_CARDS, ADVANCED_C1_CARDS } from '../content/advanced-grammar';
import { grammarDrills as drills, type GrammarCardData } from '../content/grammar-card';
import { MASTERY_LABEL } from './DeclensionHub';
import { FalseFriendsHub } from './FalseFriendsHub';
import { ProductionHub } from './ProductionHub';
import { WordFormsHub } from './WordFormsHub';

/**
 * Grammaire (hors déclinaisons) : conjugaison, ordre des mots, temps, modes, connecteurs.
 * Les articles, cas et terminaisons sont dans le module « Déclinaisons ».
 */
export const GRAMMAR_CARDS: GrammarCardData[] = [
  // ==================== A1 ====================
  {
    id: 'card-present',
    level: 'A1',
    conceptId: 'gram-a1-present',
    questionTitle: '« Comment conjuguer un verbe au présent ? »',
    technicalHint: 'le présent (Präsens)',
    objective: 'Conjuguer un verbe régulier, un verbe qui change de voyelle, sein et haben.',
    exampleDe: 'Ich wohne in Lyon. Er spricht Deutsch. Wir sind müde.',
    exampleFr: 'J’habite à Lyon. Il parle allemand. Nous sommes fatigués.',
    simpleRule:
      'Radical + terminaison : ich -e, du -st, er/sie/es -t, wir -en, ihr -t, sie/Sie -en. Certains verbes changent de voyelle avec du et er (e → i, e → ie, a → ä). sein et haben sont irréguliers.',
    miniTableHeaders: ['', 'wohnen', 'sprechen (e → i)', 'fahren (a → ä)', 'sein'],
    miniTableRows: [
      ['ich', 'wohne', 'spreche', 'fahre', 'bin'],
      ['du', 'wohnst', 'sprichst', 'fährst', 'bist'],
      ['er / sie / es', 'wohnt', 'spricht', 'fährt', 'ist'],
      ['wir', 'wohnen', 'sprechen', 'fahren', 'sind'],
      ['ihr', 'wohnt', 'sprecht', 'fahrt', 'seid'],
      ['sie / Sie', 'wohnen', 'sprechen', 'fahren', 'sind'],
    ],
    frenchTrap: 'Avec « du », on ajoute -st (du wohnst), mais seulement -t après s, ß ou z (du heißt). Si le radical finit par -t ou -d, on ajoute un e : du arbeitest, er arbeitet.',
    drills: drills('gram-a1-present', [
      { id: 'gp-1', s: 'Wo ___ du?', cue: 'wohnen', fr: 'Où habites-tu ?', a: ['wohnst'], e: 'du → radical + -st : du wohnst.', cat: 'verbe', pos: 'verb' },
      { id: 'gp-2', s: 'Er ___ gut Deutsch.', cue: 'sprechen', fr: 'Il parle bien allemand.', o: ['sprecht', 'spricht', 'sprechen'], a: ['spricht'], e: '« sprechen » change e → i avec du et er : er spricht.', cat: 'verbe', pos: 'verb' },
      { id: 'gp-3', s: 'Ihr ___ heute nach Berlin.', cue: 'fahren', fr: 'Vous allez à Berlin aujourd’hui.', o: ['fährt', 'fahrt', 'fahren'], a: ['fahrt'], e: 'Le changement a → ä ne touche que du et er/sie/es ; ihr fahrt.', cat: 'verbe', pos: 'verb' },
      { id: 'gp-4', s: 'Sie ___ in einer Bank.', cue: 'arbeiten · elle', fr: 'Elle travaille dans une banque.', a: ['arbeitet'], e: 'Radical en -t → on ajoute un e : sie arbeitet.', cat: 'verbe', pos: 'verb' },
      { id: 'gp-5', s: 'Wir ___ müde.', cue: 'sein', fr: 'Nous sommes fatigués.', o: ['sind', 'seid', 'sein'], a: ['sind'], e: 'sein : wir sind (ihr seid).', cat: 'verbe', pos: 'verb' },
      { id: 'gp-6', s: 'Du ___ einen Hund.', cue: 'haben', fr: 'Tu as un chien.', o: ['hast', 'habst', 'hat'], a: ['hast'], e: 'haben est irrégulier : du hast, er hat.', cat: 'verbe', pos: 'verb' },
    ]),
  },
  {
    id: 'card-negation',
    level: 'A1',
    conceptId: 'gram-a1-negation',
    questionTitle: '« nicht ou kein ? »',
    technicalHint: 'la négation',
    objective: 'Choisir entre nicht et kein pour dire « ne… pas ».',
    exampleDe: 'Ich habe keine Zeit. Das ist nicht teuer.',
    exampleFr: 'Je n’ai pas le temps. Ce n’est pas cher.',
    simpleRule:
      '« kein » nie un nom précédé de ein ou sans article (ein Auto → kein Auto ; Zeit → keine Zeit). « nicht » nie tout le reste : verbe, adjectif, adverbe, nom avec article défini ou possessif.',
    miniTableHeaders: ['Phrase positive', 'Négation'],
    miniTableRows: [
      ['Ich habe ein Auto.', 'Ich habe kein Auto.'],
      ['Ich habe Zeit.', 'Ich habe keine Zeit.'],
      ['Das ist teuer.', 'Das ist nicht teuer.'],
      ['Ich kenne den Mann.', 'Ich kenne den Mann nicht.'],
    ],
    frenchTrap: '« pas de » se dit presque toujours « kein » : Ich trinke keinen Kaffee (jamais *nicht Kaffee*).',
    drills: drills('gram-a1-negation', [
      { id: 'gn-1', s: 'Ich habe ___ Zeit.', fr: 'Je n’ai pas le temps.', o: ['nicht', 'kein', 'keine'], a: ['keine'], e: 'Nom sans article → kein ; die Zeit est féminin → keine.', cat: 'cas' },
      { id: 'gn-2', s: 'Das Essen ist ___ teuer.', fr: 'Le repas n’est pas cher.', o: ['nicht', 'kein', 'keine'], a: ['nicht'], e: 'On nie un adjectif → nicht.', cat: 'vocabulaire' },
      { id: 'gn-3', s: 'Ich verstehe das ___.', fr: 'Je ne comprends pas ça.', o: ['nicht', 'kein'], a: ['nicht'], e: 'On nie le verbe → nicht, en fin de phrase.', cat: 'ordre_mots' },
      { id: 'gn-4', s: 'Das ist ___ Problem.', fr: 'Ce n’est pas un problème.', a: ['kein'], e: 'ein Problem → kein Problem (neutre).', cat: 'cas' },
      { id: 'gn-5', s: 'Ich kenne den Mann ___.', fr: 'Je ne connais pas cet homme.', o: ['nicht', 'kein', 'keinen'], a: ['nicht'], e: 'Nom avec article défini → nicht.', cat: 'vocabulaire' },
      { id: 'gn-6', s: 'Er trinkt ___ Kaffee.', fr: 'Il ne boit pas de café.', o: ['nicht', 'keinen', 'kein'], a: ['keinen'], e: 'Nom sans article → kein ; der Kaffee, accusatif → keinen.', cat: 'cas' },
    ]),
  },
  {
    id: 'card-verbe',
    level: 'A1',
    conceptId: 'gram-a1-v2',
    questionTitle: '« Où je mets le verbe ? »',
    technicalHint: 'verbe en 2e position (V2)',
    objective: 'Placer le verbe conjugué en 2e position et l’infinitif ou le préfixe à la fin.',
    exampleDe: 'Heute gehe ich ins Café.',
    exampleFr: 'Aujourd’hui, je vais au café.',
    simpleRule:
      'Dans une phrase simple, le verbe conjugué reste en 2e position ; l’infinitif ou le préfixe séparable part tout à la fin.',
    miniTableHeaders: ['Type', 'Pos. 1', 'Pos. 2 (verbe)', 'Suite / fin'],
    miniTableRows: [
      ['Phrase normale', 'Heute', 'gehe', 'ich ins Café.'],
      ['Avec modal', 'Ich', 'möchte', 'einen Tee trinken.'],
      ['Verbe séparable', 'Ich', 'stehe', 'um sieben Uhr auf.'],
    ],
    frenchTrap: 'Ne dis jamais « *Heute ich gehe…* » : le verbe reste en 2e position (« Heute gehe ich… »).',
    drills: drills('gram-a1-v2', [
      { id: 'dv-1', i: 'Choisis la phrase correcte pour « Aujourd’hui, je vais au café. » :', o: ['Heute ich gehe ins Café.', 'Heute gehe ich ins Café.', 'Gehe heute ich ins Café.'], a: ['Heute gehe ich ins Café.'], e: 'Le verbe conjugué reste en 2e position, même si la phrase commence par « Heute ».', cat: 'ordre_mots' },
      { id: 'dv-2', s: 'Ich stehe um sieben Uhr ___.', cue: 'aufstehen', fr: 'Je me lève à sept heures.', a: ['auf'], e: 'Le préfixe séparable part à la fin de la phrase.', cat: 'verbe' },
      { id: 'dv-3', i: 'Transforme en question (réponse oui / non) :', s: 'Du kommst aus Frankreich.', fr: 'Tu viens de France.', a: ['Kommst du aus Frankreich'], e: 'Question oui / non : le verbe passe en 1re position.', cat: 'ordre_mots' },
      { id: 'dv-4', i: 'Choisis la phrase correcte pour « Je voudrais boire un thé. » :', o: ['Ich möchte trinken einen Tee.', 'Ich möchte einen Tee trinken.'], a: ['Ich möchte einen Tee trinken.'], e: 'Avec möchte / können / müssen, l’infinitif ferme la phrase.', cat: 'ordre_mots' },
      { id: 'dv-5', i: 'Réécris la phrase en commençant par « Morgen » :', s: 'Ich arbeite morgen zu Hause.', fr: 'Je travaille à la maison demain.', a: ['Morgen arbeite ich zu Hause'], e: 'Inversion sujet-verbe pour garder le verbe en 2e position.', cat: 'ordre_mots' },
    ]),
  },

  // ==================== A2 ====================
  {
    id: 'card-a2-perfekt',
    level: 'A2',
    conceptId: 'gram-a2-perfekt',
    questionTitle: '« Comment raconter au passé ? »',
    technicalHint: 'le passé composé (Perfekt)',
    objective: 'Choisir haben ou sein et former le participe passé.',
    exampleDe: 'Gestern habe ich Pizza gemacht und bin ins Kino gegangen.',
    exampleFr: 'Hier, j’ai fait une pizza et je suis allé au cinéma.',
    simpleRule:
      'haben ou sein conjugué en 2e position + participe passé à la fin. sein pour un déplacement ou un changement d’état (gehen, fahren, fliegen, laufen, aufstehen, werden) et pour sein / bleiben ; haben pour tout le reste. Participe : ge-…-t (gemacht), ge-…-en pour les verbes forts (gesehen), pas de ge- pour -ieren et les préfixes inséparables (studiert, besucht).',
    miniTableHeaders: ['Type', 'Infinitif', 'Perfekt'],
    miniTableRows: [
      ['Faible', 'machen', 'hat gemacht'],
      ['Fort', 'sehen', 'hat gesehen'],
      ['Déplacement', 'fliegen', 'ist geflogen'],
      ['Séparable', 'ankommen', 'ist angekommen'],
      ['-ieren / inséparable', 'studieren, besuchen', 'hat studiert, hat besucht'],
    ],
    frenchTrap: 'L’auxiliaire ne suit pas le français : « j’ai couru » → ich bin gelaufen ; « nous avons pris l’avion » → wir sind geflogen.',
    drills: drills('gram-a2-perfekt', [
      { id: 'gpf-1', s: 'Sie ___ sehr schnell gelaufen.', fr: 'Elle a couru très vite.', o: ['hat', 'ist'], a: ['ist'], e: '« laufen » est un déplacement → auxiliaire sein, même si le français dit « a couru ».', cat: 'verbe', pos: 'verb' },
      { id: 'gpf-2', s: 'Wir ___ nach Wien geflogen.', fr: 'Nous avons pris l’avion pour Vienne.', o: ['haben', 'sind'], a: ['sind'], e: 'Déplacement → auxiliaire sein.', cat: 'verbe', pos: 'verb' },
      { id: 'gpf-3', s: 'Ich habe gestern Pizza ___.', cue: 'machen', fr: 'Hier, j’ai fait une pizza.', a: ['gemacht'], e: 'Verbe faible : ge- + radical + -t → gemacht.', cat: 'verbe', pos: 'verb' },
      { id: 'gpf-4', s: 'Hast du den Film ___?', cue: 'sehen', fr: 'Tu as vu le film ?', a: ['gesehen'], e: 'Verbe fort : ge- + radical + -en → gesehen.', cat: 'verbe', pos: 'verb' },
      { id: 'gpf-5', s: 'Er hat in Berlin ___.', cue: 'studieren', fr: 'Il a fait ses études à Berlin.', o: ['gestudiert', 'studiert', 'studieren'], a: ['studiert'], e: 'Verbes en -ieren : pas de ge- → studiert.', cat: 'verbe', pos: 'verb' },
      { id: 'gpf-6', s: 'Ich habe meine Oma ___.', cue: 'besuchen', fr: 'J’ai rendu visite à ma grand-mère.', o: ['gebesucht', 'besucht', 'besuchen'], a: ['besucht'], e: 'Préfixe inséparable (be-, ver-, er-…) : pas de ge- → besucht.', cat: 'verbe', pos: 'verb' },
      { id: 'gpf-7', s: 'Der Zug ist pünktlich ___.', cue: 'ankommen', fr: 'Le train est arrivé à l’heure.', o: ['angekommen', 'geankommen', 'ankommt'], a: ['angekommen'], e: 'Verbe séparable : ge- s’insère après le préfixe → angekommen.', cat: 'verbe', pos: 'verb' },
    ]),
  },
  {
    id: 'card-a2-sub',
    level: 'A2',
    conceptId: 'gram-a2-subordonnees',
    questionTitle: '« Pourquoi le verbe part à la fin après weil / dass / wenn ? »',
    technicalHint: 'les subordonnées (Nebensätze)',
    objective: 'Envoyer le verbe conjugué à la fin après weil, dass, wenn, ob.',
    exampleDe: 'Ich bleibe zu Hause, weil ich krank bin.',
    exampleFr: 'Je reste à la maison parce que je suis malade.',
    simpleRule:
      'Après weil, dass, wenn, ob, obwohl, le verbe conjugué ferme la proposition ; si la subordonnée commence la phrase, on obtient « verbe, verbe ».',
    miniTableHeaders: ['Connecteur', 'Sens', 'Exemple'],
    miniTableRows: [
      ['weil', 'parce que', '…, weil ich Zeit habe.'],
      ['dass', 'que', 'Ich glaube, dass er kommt.'],
      ['wenn', 'quand / si (condition)', 'Wenn ich Zeit habe, gehe ich laufen.'],
      ['ob', 'si (question indirecte)', 'Ich weiß nicht, ob er kommt.'],
    ],
    frenchTrap: '« denn » ne change pas l’ordre des mots, « weil » envoie toujours le verbe à la fin. Et « si » se dit ob dans une question indirecte, jamais wenn.',
    drills: drills('gram-a2-subordonnees', [
      { id: 'ds2-1', i: 'Choisis l’ordre correct pour « …, parce que je suis fatigué. » :', o: ['…, weil ich bin müde.', '…, weil ich müde bin.'], a: ['…, weil ich müde bin.'], e: 'Après « weil », le verbe conjugué ferme la subordonnée.', cat: 'ordre_mots' },
      { id: 'ds2-2', s: 'Wenn ich Zeit habe, ___ ich ins Kino.', fr: 'Quand j’ai le temps, je vais au cinéma.', o: ['gehe', 'ich gehe'], a: ['gehe'], e: 'La subordonnée occupe la position 1 : le verbe principal vient juste après la virgule (« verbe, verbe »).', cat: 'ordre_mots' },
      { id: 'ds2-3', s: 'Ich hoffe, ___ das Wetter besser wird.', fr: 'J’espère que le temps va s’améliorer.', a: ['dass'], e: '« dass » (que) introduit une subordonnée ; ne pas confondre avec l’article « das ».', cat: 'vocabulaire' },
      { id: 'ds2-4', s: 'Ich weiß nicht, ___ er heute kommt.', fr: 'Je ne sais pas s’il vient aujourd’hui.', o: ['dass', 'ob', 'wenn'], a: ['ob'], e: '« si » d’une question indirecte = ob (wenn = si d’une condition).', cat: 'vocabulaire' },
      { id: 'ds2-5', s: 'Ich bleibe zu Hause, weil ich krank ___.', cue: 'sein', fr: 'Je reste à la maison parce que je suis malade.', a: ['bin'], e: 'Après weil, le verbe conjugué part à la fin : …, weil ich krank bin.', cat: 'ordre_mots', pos: 'verb' },
      { id: 'ds2-6', s: 'Heute spreche ich ___ als gestern.', cue: 'gut', fr: 'Aujourd’hui, je parle mieux qu’hier.', o: ['guter', 'besser', 'mehr gut'], a: ['besser'], e: 'Comparatif irrégulier : gut → besser (jamais *mehr gut*).', cat: 'vocabulaire' },
    ]),
  },

  // ==================== B1 ====================
  {
    id: 'card-b1-rel-konj',
    level: 'B1',
    conceptId: 'gram-b1-relativ',
    questionTitle: '« Relatives, Konjunktiv II et passif »',
    technicalHint: 'les trois piliers du B1',
    objective: 'Construire une relative, exprimer l’hypothèse et mettre une phrase au passif.',
    exampleDe: 'Der Mann, dem ich geholfen habe, würde sofort ja sagen.',
    exampleFr: 'L’homme que j’ai aidé dirait oui tout de suite.',
    simpleRule:
      'Relatives : le genre vient de l’antécédent, le cas vient du rôle dans la relative, le verbe va à la fin. Konjunktiv II : wäre / hätte / könnte, ou würde + infinitif. Passif : werden + participe passé.',
    miniTableHeaders: ['Structure', 'Formule clé', 'Exemple'],
    miniTableRows: [
      ['Relative', 'der / den / dem / dessen … verbe', 'der Kollege, den ich kenne'],
      ['Konjunktiv II', 'wäre / hätte / würde + inf.', 'An deiner Stelle würde ich…'],
      ['Passif', 'wird / wurde + participe', 'Das Gesetz wurde beschlossen.'],
    ],
    frenchTrap: 'En français « l’homme QUE j’ai aidé », mais « helfen » veut le datif → der Mann, DEM ich geholfen habe.',
    drills: drills('gram-b1-relativ', [
      { id: 'db1-1', s: 'Das ist der Mann, ___ ich gestern geholfen habe.', fr: 'C’est l’homme que j’ai aidé hier.', o: ['der', 'den', 'dem', 'dessen'], a: ['dem'], e: 'Antécédent masculin + « helfen » (datif) dans la relative → dem.', cat: 'cas' },
      { id: 'db1-2', s: 'Die Frau, ___ Auto kaputt ist, wartet auf den Bus.', fr: 'La femme dont la voiture est en panne attend le bus.', o: ['die', 'deren', 'dessen'], a: ['deren'], e: '« dont » (possession) : antécédent féminin → deren.', cat: 'cas' },
      { id: 'db1-3', s: 'Das neue Gesetz ___ gestern beschlossen.', fr: 'La nouvelle loi a été adoptée hier.', o: ['wird', 'wurde', 'hat'], a: ['wurde'], e: 'Passif au prétérit : wurde + participe passé.', cat: 'verbe', pos: 'verb' },
      { id: 'db1-4', s: 'Wenn ich mehr Zeit ___, würde ich öfter reisen.', fr: 'Si j’avais plus de temps, je voyagerais plus souvent.', o: ['habe', 'hätte', 'hatte'], a: ['hätte'], e: 'Hypothèse irréelle → Konjunktiv II : hätte.', cat: 'verbe', pos: 'verb' },
      { id: 'db1-5', s: 'Mit mehr Geduld ___ das Ergebnis besser.', fr: 'Avec plus de patience, le résultat serait meilleur.', o: ['würde sein', 'wäre', 'ist'], a: ['wäre'], e: 'Pour sein, haben et les modaux, on emploie la forme simple (wäre, hätte, könnte) ; « würde sein » est lourd et évité à l’écrit.', cat: 'verbe', pos: 'verb' },
      { id: 'db1-6', s: 'Es ist gut, eine Gewohnheit ___.', cue: 'aufbauen', fr: 'C’est bien de prendre une habitude.', o: ['zu aufbauen', 'aufzubauen'], a: ['aufzubauen'], e: 'Verbe séparable : « zu » s’insère entre le préfixe et le verbe.', cat: 'verbe' },
    ]),
  },

  // ==================== B2 ====================
  {
    id: 'card-b2-core',
    level: 'B2',
    conceptId: 'gram-b2-konj1',
    questionTitle: '« Konjunktiv I, sich lassen et connecteurs »',
    technicalHint: 'précision stylistique B2',
    objective: 'Rapporter des propos au discours indirect et varier les tournures (sich lassen, trotzdem).',
    exampleDe: 'Der Bericht betont, die Methode sei wirksam und lasse sich leicht umsetzen.',
    exampleFr: 'Le rapport souligne que la méthode est efficace et facile à appliquer.',
    simpleRule:
      'Le Konjunktiv I (sei, habe, gehe) rapporte des propos sans les prendre à son compte ; « sich lassen + infinitif » remplace « kann … werden » ; les adverbes connecteurs (trotzdem, deshalb) occupent la position 1 et entraînent l’inversion.',
    miniTableHeaders: ['Outil B2', 'Usage', 'Exemple'],
    miniTableRows: [
      ['Konjunktiv I', 'Discours indirect neutre', 'Er betonte, es sei dringend.'],
      ['sich lassen + inf.', 'Substitut élégant du passif', 'Das Problem lässt sich lösen.'],
      ['trotzdem / deshalb', 'Position 1 → inversion', 'Trotzdem hat er gewonnen.'],
    ],
    frenchTrap: '« pourtant » = trotzdem (verbe juste après) ; « bien que » = obwohl (verbe à la fin).',
    drills: drills('gram-b2-konj1', [
      { id: 'db2-1', i: 'Complète au discours indirect soutenu :', s: 'Der Bericht betont, die Reform ___ notwendig.', fr: 'Le rapport souligne que la réforme est nécessaire.', o: ['ist', 'sei', 'war'], a: ['sei'], e: 'Discours indirect soutenu : sein → sei (Konjunktiv I).', cat: 'verbe', pos: 'verb' },
      { id: 'db2-2', i: 'Complète au discours indirect soutenu :', s: 'Sie sagte, sie ___ keine Zeit.', fr: 'Elle a dit qu’elle n’avait pas le temps.', o: ['hat', 'habe', 'hätte'], a: ['habe'], e: 'Konjunktiv I de haben à la 3e personne : habe. À l’oral, on entend aussi « hat » et « hätte » ; à l’écrit soigné, hätte s’emploie seulement quand le Konjunktiv I se confond avec l’indicatif, ex. « sie haben ».', cat: 'verbe', pos: 'verb' },
      { id: 'db2-3', s: 'Mit wenig Aufwand ___ sich viel bewirken.', fr: 'Avec peu d’effort, on peut obtenir beaucoup.', a: ['lässt'], e: '« sich lassen + infinitif » = peut être fait : lässt sich bewirken.', cat: 'verbe', pos: 'verb' },
      { id: 'db2-4', s: 'Die Prüfung war schwer; ___ hat sie 94 Punkte erreicht.', fr: 'L’examen était difficile ; pourtant, elle a obtenu 94 points.', o: ['obwohl', 'trotzdem'], a: ['trotzdem'], e: 'Le verbe suit immédiatement → adverbe connecteur trotzdem (obwohl enverrait le verbe à la fin).', cat: 'ordre_mots' },
      { id: 'db2-5', s: 'Wir müssen eine klare Entscheidung ___.', fr: 'Nous devons prendre une décision claire.', o: ['machen', 'treffen', 'tun'], a: ['treffen'], e: 'Collocation fixe : eine Entscheidung treffen.', cat: 'vocabulaire', pos: 'verb' },
    ]),
  },

  ...ADVANCED_B2_CARDS,

  // ==================== C1 & C2 ====================
  {
    id: 'card-c1c2-core',
    level: 'C1',
    conceptId: 'gram-c1-modal-subj',
    questionTitle: '« Modaux subjectifs, participes épithètes et expressions »',
    technicalHint: 'nuances C1–C2',
    objective: 'Exprimer certitude, probabilité, rumeur ou prétention avec les modaux.',
    exampleDe: 'Der gestern vorgelegte Entwurf dürfte auf breite Zustimmung stoßen.',
    exampleFr: 'Le projet présenté hier devrait vraisemblablement recueillir une large adhésion.',
    simpleRule:
      'Sens subjectif : muss (quasi certain), dürfte (probable), soll (on dit que), will (il prétend). Les participes épithètes (Linksattribute) compressent une relative devant le nom.',
    miniTableHeaders: ['Nuance', 'Valeur', 'Exemple'],
    miniTableRows: [
      ['muss … haben', 'Quasi-certitude', 'Er muss den Brief erhalten haben.'],
      ['dürfte', 'Forte probabilité', 'Das dürfte die beste Lösung sein.'],
      ['soll / will', 'Ouï-dire / prétention du sujet', 'Der Zeuge will alles gesehen haben.'],
      ['Participe épithète', 'Relative compactée', 'die seit Jahren betriebene Forschung'],
    ],
    frenchTrap: '« Er will das gesehen haben » ne veut pas dire « il veut l’avoir vu » mais « il prétend l’avoir vu ».',
    drills: drills('gram-c1-modal-subj', [
      { id: 'dc1-1', i: 'Exprime que le témoin le prétend lui-même :', s: 'Der Zeuge ___ es gesehen haben.', fr: 'Le témoin prétend l’avoir vu.', o: ['muss', 'will', 'darf'], a: ['will'], e: '« wollen » subjectif = le sujet prétend lui-même.', cat: 'vocabulaire', pos: 'verb' },
      { id: 'dc1-2', s: 'Das ___ wohl die plausibelste Erklärung sein.', fr: 'C’est sans doute l’explication la plus plausible.', o: ['dürfte', 'soll', 'will'], a: ['dürfte'], e: '« dürfte » exprime une forte probabilité.', cat: 'verbe', pos: 'verb' },
      { id: 'dc1-3', s: 'Der Entwurf ___ auf breite Kritik.', fr: 'Le projet se heurte à de vives critiques.', o: ['stößt', 'fällt', 'macht'], a: ['stößt'], e: 'Collocation : auf Kritik / Zustimmung stoßen.', cat: 'vocabulaire', pos: 'verb' },
      { id: 'dc1-4', s: 'Sie nimmt in Debatten kein ___ vor den Mund.', fr: 'Elle ne mâche pas ses mots dans les débats.', a: ['Blatt'], e: 'kein Blatt vor den Mund nehmen = ne pas mâcher ses mots.', cat: 'vocabulaire' },
      { id: 'dc1-5', i: 'Comment s’appelle le baccalauréat en Autriche et en Suisse ?', o: ['die Matura', 'die Pause', 'der Befund'], a: ['die Matura'], e: 'Allemagne : das Abitur · Autriche / Suisse : die Matura.', cat: 'vocabulaire' },
    ]),
  },
  ...ADVANCED_C1_CARDS,
];

/** Points à retenir d'une fiche (rien si la règle tient en une phrase). */
const RulePoints: React.FC<{ points?: string[] }> = ({ points }) =>
  points ? (
    <ul className="list-disc pl-5 space-y-1.5">
      {points.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ul>
  ) : null;

interface GrammarHubProps {
  capitalizationMode: CapitalizationMode;
  umlautMode?: UmlautMode;
  speechRate: number;
  soundEffectsEnabled: boolean;
  onGoToDeclensions: () => void;
}

const GRAMMAR_LEVELS: Array<Level | 'ALL'> = ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1'];

export const GrammarHub: React.FC<GrammarHubProps> = ({
  capitalizationMode,
  umlautMode = 'tolerant',
  speechRate,
  soundEffectsEnabled,
  onGoToDeclensions,
}) => {
  const [levelFilter, setLevelFilter] = useState<Level | 'ALL'>('ALL');
  const [openCardId, setOpenCardId] = useState<string>('');
  const [showProduction, setShowProduction] = useState(false);
  const [showForms, setShowForms] = useState(false);
  const [showFalseFriends, setShowFalseFriends] = useState(false);
  const [activeCard, setActiveCard] = useState<GrammarCardData | null>(null);
  const [mastery, setMastery] = useState<Record<string, ConceptMasteryRecord>>({});

  const loadMastery = useCallback(async () => {
    const list = await db.mastery.toArray();
    setMastery(Object.fromEntries(list.map((m) => [m.conceptId, m as ConceptMasteryRecord])));
  }, []);

  useEffect(() => {
    void loadMastery();
  }, [loadMastery]);

  const visibleCards = levelFilter === 'ALL' ? GRAMMAR_CARDS : GRAMMAR_CARDS.filter((c) => c.level === levelFilter);

  if (showProduction) {
    return (
      <ProductionHub
        capitalizationMode={capitalizationMode}
        umlautMode={umlautMode}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        onBack={() => setShowProduction(false)}
      />
    );
  }

  if (showFalseFriends) {
    return (
      <FalseFriendsHub
        capitalizationMode={capitalizationMode}
        umlautMode={umlautMode}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        onBack={() => setShowFalseFriends(false)}
      />
    );
  }

  if (showForms) {
    return (
      <WordFormsHub
        capitalizationMode={capitalizationMode}
        umlautMode={umlautMode}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        onBack={() => setShowForms(false)}
      />
    );
  }

  if (activeCard) {
    return (
      <DrillRunner
        key={activeCard.id}
        title={`${activeCard.level === 'C1' ? 'C1–C2' : activeCard.level} · ${activeCard.questionTitle}`}
        objective={activeCard.objective}
        items={activeCard.drills}
        ruleContent={
          <div className="space-y-2 text-sm">
            <p>{activeCard.simpleRule}</p>
            <RulePoints points={activeCard.rulePoints} />
            <p className="text-xs text-amber-900 dark:text-amber-200"><strong>Piège :</strong> {activeCard.frenchTrap}</p>
          </div>
        }
        capitalizationMode={capitalizationMode}
        umlautMode={umlautMode}
        speechRate={speechRate}
        soundEffectsEnabled={soundEffectsEnabled}
        completedStep="grammar"
        backLabel="Retour à la grammaire"
        onExit={() => {
          setActiveCard(null);
          void loadMastery();
        }}
        onFinished={() => void loadMastery()}
      />
    );
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Grammaire (A1 → C2)</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Conjugaison, ordre des mots, temps et modes. Chaque fiche : exemple audio, règle, tableau, piège francophone, puis exercices.
        </p>
      </div>

      <button
        type="button"
        onClick={() => setShowForms(true)}
        className="w-full flex items-center justify-between gap-3 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/40 px-4 py-3 text-left text-sm min-h-[48px] cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950"
      >
        <span>
          <strong>Conjugueur et déclineur</strong> : toutes les formes d’un verbe ou d’un nom.
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
          Chercher <ArrowRight className="w-4 h-4" />
        </span>
      </button>

      <button
        type="button"
        onClick={() => setShowFalseFriends(true)}
        className="w-full flex items-center justify-between gap-3 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/40 px-4 py-3 text-left text-sm min-h-[48px] cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950"
      >
        <span>
          <strong>Faux amis</strong> : les mots allemands qui trompent les francophones.
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
          Déjouer <ArrowRight className="w-4 h-4" />
        </span>
      </button>

      <button
        type="button"
        onClick={() => setShowProduction(true)}
        className="w-full flex items-center justify-between gap-3 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/40 px-4 py-3 text-left text-sm min-h-[48px] cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950"
      >
        <span>
          <strong>Écrire des phrases entières</strong> : transformer, relier et reformuler, de A1 à C1.
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
          Écrire <ArrowRight className="w-4 h-4" />
        </span>
      </button>

      <button
        type="button"
        onClick={onGoToDeclensions}
        className="w-full flex items-center justify-between gap-3 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/40 px-4 py-3 text-left text-sm min-h-[48px] cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950"
      >
        <span>
          <strong>Articles, cas et terminaisons</strong> (der/den/dem, adjectifs, pronoms) ont leur propre module.
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
          Déclinaisons <ArrowRight className="w-4 h-4" />
        </span>
      </button>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrer par niveau">
        {GRAMMAR_LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            aria-pressed={levelFilter === lvl}
            onClick={() => setLevelFilter(lvl)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold border min-h-[44px] cursor-pointer ${
              levelFilter === lvl
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {lvl === 'ALL' ? 'Tous niveaux' : lvl === 'C1' ? 'C1–C2' : lvl}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visibleCards.map((card) => {
          const isOpen = openCardId === card.id;
          const status = computeMasteryStatus(mastery[card.conceptId]);
          return (
            <section key={card.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => setOpenCardId(isOpen ? '' : card.id)}
                aria-expanded={isOpen}
                className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left min-h-[56px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 px-2 py-0.5 text-[11px] font-extrabold">
                      {card.level === 'C1' ? 'C1–C2' : card.level}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${MASTERY_LABEL[status].className}`}>{MASTERY_LABEL[status].label}</span>
                  </div>
                  <p className="font-bold text-base text-slate-900 dark:text-white">{card.questionTitle}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">({card.technicalHint})</p>
                </div>
                {isOpen ? <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" /> : <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />}
              </button>

              {isOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-3 space-y-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm"><strong>Objectif :</strong> {card.objective}</p>
                    {card.source && <SourceBadge source={card.source} />}
                  </div>
                  <div className="rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 p-3.5 flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p lang="de" className="font-bold text-base text-slate-900 dark:text-white break-words">
                        <ClickableGermanText text={card.exampleDe} />
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{card.exampleFr}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakGerman(card.exampleDe, { rate: speechRate })}
                      aria-label="Écouter l’exemple"
                      className="shrink-0 w-11 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-2 text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
                    <p>{card.simpleRule}</p>
                    <RulePoints points={card.rulePoints} />
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950/60 text-left text-slate-600 dark:text-slate-300">
                          {card.miniTableHeaders.map((h, i) => (
                            <th key={`${h}-${i}`} scope="col" className="px-3 py-2 font-semibold">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {card.miniTableRows.map((row, idx) => (
                          <tr key={idx} className="border-t border-slate-100 dark:border-slate-800">
                            {row.map((cell, ci) => (
                              <td key={ci} className={`px-3 py-2 ${ci === 0 ? 'font-semibold' : ''}`}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                    <strong>Piège francophone :</strong> {card.frenchTrap}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveCard(card)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-bold min-h-[44px] cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    M’entraîner ({card.drills.length} questions)
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};

/** Exporté pour les tests d'intégrité du contenu. */
export const __GRAMMAR_CARDS_FOR_TESTS = GRAMMAR_CARDS;
