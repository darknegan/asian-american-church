/** Plain-text segment for safe Angular rendering (no HTML). */
export type DescriptionSegment =
  | { readonly kind: 'text'; readonly value: string }
  | { readonly kind: 'bold'; readonly value: string };

const BOLD_RE = /\*\*([^*\n]+?)\*\*/g;

/**
 * Splits description text on paired `**bold**` markers. Unbalanced `**` stay literal.
 */
export function parseBoldSegments(text: string): readonly DescriptionSegment[] {
  const source = String(text ?? '');
  const segments: DescriptionSegment[] = [];
  let last = 0;
  for (const match of source.matchAll(BOLD_RE)) {
    const index = match.index ?? 0;
    if (index > last) {
      segments.push({ kind: 'text', value: source.slice(last, index) });
    }
    segments.push({ kind: 'bold', value: match[1] ?? '' });
    last = index + match[0].length;
  }
  if (last < source.length) {
    segments.push({ kind: 'text', value: source.slice(last) });
  }
  return segments;
}

export function paragraphsFromDescription(text: string): readonly string[] {
  return String(text ?? '')
    .trim()
    .split(/\n\s*\n/)
    .filter((p) => p.length > 0);
}

const HEADING_ONLY_RE = /^\*\*[^*\n]+\*\*$/;

function stripBoldForLength(text: string): string {
  return text.replace(BOLD_RE, '$1');
}

/**
 * First paragraph for card excerpt: skips a lone bold heading when more paragraphs follow.
 */
export function excerptSourceParagraph(description: string): string {
  let parts = paragraphsFromDescription(description);
  if (parts.length > 1 && HEADING_ONLY_RE.test(parts[0].trim())) {
    parts = parts.slice(1);
  }
  return parts[0] ?? '';
}

export function truncateExcerptPlain(plain: string, limit: number): string {
  if (plain.length <= limit) {
    return plain;
  }
  const cut = plain.slice(0, limit + 1);
  const shortened = cut.slice(0, Math.max(cut.lastIndexOf(' '), 0)).replace(/[\s,;:.]+$/u, '');
  const sentenceEnds = [...shortened.matchAll(/[.?!](?=\s)/g)]
    .map((m) => (m.index ?? 0) + 1)
    .filter((i) => i >= 55);
  if (sentenceEnds.length > 0) {
    return shortened.slice(0, sentenceEnds[sentenceEnds.length - 1]);
  }
  return `${shortened}…`;
}

export function excerptSegments(description: string, limit: number): readonly DescriptionSegment[] {
  const source = excerptSourceParagraph(description);
  const plain = stripBoldForLength(source);
  if (plain.length <= limit) {
    return parseBoldSegments(source);
  }
  const truncated = truncateExcerptPlain(plain, limit);
  return parseBoldSegments(truncated);
}