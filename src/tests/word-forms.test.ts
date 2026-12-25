import { describe, expect, it } from 'vitest';
import { ALL_LEXICON, LEXICON_BY_LEMMA } from '../content/loader';
import { checkGermanAnswer } from '../domain/answerChecker';
import {
  articleKinds,
  buildWordEntries,
  buildWordIndex,
  nounDrills,
  nounRows,
  searchWordForms,
  tenseDrills,
  verbConstruction,
  verbTenses,
  type TenseId,
} from '../domain/wordForms';

const word = (lemma: string) => LEXICON_BY_LEMMA.get(lemma.toLowerCase())!;
const forms = (lemma: string, id: TenseId) => verbTenses(word(lemma)).find((t) => t.id === id)?.rows.map((r) => r.form);
const entries = buildWordEntries(ALL_LEXICON);
const index = buildWordIndex(entries);
const find = (q: string) => searchWordForms(q, index);

describe('Conjugueur', () => {
  it('prétérit : verbes faibles, forts, en -d/-t et en -s/-ß', () => {
    expect(forms('machen', 'praeteritum')).toEqual(['machte', 'machtest', 'machte', 'machten', 'machtet', 'machten']);
    expect(forms('gehen', 'praeteritum')).toEqual(['ging', 'gingst', 'ging', 'gingen', 'gingt', 'gingen']);
    expect(forms('finden', 'praeteritum')).toEqual(['fand', 'fandest', 'fand', 'fanden', 'fandet', 'fanden']);
    expect(forms('essen', 'praeteritum')?.[1]).toBe('aßt');
    expect(forms('werden', 'praeteritum')).toEqual(['wurde', 'wurdest', 'wurde', 'wurden', 'wurdet', 'wurden']);
  });

  it('temps composés : bon auxiliaire, participe à la fin', () => {
    expect(forms('gehen', 'perfekt')?.[0]).toBe('bin gegangen');
    expect(forms('machen', 'plusquamperfekt')?.[1]).toBe('hattest gemacht');
    expect(forms('aufstehen', 'futur')?.[2]).toBe('wird aufstehen');
    // « stoßen auf » (se heurter à) prend sein.
    expect(forms('stoßen', 'perfekt')?.[2]).toBe('ist gestoßen');
  });

  it('préfixe séparé et pronom réfléchi bien placés', () => {
    expect(forms('aufstehen', 'praesens')?.[4]).toBe('steht auf');
    expect(forms('freuen', 'praesens')).toEqual(['freue mich', 'freust dich', 'freut sich', 'freuen uns', 'freut euch', 'freuen sich']);
    expect(forms('freuen', 'perfekt')?.[0]).toBe('habe mich gefreut');
  });

  it('conditionnel : forme propre pour sein et les modaux, würde pour les autres', () => {
    expect(forms('sein', 'konjunktiv2')).toEqual(['wäre', 'wärst', 'wäre', 'wären', 'wärt', 'wären']);
    expect(forms('können', 'konjunktiv2')?.[1]).toBe('könntest');
    expect(forms('gehen', 'konjunktiv2')?.[4]).toBe('würdet gehen');
  });

  it('discours rapporté', () => {
    expect(forms('sein', 'konjunktiv1')?.[2]).toBe('sei');
    expect(forms('haben', 'konjunktiv1')?.[2]).toBe('habe');
    expect(forms('sprechen', 'konjunktiv1')?.[2]).toBe('spreche');
  });

  it('impératif : e → i gardé, a → ä abandonné, e obligatoire après -d/-t', () => {
    const du = (l: string) => forms(l, 'imperativ')?.[0];
    expect(['sprechen', 'essen', 'lesen', 'vergessen', 'helfen', 'treffen', 'fernsehen', 'empfehlen'].map(du)).toEqual([
      'sprich!', 'iss!', 'lies!', 'vergiss!', 'hilf!', 'triff!', 'sieh fern!', 'empfiehl!',
    ]);
    expect(['fahren', 'schlafen', 'laufen', 'kommen', 'arbeiten', 'finden', 'einladen', 'sein', 'werden'].map(du)).toEqual([
      'fahr!', 'schlaf!', 'lauf!', 'komm!', 'arbeite!', 'finde!', 'lade ein!', 'sei!', 'werde!',
    ]);
    expect(forms('erinnern', 'imperativ')).toEqual(['erinnere dich!', 'erinnert euch!', 'erinnern Sie sich!']);
    expect(forms('können', 'imperativ')).toBeUndefined();
  });

  it('« gelingen » ne se conjugue qu’avec un sujet « chose »', () => {
    expect(verbTenses(word('gelingen'))[0].rows.map((r) => `${r.who} ${r.form}`)).toEqual(['es gelingt', 'sie (pluriel) gelingen']);
  });

  it('donne des tableaux complets pour tous les verbes du lexique', () => {
    for (const { lexeme } of entries.filter((e) => e.lexeme.verb)) {
      const tenses = verbTenses(lexeme);
      expect(tenses.length, lexeme.lemma).toBeGreaterThanOrEqual(7);
      for (const t of tenses) for (const r of t.rows) expect(r.form, `${lexeme.lemma} ${t.id}`).toMatch(/^[a-zäöüß]+( [a-zäöüßS]+)*!?$/);
    }
  });

  it('affiche la construction du verbe', () => {
    expect(verbConstruction(word('helfen'))).toBe('helfen + Dativ');
    expect(verbConstruction(word('freuen'))).toBe('sich freuen auf/über + Akk');
    expect(verbConstruction(word('machen'))).toBeNull();
  });
});

describe('Déclineur', () => {
  it('décline aux quatre cas, avec le -n du datif pluriel', () => {
    expect(nounRows(word('Kind')).map((r) => [r.singular, r.plural])).toEqual([
      ['das Kind', 'die Kinder'],
      ['das Kind', 'die Kinder'],
      ['dem Kind', 'den Kindern'],
      ['des Kindes', 'der Kinder'],
    ]);
    expect(nounRows(word('Mensch'), 'indefinite')[1].singular).toBe('einen Menschen');
    expect(nounRows(word('Frau'), 'negative')[2]).toMatchObject({ singular: 'keiner Frau', plural: 'keinen Frauen' });
  });

  it('gère les noms sans pluriel ni article', () => {
    expect(nounRows(word('Milch')).every((r) => r.plural === null)).toBe(true);
    expect(articleKinds(word('Milch'))).toEqual(['definite']);
    expect(nounRows(word('Deutschland')).map((r) => r.singular)).toEqual(['Deutschland', 'Deutschland', 'Deutschland', 'Deutschlands']);
  });

  it('n’affiche jamais de signe technique', () => {
    for (const { lexeme } of entries.filter((e) => e.lexeme.noun)) {
      for (const k of articleKinds(lexeme)) for (const r of nounRows(lexeme, k)) expect(`${r.singular} ${r.plural ?? ''}`, lexeme.lemma).not.toMatch(/[—?()]|undefined/);
    }
  });
});

describe('Recherche par forme', () => {
  it('retrouve le mot à partir d’une forme conjuguée ou déclinée', () => {
    expect(find('gingst')[0]).toMatchObject({ entry: { lexeme: { lemma: 'gehen' } }, labels: ['prétérit · du'] });
    expect(find('ich stehe auf')[0].entry.lexeme.lemma).toBe('aufstehen');
    expect(find('aufstehst')[0].entry.lexeme.lemma).toBe('aufstehen');
    expect(find('gegangen')[0].labels).toEqual(['participe passé']);
    expect(find('den Kindern')[0].entry.lexeme.lemma).toBe('Kind');
    expect(find('moechte')[0].entry.lexeme.lemma).toBe('mögen');
  });

  it('retrouve le mot par sa traduction', () => {
    // « aller » : à pied (gehen) ou en véhicule (fahren).
    expect(find('aller').slice(0, 2).map((m) => m.entry.lexeme.lemma)).toEqual(['fahren', 'gehen']);
  });

  it('ne devine rien pour un mot absent', () => {
    expect(find('Schmetterling')).toEqual([]);
    expect(find('x')).toEqual([]);
  });

  it('réunit les deux sens d’un même verbe', () => {
    expect(entries.filter((e) => e.lexeme.lemma === 'treffen')).toHaveLength(1);
  });
});

describe('Entraînement sur un mot', () => {
  it('chaque réponse attendue est acceptée, et le génitif en -s ou -es aussi', () => {
    for (const { lexeme } of entries) {
      const items = lexeme.verb ? verbTenses(lexeme).flatMap((t) => tenseDrills(lexeme, t)) : nounDrills(lexeme, 'definite');
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
      for (const i of items) for (const a of i.accepted) expect(checkGermanAnswer(a, i.accepted, 'strict', { pos: i.pos }).status, `${lexeme.lemma} ${a}`).toBe('exact');
    }
    const genitive = nounDrills(word('Tisch'), 'definite').find((i) => i.id.endsWith('Genitiv-singulier'))!;
    expect(genitive.accepted).toEqual(['des Tischs', 'des Tisches']);
  });
});
