import { describe, expect, it } from 'vitest';
import { FALSE_FRIEND_UNITS } from '../content/false-friends';
import { ALL_LEXICON } from '../content/loader';
import { ALL_REVIEWABLE_CONCEPTS } from '../content/reviewableConcepts';
import { STEP_BY_KIND } from '../domain/conceptReview';
import { unknownNouns } from './helpers/nouns';

const WORDS = FALSE_FRIEND_UNITS.flatMap((u) => u.words);
const DRILLS = FALSE_FRIEND_UNITS.flatMap((u) => u.drills);

/**
 * Noms hors lexique, avec le genre contrôlé dans un dictionnaire indépendant (ou dans le Duden ;
 * pour un composé, sur son dernier élément). Tout nouveau nom doit être contrôlé puis ajouté ici.
 */
const CHECKED: Record<'der' | 'die' | 'das', string> = {
  der: 'Brief Chef Koch Kittel Genuss Anzug Koffer Kofferraum Tresor Schatz Kompass Zirkel Kräutertee Raum Tadel Akademiker Konkurs Wettbewerb Aufsatz Etat Staat Vertrag Karneval Teller Wein Schriftsteller Arbeiter Wald Weg Kreis Keller Gast Zustand Doktortitel Schreibtisch Lärm',
  die: 'Dose Dosis Turnhalle Bluse Serviette Rosine Traube Tablette Tafel Flasche Figur Stimme Notiz Gebrauchsanweisung Zeitung Infusion Blamage Parole Akademie Dissertation Promotion Beförderung Entlassung Akte Tat Tasse Seide Schokolade Wand Bank Insel Ecke Mannschaft Bemerkung Rede Schule Abteilung Geschichte',
  das: 'Gymnasium Regal Handtuch Kostüm Plakat Gesicht Lokal Mitglied Tablet Papier Restaurant Gehalt Gerät Konzert Krankenhaus',
};
const GENDER = new Map<string, string>([
  ...ALL_LEXICON.flatMap((l) => (l.noun ? [[l.lemma, l.noun.gender] as [string, string]] : [])),
  ...Object.entries(CHECKED).flatMap(([g, list]) => list.split(' ').map((n) => [n, g] as [string, string])),
]);
/** Formes déclinées employées dans les phrases. */
const FORMS = 'Rosinen Trauben Tomaten Schmerzen Duschen Fahrräder Kosten Demonstranten Witze Regeln Richters Ministeriums Bürger'.split(' ');

describe('Faux amis', () => {
  it('couvre A1 à C1 par séries de six mots, soit assez de réponses pour une séance valide', () => {
    expect(new Set(FALSE_FRIEND_UNITS.map((u) => u.level))).toEqual(new Set(['A1', 'A2', 'B1', 'B2', 'C1']));
    for (const u of FALSE_FRIEND_UNITS) {
      expect(u.words, u.id).toHaveLength(6);
      expect(u.drills, u.id).toHaveLength(12);
    }
    expect(new Set(WORDS.map((w) => w.de)).size).toBe(WORDS.length);
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length);
  });

  it('propose trois réponses distinctes, une seule juste, et demande les deux mots', () => {
    for (const d of DRILLS) {
      expect(new Set(d.options).size, d.id).toBe(3);
      expect(d.options!.filter((o) => d.accepted.includes(o)), d.id).toHaveLength(1);
      expect(d.sentence!.split('___'), d.id).toHaveLength(2);
    }
    for (const u of FALSE_FRIEND_UNITS) {
      u.words.forEach((w, i) => {
        const both = [u.drills[i], u.drills[i + 6]];
        expect(both.map((d) => d.id).sort()).toEqual([`${u.conceptId}-${w.id}-1`, `${u.conceptId}-${w.id}-2`]);
        expect(both[0].accepted).not.toEqual(both[1].accepted);
      });
    }
  });

  it('met la majuscule en début de phrase et seulement là', () => {
    for (const w of WORDS) for (const s of [w.example.de, w.contrast.de]) {
      expect(s).toMatch(/^[A-ZÄÖÜ].*\.$/);
      expect(s).not.toMatch(/ (Der|Die|Das|Ein|Eine) /);
    }
  });

  it('donne le bon article à chaque nom', () => {
    for (const w of WORDS) for (const text of [w.de, w.real]) {
      const m = /^(der|die|das) (\S+)/.exec(text);
      if (m) expect(GENDER.get(m[2]), text).toBe(m[1]);
      else expect(text, w.id).toMatch(/^[a-zäöüß]+$/);
    }
    for (const d of DRILLS) for (const o of d.options!) {
      const m = /^(der|die|das|ein|eine|einen) (\S+)$/i.exec(o);
      if (!m) continue;
      const allowed = { der: ['der'], die: ['die'], das: ['das'], ein: ['der', 'das'], eine: ['die'], einen: ['der'] }[m[1].toLowerCase()];
      expect(allowed, o).toContain(GENDER.get(m[2]));
    }
  });

  it('n’emploie que des noms contrôlés', () => {
    const known = new Set([...GENDER.keys(), ...FORMS]);
    for (const w of WORDS) for (const s of [w.example.de, w.contrast.de]) expect(unknownNouns(s).filter((n) => !known.has(n)), s).toEqual([]);
  });

  it('entre dans les révisions espacées comme vocabulaire', () => {
    const concepts = ALL_REVIEWABLE_CONCEPTS.filter((c) => c.kind === 'vocabulary');
    expect(concepts.map((c) => c.conceptId)).toEqual(FALSE_FRIEND_UNITS.map((u) => u.conceptId));
    expect(new Set(ALL_REVIEWABLE_CONCEPTS.map((c) => c.conceptId)).size).toBe(ALL_REVIEWABLE_CONCEPTS.length);
    expect(STEP_BY_KIND.vocabulary).toBe('vocab');
  });
});
