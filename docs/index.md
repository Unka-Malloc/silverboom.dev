---
---
# Silverboom Documentation — Unified Entry Point

**Silverboom** is a modular agent infrastructure matrix composed of thirteen focused Rust repositories. It gives developers, platform engineers, and infrastructure teams reusable building blocks to connect, supervise, secure, meter, and orchestrate autonomous AI agents without locking into a monolithic framework.

---

## Architectural Model: "Two Directions. One Foundation."

Most agent frameworks force a choice between brittle per-CLI scripts or an opaque monolith that hides process trees, credentials, and network I/O. Silverboom separates bottom-up adapter mechanics from top-down orchestration across two symmetric layers and a shared foundation:

```
                      ┌────────────────────────────────────────┐
                      │              AGENT LAYER               │
                      │         "Capabilities Up" (↑)          │
                      │                                        │
                      │   VA  ──►  AwP  ──►  A4AA  ──┬──► AHE  │
                      │                              └──► A4MC │
                      └───────────────────▲────────────────────┘
                                          │
                                          │ Native Adapter Lane
                                          │ (ACP, RPC, CLI, stdio)
                                          │
                      ┌───────────────────▼────────────────────┐
                      │             RUNTIME LAYER              │
                      │         "Strategy Down" (↓)            │
                      │                                        │
                      │   ACA  ──►  AOR  ──►  FL   ──►  FLR    │
                      │                        │               │
                      │                 Host Execution         │
                      └───────────────────▲────────────────────┘
                                          │
                      ┌───────────────────┴────────────────────┐
                      │           SHARED FOUNDATION            │
                      │                                        │
                      │       A4MP  │  CL  │  MT  │  ACOP       │
                      └────────────────────────────────────────┘
```

### 1. Capabilities Up (Agent Layer)
*The native agent is maximal.* Bottom-up adapters meet agent engines where they are. Rather than constraining agents to an artificial lowest common denominator, Silverboom projects discover and lower native capabilities (tool calling, streaming, permissions, context hooks, channels) into unified protocols:
- **`Virtual-Agent` (VA)**: Profile custody, tamper-evident registry sealing, and CLI persona management.
- **`Agents-With-Profiles` (AwP)**: Behavioral transformations turning base agents into specialized virtual agents via declarative overlays.
- **`Adapter-For-All-Agents` (A4AA)**: Universal adapter sidecar across ACP (Agent Client Protocol 3.x), RPC, CLI, and serve lanes with PTY process supervision.
- **`Hook-Engine` (AHE)**: Formal agent lifecycle hook DSL, type checker, and harness installation planner.
- **`A4MC`**: Multi-channel messenger adapter bridging Telegram, Slack, Discord, and signed webhooks onto normalized channel contracts.

### 2. Strategy Down (Runtime Layer)
*The runtime language is maximal.* Top-down orchestration executes collaboration contracts and enforces organizational guardrails:
- **`Acativa` (ACA)**: Compiles multi-agent collaboration strategies into immutable plans executed as durable state machines on SQLite (WAL).
- **`AgentOps-Runtime` (AOR)**: Models development workflows as registered process gates (handoffs, regression checks, payload budgets, resource exclusivity).
- **`Fairliny-Gateway` (FL)**: Unified model gateway aggregating provider adapters, credential leases, and real-time usage metering.
- **`Fairliny-Registrar` (FLR)**: Registration-based MCP service registry and union tool catalog dispatcher over an authenticated loopback boundary reached through per-caller stdio connectors.

### 3. Shared Foundation
Cross-cutting infrastructure services powering both directions:
- **`Adapters-For-Model-Providers` (A4MP)**: Type-safe SDK with ~240 provider profiles and wire codecs for OpenAI and Anthropic dialects.
- **`Credential-Lease` (CL)**: Ephemeral, process-bound, revocable credential leases backed by OS Keychain custody.
- **`Metera` (MT)**: Deterministic token usage detection, provider balance monitoring, and journal accounting.
- **`ACOP`**: Conversation artifact operators for cross-agent forensic search, native format transformation, redaction, and snapshotting.

---

## Target Audiences & Use Cases

| Target Persona | Key Pain Points | Primary Silverboom Components | Concrete Value Realized |
|---|---|---|---|
| **AI Harness & IDE Builders** | Fragmentation across proprietary CLI flags, PTY handling, and Agent Client Protocol (ACP) versions. | `a4aa`, `a4mp`, `flr`, `ahe` | Single lane-erased adapter across 17 agent dialects; unified MCP tool dispatching; zero process zombie leaks. |
| **Multi-Agent Systems Architects** | Fragile agent loops, state loss upon process crash, runaway loops, unverified progress claims. | `acativa`, `aor`, `awp` | Deterministic compiled plans; durable SQLite state machines; mandatory durable-`HandoffIndex` gates; hash-chained audit trails. |
| **Enterprise Platform Ops & FinOps** | Leaked long-lived API keys, unbudgeted token consumption, multi-provider outages. | `fairliny`, `credential-lease`, `metera`, `a4mp` | Process-bound revocable credential leases; zero-leak Keychain custody; real-time token metering; Prometheus telemetry. |
| **Agentic Tooling & MCP Developers** | Tool name collisions across multiple MCP servers; exposing local tools securely to web agents. | `flr`, `ahe` | Single authenticated MCP endpoint; conflict fail-closed validation; daemon lifecycle management. |
| **Autonomous Developers & Power Users** | Managing distinct persona configurations; lost context across Claude, Codex, Cursor; leaking secrets in logs. | `va`, `acop`, `a4mc` | Tamper-sealed persona switching (`va`); grep search and in-place secret redaction across chat stores (`acop`). |

---

## Product Lines & Composable Solution Bundles

Silverboom is organized into **five composable product lines across thirteen repositories**. Embed individual Rust crates directly in-process, or isolate components behind stdio/HTTP sidecars and WebAssembly decision kernels:

| Product Line | Core Repositories & Crates | Integration Mode & License Boundary | Solution Focus |
|---|---|---|---|
| **1. Agent Supervision, Profiles & Hooks** | `a4aa`, `agents-with-profiles`, `virtual-agent`, `ahe` | **In-Process Library (`Apache-2.0`)** or `a4aa serve` / `va serve` sidecar | Multi-agent ACP/PTY/RPC/Serve supervision, role overlays, tamper-sealed profile custody, lifecycle hook DSL. |
| **2. Model Provider Access & Zero-Trust Custody** | `a4mp`, `credential-lease` | **In-Process Library (`Apache-2.0`)** | Typed multi-provider LLM access (~240 profiles), OS Keychain ephemeral PID/epoch-bound credential leases. |
| **3. Metering, Forensics & Messenger Channels** | `metera` (`token-usage-detector`, `balance-detector`, `agent-statistics`, `metera-sdk`), `acop`, `a4mc` | **In-Process Library (`Apache-2.0`)** or `metera-wasm` kernel | Deterministic token & quota tracking, offline transcript search/redaction/transforms, IM channel contracts. |
| **4. Multi-Agent Strategy Compiler & Process Gates** | `acativa` (`acativa-sdk` / `acativa-wasm`), `aor` | **Runtime Library (`AGPL-3.0`)** or **Isolated Sidecar / Wasm Kernel** | Content-addressed workflow compilation, durable SQLite WAL state machines, evidence-bound development gates. |
| **5. Unified Model & MCP Service Gateways** | `fairliny-gateway`, `fairliny-registrar` | **Daemon / Sidecar (`AGPL-3.0`, `stdio` / loopback `HTTP`)** | Forwarding-only LLM gateway with live metering hooks; fail-closed MCP union tool dispatcher. |

### Minimal `Cargo.toml` & Sidecar Composition Recipes

- **Line 1 — Agent Supervision, Behavioral Profiles & Hooks (`Apache-2.0` In-Process Bundle)**:
  Disable `default-features` on `agents-with-profiles` when embedding in a Rust host to pull in only the dialect crate(s) you target instead of all 17 agents:
  ```toml
  [dependencies]
  a4aa = "0.5"
  agents-with-profiles = { version = "0.2", default-features = false }
  a4aa-codex = "0.5"
  virtual-agent = "0.1"
  ahe = "0.1"
  ```

- **Line 2 — Model Provider Access & Zero-Trust Custody (`Apache-2.0` In-Process Bundle)**:
  ```toml
  [dependencies]
  a4mp = { version = "0.4", default-features = false, features = ["reqwest-transport"] }
  credential-lease = "0.3"
  ```

- **Line 3 — Usage Metering, Session Forensics & Messenger Channels (`Apache-2.0` In-Process / Wasm Bundle)**:
  Two published-version constraints shape this recipe: crates.io publishes `a4mc` only at `0.1` (the `a4mc-telegram`/`a4mc-discord`/`a4mc-slack`/`a4mc-webhook` dialects likewise start at `0.1`), and `metera-sdk 0.2`'s default `host` feature — the wasmi kernel runtime — pins `wasmi =2.0.0`, a version yanked upstream that a fresh lockfile can never select. The yanked release and upstream tag `v2.0.0` are the identical source, so a `[patch.crates-io]` git pin satisfies the requirement and keeps `host` — the `Kernel` API — in the bundle:
  ```toml
  [dependencies]
  token-usage-detector = "0.3"
  balance-detector = "0.3"
  metera-sdk = "0.2"
  acop = "0.2"
  a4mc = "0.1"
  serde_json = "1"

  # wasmi 2.0.0 is yanked on crates.io; the upstream tag is the
  # identical source, so the patch satisfies metera-sdk's =2.0.0 pin.
  [patch.crates-io]
  wasmi = { git = "https://github.com/wasmi-labs/wasmi", tag = "v2.0.0" }
  ```
  The published `metera-sdk` package ships the kernel blob as `wasm/metera.wasm` — copy it into your crate (it also lands at `vendor/metera-sdk/wasm/metera.wasm` under `cargo vendor`), then one invocation runs the kernel in-process:
  ```rust
  // Kernel::new parses the module, checks sb_abi_version and binds the
  // memory/alloc/call/release exports; call() envelopes each request.
  let mut kernel = metera_sdk::Kernel::new(include_bytes!("metera.wasm"))?;
  let catalog = kernel.call("describe", serde_json::json!({}))?;
  // catalog → {"protocol":"metera.kernel.v1","abi":1,"version":"0.1.0",
  //            "operations":["describe","store.schema","store.plan",
  //            "store.decode","store.normalize","store.advance",
  //            "window.project","attribution.aggregate",
  //            "dimensions.aggregate"]}
  ```

- **Lines 4 & 5 — Multi-Agent Strategy, Process Gates & Service Gateways (`AGPL-3.0` Runtime / Sidecar Boundary)**:
  Hosts compatible with `AGPL-3.0-or-later` can embed `acativa`, `aor`, `fairliny-gateway`, and `fairliny-registrar` directly as Rust libraries. Permissive or commercial hosts preserve license isolation by spawning `acativa serve`, `aor serve`, or `fairliny serve` over their documented NDJSON `stdio` sidecar interfaces, or by running `flr serve`/`flr service` behind its authenticated loopback boundary reached through `flr connector` (or embedding `acativa-sdk` / `acativa-wasm`).

---

## 5-Minute Quickstart

Get up and running with Silverboom's core capabilities in five simple steps.

### Prerequisites
- **Rust Toolchain**: Rust 1.85+ for most crates (1.89+ for `Credential-Lease`; 1.95+ for `Acativa`, `Fairliny-Gateway`, `Fairliny-Registrar`, `Metera`, `A4MC`).
- **macOS / Linux**: Terminal environment with standard Unix utilities (`bash`, `zsh`, `curl`).

### Step 1: Probe Your Machine and Initialize Profile Custody
Detect existing agent CLIs (Claude Code, Cursor, Codex, OpenCode, Pi) and create a tamper-sealed registry:

```sh
# Build and run the Virtual-Agent custody CLI
cd Virtual-Agent && cargo build --release
alias va="./target/release/va"

# Probe local environment for installed agent harnesses
va find

# Initialize custody directory (~/.virtual-agent)
va init

# Add a virtual agent profile using a built-in preset (codex, cursor, dsh, hermes, opencode, pi)
# (every sanctioned write reseals the registry automatically)
va profile add dev-reviewer --preset opencode
```

### Step 2: Supervise an Agent via Universal Adapter
Execute or serve any agent through a standardized JSON-RPC sidecar:

```sh
cd ../Adapter-For-All-Agents && cargo build --release
alias a4aa="./target/release/a4aa"

# Launch a4aa in supervisor sidecar mode (NDJSON over stdio)
a4aa serve
```
Send a JSON-RPC `session/open` request using an `AgentSpec` over stdin (pass `--trust-host-env` to `a4aa serve` when trusted local hosts use `"inheritAll"`). The Claude adapter (`a4aa-claude`) drives Claude Code over its native stream-json CLI mode — one child process per turn, the prompt as a `stream-json` user message on stdin — the materialized spec is:
```json
{"jsonrpc":"2.0","id":1,"method":"session/open","params":{"spec":{"id":"claude","lane":"cli","command":{"program":"claude","args":[],"env":{"sanitized":{"inherit":[],"set":{}}}},"args":["--print","--input-format","stream-json","--output-format","stream-json","--verbose","--include-partial-messages","--model","{model}","--effort","{effort}","--permission-mode","{permission}","--append-system-prompt","{instructions}"],"promptChannel":"stdin","resumeArgs":["--resume","{sessionId}"],"stdinTemplate":{"type":"user","message":{"role":"user","content":[{"type":"text","text":"{prompt}"}]}},"jsonLines":true,"sessionIdPath":"session_id","resultSelector":"result","resultPath":"result","permissionModes":["default","manual","acceptEdits","plan","auto","dontAsk","bypassPermissions"]},"cwd":"/path/to/MyProject"}}
```
The `{model}`, `{effort}`, `{permission}` and `{instructions}` placeholders resolve per turn from `session/open` `options` and `session/prompt` fields; an argument whose placeholder resolves empty is dropped together with the flag preceding it.

### Step 3: Unify Local MCP Tools with Fairliny-Registrar
Aggregate multiple Model Context Protocol (MCP) servers into a single authenticated loopback endpoint:

```sh
cd ../Fairliny-Registrar && cargo build --release
alias flr="./target/release/flr"

# Create a minimal services.toml registration (or reference presets/subagents.toml).
# The backend child must speak the declared bounded framed protocol — the
# repository ships `flr-stub-backend`, a compatible echo child built by the
# same cargo build, which answers every call for a smoke run.
cat << 'EOF' > services.toml
[server]
name = "mcp-gateway"
version = "0.1.0"

[[service]]
name = "calculator"
callers = ["dev-reviewer"]
[service.backend]
program = "./target/release/flr-stub-backend"
args = []
protocol = "flr.stdio.v1"
invoke = ["echo", "{request}"]

[[service.tools]]
name = "calculate"
description = "Basic arithmetic solver"
input_schema_json = '{"type":"object","additionalProperties":false,"properties":{"expr":{"type":"string"}},"required":["expr"]}'
EOF

# Launch the unified MCP catalog daemon (foreground; `flr service start` runs detached)
flr serve --config services.toml
```
`flr` verifies tool names across registered servers and fails closed on collisions. It binds numeric loopback on a random port and publishes per-caller ephemeral bearer tokens through owner-only private discovery under the state root — admitted callers attach `flr connector --caller <provider>` as a stdio MCP server rather than configuring a fixed URL or static token:

```sh
flr connector --caller dev-reviewer
```
The connector speaks ordinary MCP stdio JSON-RPC to its caller. After `initialize`, a `tools/call` routed to the registration returns the backend's reply — the stub echoes the call envelope inside `structuredContent`:
```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"0.0.0"}}}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"calculate","arguments":{"expr":"2+2"}}}
```
```json
{"jsonrpc":"2.0","id":2,"result":{"content":[{"type":"text","text":"{\"args\":[\"echo\",\"{\\\"name\\\":\\\"calculate\\\",\\\"arguments\\\":{\\\"expr\\\":\\\"2+2\\\"},\\\"caller\\\":{\\\"providerId\\\":\\\"dev-reviewer\\\"}}\"],\"request\":{\"name\":\"calculate\",\"arguments\":{\"expr\":\"2+2\"},\"caller\":{\"providerId\":\"dev-reviewer\"}},\"marker\":\"\"}"}],"structuredContent":{"args":["echo","{\"name\":\"calculate\",\"arguments\":{\"expr\":\"2+2\"},\"caller\":{\"providerId\":\"dev-reviewer\"}}"],"request":{"name":"calculate","arguments":{"expr":"2+2"},"caller":{"providerId":"dev-reviewer"}},"marker":""},"isError":false}}
```
An ordinary MCP stdio server cannot be registered as a backend directly — front it with a host-supplied adapter process that speaks the declared framed protocol (`{"protocol","id","workflowId","method":"execute","args":[invoke argv with {request} substituted]}` per stdin line, one matching reply per stdout line).

### Step 4: Issue an Ephemeral Credential Lease into the Gateway
Protect upstream LLM keys with time-bounded, revocable leases instead of leaking raw API keys into environment variables. The custody owner mints a fresh, process-bound lease through the `credential-lease` API and hands its `CredentialHandoff` projection to the gateway over a process-local channel — an inherited read-only file descriptor named by `FAIRLINY_HANDOFF_FD` — never a file, argument or environment value. A handoff document is always *minted* by custody at spawn time: it carries the lease's duration bound and epoch, and the sidecar stamps its own deadline from the serialized bound when it rebuilds the lease. The closed-schema parse checks structure and field values only — an edit that preserves both still parses, and a verbatim copy rebuilds into a working lease while the custody epoch stays live and its credentials unexpired. The process-local carrier narrows *delivery* — the bytes never touch a file, argument or environment value — but cannot stop a process that reads them from copying them. The binding controls are the stamped deadline and epoch rotation, which revokes every outstanding lease — copies included — at once:

```sh
cd ../Credential-Lease && cargo build --release
# Exercise the deterministic handoff fixture end-to-end
cargo test --test handoff_flow

# Build the gateway binary and write the routing table *before* the spawn:
# `fairliny serve` reads FAIRLINY_CONFIG at startup, so a config written
# afterwards would leave the child running an empty route set.
# The matching revision is the upstream nightly head at commit
# 207a9a5f503c028b17caab6c2f68e1cd2113cd36 — its scoped-lease resolver
# enforces the credentialId authorizations below (a scope the handoff
# cannot satisfy fails closed), and its committed Cargo.lock resolves
# credential-lease 0.3.0 while pinning the wasmi 2.0.0 the metering
# path requires; wasmi 2.0.0 is yanked upstream, so a fresh resolution
# cannot select it, but a locked build reuses the pinned entry and
# compiles clean.
cd ../Fairliny-Gateway && git checkout 207a9a5f503c028b17caab6c2f68e1cd2113cd36 && cargo build --release --locked
cat << 'EOF' > routes.json
{
  "upstreamDeadlineSecs": 30,
  "credentialScopes": {
    "anthropic-key": ["11111111-1111-4111-8111-111111111111"],
    "deepseek-key": ["33333333-3333-4333-8333-333333333333"]
  },
  "routes": [
    {
      "model": "claude-sonnet-5-5",
      "provider": "anthropic",
      "upstreamModel": "claude-sonnet-5-5",
      "protocol": "anthropic-messages",
      "auth": "api-key",
      "credentialScope": "anthropic-key"
    },
    {
      "model": "deepseek-chat",
      "provider": "deepseek",
      "upstreamModel": "deepseek-chat",
      "protocol": "openai-chat-completions",
      "auth": "api-key",
      "credentialScope": "deepseek-key"
    }
  ]
}
EOF
mkdir -p fairliny-state
```

```rust
// In the custody-owning host — mint the lease, project the handoff, spawn.
// The host declares no fairliny-gateway dependency: published
// fairliny-gateway 0.1 transitively pins the yanked wasmi =2.0.0 (through
// agent-statistics → acop-usage-source → metera-sdk's default `host`
// feature), so a fresh host lockfile cannot resolve it. The custody
// boundary is the handoff document's schema, so the host declares the
// same ProviderCredential family and file epoch source the locked
// gateway build parses — this set resolves clean from a fresh lockfile:
//
//   [dependencies]
//   anyhow = "1"
//   credential-lease = "0.3"
//   credential-lease-keychain = "0.1"
//   libc = "0.2"
//   uuid = { version = "1", features = ["v4"] }
//
//   [target.'cfg(target_os = "macos")'.dependencies]
//   block2 = "0.6"
//   core-foundation = "0.10"
//   objc2 = "0.6"
//   objc2-foundation = "0.3"
//   objc2-local-authentication = { version = "0.3", features = ["LAContext", "block2"] }
use block2::RcBlock;
use core_foundation::base::{CFType, CFTypeRef, TCFType};
use credential_lease::lease::CredentialLease;
use credential_lease::{CredentialKind, LeaseEpochSource, LeasedCredential, SecretBytes};
use credential_lease_keychain::{
    AddItemOutcome, Keychain, KeychainAuthContext, KeychainItemQuery,
};
use objc2::runtime::Bool;
use objc2_foundation::{NSError, NSString};
use objc2_local_authentication::{LAContext, LAPolicy};
use std::collections::BTreeMap;
use std::io::Write;
use std::os::fd::IntoRawFd;
use std::os::unix::process::CommandExt;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::sync::Arc;
use std::time::Duration;

// The kind family the locked gateway build consumes — ApiKey | Bearer,
// one kind per a4mp mechanism a provider handoff can carry. The schema
// string is the custody boundary: a document minted under it parses
// identically in the spawned `fairliny` process.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum ProviderCredential {
    ApiKey,
    Bearer,
}

impl CredentialKind for ProviderCredential {
    const HANDOFF_SCHEMA: &'static str =
        "fairliny.provider-credentials.handoff.v1";
    fn as_str(self) -> &'static str {
        match self {
            Self::ApiKey => "api-key",
            Self::Bearer => "bearer",
        }
    }
    fn from_str(value: &str) -> Option<Self> {
        match value {
            "api-key" => Some(Self::ApiKey),
            "bearer" => Some(Self::Bearer),
            _ => None,
        }
    }
}

// The file epoch source — the same contract the gateway's own
// FileEpochSource follows: the file holds the active epoch UUID and is
// re-read on every resolve, so owner rotation revokes with no cached
// authorization window.
struct FileEpochSource {
    path: PathBuf,
}

impl FileEpochSource {
    fn new(path: impl Into<PathBuf>) -> Self {
        Self { path: path.into() }
    }
}

impl LeaseEpochSource for FileEpochSource {
    fn active_epoch(&self) -> anyhow::Result<Option<String>> {
        match std::fs::read_to_string(&self.path) {
            Ok(text) => {
                let epoch = text.trim();
                Ok((!epoch.is_empty()).then(|| epoch.to_owned()))
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
            Err(error) => Err(error.into()),
        }
    }
}

// The paths the child consumes — `Command::new` resolves PATH entries but
// never shell aliases, so spawn the built executable by its real path.
let fairliny_bin = "/abs/path/to/Fairliny-Gateway/target/release/fairliny";
let routes_path = PathBuf::from("/abs/path/to/Fairliny-Gateway/routes.json");
let state_root = PathBuf::from("/abs/path/to/Fairliny-Gateway/fairliny-state");
let epoch_file = PathBuf::from("/tmp/agent-epoch.sig");

// The custody owner's revocation channel: the file holds one canonical
// UUID the owner alone rotates — FileEpochSource re-reads it on every
// resolve. Mint a fresh UUID only when the file has no live epoch:
// republishing a rotated-out value would un-revoke the leases it killed.
let epoch_source: Arc<dyn LeaseEpochSource> =
    Arc::new(FileEpochSource::new(&epoch_file));
let epoch = match epoch_source.active_epoch()? {
    Some(active) => active,
    None => {
        let fresh = uuid::Uuid::new_v4().to_string();
        std::fs::write(&epoch_file, format!("{fresh}\n"))?;
        fresh
    }
};

// macOS custody setup, owned by the host: the backend only carries an
// already-authorized LAContext into SecItem and never prompts itself, so
// the host evaluates the device-owner policy first. The reply block
// lands asynchronously on a private framework queue — the channel
// bridges it back, and a denial stops the walkthrough here, before any
// enrollment or lookup touches custody.
let la_context = unsafe { LAContext::new() };
let (tx, rx) = mpsc::channel::<std::result::Result<(), String>>();
let reply = RcBlock::new(move |success: Bool, error: *mut NSError| {
    let verdict = if success.as_bool() {
        Ok(())
    } else {
        Err(unsafe { error.as_ref() }
            .map(|error| error.localizedDescription().to_string())
            .unwrap_or_else(|| "owner authorization refused".to_owned()))
    };
    let _ = tx.send(verdict);
});
unsafe {
    la_context.evaluatePolicy_localizedReason_reply(
        LAPolicy::DeviceOwnerAuthentication,
        &NSString::from_str("unlock the provider credential custody"),
        &reply,
    );
}
rx.recv()
    .expect("the policy reply always lands")
    .map_err(|refusal| anyhow::anyhow!("custody authorization denied: {refusal}"))?;
let authorized_context = unsafe {
    CFType::wrap_under_get_rule(&*la_context as *const LAContext as CFTypeRef)
};
let context = KeychainAuthContext::from_cf_type(authorized_context);
let keychain = Keychain::selected().expect("a usable platform store");
let query = KeychainItemQuery::new("silverboom.providers", "anthropic-main")?;

// One-time enrollment: the host supplies the secret once (here from an
// operator-provided environment variable) and the backend writes a
// user-presence-protected item — a rerun reports Duplicate and reads on,
// so this walkthrough is safe to repeat.
if let Ok(seed) = std::env::var("ANTHROPIC_API_KEY") {
    let secret = SecretBytes::try_from_string(seed)?;
    match keychain.add_item(&context, &query, &secret)? {
        AddItemOutcome::Added | AddItemOutcome::Duplicate => {}
    }
}
let secret = keychain
    .copy_secret(&context, &query)?
    .expect("anthropic-main is enrolled in custody");   // SecretBytes — never a literal

let mut credentials = BTreeMap::new();
credentials.insert(
    ProviderCredential::ApiKey,
    vec![LeasedCredential::new(
        "11111111-1111-4111-8111-111111111111".to_owned(), // authorized by the "anthropic-key" scope in routes.json
        secret,
        None,
    )?],
);
let lease = CredentialLease::new(
    credentials,
    Duration::from_secs(1800),                // the duration bound the mint stamps
    epoch,                                    // the live epoch read from the owner's file
    epoch_source,                             // same file FAIRLINY_EPOCH_FILE names
)?;
let document = lease.handoff_projection()?.to_json()?;
// The document crosses on one inherited read-only descriptor — a pipe,
// never a disk file; descriptor numbers below 3 are refused:
let (read_end, mut write_end) = std::io::pipe()?;
write_end.write_all(document.expose_bytes())?;
drop(write_end);
let handoff_fd = read_end.into_raw_fd();
let mut child = unsafe {
    Command::new(fairliny_bin)
        .arg("serve")
        .env("FAIRLINY_CONFIG", &routes_path)
        .env("FAIRLINY_STATE_ROOT", &state_root)
        .env("FAIRLINY_HANDOFF_FD", "3")
        .env("FAIRLINY_EPOCH_FILE", &epoch_file)
        // The raw enrollment key never crosses to the child — the secret
        // reaches the gateway only through the handoff descriptor.
        .env_remove("ANTHROPIC_API_KEY")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .pre_exec(move || {
            // Descriptor 3 must survive the exec: dup2 clears close-on-exec
            // on the *new* number, but dup2(3, 3) is a no-op — when the
            // pipe's read end already landed on 3 its flag must be cleared
            // explicitly or the child inherits nothing.
            if handoff_fd == 3 {
                let flags = libc::fcntl(handoff_fd, libc::F_GETFD);
                if flags == -1
                    || libc::fcntl(handoff_fd, libc::F_SETFD, flags & !libc::FD_CLOEXEC) == -1
                {
                    return Err(std::io::Error::last_os_error());
                }
            } else if libc::dup2(handoff_fd, 3) == -1 {
                return Err(std::io::Error::last_os_error());
            }
            Ok(())
        })
        .spawn()?
};
```

### Step 5: Route Model Calls with Live Token Metering
The `fairliny` model gateway runs `metera` usage accounting beside every forward. The Step 4 spawn already launched `fairliny serve` against `routes.json` with the fresh handoff on descriptor 3 and the shared epoch file under `FAIRLINY_EPOCH_FILE`. `api-key`/`bearer` routes require a declared credential scope naming the `credentialId`s the handoff may carry — the `anthropic-key` scope resolves only because the document carries the authorized `credentialId`, and a scope the handoff lacks fails closed rather than borrowing another credential. Requests and replies are one JSON object per line on stdio — the host drives the exchange over the handles the spawn piped, and the body's `model` names the outward route:
```rust
use std::io::{BufRead, BufReader, Write};

let mut gateway_in = child.stdin.take().expect("the piped stdin");
let mut gateway_out = BufReader::new(child.stdout.take().expect("the piped stdout"));
let mut reply = String::new();

// chat.complete — one request line on stdin, its reply line on stdout.
// The raw JSON goes as a "{}" argument: a literal `{` inside the format
// string itself would be parsed as a format placeholder and not compile.
writeln!(gateway_in, "{}", r#"{"id":1,"method":"chat.complete","params":{"dialect":"anthropic-messages","body":{"model":"claude-sonnet-5-5","max_tokens":256,"messages":[{"role":"user","content":"ping"}]},"agent":"claude-code"}}"#)?;
gateway_in.flush()?;
gateway_out.read_line(&mut reply)?;
```
*Reply*: `{"id":1,"result":{"body":{...},"losses":[]}}` (or `{"id":1,"error":"adapter: credentials: credential_lease_unavailable"}` when no lease was handed over). Metrics are collected locally and returned as Prometheus/OpenMetrics text by the `metrics.exposition` method — the reply carries it under `result.exposition` beside the OpenMetrics `contentType`; the host owns any HTTP listener that mounts it; `fairliny` opens no socket. A second write and read on the same pipes:
```rust
writeln!(gateway_in, "{}", r#"{"id":2,"method":"metrics.exposition"}"#)?;
gateway_in.flush()?;
reply.clear();
gateway_out.read_line(&mut reply)?;
```
*Reply*: `{"id":2,"result":{"contentType":"text/plain; version=0.0.4","exposition":"<the text below>"}}` — after the completed call, `result.exposition` holds the settled usage series and admission counters:
```text
# HELP metera_gateway_agent_requests_total Requests the local LLM gateway handled, per day and calling agent.
# TYPE metera_gateway_agent_requests_total counter
metera_gateway_agent_requests_total{agent="claude-code",day="2026-11-22"} 1
# HELP metera_gateway_model_requests_total Requests the local LLM gateway handled, per day and model.
# TYPE metera_gateway_model_requests_total counter
metera_gateway_model_requests_total{day="2026-11-22",model="claude-sonnet-5-5"} 1
# HELP metera_usage_tokens Token totals the usage journal retains, by host-bound source, model and token kind.
# TYPE metera_usage_tokens gauge
metera_usage_tokens{kind="input",model="Others",source="source:fairliny.gateway#1"} 9
metera_usage_tokens{kind="output",model="Others",source="source:fairliny.gateway#1"} 21
# EOF
```

The second route in `routes.json` demonstrates the scope boundary: `deepseek-key` authorizes only `credentialId` `33333333-…`, which this handoff does not carry, so a request for that route fails closed rather than borrowing the anthropic credential:
```rust
writeln!(gateway_in, "{}", r#"{"id":3,"method":"chat.complete","params":{"dialect":"openai-chat-completions","body":{"model":"deepseek-chat","max_tokens":64,"messages":[{"role":"user","content":"ping"}]},"agent":"claude-code"}}"#)?;
gateway_in.flush()?;
reply.clear();
gateway_out.read_line(&mut reply)?;
```
*Reply*: `{"id":3,"error":"adapter: credentials: credential_lease_unavailable"}` — the `deepseek-key` slot holds no credential the handoff minted, so the route refuses until custody adds that `credentialId` to the handoff.

---

## Documentation Index

Explore the comprehensive guides tailored to your specific integration needs:

1. **[User Problem Scenarios (user-scenarios.md)](user-scenarios.md)**
   Step-by-step walkthroughs of 6 critical real-world challenges:
   - *Scenario 1: The Fragmentation Trap* — Unifying diverse agent CLIs and protocols.
   - *Scenario 2: The Runaway Token & Secret Leak* — Ephemeral credential custody & token metering.
   - *Scenario 3: The Brittle Multi-Agent Loop* — Durable state machines & mandatory process gates.
   - *Scenario 4: The MCP Tool Sprawl* — Securing and multiplexing multiple MCP servers.
   - *Scenario 5: Persona Custody & Transcript Forensics* — Cross-agent search, redaction, and migration.
   - *Scenario 6: Mobile Chat-Ops* — Telegram messenger channel bridging for remote agents.

2. **[Infrastructure Component Matrix (infrastructure-matrix.md)](infrastructure-matrix.md)**
   Deep technical reference for all 13 member repositories, detailing user problems solved, architectural synergies, configuration schemas, and error behaviors across the Agent, Runtime, and Shared layers.

3. **[CLI, Wire Protocols & Extension Ports (cli-and-protocols.md)](cli-and-protocols.md)**
   Exhaustive command-line options for the ten shipped CLIs (`acativa`, `acop`, `a4aa`, `a4aa-dsh`, `ahe`, `aor`, `awp`, `fairliny`, `flr`, `va`), specifications for the NDJSON/JSON-RPC sidecar protocols, extension port traits, and environment variable references.
