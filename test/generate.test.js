import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import aiReady, { generate, htmlToMarkdown, pathFromFile, markdownPath as markdownPathOf } from '../src/index.js';

const page = (title, desc, body, extra = '') => `<!doctype html><html><head><title>${title}</title><meta name="description" content="${desc}">${extra}</head><body><header><nav><a href="/">Home</a></nav></header><main>${body}</main><footer>© 2026</footer></body></html>`;

async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), 'air-'));
  const put = async (rel, html) => {
    await mkdir(join(dir, rel, '..'), { recursive: true });
    await writeFile(join(dir, rel), html);
  };
  await put('index.html', page('Ahmad Zia | AI for e-commerce', 'AI agents and green ML for online stores.', '<h1>Hi</h1><p>Welcome.</p>'));
  await put('blog/klaviyo-replacement/index.html', page('Replace Klaviyo | Ahmad Zia', 'Two slopes, not two prices.', '<article><header><h1>Replace Klaviyo</h1></header><p>Costs grow <strong>linearly</strong>. See <a href="/tools/">tools</a>.</p><ul><li>One</li><li>Two</li></ul><table><tr><th>Plan</th><th>Cost</th></tr><tr><td>A</td><td>$10</td></tr></table><pre><code>npm i x</code></pre></article>'));
  await put('tools/index.html', page('Free tools - Ahmad Zia', 'Free e-commerce tools.', '<h1>Tools</h1>'));
  await put('404.html', page('Not found', 'x', '<h1>404</h1>'));
  await put('private/index.html', page('Private', 'x', '<p>x</p>', '<meta name="robots" content="noindex, nofollow">'));
  return dir;
}

test('pathFromFile', () => {
  assert.equal(pathFromFile('/out', '/out/index.html'), '/');
  assert.equal(pathFromFile('/out', '/out/blog/a/index.html'), '/blog/a/');
  assert.equal(pathFromFile('/out', '/out/about.html'), '/about');
});

test('generates llms.txt and llms-full.txt', async () => {
  const dir = await fixture();
  const r = await generate({ outDir: dir, site: 'https://www.ahmadzia.com/' });
  assert.deepEqual(r.written, ['llms.txt', 'llms-full.txt']);
  const llms = await readFile(join(dir, 'llms.txt'), 'utf8');
  assert.match(llms, /^# Ahmad Zia\n\n> AI agents and green ML for online stores\./);
  assert.match(llms, /## Blog\n\n- \[Replace Klaviyo\]\(https:\/\/www\.ahmadzia\.com\/blog\/klaviyo-replacement\/\): Two slopes/);
  assert.match(llms, /## Tools\n\n- \[Free tools\]/);
  assert.ok(!llms.includes('404') && !llms.includes('Private'), 'excludes 404 and noindex');
  const full = await readFile(join(dir, 'llms-full.txt'), 'utf8');
  assert.match(full, /# Replace Klaviyo/);
  assert.match(full, /\*\*linearly\*\*/);
  assert.match(full, /\[tools\]\(https:\/\/www\.ahmadzia\.com\/tools\/\)/);
  assert.match(full, /\| Plan \| Cost \|/);
  assert.match(full, /```\nnpm i x\n```/);
  assert.ok(!full.includes('© 2026'), 'footer removed');
});

test('custom sections and no overwrite of existing llms.txt', async () => {
  const dir = await fixture();
  await writeFile(join(dir, 'llms.txt'), '# mine\n');
  const r = await generate({ outDir: dir, site: 'https://x.com', overwrite: false, sections: [{ title: 'Writing', match: '/blog/' }, { title: 'Extras', match: /^\/tools/, optional: true }] });
  assert.deepEqual(r.written, ['llms-full.txt']);
  assert.equal(await readFile(join(dir, 'llms.txt'), 'utf8'), '# mine\n');
  assert.match(r.llms, /## Writing[\s\S]*## Optional\n\n- \[Free tools\]/);
});

test('works as an Astro integration', async () => {
  const dir = await fixture();
  const integration = aiReady({ full: false });
  const logs = [];
  const logger = { info: (m) => logs.push(m), warn: (m) => logs.push(m) };
  integration.hooks['astro:config:done']({ config: { site: 'https://shop.example' } });
  await integration.hooks['astro:build:done']({ dir: pathToFileURL(dir + '/'), pages: [], logger });
  const llms = await readFile(join(dir, 'llms.txt'), 'utf8');
  assert.match(llms, /https:\/\/shop\.example\/tools\//);
  assert.ok(logs.some((l) => l.includes('Wrote llms.txt')));
});

test('htmlToMarkdown basics', () => {
  assert.equal(htmlToMarkdown('<h2>A &amp; B</h2><p>x<br>y</p>'), '## A & B\n\nx\ny');
});

test('markdownPages writes .md copies at the llmstxt.org paths and linkMarkdown points llms.txt at them', async () => {
  const dir = await fixture();
  const r = await generate({ outDir: dir, site: 'https://ahmadzia.com', markdownPages: true, linkMarkdown: true });
  const home = await readFile(join(dir, 'index.html.md'), 'utf8');
  assert.match(home, /Welcome\./);
  const post = await readFile(join(dir, 'blog', 'klaviyo-replacement', 'index.html.md'), 'utf8');
  assert.match(post, /\*\*linearly\*\*/);
  assert.doesNotMatch(post, /© 2026/, 'footer stays out of the Markdown copy');
  assert.match(r.llms, /\(https:\/\/ahmadzia\.com\/blog\/klaviyo-replacement\/index\.html\.md\)/);
  await assert.rejects(readFile(join(dir, 'private', 'index.html.md')), 'noindex pages get no .md copy');
  assert.equal(markdownPathOf('/about'), '/about.md');
});

test('pages whose canonical points elsewhere are left out with a warning', async () => {
  const dir = await fixture();
  await mkdir(join(dir, 'blog', 'klaviyo-replacement', 'amp'), { recursive: true });
  await writeFile(join(dir, 'blog', 'klaviyo-replacement', 'amp', 'index.html'), page('Replace Klaviyo AMP', 'dup', '<p>dup</p>', '<link rel="canonical" href="https://ahmadzia.com/blog/klaviyo-replacement/">'));
  await mkdir(join(dir, 'self'), { recursive: true });
  await writeFile(join(dir, 'self', 'index.html'), page('Self canonical', 'kept', '<p>kept</p>', '<link rel="canonical" href="/self/">'));
  const r = await generate({ outDir: dir, site: 'https://ahmadzia.com' });
  assert.doesNotMatch(r.llms, /AMP/);
  assert.match(r.llms, /Self canonical/);
  assert.deepEqual(r.skippedCanonical, ['/blog/klaviyo-replacement/amp/']);
  assert.ok(r.warnings.some((w) => /canonical/.test(w)));
});

test('linkMarkdown without markdownPages warns and keeps HTML links', async () => {
  const dir = await fixture();
  const r = await generate({ outDir: dir, site: 'https://ahmadzia.com', linkMarkdown: true });
  assert.ok(r.warnings.some((w) => /linkMarkdown needs markdownPages/.test(w)));
  assert.doesNotMatch(r.llms, /\.md\)/);
});
