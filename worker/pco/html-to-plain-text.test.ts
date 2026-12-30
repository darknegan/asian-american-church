import { describe, expect, it } from 'vitest';

import {
  containsHtmlMarkup,
  htmlToPlainText,
  plainTextFromMaybeHtml,
} from './html-to-plain-text';

describe('htmlToPlainText', () => {
  it('turns block boundaries into newlines and strips tags', () => {
    const input = '<div>  **LIFE Group**<br><br>Meet after service</div>';
    expect(htmlToPlainText(input)).toBe('**LIFE Group**\n\nMeet after service');
  });

  it('handles nested tags and list items', () => {
    const input = '<div><ul><li>First</li><li>Second</li></ul></div>';
    expect(htmlToPlainText(input)).toBe('First\nSecond');
  });

  it('removes script and style blocks including their contents', () => {
    const input =
      '<div>Visible<style>body{color:red}</style><script>alert("x")</script> text</div>';
    expect(htmlToPlainText(input)).toBe('Visible text');
    expect(htmlToPlainText(input)).not.toMatch(/alert|color:red/i);
  });

  it('decodes common HTML entities', () => {
    const input = '<p>Tom &amp; Jerry &lt;3 &quot;hi&quot; &#39;ok&#39; &nbsp; &#169;</p>';
    expect(htmlToPlainText(input)).toBe('Tom & Jerry <3 "hi" \'ok\'   ©');
  });

  it('replaces invalid numeric entities with the replacement character', () => {
    expect(htmlToPlainText('&#1114112;')).toBe('\uFFFD');
    expect(htmlToPlainText('&#x110000;')).toBe('\uFFFD');
    expect(htmlToPlainText('&#99999999999999999999;')).toBe('\uFFFD');
    expect(htmlToPlainText('&#xD800;')).toBe('\uFFFD');
    expect(htmlToPlainText('&#0;')).toBe('\uFFFD');
  });

  it('decodes valid decimal numeric entities', () => {
    expect(htmlToPlainText('don&#8217;t')).toBe('don\u2019t');
  });

  it('collapses three or more newlines and trims', () => {
    const input = '<p>A</p><p></p><p></p><p>B</p>';
    const result = htmlToPlainText(input);
    expect(result).not.toMatch(/\n{3,}/);
    expect(result.startsWith('A')).toBe(true);
    expect(result.endsWith('B')).toBe(true);
  });

  it('leaves markdown asterisks unchanged', () => {
    expect(htmlToPlainText('<div>**Sunday Worship**</div>')).toBe('**Sunday Worship**');
  });
});

describe('plainTextFromMaybeHtml', () => {
  it('returns plain strings unchanged', () => {
    expect(plainTextFromMaybeHtml('No markup here')).toBe('No markup here');
    expect(containsHtmlMarkup('No markup')).toBe(false);
  });

  it('converts when markup is present', () => {
    expect(plainTextFromMaybeHtml('<div>Hi</div>')).toBe('Hi');
  });
});
