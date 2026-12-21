import { useEffect, useRef } from 'react';

/**
 * Vrai si la touche a été tapée dans un champ de saisie (input, textarea, select,
 * contenteditable) : dans ce cas les raccourcis 1-4 et Entrée ne doivent JAMAIS
 * se déclencher, pour ne pas voler la saisie de l'utilisateur.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type;
    // Cases à cocher, boutons radio, etc. ne sont pas des zones de texte.
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(type);
  }
  return false;
}

/** Convertit une touche (« 1 », « Numpad2 »…) en index d'option (0-based) ou null. */
export function keyToChoiceIndex(e: Pick<KeyboardEvent, 'key' | 'code'>, optionCount: number): number | null {
  let digit: number | null = null;
  if (/^[1-9]$/.test(e.key)) digit = Number(e.key);
  else if (/^Numpad[1-9]$/.test(e.code)) digit = Number(e.code.slice(-1));
  if (digit === null || digit > optionCount) return null;
  return digit - 1;
}

interface ChoiceHotkeysOptions {
  /** Nombre d'options du QCM affiché (0 = pas de QCM, seule la touche Entrée est gérée). */
  optionCount: number;
  /** Appelé avec l'index de l'option choisie au clavier (touches 1 à 9). */
  onSelect?: (index: number) => void;
  /** Appelé sur Entrée (valider / passer à la suite). Ignoré si absent. */
  onEnter?: () => void;
  /** Désactive totalement les raccourcis (ex. écran sans exercice). */
  enabled?: boolean;
}

/**
 * Raccourcis clavier des QCM : 1, 2, 3, 4 pour choisir, Entrée pour valider ou continuer.
 * - Jamais actif quand l'utilisateur tape dans un champ texte.
 * - Ignore les combinaisons avec Ctrl / Alt / Cmd et la répétition automatique.
 * - Sur Entrée, empêche le « clic » natif d'un bouton focalisé pour éviter une double action.
 */
export function useChoiceHotkeys({ optionCount, onSelect, onEnter, enabled = true }: ChoiceHotkeysOptions) {
  // Les callbacks changent à chaque rendu : on les garde dans une ref pour ne pas
  // ré-abonner l'écouteur en permanence.
  const ref = useRef({ optionCount, onSelect, onEnter });
  ref.current = { optionCount, onSelect, onEnter };

  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      if (isEditableTarget(e.target)) return;
      const { optionCount: count, onSelect: select, onEnter: enter } = ref.current;

      if (e.key === 'Enter') {
        if (!enter) return;
        e.preventDefault();
        enter();
        return;
      }

      if (!select || count <= 0) return;
      const idx = keyToChoiceIndex(e, count);
      if (idx === null) return;
      e.preventDefault();
      select(idx);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [enabled]);
}
