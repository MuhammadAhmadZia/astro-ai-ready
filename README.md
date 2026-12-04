# astro-ai-ready

<!-- badges -->
[![npm](https://img.shields.io/npm/v/astro-ai-ready?color=3a7a4e&label=npm)](https://www.npmjs.com/package/astro-ai-ready) [![CI](https://github.com/MuhammadAhmadZia/astro-ai-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/MuhammadAhmadZia/astro-ai-ready/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-0d2018)](LICENSE) [![Agent skill](https://img.shields.io/badge/agent%20skill-astro--ai--ready--setup-c5dfc9)](skills/astro-ai-ready-setup/SKILL.md) [![Guide](https://img.shields.io/badge/guide-ahmadzia.com-3a7a4e)](https://www.ahmadzia.com/tools/astro-ai-ready)

**Make your Astro site readable for ChatGPT, Claude, Perplexity and other AI agents.** This integration writes `llms.txt` and `llms-full.txt` from your built pages every time you run `astro build`. No config needed, no dependencies.

```bash
npx astro add astro-ai-ready
```

or install it by hand:

```bash
npm install astro-ai-ready
```

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import aiReady from 'astro-ai-ready';

export default defineConfig({
  site: 'https://www.your-site.com', // needed for absolute links
  integrations: [aiReady()],
});
```

Build your site and you will find two new files in `dist/`:

- **`/llms.txt`**: your site name, a one-line summary and a list of every page with its description, grouped into sections (Blog, Products, Services...).
- **`/llms-full.txt`**: the clean Markdown text of every page, without navigation, footers, scripts or forms, so an AI agent can read your whole site in one request.

## What is llms.txt?

[llms.txt](https://llmstxt.org) is a simple Markdown file at the root of a site that tells AI agents what the site is and where the important pages are. It is like a sitemap written for language models. It does not replace your sitemap, robots.txt or schema markup; it adds to them.

## Options

```js
aiReady({
  title: 'Crochery',                       // H1. Default: home page <title>, text before " | "
  description: 'Handmade crochet gifts shipped from Lahore.', // Default: home meta description
  details: 'Every item is made to order in 5 to 7 days.',      // Optional extra paragraph
  sections: [                              // Default: one section per first URL segment
    { title: 'Shop', match: '/products/' },
    { title: 'Guides', match: '/blog/' },
    { title: 'Policies', match: /^\/(shipping|returns|privacy)/ },
    { title: 'Archive', match: '/news/', optional: true }, // goes under "## Optional"
  ],
  exclude: ['/internal/', /\/preview$/],   // added to the defaults
  full: true,                              // write llms-full.txt
  maxFullChars: 400000,                    // cap llms-full.txt size
  overwrite: false,                        // keep an llms.txt your own endpoint already made
  markdownPages: false,                    // also write /blog/post/index.html.md, /about.md ...
  linkMarkdown: false,                     // point llms.txt links at those .md copies
});
```

**Skipped automatically:** 404 and 500 pages, pages with `noindex`, meta-refresh redirects, pages whose canonical URL points to a different page (AMP copies, filtered or duplicate listings), and paths starting with `/admin`, `/api/`, `/cart`, `/checkout`, `/account`, `/search`, `/thank-you`, `/tag/`, `/tags/`, `/page/`, `/drafts/` and `/_`.

**Already have an llms.txt endpoint?** The integration will not overwrite a file that already exists in `dist/` unless you set `overwrite: true`. It tells you in the build log.

## Markdown copies of each page

The [llms.txt proposal](https://llmstxt.org) also suggests a clean Markdown version of each page at the same URL with `.md` added (`/about` becomes `/about.md`, and a folder URL like `/blog/post/` becomes `/blog/post/index.html.md`). Set `markdownPages: true` to write these, and `linkMarkdown: true` if you want `llms.txt` to link to them instead of the HTML pages.

Leave it off unless you have a reason. The copies are duplicates of your pages, and search engines can index them. If you turn it on, send a `noindex` header for `.md` files. On Vercel:

```json
{ "headers": [{ "source": "/(.*)\\.md", "headers": [{ "key": "X-Robots-Tag", "value": "noindex" }] }] }
```

On Netlify, add to `_headers`:

```
/*.md
  X-Robots-Tag: noindex
```

## What to expect (December 2026)

Be honest with yourself about what llms.txt does today:

- **It is not a ranking factor.** Google's guidance on generative AI search says you do not need llms.txt or other machine-readable AI files to appear there, and that Search does not use them.
- **Most llms.txt files are never read.** Ahrefs measured 137,210 sites in May 2026 and 97% of their llms.txt files got zero requests. AI crawlers did not go looking for the file on sites that lacked one.
- **Where it does help:** AI coding tools and agents that a person points at your site (Claude Code, Cursor and similar) read it, which is why developer documentation sites use it. It also gives you a clean, curated map of your site at almost no cost.

So: add it because it is free and harmless, not as a replacement for the things that move AI visibility. Those are crawler access in robots.txt and your firewall, server-rendered text, and complete schema markup. [ai-ready-audit](https://www.npmjs.com/package/ai-ready-audit) checks all three.

## Not using Astro?

The same generator works on any static build folder (Hugo, Eleventy, Next.js static export, Vite SSG):

```bash
npx astro-ai-ready ./dist --site https://www.your-site.com
# add --md-pages for Markdown copies, --link-md to also link llms.txt to them
```

Or from code:

```js
import { generate } from 'astro-ai-ready';
await generate({ outDir: './dist', site: 'https://www.your-site.com' });
```

## Check the result

Run [ai-ready-audit](https://www.npmjs.com/package/ai-ready-audit) against your live site to confirm AI crawlers can reach it and your schema is complete:

```bash
npx ai-ready-audit https://www.your-site.com
```

## Compatibility

Tested with Astro 7. Uses only the stable `astro:config:done` and `astro:build:done` hooks, so it should also work with Astro 4, 5 and 6. Works with static output and with the prerendered pages of hybrid or server sites.

## Sustainable Development Goals

This tool indirectly supports **SDG target 9.c**: increase access to information and communications technology. A curated Markdown summary is the cheapest way for an AI agent to understand a site, so small sites and stores without an SEO budget get the same machine-readable entry point that large documentation sites build by hand. It also supports **target 8.3** (growth of micro, small and medium-sized enterprises). One request for `llms-full.txt` replaces dozens of full page fetches with scripts and images, which lowers the data and server energy an agent spends reading a small site.

## About

Built by [Ahmad Zia](https://www.ahmadzia.com), an AI and e-commerce consultant. MIT licensed.

<!-- ahmadzia-links -->
## Guide, help and author

- **Full guide with examples and FAQs:** [www.ahmadzia.com/tools/astro-ai-ready](https://www.ahmadzia.com/tools/astro-ai-ready)
- **Background reading:** [AI visibility for online stores: what gets you cited](https://www.ahmadzia.com/blog/ai-visibility-llms-txt-ai-crawlers)
- **All 30 free tools and agent skills:** [ahmadzia.com/tools](https://www.ahmadzia.com/tools) · [ahmadzia.com/skills](https://www.ahmadzia.com/skills)
- **Want it set up, fixed or tuned for your store?** [Book a free call](https://www.ahmadzia.com/contact)

Built by **[Ahmad Zia](https://www.ahmadzia.com)** (Muhammad Ahmad Zia), an AI consultant for ecommerce since 2020 and green AI researcher at the University of Lahore. [Research](https://www.ahmadzia.com/research) · [Google Scholar](https://scholar.google.com/citations?user=sqjdX2EAAAAJ&hl=en) · [ORCID](https://orcid.org/0000-0002-3208-6246) · [LinkedIn](https://www.linkedin.com/in/muhammad-ahmadzia/) · [GitHub](https://github.com/MuhammadAhmadZia)
<!-- /ahmadzia-links -->

## More AI search and agent readiness tools

- [ai-ready-audit](https://github.com/MuhammadAhmadZia/ai-ready-audit): Check whether ChatGPT, Claude, Perplexity and Google AI can find and cite your site
- [ai-traffic-insights](https://github.com/MuhammadAhmadZia/ai-traffic-insights): See what ChatGPT, Claude and Perplexity actually do on your site, from your own logs
- [agentic-commerce-readiness](https://github.com/MuhammadAhmadZia/agentic-commerce-readiness): Get your store ready for ChatGPT shopping and AI shopping agents
- [webmcp-store-tools](https://github.com/MuhammadAhmadZia/webmcp-store-tools): WebMCP tools for WooCommerce and headless stores, plus a checker for any WebMCP site
- [astro-seo-check](https://github.com/MuhammadAhmadZia/astro-seo-check): Catch SEO mistakes in Astro and static sites at build time

All 30 tools and agent skills: [github.com/MuhammadAhmadZia](https://github.com/MuhammadAhmadZia) · [ahmadzia.com/tools](https://www.ahmadzia.com/tools)
