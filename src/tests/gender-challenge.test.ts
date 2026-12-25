import { describe, expect, it } from 'vitest';
import { ALL_LEXICON } from '../content/loader';
import {
  answerRound,
  challengeNouns,
  continueRound,
  endingHint,
  improvedBest,
  startRound,
  type ChallengeNoun,
  type Round,
} from '../domain/genderChallenge';
import type { Gender } from '../domain/schemas';
import type { UserWordRecord } from '../domain/userWords';

const own = (lemma: string, article: Gender, id = `my-${lemma}-${article}`): UserWordRecord => ({
  id, kind: 'noun', article, lemma, translation: 'x', createdAt: 1, updatedAt: 1,
});
const other = (g: Gender): Gender => (g === 'der' ? 'die' : 'der');
const nouns = (n: number): ChallengeNoun[] => Array.from({ length: n }, (_, i) => ({ id: `n${i}`, lemma: `N${i}`, gender: 'der', fr: '' }));

describe('Défi genre : noms', () => {
  it('suit le niveau, sans nom employé sans article', () => {
    const a1 = challengeNouns(ALL_LEXICON, [], 'A1');
    const all = challengeNouns(ALL_LEXICON, [], 'C2');
    expect(a1.length).toBeGreaterThan(80);
    expect(all.length).toBe(ALL_LEXICON.filter((l) => l.noun).length - 1);
    expect(all.map((n) => n.lemma)).not.toContain('Deutschland');
    expect(new Set(a1.map((n) => n.gender)).size).toBe(3);
  });

  it('ajoute les noms de l’apprenant, sans contredire un genre vérifié', () => {
    const mine = [own('Löffel', 'der'), own('Tisch', 'die'), own('Band', 'der'), own('Band', 'das'), { ...own('rühren', 'der'), kind: 'verb' as const, article: undefined }];
    const pool = challengeNouns(ALL_LEXICON, mine, 'A1');
    expect(pool.filter((n) => n.lemma === 'Löffel')).toHaveLength(1);
    expect(pool.filter((n) => n.lemma === 'Tisch').map((n) => n.gender)).toEqual(['der']);
    expect(pool.filter((n) => n.lemma === 'Band').map((n) => n.gender)).toEqual(['der', 'das']);
    expect(pool.some((n) => n.lemma === 'rühren')).toBe(false);
  });
});

describe('Défi genre : déroulement', () => {
  it('compte les réponses, montre la correction puis refait passer le nom raté', () => {
    let r = startRound(nouns(10), true);
    const missed = r.queue[0];
    r = answerRound(r, 'das');
    expect(r).toMatchObject({ answered: 1, correct: 0, wrongPick: 'das', missed: [missed] });
    expect(r.queue[0]).toBe(missed);
    // Une réponse pendant la correction ne compte pas.
    expect(answerRound(r, 'der')).toBe(r);
    r = continueRound(r);
    expect(r.queue.slice(0, 4)).not.toContain(missed);
    expect(r.queue[4]).toBe(missed);
    r = answerRound(r, 'der');
    expect(r).toMatchObject({ answered: 2, correct: 1, wrongPick: null });
  });

  it('ne s’épuise jamais et ne montre pas deux fois de suite le même nom', () => {
    let r = startRound(nouns(3), true);
    let last = '';
    for (let i = 0; i < 300; i++) {
      const n = r.queue[0];
      expect(n.id).not.toBe(last);
      last = n.id;
      r = answerRound(r, i % 7 === 0 ? other(n.gender) : n.gender);
      if (r.wrongPick) r = continueRound(r);
    }
    expect(r.answered).toBe(300);
  });

  it('la reprise s’arrête quand tous les noms sont retrouvés', () => {
    let r: Round = startRound(nouns(2), false);
    r = continueRound(answerRound(r, 'die'));
    expect(r.queue).toHaveLength(2);
    r = answerRound(answerRound(r, 'der'), 'der');
    expect(r.queue).toHaveLength(0);
    expect(answerRound(r, 'der')).toBe(r);
  });

  it('n’enregistre qu’un record battu', () => {
    expect(improvedBest(undefined, 0, 'd')).toBeNull();
    expect(improvedBest(undefined, 3, 'd')).toEqual({ score: 3, date: 'd' });
    expect(improvedBest({ score: 3, date: 'c' }, 3, 'd')).toBeNull();
  });

  it('donne un indice de terminaison seulement s’il est juste', () => {
    expect(endingHint({ lemma: 'Zeitung', gender: 'die' })).toContain('-ung');
    expect(endingHint({ lemma: 'Brötchen', gender: 'das' })).toContain('-chen');
    expect(endingHint({ lemma: 'Sprung', gender: 'der' })).toBeNull();
    // Seule exception du lexique : aucun indice, plutôt qu'un indice trompeur.
    const exceptions = challengeNouns(ALL_LEXICON, [], 'C2').filter(
      (n) => /(ung|heit|keit|schaft|ion|chen|lein)$/.test(n.lemma) && !endingHint(n)
    );
    expect(exceptions.map((n) => n.lemma)).toEqual(['Kuchen']);
  });
});
