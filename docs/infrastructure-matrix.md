---
---
# Silverboom Infrastructure Component Matrix

Technical reference for all thirteen repositories in the **Silverboom** ecosystem, grouped by **Agent Layer ("Capabilities Up")**, **Runtime Layer ("Strategy Down")**, and **Shared Infrastructure Foundation**.

---

## Architectural Index

| Project Name | Code | Layer | Crates & Packages | Primary Binary / Role | License |
|---|---|---|---|---|---|
| [Virtual-Agent](#1-virtual-agent-va) | `VA` | Agent | `virtual-agent` | `va` CLI / Profile custody & failover session facade | Apache-2.0 |
| [Agents-With-Profiles](#2-agents-with-profiles-awp) | `AwP` | Agent | `agents-with-profiles` | `awp` CLI & lib / Declarative virtual agent definitions | Apache-2.0 |
| [Adapter-For-All-Agents](#3-adapter-for-all-agents-a4aa) | `A4AA` | Agent | `a4aa`, `a4aa-dialects`, `a4aa-dsh`, 17 dialect crates | `a4aa` CLI / Process supervision sidecar across ACP/RPC/CLI/serve | Apache-2.0 |
| [Hook-Engine](#4-hook-engine-ahe) | `AHE` | Agent | `ahe` | `ahe` CLI / Lifecycle hook DSL & harness planner | Apache-2.0 |
| [Adapters-for-Messenger-Channels](#5-adapters-for-messenger-channels-a4mc) | `A4MC` | Agent | `a4mc`, `a4mc-telegram`, `a4mc-discord`, `a4mc-slack`, `a4mc-webhook` | Messenger channel contract & per-platform dialect crates | Apache-2.0 |
| [Acativa](#6-acativa-aca) | `ACA` | Runtime | `acativa`, `acativa-sdk`, `acativa-wasm` | `acativa` CLI / Strategy compiler & SQLite state engine | AGPL-3.0 |
| [AgentOps-Runtime](#7-agentops-runtime-aor) | `AOR` | Runtime | `aor`, `aor-runtime`, `aor-store`, `aor-migrate`, 8 gate crates | `aor` CLI / Registered development workflow process gates | AGPL-3.0 |
| [Fairliny-Gateway](#8-fairliny-gateway-fl) | `FL` | Runtime | `fairliny-gateway` | `fairliny` CLI / Unified model gateway with live metering | AGPL-3.0 |
| [Fairliny-Registrar](#9-fairliny-registrar-flr) | `FLR` | Runtime | `fairliny-registrar` | `flr` CLI / MCP union catalog dispatcher & daemon | AGPL-3.0 |
| [Adapters-For-Model-Providers](#10-adapters-for-model-providers-a4mp) | `A4MP` | Shared | `a4mp` | Common model provider access layer (~240 catalog profiles) | Apache-2.0 |
| [Credential-Lease](#11-credential-lease-cl) | `CL` | Shared | `credential-lease`, `credential-lease-keychain` | Ephemeral, revocable, process-bound credential leases | Apache-2.0 |
| [Metera](#12-metera-mt) | `MT` | Shared | 7 crates (token/balance detectors, `agent-statistics`, `collection-store`, `acop-usage-source`, `metera-sdk`, `metera-wasm`) | Usage metering, token parsing, and journal accounting | Apache-2.0 |
| [Agent-Context-Operators](#13-agent-context-operators-acop) | `ACOP` | Shared | `acop`, `acop-cli`, `acop-usage-core`, 13 codec crates | `acop` CLI / Offline conversation forensics, transforms & redaction | Apache-2.0 |

---

## 1. Agent Layer ("Capabilities Up")

### 1. Virtual-Agent (`va`)
- **Code**: `VA`
- **License**: Apache-2.0
- **Repository**: `github.com/Unka-Malloc/Virtual-Agent`
- **User Problem Solved**:
  Developers frequently need to run multiple specialized agent roles (e.g. security reviewer, frontend designer, unit test writer) on a single workstation without manually editing config files, overwriting prompts, or risking out-of-band tampering.
- **Key Capabilities**:
  - `va --data-root <dir> list` reads `registry.json` from the selected directory. Without the flag, `va` uses an absolute `VIRTUAL_AGENT_HOME` or defaults to `~/.virtual-agent`.
  - Machine probing (`va find`) to detect installed agent harnesses (Claude, Cursor, Codex, OpenCode, Pi).
  - Built-in canonical presets (`va profile add <name> --preset <preset_id>` with presets: `codex`, `cursor`, `dsh`, `hermes`, `opencode`, `pi`).
  - Tamper-evident sealing: every sanctioned write seals `registry.json` (FNV-1a content hash in `registry.seal.json` + sealed copy `registry.sealed.json`); a side-channel edit is refused at load, rolled back, and archived as an `integrity-violation` snapshot. `va seal` blesses a reviewed file; `va check` diffs live bindings against `baseline.json` chains.
  - Session facade (`va serve`) wrapping `a4aa serve` with binding-chain resolution and custody sealing.
- **Integration Modes**:
  - *CLI*: `va list`, `va show <agent\|profile\|binding> <id>`, `va profile add`, `va set`, `va edit`, `va seal`, `va snapshots`, `va restore`, `va revert`, `va check`, `va run`, `va resolve`.
  - *Rust SDK*: Embed `virtual_agent::custody::Store` to programmatically manage profiles.
  - *Sidecar*: `va serve --data-root <dir> --adapter-bin <path>` hosts an `a4aa.v1` JSON-RPC endpoint. The adapter flag overrides `runtime.adapter_program` in a trusted `--config` file.
- **Configuration Schema** (registry document — `deny_unknown_fields`, camelCase):
  ```json
  {
    "agents": {"opencode-auto": {"id": "opencode-auto", "lane": "cli", "command": {"program": "opencode"}}},
    "profiles": {
      "security-reviewer": {
        "agent": "opencode-auto",
        "model": "claude-sonnet-5-5",
        "instructions": "You are a senior Rust security auditor...",
        "env": {"RUSTFLAGS": "-D warnings"}
      }
    },
    "bindings": {
      "review": {"profile": "security-reviewer", "fallbacks": ["other-profile"]}
    }
  }
  ```

---

### 2. Agents-With-Profiles (`awp`)
- **Code**: `AwP`
- **License**: Apache-2.0
- **Repository**: `github.com/Unka-Malloc/Agents-with-Profiles`
- **User Problem Solved**:
  Base agent harnesses (Claude Code, Cursor) are general-purpose. Turning them into specialized domain agents requires complex prompt engineering, tool mounting, and permission rules that are difficult to reproduce across different developer machines.
- **Key Capabilities**:
  - Declarative virtual agent definitions combining base agent specifications with overlays for persona, models, environment, and MCP tool bindings.
  - Mechanism adaptation planner (`awp materialize --dialect <agent>`): translates a profile's `mechanisms` declarations into an a4aa adaptation plan for a target agent dialect.
  - Strict profile validation (`awp validate`) loading the document and checking overlays before execution.
- **Integration Modes**:
  - *CLI*: `awp inspect`, `awp validate`, `awp resolve`, `awp run --config <doc> (--profile <id> | --binding <name>) [--prompt <text>]`, `awp materialize`, `awp fixture-agent`.
  - *Rust SDK*: `awp::Registry` evaluates and merges overlay layers in-process.

---

### 3. Adapter-For-All-Agents (`a4aa`)
- **Code**: `A4AA`
- **License**: Apache-2.0
- **Repository**: `github.com/Unka-Malloc/Adapters-for-All-Agents`
- **User Problem Solved**:
  Agents have radically different I/O mechanics: ACP (Agent Client Protocol 3.x), JSON-RPC, line-delimited JSON, or interactive PTY terminal interfaces. Orchestrating them requires custom subprocess code that frequently leaks processes or mishandles SIGINT/SIGKILL.
- **Key Capabilities**:
  - Normalized `a4aa.v1` JSON-RPC 2.0 interface over stdio.
  - 17 agent-specific adapter crates (`a4aa-claude`, `a4aa-cursor`, `a4aa-codex`, `a4aa-devin`, `a4aa-opencode`, `a4aa-pi`, etc.).
  - Robust process group supervision: guarantees clean shutdown without orphaned zombie processes.
  - Environment leak defense: refuses `InheritAll` env policy without explicit `--trust-host-env`.
  - DeepSeek Harness mount utility (`a4aa-dsh mount`) for zero-config bridge mounting.
- **Integration Modes**:
  - *Sidecar*: `a4aa serve` reads NDJSON on stdin, emits NDJSON on stdout, and streams `session/event` frames.
  - *Rust SDK*: Implement `a4aa::core::Adapter` to add support for custom proprietary agent binaries.

---

### 4. Hook-Engine (`ahe`)
- **Code**: `AHE`
- **License**: Apache-2.0
- **Repository**: `github.com/Unka-Malloc/Agent-Hook-Engine`
- **User Problem Solved**:
  Developers want to inject custom validation logic (e.g. block file writes to `/etc`, log tool calls, enforce token budgets) into agent lifecycles, but each harness has its own plugin API or hook convention.
- **Key Capabilities**:
  - Formal, type-safe lifecycle hook DSL with static verification and proof semantics.
  - Single event evaluator (`ahe run`) that receives agent events on stdin, evaluates hook rules, and emits harness-native action payloads.
  - Fail-open execution: emission errors output `{}` with exit code 0 so agent sessions never crash from hook evaluation bugs.
  - Installation planner (`ahe::install::adapt`) generating user-home configuration artifacts for Claude Code, Devin, and OpenCode harnesses.
- **Integration Modes**:
  - *CLI*: `ahe run --program <path> --harness <agent> --event <kind> --state-dir <dir>` (plus `--session`, `--timeout-ms`, `--verdict`, `--scopes`, `--fail-closed`), and `ahe fire --binding <spec.json> [--config lifecycle.json]` for compiled lifecycle bindings.
  - *Rust SDK*: `ahe::dsl::Evaluator` for in-memory hook evaluation.

---

### 5. Adapters-for-Messenger-Channels (`a4mc`)
- **Code**: `A4MC`
- **License**: Apache-2.0
- **Repository**: `github.com/Unka-Malloc/A4MC`
- **User Problem Solved**:
  Developers want to control and observe autonomous coding agents from mobile devices (Telegram, Slack, Discord) without exposing local workstations to public internet webhooks or opening firewall ports.
- **Key Capabilities**:
  - Normalized channel contract (`a4mc`) defining the `CustodyPort` (bot secret retrieval) and `LanePort` (turn dispatching) surfaces the host installs once per process.
  - One dialect crate per channel — `a4mc-telegram`, `a4mc-discord`, `a4mc-slack`, `a4mc-webhook` — each lowering its platform's native receive mechanism onto the contract.
  - `a4mc-telegram` implements bounded fair long polling with the Telegram Bot API:
    - Update-id deduplication and a durable `BindingStore` for per-chat pairing/agent/session bindings.
    - `/pair` mints a pairing code the host must approve (`BindingStore::approve`) before the chat is admitted, plus a slash-command surface (`/agent`, `/session`, `/status`, `/stop`, …).
    - Outbound sends with adapter-side idempotency dedupe.
- **Integration Modes**:
  - *Embeddable dialect crates*: a host application installs `a4mc::custody` and `a4mc::lane`, opens a `BindingStore`, and runs e.g. `a4mc_telegram::run_channel_loop` — the dialects ship as libraries, not standalone binaries.
  - *Rust SDK*: Implement `CustodyPort` and `LanePort` to embed custom chat bridges.

---

## 2. Runtime Layer ("Strategy Down")

### 6. Acativa (`aca`)
- **Code**: `ACA`
- **License**: AGPL-3.0
- **Repository**: `github.com/Unka-Malloc/Acativa`
- **User Problem Solved**:
  Multi-agent collaborative loops implemented in Python (LangGraph, CrewAI) store runtime state in volatile memory. If a worker crashes or the host reboots, the entire workflow is lost. Furthermore, mutable graphs make it impossible to audit why an agent chose a specific path.
- **Key Capabilities**:
  - Strategy compilation: compiles collaboration strategy graphs into immutable, content-addressed plans.
  - Durable SQLite WAL state machine runtime: tracks execution attempts, claims, and settlements.
  - Crash recovery: resuming a workflow instantly reloads from the last confirmed SQLite settlement receipt.
  - Private NDJSON runtime service protocol (`acativa.runtime.v1`) supporting `describe`, `admit`, `snapshot`, `lookup`, `definition`, `claim`, `event`, `complete`, `receipt`, `authorize`, `renew`, `recover`, `quota-block`, `prune`.
- **Integration Modes**:
  - *CLI*: `acativa schema | sqlite3 <path>`; `acativa serve --database <path> --workflow-schema <id> --projection-schema <id> --ephemeral-prefix <prefix>` (all required; opens an existing migrated database and executes no effects itself).
  - *Rust SDK*: `acativa_sdk::Runtime` for in-process SQLite execution.

---

### 7. AgentOps-Runtime (`aor`)
- **Code**: `AOR`
- **License**: AGPL-3.0
- **Repository**: `github.com/Unka-Malloc/AgentOps-Runtime`
- **User Problem Solved**:
  Autonomous agents often suffer from "hallucinated completion": an agent claims code is working without running tests, or submits code that regresses existing benchmarks.
- **Key Capabilities**:
  - Eight registered process gates (each a separate `aor-<gate>` crate):
    - `handoff`: Durable `HandoffIndex` at compaction and dispatch — `conclusions`, `verified` claims, `files` touched, `decisions`, `risks`; references replace paraphrase.
    - `verify`: Requires deterministic verification script success (exit code 0).
    - `payload`: Enforces token and byte size budgets on context artifacts.
    - `close`, `decision`, `dispatch`, `resource`, `wait`.
  - Tamper-evident chaining: SHA-256 hash linking on the SQLite observation table (`aor verify-chain`).
  - Standardized exit codes: `0` (allow), `10` (warn), `20` (refuse), `2` (usage error).
- **Integration Modes**:
  - *CLI*: `aor check <dispatch\|compact\|verify\|close\|toolcall> '<json>'`, `aor observe`, `aor verify-chain`, `aor records`, `aor sweep`, `aor serve`.
  - *Storage*: Put `--data-dir <absolute-dir>` and `--config <file>` before the command, as in `aor --data-dir "$HOME/.agentops" --config settings.json serve`. Use the same options for `verify-chain` and `records`.
  - *Rust SDK*: Embed `aor::store::Store` and custom `Gate` implementations.

---

### 8. Fairliny-Gateway (`fl`)
- **Code**: `FL`
- **License**: AGPL-3.0
- **Repository**: `github.com/Unka-Malloc/Fairliny-Gateway`
- **User Problem Solved**:
  Agents require access to diverse LLM providers (Anthropic, OpenAI, DeepSeek, Bedrock), but configuring individual API keys in each agent harness leads to credential leaks, inconsistent retry policies, and zero centralized usage visibility.
- **Key Capabilities**:
  - High-performance, zero-allocation forwarding core in Rust.
  - Dynamic routing from `routes.json` mapping model aliases (`fast-code`, `reasoning`) to upstream providers.
  - `--handoff-fd` selects an inherited Unix descriptor carrying a `CredentialHandoff`. Each `api-key` or `bearer` route names a `credentialScope` in the `credentialScopes` map.
  - Real-time token consumption metering composed directly into response streams via `Metera`.
  - Prometheus/OpenMetrics exposition via the `metrics.exposition` method — returned as text over the sidecar channel for the host to mount; Fairliny opens no listener.
- **Integration Modes**:
  - *Sidecar*: `fairliny serve [--config routes.json] [--state-root DIR] [--no-meter] [--handoff-fd FD [--epoch-file FILE]]` speaks `fairliny.v1` NDJSON over stdin/stdout. The host owns any HTTP or metrics listener.
  - *Rust SDK*: Embed `fairliny_gateway::Router` directly into host applications.

---

### 9. Fairliny-Registrar (`flr`)
- **Code**: `FLR`
- **License**: AGPL-3.0
- **Repository**: `github.com/Unka-Malloc/Fairliny-Registrar`
- **User Problem Solved**:
  Running multiple Model Context Protocol (MCP) servers across different tools leads to process sprawl, tool name collisions, and security risks when exposing tools over unauthenticated local ports.
- **Key Capabilities**:
  - Declarative MCP catalog defined in `services.toml` (`[[service]]` blocks with `callers`, `[service.backend]`, `[[service.tools]]`; tool schemas must be closed).
  - Union tool catalog: aggregates multiple MCP backends into a single endpoint.
  - Strict tool collision prevention: server startup fails before anything serves if two services declare identical tool names.
  - Authenticated numeric-loopback HTTP boundary on a random port; per-caller ephemeral bearer tokens published through owner-only private discovery under the state root, reached through the per-caller `flr connector` stdio bridge.
- **Integration Modes**:
  - *Daemon*: Run `flr service start --config services.toml --home <dir>` or `flr serve --config services.toml --home <dir>`. Trusted launchers can pass `--approved-digest sha256:<lowercase hex>` for the executable on `serve`, `service start` and `service reload`.
  - *Connector*: `flr connector --caller <provider> --home <dir>` uses the service's state directory. Pass the same `--home` to `service status`, `service stop` and `service reload`.

---

## 3. Shared Infrastructure Foundation

### 10. Adapters-For-Model-Providers (`a4mp`)
- **Code**: `A4MP`
- **License**: Apache-2.0
- **Repository**: `github.com/Unka-Malloc/Adapters-For-Model-Providers`
- **User Problem Solved**:
  Direct integration with LLMs forces developers to maintain complex serialization logic for multiple incompatible API dialects (OpenAI ChatCompletions, Anthropic Messages, Google Gemini REST, AWS Bedrock Converse).
- **Key Capabilities**:
  - Over 240 pre-configured provider catalog profiles with endpoints, supported models, and default headers.
  - WireBridge converting between OpenAI and Anthropic request/response dialects.
  - Support for multiple authentication schemes: API Key, OAuth2 PKCE, and AWS SigV4.
- **Integration Modes**:
  - *Rust SDK*: `a4mp::client::Client` providing type-safe asynchronous request and streaming methods.

---

### 11. Credential-Lease (`cl`)
- **Code**: `CL`
- **License**: Apache-2.0
- **Repository**: `github.com/Unka-Malloc/Credential-Lease`
- **User Problem Solved**:
  Autonomous coding agents given bash access can inspect their own environment variables, leaking production API keys into prompt logs or exfiltrating them via compromised dependencies.
- **Key Capabilities**:
  - Process-bound, ephemeral, time-limited credential leases (`CredentialHandoff`).
  - Out-of-process credential custody backed by macOS Keychain (`credential-lease-keychain`).
  - Instant revocation: rotating a local epoch file immediately invalidates all active leases without restarting agent processes.
  - Strict parser security: rejects duplicate JSON keys and payloads larger than 2.15 MB.
- **Integration Modes**:
  - *Rust SDK*: `credential_lease::CredentialHandoff`/`CredentialLease` for minting and verifying leases.
  - *IPC*: The host passes the inherited descriptor number to `fairliny serve --handoff-fd <fd>`, never the credential itself.

---

### 12. Metera (`mt`)
- **Code**: `MT`
- **License**: Apache-2.0
- **Repository**: `github.com/Unka-Malloc/Metera`
- **User Problem Solved**:
  Tracking token costs across multiple providers and agents is notoriously inaccurate due to differing tokenization algorithms, prompt caching discounts, and reasoning token overheads.
- **Key Capabilities**:
  - `token-usage-detector`: Extracts and normalizes token quantities directly from provider HTTP headers and streaming chunks.
  - `balance-detector`: Queries provider billing APIs for real-time account balances and remaining quotas.
  - `agent-statistics`: Appends immutable accounting records to local disk journals.
  - Cross-language WebAssembly kernel (`metera-wasm` via `metera-sdk`) enabling identical metering logic in Rust and Go (`sdk/go`).
- **Integration Modes**:
  - *Rust SDK*: `token-usage-detector` and `balance-detector` — boundary crates that map provider/session/stream facts into usage or balance observations; no network connections or ledgers.
  - *Go SDK*: the `sdk/go` module embedding the compiled `metera.wasm` kernel.

---

### 13. Agent-Context-Operators (`acop`)
- **Code**: `ACOP`
- **License**: Apache-2.0
- **Repository**: `github.com/Unka-Malloc/Agent-Context-Operators`
- **User Problem Solved**:
  Developers working with different AI agents generate gigabytes of conversation transcripts stored in incompatible, opaque formats (Claude Code JSONL, Cursor SQLite, OpenAI JSON, Codex transcripts). Finding lost context or redacting secrets requires ad-hoc manual scripts.
- **Key Capabilities**:
  - Canonical `acop-conversation/1` JSON specification representing the superset of conversation semantics.
  - 13 per-agent codec crates under `crates/` projecting the superset onto each native format.
  - Fast offline grep search (`acop search`) across local transcript directories with regex and context lines (`-C 2`).
  - In-place atomic editing (`acop edit --delete|--redact|--scrub <selector> [--dry-run]`) — `--redact` blanks a selected record's textual payload, `--scrub` masks only credential-shaped spans — with automated backup creation.
  - Format transformation (`acop transform --from <agent> --to <agent>`).
  - Conversation snapshotting and branching (`acop fork`).
- **Integration Modes**:
  - *CLI*: `acop search`, `acop edit`, `acop transform`, `acop snapshot`, `acop fork`.
  - *Rust SDK*: `acop_core::codec::Codec` trait for custom conversation storage backends.

---

## Failure Mode & Error Recovery Guide

| Component | Error Condition | System Behavior | Recommended User Action |
|---|---|---|---|
| `VA` | Registry hash mismatch against `registry.seal.json` | Refuses the side-channel edit at load, restores `registry.sealed.json`, archives the tampered bytes as an `integrity-violation` snapshot. | Inspect via `va snapshots`; re-apply intentional edits through `va edit`, or re-apply externally then run `va seal` (no `--force` flag exists). `va check` is for baseline binding-chain drift, not seal repair. |
| `A4AA` | Subprocess requested with `InheritAll` env policy | Refuses process spawn immediately with exit code 2. | Specify sanitized variables under `env.vars` or pass `--trust-host-env`. |
| `AHE` | Hook program generates invalid actions for target harness | Prints diagnostic to stderr; emits `{}` with exit code 0. | Inspect hook DSL typing; agent continues execution without crashing. |
| `ACA` | Process loses lease lock on SQLite WAL database | Execution attempts abort cleanly; rolls back uncommitted steps. | Check for concurrent instances pointing to same SQLite database file. |
| `AOR` | `HandoffIndex` missing required fields at compaction/dispatch | `handoff` gate evaluation returns `Refuse` (exit code 20). | Populate `conclusions`, `verified`, `files`, `decisions`, `risks` before advancing the workflow. |
| `FL` | Handoff absent, lease expired, or epoch rotated | `chat.*` returns a component error (`credential_lease_unavailable`, `credential_lease_expired`, `credential_lease_revoked`); undeclared scope fails declaration with `credential_scope_unauthorized`. | Issue a fresh handoff on `--handoff-fd`, check that `--epoch-file` points to the owner's current epoch, and verify the route's `credentialScopes` entry. |
| `FLR` | Two services declare identical tool names | Registrar refuses startup completely at boot. | Rename conflicting tools in `services.toml` to prevent ambiguous dispatch. |
| `ACOP` | Redaction selector matches partial record on multi-record line | Conflicting line preserved untouched; warning emitted on stderr. | Refine regex selector or use `--delete` on full message block. |
