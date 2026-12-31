import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  handleFocusTrapKeydown,
  isRenderedFocusable,
  listFocusableElements,
} from './event-details-dialog-focus';

function mockRects(el: HTMLElement): void {
  const list = [
    {
      width: 10,
      height: 10,
      top: 0,
      left: 0,
      right: 10,
      bottom: 10,
    },
  ] as unknown as DOMRectList;
  el.getClientRects = () => list;
}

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
    for (const el of root.querySelectorAll<HTMLElement>('button, a')) {
      mockRects(el);
    }
  });

  afterEach(() => {
    root.remove();
  });

  it('lists focusable elements in document order', () => {
    const focusable = listFocusableElements(root);
    expect(focusable.map((el) => el.id)).toEqual(['first', 'middle', 'last']);
  });

  it('treats visibility:visible on the element as focusable even when an ancestor is visibility:hidden', () => {
    root.innerHTML = `
      <div id="wrap" style="visibility:hidden">
        <button type="button" id="visible-child" style="visibility:visible">Child</button>
      </div>
    `;
    const child = root.querySelector<HTMLElement>('#visible-child')!;
    mockRects(child);

    expect(isRenderedFocusable(child)).toBe(true);
    expect(listFocusableElements(root).map((el) => el.id)).toEqual(['visible-child']);
  });

  it('excludes display:none and non-rendered controls', () => {
    const hidden = document.createElement('button');
    hidden.id = 'hidden';
    hidden.textContent = 'Hidden';
    hidden.style.display = 'none';
    root.appendChild(hidden);

    expect(isRenderedFocusable(hidden)).toBe(false);
    expect(listFocusableElements(root).some((el) => el.id === 'hidden')).toBe(false);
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

  it('ignores hidden duplicate footer buttons like the mobile-only action row', () => {
    root.innerHTML = `
      <button type="button" id="close">Close</button>
      <button type="button" id="cal">Cal</button>
      <footer style="display:none">
        <button type="button" id="sticky-cc">View</button>
        <button type="button" id="sticky-add">Add</button>
      </footer>
    `;
    const close = root.querySelector<HTMLElement>('#close')!;
    const cal = root.querySelector<HTMLElement>('#cal')!;
    const sticky = root.querySelector<HTMLElement>('#sticky-add')!;
    mockRects(close);
    mockRects(cal);
    mockRects(sticky);

    const focusable = listFocusableElements(root);
    expect(focusable.map((el) => el.id)).toEqual(['close', 'cal']);

    close.focus();
    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    handleFocusTrapKeydown(event, root);
    expect(document.activeElement?.id).toBe('cal');
  });
});