// Escaping helpers for untrusted text (API payloads, data files) rendered into
// Markdown tables, inline code spans and SVG/XML documents.

/** Escape text for safe inclusion in SVG/XML text nodes and attribute values. */
export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Escape text for a Markdown table cell or inline prose: neutralises pipes,
 * raw HTML angle brackets and newlines. Inline backtick code inside curated
 * data (e.g. `BGREWRITEAOF`) is preserved.
 */
export function escapeCell(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim();
}

/** Escape untrusted text for Markdown prose (activity feed): also strips emphasis/link syntax. */
export function escapeInline(value) {
  return escapeCell(String(value ?? '').replace(/([\\`*_[\]])/g, '\\$1'));
}

/** Clamp a string to a maximum length with an ellipsis. */
export function truncate(value, max = 80) {
  const s = String(value ?? '');
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}
