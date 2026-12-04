---
name: astro-ai-ready-setup
description: "Sets up llms.txt and llms-full.txt on an Astro or static site with the astro-ai-ready integration, tailored to the site's sections. Use when an Astro user wants their site readable by AI agents."
license: MIT
metadata:
  author: Ahmad Zia (https://www.ahmadzia.com)
  version: "0.1.0"
  companion-package: astro-ai-ready
---

# Set up llms.txt on an Astro site

## Step 1: Inspect the project

1. Open `astro.config.*`. Note whether `site` is set (needed for absolute URLs) and which integrations exist.
2. List `src/pages/` and content collections to learn the URL structure (for example `/blog/`, `/products/`, `/services/`, `/research/`).
3. Look for an existing llms.txt: `public/llms.txt`, or an endpoint such as `src/pages/llms.txt.ts` or `llms-full.txt.ts`.

If an endpoint already exists, ask the user whether to keep it or replace it. The integration never overwrites an existing file unless `overwrite: true` is set, so keeping both is safe but pointless. If replacing, delete the endpoint file in the same change.

## Step 2: Install

```bash
npx astro add astro-ai-ready
```

If that fails, run `npm install astro-ai-ready` and add it to `integrations` by hand:

```js
import aiReady from 'astro-ai-ready';

export default defineConfig({
  site: 'https://www.example.com',
  integrations: [aiReady({ /* options from Step 3 */ })],
});
```

If `site` is missing, ask the user for the production URL (including www or not, matching the canonical domain) and add it.

## Step 3: Configure from the site's real structure

- `title`: the brand or person name.
- `description`: one plain sentence saying what the site offers and for whom. Write it from the home page copy; do not invent claims.
- `sections`: map the URL structure to clear headings in the order a visitor would care about (for a store: Shop, Collections, Guides, Policies; for a consultant: Services, Case studies, Research, Blog). Put archives, tag pages or old news under `optional: true`.
- `exclude`: add internal, preview, thank-you or duplicate paths the defaults do not cover.
- `details`: optional facts an AI answer needs (location, shipping regions, founding year, credentials). Only facts present on the site.

## Step 4: Build and check

```bash
npm run build
```

Then read `dist/llms.txt` and `dist/llms-full.txt`:

- Every important page is listed once, with a sensible title and description. Pages without a meta description show only a title, so suggest adding descriptions to them.
- No private, cart, checkout, account or duplicate pages appear.
- `llms-full.txt` contains page text without navigation or footer noise.

Report what was generated and any pages that need better titles or descriptions.

## Step 5: After deploy

Suggest running `npx ai-ready-audit https://<domain>` to confirm the files are served and AI crawlers are not blocked by robots.txt or the CDN.

## Step 5: Optional Markdown copies

Only if the user asks for per-page Markdown (some AI coding tools and docs sites use it), set `markdownPages: true` (and `linkMarkdown: true` to point llms.txt at the copies). The files go at URL + `.md`, or `index.html.md` for folder URLs, as llmstxt.org proposes. Because they duplicate the HTML pages, also add an `X-Robots-Tag: noindex` header for `*.md` in the host config (`vercel.json` headers or Netlify `_headers`; the package README has both snippets).

## Set expectations honestly

Tell the user plainly: Google says Search does not use llms.txt, and studies in 2026 found most llms.txt files are never requested. It is a cheap, harmless map of the site that AI coding tools and agents pointed at the site can read. It is not a ranking fix. If AI visibility is the goal, also run `npx ai-ready-audit <url>` to check crawler access, server-rendered text and schema, which matter more.
