import { afterEach, describe, expect, it, vi } from 'vitest';
import { speakGermanToEnd, stopSpeaking } from '../audio/speech';
import { DICTATION_UNITS, findDictationItem } from '../content/dictation-units';
import { ALL_LESSONS } from '../content/lessons';
import { findProductionItem } from '../content/production-units';
import { ALL_REVIEWABLE_CONCEPTS } from '../content/reviewableConcepts';
import { checkGermanAnswer } from '../domain/answerChecker';
import { estimateSpeechSeconds, shadowLines } from '../domain/shadowing';
import { unknownNouns } from './helpers/nouns';

const ITEMS = DICTATION_UNITS.flatMap((u) => u.drills);
const check = (input: string, accepted: string[]) => checkGermanAnswer(input, accepted, 'strict', { pos: 'phrase', umlautMode: 'tolerant' });

describe('Dictées', () => {
  it('couvre A1 à C1, avec assez de phrases pour valider une séance', () => {
    expect([...new Set(DICTATION_UNITS.map((u) => u.level))]).toEqual(['A1', 'A2', 'B1', 'B2', 'C1']);
    for (const u of DICTATION_UNITS) expect(u.drills.length, u.id).toBeGreaterThanOrEqual(6);
    expect(new Set(ITEMS.map((d) => d.id)).size).toBe(ITEMS.length);
    const ids = ALL_REVIEWABLE_CONCEPTS.map((c) => c.conceptId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('n’emploie que des noms du vocabulaire vérifié', () => {
    for (const d of ITEMS) expect(unknownNouns(d.accepted[0]), d.id).toEqual([]);
  });

  it('ne montre jamais la phrase avant la réponse', () => {
    for (const d of ITEMS) {
      expect(d.sentence, d.id).toBeUndefined();
      expect(d.translationFr, d.id).toBeTruthy();
    }
  });

  it('refuse la confusion travaillée, accepte les chiffres et l’absence de ponctuation', () => {
    const item = (de: string) => findDictationItem(de)!.accepted;
    expect(check('Das Wetter ist schon', item('Das Wetter ist schön.')).status).toBe('wrong');
    expect(check('Er hätte gestern keine Zeit', item('Er hatte gestern keine Zeit.')).status).toBe('wrong');
    expect(check('Ich glaube das er morgen kommt', item('Ich glaube, dass er morgen kommt.')).status).toBe('wrong');
    expect(check('Der Koffer kostet 53 Euro', item('Der Koffer kostet fünfunddreißig Euro.')).status).toBe('wrong');
    expect(check('Der Koffer kostet 35 Euro', item('Der Koffer kostet fünfunddreißig Euro.')).status).toBe('exact');
    expect(check('das wetter ist schoen', item('Das Wetter ist schön.')).status).toBe('almost');
  });

  it('le sens d’un nombre dicté ne donne pas la réponse', () => {
    for (const d of DICTATION_UNITS.find((u) => u.id === 'dict-a1-zahlen')!.drills) expect(d.translationFr).not.toMatch(/\d/);
  });

  it('se retrouve depuis le carnet d’erreurs, sans confusion avec les phrases à écrire', () => {
    for (const d of ITEMS) {
      expect(findDictationItem(d.accepted[0])).toBe(d);
      expect(findProductionItem(d.accepted[0]), d.id).toBeUndefined();
    }
  });
});

describe('Parler avec la voix', () => {
  it('chaque leçon donne des phrases distinctes et traduites', () => {
    for (const l of ALL_LESSONS) {
      const lines = shadowLines(l);
      expect(lines.length, l.id).toBeGreaterThanOrEqual(2);
      expect(new Set(lines.map((x) => x.de)).size, l.id).toBe(lines.length);
      for (const x of lines) expect(x.fr, l.id).toBeTruthy();
    }
  });

  it('estime une durée plus longue quand la voix ralentit', () => {
    expect(estimateSpeechSeconds('Ich lerne Deutsch.', 0.6)).toBeGreaterThan(estimateSpeechSeconds('Ich lerne Deutsch.', 1));
  });
});

describe('Lecture jusqu’au bout', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubSpeech(voices: Array<{ lang: string; name: string }>, endsAfterMs: number | null) {
    class Utterance {
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    }
    const speechSynthesis = {
      getVoices: () => voices,
      cancel: () => {},
      speak: (u: Utterance) => {
        if (endsAfterMs !== null) setTimeout(() => u.onend?.(), endsAfterMs);
      },
    };
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
    vi.stubGlobal('window', { speechSynthesis, setTimeout, clearTimeout });
  }
  const DE = [{ lang: 'de-DE', name: 'Test' }];

  it('mesure la durée d’une lecture menée à son terme', async () => {
    stubSpeech(DE, 60);
    const res = await speakGermanToEnd('Hallo');
    expect(res.completed).toBe(true);
    expect(res.seconds).toBeGreaterThan(0.03);
  });

  it('ne compte rien si la lecture est coupée', async () => {
    stubSpeech(DE, null);
    const pending = speakGermanToEnd('Hallo');
    setTimeout(stopSpeaking, 20);
    expect(await pending).toEqual({ completed: false, seconds: 0 });
  });

  it('ne lit pas l’allemand avec une voix française', async () => {
    stubSpeech([{ lang: 'fr-FR', name: 'Test' }], 10);
    expect(await speakGermanToEnd('Hallo')).toEqual({ completed: false, seconds: 0 });
  });
});
