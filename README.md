# Silverboom

Public portal for the Silverboom agent-infrastructure matrix (`https://silverboom.dev`) — thirteen Rust crates that connect, supervise, secure, meter, and orchestrate autonomous AI agents as one composable system.

## Run

No build step is required. Serve the repository root with any static file server:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. `index.html`, `site.css`, `site.js`, `favicon.svg`, and `assets/fonts/` are referenced as root-relative paths.

## Publication

GitHub Pages serves `main` from the repository root, with `CNAME` setting the custom domain. DNS is configured in Cloudflare as DNS-only records; the reviewed BIND export lives at `dns/cloudflare-github-pages.txt`.

## Documentation

Start at [docs/README.md](docs/README.md).
