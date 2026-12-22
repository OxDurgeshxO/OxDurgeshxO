// Escaping helpers for text from the data files rendered into Markdown and SVG/XML.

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
 * Escape text for inline Markdown prose: neutralises pipes, raw HTML angle
 * brackets and newlines. Backtick code and links in curated data are preserved.
 */
export function escapeCell(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim();
}
