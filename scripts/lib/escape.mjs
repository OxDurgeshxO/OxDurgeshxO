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
 * Escape text for inline Markdown prose: neutralises raw HTML angle brackets and
 * newlines. Other Markdown in curated data is preserved. Not for table cells: pipes are kept.
 */
export function escapeCell(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim();
}
