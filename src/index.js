import { readFile, writeFile, readdir, access } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { htmlToMarkdown, mainContent, decodeEntities } from './html-to-md.js';

const DEFAULT_EXCLUDE = ['/404', '/500', '/admin', '/api/', '/drafts/', '/_', '/cart', '/checkout', '/account', '/search', '/thank-you', '/tag/', '/tags/', '/page/'];

/**
 * @typedef {Object} Section
 * @property {string} title      Heading shown in llms.txt, for example "Blog"
 * @property {string|RegExp} match  Path prefix ("/blog/") or RegExp tested against the path
 * @property {boolean} [optional] Put this section under "## Optional" (llms.txt convention for skippable links)
 *
 * @typedef {Object} Options
 * @property {string} [title]        Site name for the H1. Default: home page <title>
 * @property {string} [description]  One-line summary for the > blockquote. Default: home meta description
 * @property {string} [details]      Extra paragraph(s) under the summary
 * @property {Section[]} [sections]  Custom sections. Default: grouped by first path segment
 * @property {(string|RegExp)[]} [exclude]  Paths to leave out (added to the defaults)
 * @property {boolean} [full]        Also write llms-full.txt (default true)
 * @property {number} [maxFullChars] Cap llms-full.txt size (default 400000 characters)
 * @property {boolean} [overwrite]   Replace an llms.txt that another route already generated (default false)
 * @property {boolean} [markdownPages] Also write a clean Markdown copy of each page at its URL + ".md"
 *                                     (for directory URLs, "index.html.md"), as the llms.txt proposal suggests (default false)
 * @property {boolean} [linkMarkdown]  Point llms.txt links at those .md copies (needs markdownPages; default false)
 */

/** Astro integration. */
export default function aiReady(options = {}) {
  let site;
  return {
    name: 'astro-ai-ready',
    hooks: {
      'astro:config:done': ({ config }) => {
        site = config.site ? String(config.site) : undefined;
      },
      'astro:build:done': async ({ dir, logger }) => {
        const outDir = dir instanceof URL ? fileURLToPath(dir) : String(dir);
        const log = logger || { info: (m) => console.log(`[astro-ai-ready] ${m}`), warn: (m) => console.warn(`[astro-ai-ready] ${m}`) };
        if (!site) log.warn('Set `site` in astro.config to get absolute URLs in llms.txt. Using relative URLs for now.');
        const res = await generate({ outDir, site, ...options });
        for (const w of res.warnings) log.warn(w);
        log.info(`Wrote ${res.written.join(', ') || 'nothing'} (${res.pages} pages)`);
      },
    },
  };
}

async function exists(p) {
  try { await access(p); return true; } catch { return false; }
}

async function* htmlFiles(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) yield* htmlFiles(full);
    else if (e.isFile() && e.name.endsWith('.html')) yield full;
  }
}

export function pathFromFile(outDir, file) {
  let p = '/' + relative(outDir, file).split(sep).join('/');
  p = p.replace(/index\.html$/, '').replace(/\.html$/, '');
  return p || '/';
}

function matches(path, pattern) {
  return pattern instanceof RegExp ? pattern.test(path) : path.startsWith(pattern) || path === pattern.replace(/\/$/, '');
}

const attr = (tag, name) => {
  const m = new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag);
  return m ? decodeEntities(m[1]) : null;
};

export function pageInfo(html) {
  const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1];
  let description = null;
  let noindex = false;
  let canonical = null;
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const name = (attr(tag, 'name') || attr(tag, 'property') || '').toLowerCase();
    if (name === 'description' && description === null) description = attr(tag, 'content');
    if (name === 'og:description' && description === null) description = attr(tag, 'content');
    if (name === 'robots' && /noindex/i.test(attr(tag, 'content') || '')) noindex = true;
  }
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    if ((attr(tag, 'rel') || '').toLowerCase() === 'canonical') canonical = attr(tag, 'href');
  }
  const redirect = /<meta\b[^>]*http-equiv\s*=\s*["']refresh["']/i.test(html);
  return { title: title ? decodeEntities(title).trim() : null, description: description?.trim() || null, noindex, canonical, redirect };
}

function sectionTitle(path) {
  const seg = path.split('/').filter(Boolean)[0];
  if (!seg) return 'Main';
  return seg.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function cleanTitle(title, siteTitle) {
  if (!title) return null;
  if (siteTitle && title !== siteTitle) {
    for (const sepr of [' | ', ' - ', ' · ', ' — ', ' – ']) {
      const parts = title.split(sepr);
      if (parts.length > 1 && siteTitle.includes(parts[parts.length - 1].trim())) return parts.slice(0, -1).join(sepr).trim();
    }
  }
  return title;
}

/** Core generator, usable without Astro (any static output folder). */
/** Where the llms.txt proposal puts a page's Markdown copy: URL + ".md", or "index.html.md" for directory URLs. */
export function markdownPath(path) {
  return path.endsWith('/') ? `${path}index.html.md` : `${path}.md`;
}

export async function generate({ outDir, site, title, description, details, sections, exclude = [], full = true, maxFullChars = 400000, overwrite = false, markdownPages = false, linkMarkdown = false }) {
  const warnings = [];
  const written = [];
  const excludes = [...DEFAULT_EXCLUDE, ...exclude];
  const base = site ? site.replace(/\/$/, '') : '';
  const pages = [];
  const skippedCanonical = [];

  for await (const file of htmlFiles(outDir)) {
    const path = pathFromFile(outDir, file);
    if (excludes.some((e) => matches(path, e))) continue;
    const html = await readFile(file, 'utf8');
    const info = pageInfo(html);
    if (info.noindex || info.redirect) continue;
    // A page whose canonical points to another page is a duplicate (filters, tracking variants, translations served twice).
    if (info.canonical) {
      try {
        const c = new URL(info.canonical, base || 'https://example.invalid');
        const norm = (x) => x.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/$/, '') || '/';
        if (norm(c.pathname) !== norm(path)) { skippedCanonical.push(path); continue; }
      } catch { /* bad canonical: keep the page */ }
    }
    pages.push({ path, url: base + path, html, ...info });
  }
  pages.sort((a, b) => (a.path === '/' ? -1 : b.path === '/' ? 1 : a.path.localeCompare(b.path)));

  const home = pages.find((p) => p.path === '/');
  const siteTitle = title || home?.title?.split(/ [|\-·—–] /)[0]?.trim() || 'Website';
  const siteDesc = description || home?.description;
  if (!siteDesc) warnings.push('No description found. Pass `description` to the integration for a better llms.txt.');

  // group pages into sections
  const groups = new Map();
  const optional = [];
  for (const p of pages) {
    if (p.path === '/') continue;
    let sectionName = null;
    let isOptional = false;
    if (sections?.length) {
      const s = sections.find((x) => matches(p.path, x.match));
      if (s) { sectionName = s.title; isOptional = !!s.optional; }
      else sectionName = 'Other';
    } else sectionName = sectionTitle(p.path);
    if (isOptional) optional.push(p);
    else {
      if (!groups.has(sectionName)) groups.set(sectionName, []);
      groups.get(sectionName).push(p);
    }
  }
  if (sections?.length) {
    // keep the order the user gave
    const ordered = new Map();
    for (const s of sections) if (groups.has(s.title)) ordered.set(s.title, groups.get(s.title));
    if (groups.has('Other')) ordered.set('Other', groups.get('Other'));
    groups.clear();
    for (const [k, v] of ordered) groups.set(k, v);
  }

  const line = (p) => {
    const t = cleanTitle(p.title, siteTitle) || p.path;
    const href = markdownPages && linkMarkdown ? base + markdownPath(p.path) : p.url;
    return `- [${t}](${href})${p.description ? `: ${p.description}` : ''}`;
  };
  if (skippedCanonical.length) warnings.push(`Left out ${skippedCanonical.length} page(s) whose canonical URL points to another page: ${skippedCanonical.slice(0, 5).join(', ')}${skippedCanonical.length > 5 ? ', ...' : ''}`);
  if (linkMarkdown && !markdownPages) warnings.push('linkMarkdown needs markdownPages: true; links point to the HTML pages.');
  const out = [`# ${siteTitle}`, ''];
  if (siteDesc) out.push(`> ${siteDesc}`, '');
  if (details) out.push(details.trim(), '');
  if (home) out.push(`- [Home](${home.url})`, '');
  for (const [name, list] of groups) {
    out.push(`## ${name}`, '', ...list.map(line), '');
  }
  if (optional.length) out.push('## Optional', '', ...optional.map(line), '');
  if (full) out.push(`Full text of every page: ${base}/llms-full.txt`, '');
  const llms = out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';

  const llmsPath = join(outDir, 'llms.txt');
  if (!overwrite && (await exists(llmsPath))) {
    warnings.push('llms.txt already exists in the build (probably from your own endpoint). Left it untouched. Set overwrite: true to replace it.');
  } else {
    await writeFile(llmsPath, llms);
    written.push('llms.txt');
  }

  if (full) {
    let total = 0;
    const parts = [`# ${siteTitle}`, '', siteDesc ? `> ${siteDesc}\n` : ''];
    for (const p of pages) {
      const md = htmlToMarkdown(mainContent(p.html), p.url || undefined);
      const chunk = `\n\n---\n\nSource: ${p.url || p.path}\n\n${md}`;
      if (total + chunk.length > maxFullChars) {
        warnings.push(`llms-full.txt reached maxFullChars (${maxFullChars}). Some pages were left out.`);
        break;
      }
      total += chunk.length;
      parts.push(chunk);
    }
    const fullPath = join(outDir, 'llms-full.txt');
    if (!overwrite && (await exists(fullPath))) {
      warnings.push('llms-full.txt already exists in the build. Left it untouched. Set overwrite: true to replace it.');
    } else {
      await writeFile(fullPath, parts.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n');
      written.push('llms-full.txt');
    }
  }
  if (markdownPages) {
    const { mkdir } = await import('node:fs/promises');
    const { dirname } = await import('node:path');
    let n = 0;
    for (const p of pages) {
      const rel = markdownPath(p.path).replace(/^\//, '');
      const target = join(outDir, ...rel.split('/'));
      if (!overwrite && (await exists(target))) continue;
      const md = htmlToMarkdown(mainContent(p.html), p.url || undefined);
      const head = `# ${cleanTitle(p.title, siteTitle) || p.path}\n\n${p.description ? `> ${p.description}\n\n` : ''}`;
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, (md.startsWith('# ') ? md : head + md).trim() + '\n');
      n++;
    }
    written.push(`${n} page .md file(s)`);
  }
  return { written, warnings, pages: pages.length, llms, skippedCanonical };
}

export { htmlToMarkdown, mainContent };
