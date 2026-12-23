# Silverboom Documentation

Technical documentation for the **Silverboom** agent infrastructure matrix and engineering notes for the `silverboom.dev` portal.

---

## Documentation Suite

User-facing guides and references covering all 13 infrastructure projects:

- **[Unified Entry Point (`index.md`)](index.md)**: Architectural model ("Two Directions. One Foundation."), product lines, target audiences, and a 5-minute quickstart.
- **[Developer Problem Workflows (`user-scenarios.md`)](user-scenarios.md)**: Six end-to-end walkthroughs (the fragmentation trap, token/secret leaks, brittle multi-agent loops, MCP tool sprawl, persona custody & transcript forensics, and mobile chat-ops).
- **[Infrastructure Component Matrix (`infrastructure-matrix.md`)](infrastructure-matrix.md)**: Technical reference for all 13 repositories across the Agent, Runtime, and Shared layers—covering SDK vs. sidecar modes, schemas, and recovery behavior.
- **[CLI Tools, Protocols & Ports Reference (`cli-and-protocols.md`)](cli-and-protocols.md)**: Command reference for 10 shipped CLIs, 6 wire/sidecar protocols, extension trait ports, configuration schemas, and environment variables.

---

## Website Architecture & Static Assets

The `silverboom.dev` homepage is a single static page (`index.html`), while GitHub Pages renders the `docs/` markdown guides through Jekyll. Serve the repository root locally to preview the homepage; documentation links resolve in the rendered GitHub Pages site.

- `index.html` — structure, copy, interactive architecture map, and project directory.
- `site.css` — dark-metal silver design system.
- `site.js` — card selection, filtering, search, and dynamic SVG bus routing.
- `assets/fonts/` — self-hosted Albert Sans typography (OFL, provenance in `sources.json`).
- `favicon.svg` — site mark.
- `dns/` — reviewed Cloudflare DNS records for `silverboom.dev`.
- `tests/` — Playwright smoke suite verifying DOM parity and layout.
- `package.json` / `package-lock.json` — pinned `@playwright/test` dependency.
- `playwright.config.js` — serves the repository root on `127.0.0.1:8973` during test runs.

Member repository links point to `github.com/Unka-Malloc`.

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
