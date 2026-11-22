# Silverboom Documentation

This directory contains the official technical documentation suite for **Silverboom** and the engineering notes for the static website `silverboom.dev`.

---

## Official Technical Documentation Suite

The documentation suite provides user-centric, problem-solving technical guides and references for the 13 infrastructure projects:

- **[Unified Entry Point (`index.md`)](index.md)**: Architectural philosophy ("Two Directions. One Foundation."), target audience personas, 5-minute quickstart guide, and ecosystem navigation map.
- **[Developer Problem Workflows (`user-scenarios.md`)](user-scenarios.md)**: Six real-world scenario guides (The Fragmentation Trap, Runaway Token/Secret Leak, Brittle Multi-Agent Loop, MCP Tool Sprawl, Persona Custody & Transcript Forensics, Mobile Chat-Ops) with setup steps, commands, and failure recovery.
- **[Infrastructure Component Matrix (`infrastructure-matrix.md`)](infrastructure-matrix.md)**: Deep technical reference for all 13 member repositories across the Agent, Runtime, and Shared layers, detailing problems solved, integration modes (in-process Rust SDK vs out-of-process sidecars), configuration schemas, and failure behaviors.
- **[CLI Tools, Protocols & Ports Reference (`cli-and-protocols.md`)](cli-and-protocols.md)**: Exhaustive reference for 10 CLIs, 6 wire protocols and sidecars, extension port interfaces, and environment variables.

---

## Website Architecture & Static Assets

The `silverboom.dev` homepage is a single static page. GitHub Pages renders the guides as HTML through Jekyll. A plain static server can preview the homepage, while its documentation links require the rendered site.

- `index.html` — structure and copy: the BOOM! hero, the projects directory grid, the interactive architecture flow map, and documentation navigation links.
- `site.css` — the dark-metal silver design system.
- `site.js` — card connectors, interactive filters, search logic, and SVG bus connector drawing.
- `assets/fonts/` — self-hosted Albert Sans typography (OFL, provenance in `sources.json`).
- `favicon.svg` — site mark.
- `dns/` — reviewed Cloudflare DNS import for `silverboom.dev`.
- `tests/` — the Playwright suite driving the rendered page.
- `package.json` / `package-lock.json` — the pinned `@playwright/test` toolchain.
- `playwright.config.js` — serves the repository root on `127.0.0.1:8973` while the suite runs.

Member repository links point at `github.com/Unka-Malloc`.

---

## Running Playwright Tests

Node.js 20 or newer is required. From the `silverboom.dev` directory:

```sh
npm ci
npx playwright install chromium
npm test
```

`npm test` serves the repository root at `http://127.0.0.1:8973` (see `playwright.config.js`) and exercises the page in Chromium.

---

## Asset Cache Token

`site.css` and `site.js` are referenced with a shared `?v=` token that busts caches on release. Whenever a versioned asset changes, advance the token on every `?v=` reference in `index.html` — a stale token leaves cached visitors running old CSS or JS against new markup.
