// Allow-list HTML sanitizer. Used before showing or saving rich-text descriptions.
const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'P', 'BR', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4',
  'A', 'SPAN', 'DIV', 'FONT', 'BLOCKQUOTE', 'CODE', 'PRE', 'HR']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE']); // removed with their content
const COLOR = /^(#[0-9a-f]{3,8}|rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\))$/i;

export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
  const out = document.createElement('div');

  const walk = (src: Node, dst: Node) => {
    src.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) { dst.appendChild(document.createTextNode(node.textContent || '')); return; }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const src_el = node as HTMLElement;
      if (DROP.has(src_el.tagName)) return;
      if (!ALLOWED.has(src_el.tagName)) { walk(src_el, dst); return; } // unknown tag: keep only its children

      const el = document.createElement(src_el.tagName);
      if (src_el.tagName === 'A') {
        const href = src_el.getAttribute('href') || '';
        if (/^(https?:|mailto:)/i.test(href)) {
          el.setAttribute('href', href);
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        }
      }
      if (src_el.tagName === 'FONT' && COLOR.test(src_el.getAttribute('color') || '')) el.setAttribute('color', src_el.getAttribute('color') as string);
      if (src_el.tagName === 'SPAN' && COLOR.test(src_el.style.color)) el.style.color = src_el.style.color;
      walk(src_el, el);
      dst.appendChild(el);
    });
  };
  walk(doc.body, out);
  return out.innerHTML;
}

// True when the HTML has no visible text
export function isBlankHtml(html: string): boolean {
  const d = document.createElement('div');
  d.innerHTML = html;
  return !(d.textContent || '').trim() && !d.querySelector('hr');
}
