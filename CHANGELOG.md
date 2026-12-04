# Changelog

## 0.1.0 (unreleased)

- First release: Astro integration and CLI that generate llms.txt (grouped sections, page descriptions) and llms-full.txt (clean Markdown of every page). Skips 404, noindex, redirects, cart, checkout and account pages. Never overwrites an existing llms.txt unless asked. Tested with Astro 7.
- Re-check (4 Dec 2026): pages whose canonical URL points to another page are left out (with a build warning). New `markdownPages` option writes a Markdown copy of each page at the llmstxt.org path (URL + `.md`, or `index.html.md` for folder URLs), and `linkMarkdown` points llms.txt at them; CLI flags `--md-pages` and `--link-md`. README adds an honest "What to expect" section (Google Search does not use llms.txt; most files are never fetched), a noindex header recipe for the .md copies, and an SDG section.
