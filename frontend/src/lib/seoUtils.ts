/**
 * Strips HTML tags and normalizes whitespace, then truncates cleanly
 * at a whole-word boundary around 155-160 characters with an ellipsis.
 */
export function truncateAtWordBoundary(rawText: string | null | undefined, maxLength = 158): string {
  if (!rawText || typeof rawText !== 'string') return '';
  const clean = rawText
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (clean.length <= maxLength) return clean;

  const sliced = clean.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const boundary = lastSpace > Math.floor(maxLength * 0.6) ? lastSpace : maxLength;
  return `${sliced.slice(0, boundary).replace(/[.,;:!?-]+$/, '').trim()}…`;
}
