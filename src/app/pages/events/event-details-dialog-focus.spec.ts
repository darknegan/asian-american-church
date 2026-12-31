import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  handleFocusTrapKeydown,
  listFocusableElements,
} from './event-details-dialog-focus';

describe('event-details-dialog-focus', () => {
  let root: HTMLElement;

  beforeEach(() => {
    root = document.createElement('div');
    root.innerHTML = `
      <button type="button" id="first">First</button>
      <a href="https://example.com" id="middle">Link</a>
      <button type="button" id="last">Last</button>
    `;
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  it('lists focusable elements in document order', () => {
    const focusable = listFocusableElements(root);
    expect(focusable.map((el) => el.id)).toEqual(['first', 'middle', 'last']);
  });

  it('wraps focus from last to first on Tab', () => {
    const last = root.querySelector<HTMLElement>('#last')!;
    last.focus();
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    const result = handleFocusTrapKeydown(event, root);
    expect(result).toBe('trap');
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe('first');
  });

  it('wraps focus from first to last on Shift+Tab', () => {
    const first = root.querySelector<HTMLElement>('#first')!;
    first.focus();
    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    const result = handleFocusTrapKeydown(event, root);
    expect(result).toBe('trap');
    expect(document.activeElement?.id).toBe('last');
  });

  it('returns escape for the Escape key', () => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    expect(handleFocusTrapKeydown(event, root)).toBe('escape');
  });
});