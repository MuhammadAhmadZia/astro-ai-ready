#!/usr/bin/env node
// Run the generator on any static build folder (Astro, Hugo, Eleventy, Next export, Vite SSG...).
import { generate } from '../src/index.js';

const args = process.argv.slice(2);
if (!args.length || args.includes('-h') || args.includes('--help')) {
  console.log(`astro-ai-ready - generate llms.txt and llms-full.txt from a static build folder

Usage:
  npx astro-ai-ready <build-folder> --site https://example.com [--title "Name"] [--description "One line"] [--no-full] [--overwrite] [--md-pages] [--link-md]

In an Astro project, add it as an integration instead (see README).`);
  process.exit(args.length ? 0 : 1);
}
const opts = { outDir: args[0] };
for (let i = 1; i < args.length; i++) {
  const a = args[i];
  if (a === '--site') opts.site = args[++i];
  else if (a === '--title') opts.title = args[++i];
  else if (a === '--description') opts.description = args[++i];
  else if (a === '--no-full') opts.full = false;
  else if (a === '--overwrite') opts.overwrite = true;
  else if (a === '--md-pages') opts.markdownPages = true;
  else if (a === '--link-md') { opts.markdownPages = true; opts.linkMarkdown = true; }
}
const r = await generate(opts);
r.warnings.forEach((w) => console.warn(`! ${w}`));
console.log(`Wrote ${r.written.join(', ') || 'nothing'} from ${r.pages} pages in ${opts.outDir}`);
