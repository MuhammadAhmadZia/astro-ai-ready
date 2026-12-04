// Small HTML to Markdown converter for page content. It keeps headings, paragraphs,
// lists, links, emphasis, code and simple tables, and drops navigation chrome.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", mdash: '-', ndash: '-', hellip: '...', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"' };

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Pick the main content region: <main>, then <article>, then <body>. */
export function mainContent(html) {
  const pick = (tag) => {
    const m = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*)<\\/${tag}>`, 'i').exec(html);
    return m ? m[1] : null;
  };
  return pick('main') ?? pick('article') ?? pick('body') ?? html;
}

export function htmlToMarkdown(html, baseUrl) {
  let s = html;
  // drop non-content
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<(script|style|noscript|svg|template|iframe|form|button|select|nav|footer|aside)\b[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, (m) => (/<nav\b/i.test(m) ? '' : m.replace(/<\/?header\b[^>]*>/gi, '')));
  s = s.replace(/<(input|img|br|hr|meta|link)\b[^>]*\/?>/gi, (m, tag) => {
    const t = tag.toLowerCase();
    if (t === 'br') return '\n';
    if (t === 'hr') return '\n\n---\n\n';
    if (t === 'img') {
      const alt = /\balt\s*=\s*["']([^"']*)["']/i.exec(m);
      return alt && alt[1].trim() ? ` ${alt[1].trim()} ` : '';
    }
    return '';
  });

  // code blocks before inline transforms
  const blocks = [];
  s = s.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (m, inner) => {
    const code = decodeEntities(inner.replace(/<[^>]+>/g, ''));
    blocks.push('\n\n```\n' + code.replace(/\n+$/, '') + '\n```\n\n');
    return `\u0000${blocks.length - 1}\u0000`;
  });

  // tables: simple rows
  s = s.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (m, inner) => {
    const rows = [...inner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((r) =>
      [...r[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => inline(c[1], baseUrl).replace(/\|/g, '\\|').trim()));
    if (!rows.length) return '';
    const width = Math.max(...rows.map((r) => r.length));
    const line = (r) => '| ' + Array.from({ length: width }, (_, i) => r[i] || '').join(' | ') + ' |';
    return '\n\n' + [line(rows[0]), '|' + ' --- |'.repeat(width), ...rows.slice(1).map(line)].join('\n') + '\n\n';
  });

  s = s.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (m, level, inner) => `\n\n${'#'.repeat(Number(level))} ${inline(inner, baseUrl).trim()}\n\n`);
  s = s.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (m, inner) => `\n- ${inline(inner, baseUrl).trim()}`);
  s = s.replace(/<\/?(ul|ol)\b[^>]*>/gi, '\n');
  s = s.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (m, inner) => '\n\n> ' + inline(inner, baseUrl).trim() + '\n\n');
  s = s.replace(/<(p|div|section|figure|figcaption|dd|dt)\b[^>]*>([\s\S]*?)<\/\1>/gi, (m, tag, inner) => `\n\n${inline(inner, baseUrl).trim()}\n\n`);
  s = inline(s, baseUrl);

  s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => blocks[Number(i)]);
  return s
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function inline(html, baseUrl) {
  let s = html;
  s = s.replace(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (m, href, text) => {
    const t = text.replace(/<[^>]+>/g, '').trim();
    if (!t) return '';
    if (/^(javascript:|#)/i.test(href)) return t;
    let url = href;
    try { if (baseUrl) url = new URL(href, baseUrl).toString(); } catch { /* keep */ }
    return `[${t}](${url})`;
  });
  s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  s = s.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, '_$2_');
  s = s.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, '`$1`');
  s = s.replace(/<[^>]+>/g, '');
  return decodeEntities(s).replace(/[ \t]*\n[ \t]*/g, (m) => (m.includes('\n') ? '\n' : ' '));
}
