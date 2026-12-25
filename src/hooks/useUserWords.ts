import { liveQuery } from 'dexie';
import { useSyncExternalStore } from 'react';
import type { UserWordRecord } from '../domain/userWords';
import { db } from '../storage/db';

let words: UserWordRecord[] | undefined;
let started = false;
const listeners = new Set<() => void>();

function publish(next: UserWordRecord[]) {
  words = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    liveQuery(() => db.userWords.orderBy('createdAt').reverse().toArray()).subscribe({
      next: publish,
      error: () => publish(words ?? []),
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Mots ajoutés par l'apprenant, les plus récents d'abord ; `undefined` tant qu'ils ne sont pas lus. */
export function useUserWords(): UserWordRecord[] | undefined {
  return useSyncExternalStore(subscribe, () => words);
}
