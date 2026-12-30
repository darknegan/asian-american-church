const MARKUP_PATTERN = /<[a-z!/][^>]*>/i;

export function containsHtmlMarkup(value: string): boolean {
  return MARKUP_PATTERN.test(value);
}

function charFromNumericEntityCode(code: number): string {
  if (!Number.isSafeInteger(code) || code < 0 || code > 0x10ffff) {
    return '\uFFFD';
  }
  if (code === 0 || (code >= 0xd800 && code <= 0xdfff)) {
    return '\uFFFD';
  }
  return String.fromCodePoint(code);
}

function decodeHtmlEntities(text: string): string {
  let out = text.replace(/&#(\d+);/g, (_, dec: string) => {
    const code = Number(dec);
    return Number.isFinite(code) ? charFromNumericEntityCode(code) : `&#${dec};`;
  });
  out = out.replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
    const code = parseInt(hex, 16);
    return Number.isFinite(code) ? charFromNumericEntityCode(code) : `&#x${hex};`;
  });
  out = out.replace(/&nbsp;/gi, ' ');
  out = out.replace(/&quot;/gi, '"');
  out = out.replace(/&#39;/gi, "'");
  out = out.replace(/&lt;/gi, '<');
  out = out.replace(/&gt;/gi, '>');
  out = out.replace(/&amp;/gi, '&');
  return out;
}

/**
 * Converts Planning Center HTML descriptions to plain text for safe `{{ }}` binding.
 */
export function htmlToPlainText(html: string): string {
  let text = html;
  text = text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  text = text.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');

  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/p>/gi, '\n');
  text = text.replace(/<\/div>/gi, '\n');
  text = text.replace(/<\/li>/gi, '\n');

  text = text.replace(/<[^>]+>/g, '');

  text = decodeHtmlEntities(text);
  text = text.replace(/\n{3,}/g, '\n\n');
  return text.trim();
}

export function plainTextFromMaybeHtml(value: string): string {
  if (!containsHtmlMarkup(value)) {
    return value;
  }
  return htmlToPlainText(value);
}
