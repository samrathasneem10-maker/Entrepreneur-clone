/**
 * Sanitizes article HTML before rendering with dangerouslySetInnerHTML
 * to prevent XSS from <script>, inline event handlers, and javascript: URIs.
 */
export function sanitizeArticleHtml(html: string): string {
  if (!html || typeof html !== 'string') return '';

  return html
    // Remove dangerous tags and their contents
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<(object|embed|applet|form|base|meta|link)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(object|embed|applet|form|base|meta|link)\b[^>]*\/?>/gi, '')
    // Remove inline event handlers (onclick=, onerror=, onload=, etc.)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Neutralize javascript: and vbscript: URIs in href/src/action
    .replace(/(href|src|action)\s*=\s*(['"])\s*(?:javascript|vbscript|data:text\/html):[^'"]*\2/gi, '$1=$2#$2');
}
