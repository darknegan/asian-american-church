export const EVENT_DETAILS_FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

/** True when the element can receive focus and is painted (not display:none / hidden / inert). */
export function isRenderedFocusable(el: HTMLElement): boolean {
  if (el.hasAttribute('disabled') || el.hidden) {
    return false;
  }
  if (el.tabIndex < 0 && !el.matches('a[href], button, textarea, input, select')) {
    return false;
  }
  if (el.closest('[inert]')) {
    return false;
  }
  let node: HTMLElement | null = el;
  while (node) {
    const style = getComputedStyle(node);
    if (style.display === 'none') {
      return false;
    }
    node = node.parentElement;
  }
  const selfStyle = getComputedStyle(el);
  if (selfStyle.visibility === 'hidden' || selfStyle.visibility === 'collapse') {
    return false;
  }
  return el.getClientRects().length > 0;
}

export function listFocusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(EVENT_DETAILS_FOCUSABLE_SELECTOR)).filter(
    (el) => isRenderedFocusable(el),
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