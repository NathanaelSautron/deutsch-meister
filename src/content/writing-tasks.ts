import type { WritingTask } from '../domain/schemas';
import { A1_UNIT1 } from './loader';

const SOURCE = { origin: 'ai_unverified' as const, note: 'Sujet et exemple générés par IA' };
const BASE_CRITERIA = [
  'Tous les points demandés sont traités',
  'Grammaire : place du verbe, cas, conjugaison',
  'Orthographe et majuscules des noms',
];

/** Mini-rédactions libres. Ce ne sont pas des sujets d'examen : aucun format officiel n'est imité. */
export const WRITING_TASKS: WritingTask[] = [
  A1_UNIT1.writingTask,
  {
    id: 'write-a2-termin',
    unitId: 'a2',
    level: 'A2',
    title: 'Reporter un rendez-vous',
    instructionsFr:
      'Tu devais voir ton amie Clara samedi. Écris-lui que tu ne peux pas venir, explique pourquoi, propose un autre jour et pose-lui une question.',
    minSentences: 4,
    checklist: [
      'J’ai donné une raison avec « weil », et le verbe est à la fin',
      'J’ai proposé un autre jour (am Sonntag…)',
      'J’ai posé une question',
      'J’ai salué Clara au début et à la fin',
    ],
    modelAnswerDe:
      'Hallo Clara,\nich kann am Samstag leider nicht kommen, weil ich arbeiten muss. Können wir den Termin verschieben? Ich habe am Sonntag Zeit. Wir können zusammen kochen oder ins Kino gehen. Was möchtest du lieber machen?\nViele Grüße\nPaul',
    criteria: BASE_CRITERIA,
    source: SOURCE,
  },
  {
    id: 'write-b1-verkehr',
    unitId: 'b1',
    level: 'B1',
    title: 'La voiture en ville : pour ou contre ?',
    instructionsFr:
      'Faut-il moins utiliser la voiture en ville ? Donne ton avis, un avantage, un inconvénient, puis dis ce que tu ferais si tu pouvais décider.',
    minSentences: 5,
    checklist: [
      'Mon avis est clair dès le début (Meiner Meinung nach…)',
      'J’ai donné un avantage et un inconvénient',
      'J’ai utilisé au moins une fois « würde », « wäre » ou « hätte »',
      'Après « dass », « weil » et « wenn », le verbe est à la fin',
    ],
    modelAnswerDe:
      'Meiner Meinung nach sollten wir in der Stadt weniger mit dem Auto fahren, weil wir die Umwelt schützen müssen. Ein Vorteil ist, dass man Geld spart. Ein Nachteil ist, dass man oft mehr Zeit braucht. Wenn ich entscheiden könnte, würde ich andere Verkehrsmittel unterstützen. Dann gäbe es auch weniger Staus.',
    criteria: BASE_CRITERIA,
    source: SOURCE,
  },
  {
    id: 'write-b2-arbeit',
    unitId: 'b2',
    level: 'B2',
    title: 'Travailler à la maison : un avis nuancé',
    instructionsFr:
      'Le travail à la maison est-il une bonne solution ? Présente un avantage et un inconvénient, rapporte l’avis de quelqu’un d’autre, puis propose un compromis.',
    minSentences: 6,
    checklist: [
      'J’ai opposé deux idées avec « obwohl » ou « trotzdem »',
      'J’ai rapporté un avis sans le reprendre à mon compte (sei, habe…)',
      'Ma conclusion propose une solution concrète',
      'Mes phrases ne commencent pas toutes par le sujet',
    ],
    modelAnswerDe:
      'Viele Menschen arbeiten heute zu Hause. Ein wichtiger Vorteil ist, dass man im Alltag Zeit spart. Trotzdem darf man die Nachteile nicht vergessen: Obwohl man oft telefoniert, fehlt das Gespräch mit den Kollegen. Experten betonen, ein gutes Gleichgewicht sei besonders wichtig. Deshalb halte ich einen Kompromiss für die beste Lösung. Man könnte drei Tage im Büro und zwei Tage zu Hause arbeiten.',
    criteria: [...BASE_CRITERIA, 'Enchaînement logique des idées'],
    source: SOURCE,
  },
  {
    id: 'write-c1-debatte',
    unitId: 'c1',
    level: 'C1',
    title: 'Résumer un débat et prendre position',
    instructionsFr:
      'Une entreprise a introduit une nouvelle procédure et tout le monde n’est pas d’accord. Résume le débat, présente une objection, évalue-la, puis prends position avec nuance.',
    minSentences: 5,
    checklist: [
      'J’ai utilisé au moins une tournure condensée (wegen, trotz, unter Berücksichtigung…)',
      'J’ai présenté une objection et je l’ai évaluée',
      'J’ai nuancé ma certitude (dürfte, soll…)',
      'Le ton reste neutre et précis',
    ],
    modelAnswerDe:
      'Die Einführung des neuen Verfahrens hat in der Firma zu einer Debatte geführt. Trotz des großen Aufwands dürfte es langfristig Vorteile bringen. Einige Experten wenden jedoch ein, die Auswirkungen ließen sich noch nicht einschätzen. Dieser Einwand ist berechtigt, denn bisher fehlen klare Ergebnisse. Unter Berücksichtigung aller Argumente halte ich die Maßnahme dennoch für richtig.',
    criteria: [...BASE_CRITERIA, 'Précision et variété des tournures'],
    source: SOURCE,
  },
];
