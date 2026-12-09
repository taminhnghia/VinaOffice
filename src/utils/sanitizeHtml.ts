/**
 * Sanitizes HTML produced by rich text editing or AI responses to prevent XSS
 * while preserving clean document formatting elements.
 */
const ALLOWED_TAGS = new Set([
  'H1', 'H2', 'H3', 'H4', 'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE',
  'UL', 'OL', 'LI', 'BLOCKQUOTE', 'HR', 'A', 'IMG', 'TABLE', 'THEAD', 'TBODY',
  'TR', 'TH', 'TD', 'SPAN', 'DIV', 'SUB', 'SUP', 'PRE', 'CODE', 'FONT', 'INS', 'DEL',
  'MARK', 'CAPTION', 'FIGURE', 'FIGCAPTION', 'MATH', 'MROW', 'MFRAC', 'MSUP', 'MSUB',
  'MSQRT', 'MI', 'MN', 'MO', 'MTEXT',
]);

const ALLOWED_ATTRS = new Set([
  'id', 'href', 'src', 'alt', 'style', 'colspan', 'rowspan', 'align', 'color', 'face', 'size',
  'class', 'data-excel-link-id', 'data-comment-id', 'data-caption-type', 'data-equation',
  'data-table-theme', 'data-xref-target', 'data-endnote-id', 'data-section-orientation', 'title',
]);

const ALLOWED_CLASSES = new Set([
  'word-page-break', 'word-section-break', 'word-landscape-section', 'word-callout', 'word-dropcap',
  'track-ins', 'track-del', 'word-excel-link', 'word-comment-mark', 'word-equation', 'word-caption',
  'word-cover-page', 'word-cell-active', 'word-smartart', 'word-chart-figure', 'word-xref',
  'word-endnote-ref', 'word-endnotes-block', 'word-index-block', 'word-exec-summary', 'word-tab-leader',
]);

export function sanitizeDocumentHtml(rawHtml: string): string {
  if (typeof window === 'undefined' || !rawHtml) return rawHtml || '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const walk = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (!ALLOWED_TAGS.has(el.tagName)) {
          // Drop script/iframe/object/style completely; unwrap harmless containers
          if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM'].includes(el.tagName)) {
            el.remove();
            continue;
          }
          while (el.firstChild) {
            node.insertBefore(el.firstChild, el);
          }
          el.remove();
          continue;
        }
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          const val = attr.value.trim();
          if (!ALLOWED_ATTRS.has(name) || name.startsWith('on')) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'class') {
            const safeClasses = val.split(/\s+/).filter((cls) => ALLOWED_CLASSES.has(cls));
            if (safeClasses.length > 0) {
              el.setAttribute('class', safeClasses.join(' '));
            } else {
              el.removeAttribute('class');
            }
            continue;
          }
          if (name === 'style' && /(expression\s*\(|javascript:|behavior\s*:|@import)/i.test(val)) {
            el.removeAttribute('style');
            continue;
          }
          if ((name === 'href' || name === 'src') && /^javascript:/i.test(val)) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'href') {
            el.setAttribute('rel', 'noopener noreferrer');
            el.setAttribute('target', '_blank');
          }
        }
        walk(el);
      }
    }
  };

  walk(doc.body);
  return doc.body.innerHTML;
}
