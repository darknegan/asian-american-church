export const EVENT_DETAILS_FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export function listFocusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(EVENT_DETAILS_FOCUSABLE_SELECTOR)).filter(
    (el) => el.tabIndex !== -1 && !el.hasAttribute('disabled'),
  );
}

export type FocusTrapKeyResult = 'trap' | 'escape' | 'ignore';

/**
 * Handles Tab wrap and Escape for a modal focus trap. Call from keydown on the dialog root.
 */
export function handleFocusTrapKeydown(
  event: KeyboardEvent,
  root: HTMLElement,
): FocusTrapKeyResult {
  if (event.key === 'Escape') {
    return 'escape';
  }
  if (event.key !== 'Tab') {
    return 'ignore';
  }
  const focusable = listFocusableElements(root);
  if (focusable.length === 0) {
    return 'ignore';
  }
  const first = focusable[0]!;
  const last = focusable[focusable.length - 1]!;
  const active = document.activeElement;
  if (event.shiftKey) {
    if (active === first || !root.contains(active)) {
      event.preventDefault();
      last.focus();
      return 'trap';
    }
  } else if (active === last) {
    event.preventDefault();
    first.focus();
    return 'trap';
  }
  return 'ignore';
}