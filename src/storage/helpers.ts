/**
 * Utilitaires purs (dates locales, résolution d'erreurs sur 2 jours distincts).
 */

export function toLocalDateIso(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function recordErrorSuccess(
  existingSuccessDates: string[] | undefined,
  dayIso = toLocalDateIso()
): string[] {
  const set = new Set(existingSuccessDates ?? []);
  set.add(dayIso);
  return Array.from(set).sort();
}

export function isErrorResolved(successDates: string[] | undefined): boolean {
  if (!successDates) return false;
  return new Set(successDates).size >= 2;
}
