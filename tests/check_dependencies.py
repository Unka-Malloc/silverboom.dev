"""Compare project links and shared contracts with the local Cargo manifests.

Run with Python 3.11+ from any directory. Only normal and build dependencies
count here. Host integration and hook programs are documented separately.
"""

import json
import re
import subprocess
import sys
import tomllib
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
# A standalone schema crate can live in a service's repository without
# importing the service. Verify its consumers separately from project edges.
SHARED_CONTRACTS = {
    "acop-usage-core": {"a4aa", "acop", "mt"},
    "aor-defense-core": {"ahe", "aor", "orditela"},
}
REPOS = {
    "a4aa": "Adapter-For-All-Agents",
    "a4mc": "A4MC",
    "a4mp": "Adapters-For-Model-Providers",
    "aca": "Acativa",
    "acop": "ACOP",
    "ahe": "Hook-Engine",
    "aor": "AgentOps-Runtime",
    "awp": "Agents-With-Profiles",
    "cl": "Credential-Lease",
    "fl": "Fairliny-Gateway",
    "flr": "Fairliny-Registrar",
    "mt": "Metera",
    "nomosica": "Nomosica",
    "orditela": "Orditela",
    "telostate": "Telostate",
    "va": "Virtual-Agent",
}


def manifests(workspace, kernel):
    for project, folder in REPOS.items():
        root = kernel if project == "orditela" else workspace / folder
        if not (root / "Cargo.toml").is_file():
            sys.exit(f"Missing checkout: {folder}")
        inherited = tomllib.loads((root / "Cargo.toml").read_text()).get("workspace", {}).get("dependencies", {})
        files = subprocess.check_output(
            [
                "git",
                "-C",
                root,
                "ls-files",
                "-z",
                "--cached",
                "--others",
                "--exclude-standard",
                "Cargo.toml",
                "*/Cargo.toml",
            ],
            text=True,
        )
        for file in files.rstrip("\0").split("\0"):
            yield project, tomllib.loads((root / file).read_text()), inherited


def packages(doc, inherited):
    for block in (doc, *doc.get("target", {}).values()):
        for section in ("dependencies", "build-dependencies"):
            for key, spec in block.get(section, {}).items():
                if isinstance(spec, dict) and spec.get("workspace"):
                    spec = inherited[key]
                yield spec.get("package", key) if isinstance(spec, dict) else key


def main():
    html = (SITE / "index.html").read_text()
    data = json.loads(re.search(r'id="project-data">(.+?)</script>', html, re.S)[1])
    if {row["id"] for row in data} != REPOS.keys():
        sys.exit("The map and repository inventory differ.")
    depicted = {(row["id"], consumer) for row in data for consumer in row.get("direct", {})}

    workspace = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else SITE.parent
    if len(sys.argv) > 2:
        kernel = Path(sys.argv[2]).resolve()
    else:
        # The host is maintained separately and may be checked out alongside
        # the projects or under its own organization.
        candidates = {
            path.resolve() for path in (
                workspace / "Orditela",
                workspace.parent / "Orditela",
                workspace.parent / "Sublica" / "Orditela",
            ) if (path / "crates/orditela-sdk/Cargo.toml").is_file()
        }
        if len(candidates) != 1:
            sys.exit("Specify the Silverboom parent and Orditela checkout as the two arguments.")
        kernel = candidates.pop()
    files = list(manifests(workspace, kernel))
    owners = {doc["package"]["name"]: key for key, doc, _ in files if "package" in doc}
    shared = {name: set() for name in SHARED_CONTRACTS if name in owners}
    declared = {}
    for consumer, doc, inherited in files:
        crate = doc.get("package", {}).get("name")
        for package in packages(doc, inherited):
            source = owners.get(package)
            if crate in shared and source:
                sys.exit(f"Shared contract {crate} now imports {package}. Review its project boundary.")
            if package in shared:
                shared[package].add(consumer)
                continue
            if source and source != consumer:
                declared.setdefault((source, consumer), set()).add(package)

    if shared != SHARED_CONTRACTS:
        sys.exit(f"Shared contract consumers changed: {shared}. Check the project reference.")
    for package, consumers in shared.items():
        print(package, "shared by", ", ".join(sorted(consumers)))
    for pair, names in sorted(declared.items()):
        print(" -> ".join(pair), ", ".join(sorted(names)))
    missing = declared.keys() - depicted
    extra = depicted - declared.keys()
    if missing or extra:
        sys.exit(f"Missing crate links: {sorted(missing)}. Undeclared crate links: {sorted(extra)}.")
    print(f"Verified {len(declared)} directed crate links in {len(files)} manifests across {len(REPOS)} repositories.")


if __name__ == "__main__":
    main()
