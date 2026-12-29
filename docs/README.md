# Silverboom Documentation

Technical documentation for the **Silverboom** agent infrastructure matrix and engineering notes for the `silverboom.dev` portal.

---

## Documentation Suite

User-facing guides and references covering 15 Silverboom projects and the external Orditela kernel.

- **[Unified Entry Point (`index.md`)](index.md)**: Host kernel, five infrastructure layers, integration examples and a quickstart.
- **[Developer Problem Workflows (`user-scenarios.md`)](user-scenarios.md)**: Six end-to-end walkthroughs (the fragmentation trap, token/secret leaks, brittle multi-agent loops, MCP tool sprawl, persona custody & transcript forensics, and mobile chat-ops).
- **[Infrastructure Component Matrix (`infrastructure-matrix.md`)](infrastructure-matrix.md)**: Reference for Orditela and the 15 Silverboom projects, including SDKs, sidecars and recovery behavior.
- **[CLI Tools, Protocols & Ports Reference (`cli-and-protocols.md`)](cli-and-protocols.md)**: Command reference for 12 CLIs, 8 wire/sidecar protocols, extension trait ports, configuration schemas, and environment variables.

---

## Website Architecture & Static Assets

The `silverboom.dev` homepage is a single static page (`index.html`), while GitHub Pages renders the `docs/` markdown guides through Jekyll. Serve the repository root locally to preview the homepage; documentation links resolve in the rendered GitHub Pages site.

- `index.html` — a linked illustration of a model request through Fairliny, the architecture map and the project directory.
- `site.css` — layout, layer colors, responsive diagram and motion preferences.
- `site.js` — project selection, filtering, search and SVG paths drawn between linked nodes.
- `_layouts/guide.html` and `docs.css` — shared navigation and typography for all four guides.
- `assets/fonts/` — self-hosted Albert Sans typography (OFL, provenance in `sources.json`).
- `assets/silverboom.svg` and `favicon.svg` — the illustrated Silverboom wordmark and the small site mark.
- `dns/` — reviewed Cloudflare DNS records for `silverboom.dev`.
- `tests/` — Playwright smoke suite verifying DOM parity and layout.
- `package.json` / `package-lock.json` — pinned `@playwright/test` dependency.
- `playwright.config.js` — serves the repository root on `127.0.0.1:8973` during test runs.

Each project has one directory row and one entry in `#project-data`. The map reads project details, layer names and layer order from the directory. A4MC, A4AA, A4MP and Credential-Lease share the bottom row. Arrows run from the project supplying a capability to its consumer. Each entry declares `direct` crate links, `program` exchanges or `host` combinations. The `both` list marks reciprocal crate links on a single line. Both ends show the same explanation. The observer column and the kernel bracket span the stack. Their crate links appear in the inspector. The kernel’s `scope` lists the three operating roles under the bracket and is independent of the dependency links.

With the 15 Silverboom checkouts and Orditela available, run `python3 tests/check_dependencies.py` (Python 3.11+) to check crate links. The script reads tracked Cargo manifests, resolves workspace dependencies and aliases, and compares normal and build dependencies by package name. To select other checkouts, pass the parent directory of the Silverboom projects and then the path to the Orditela repository. It checks declared links across projects, including optional and platform-specific dependencies. It does not test runtime integrations or version compatibility.

Silverboom project links point to `github.com/Unka-Malloc`. The separate host kernel links to `github.com/Sublica/Orditela`.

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

`site.css` and `site.js` are referenced with a shared `?v=` token that busts caches on release. Whenever a versioned asset changes, advance the token on asset references in both `index.html` and `_layouts/guide.html` so cached browsers load matching CSS and JS.
