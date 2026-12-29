# Silverboom

The [Silverboom portal](https://silverboom.dev) maps 15 Rust projects across five layers under [Sublica’s Orditela host kernel](https://github.com/Sublica/Orditela). The bracket marks the architectural scope of a host. Arrows show specific connections. Metera observes all five layers. Select a project to see its direct integrations and how a host application can combine it with other projects.

## Run

The homepage runs without a build step. Serve the repository root with a static file server.

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>. To preview the documentation as well, use `jekyll serve` with the GitHub Pages plugins and open <http://localhost:4000>.

## Publication

GitHub Pages serves `main` from the repository root, with `CNAME` setting the custom domain. DNS is configured in Cloudflare as DNS-only records; the reviewed BIND export lives at `dns/cloudflare-github-pages.txt`.

## Documentation

Start at [docs/README.md](docs/README.md).
