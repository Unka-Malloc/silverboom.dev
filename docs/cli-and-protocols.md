---
layout: guide
title: CLI and protocols
---
# CLI Tools, Wire Protocols & Interfaces Reference

Technical reference for the command-line interfaces, wire/sidecar protocols, Rust extension traits, configuration schemas, and environment variables across the Silverboom infrastructure matrix.

---

## Part 1: Command-Line Interfaces (CLIs)

### 1. `acop` — Conversation Artifact Operator
- **Binary Location**: `ACOP/crates/acop-cli/src/main.rs`
- **Purpose**: Offline operations on conversation records across the agent codec crates under `ACOP/crates/`.
- **Commands** (from the CLI's own usage text):
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `search <pattern>` | Regex grep across conversation stores | `--agent a,b\|--all`, `-E` (regex), `-C <n>` (context), `--since <d>`, `--until <d>`, `--kind <k>`, `--role <r>`, `--include-prefix <p>`, `--exclude-prefix <p>`, `--no-redact`, `--no-calibrate`, `--json` |
  | `list` | List discovered conversation sessions | `--agent a,b\|--all`, `--json` |
  | `export` | Export session to `acop-conversation/1` JSON | `--agent <a>`, `--session <id\|path>`, `-o <file>` |
  | `transform` | Translate session to another agent format | `--from <a>`, `--to <b>`, `--session <id\|path>`, `-o <file>` |
  | `import` | Import canonical conversation JSON | `--agent <a>`, `--file <path>`, `--from <a>`, `--dry-run` |
  | `fork` | Branch session with new ID | `--agent <a>`, `--session <id\|path>`, `--to <b>`, `--at <n>`, `-o <file>`, `--dry-run`, `--json` |
  | `archive` | Pack session files into an archive | `--session <id\|path>`, `--agent <a>`, `-o <file>`, `--dry-run`, `--json`; also `archive --finished [--agent a]` |
  | `resume` | Compact a session for resumption | `--agent <a>`, `--session <id\|path>`, `--max-tokens <n>`, `--max-chars <n>`, `--keep-recent <n>`, `--preview <n>`, `--json`, `-o <file>` |
  | `timeline` | Render a session's event timeline | `--agent <a>`, `--session <id\|path>`, `--trace <trace-id>`, `--preview <n>`, `--no-meta`, `-o <file>` |
  | `fixture export` | Export a deterministic fixture session | `--agent <a>`, `--session <id\|path>`, `--chunk <n>`, `--id <id>`, `--stream clean\|interrupted`, `-o <file>` |
  | `incremental export` | Cursor-driven incremental export | `--agent a,b\|--all`, `--cursor <file>`, `--since <d>`, `--until <d>`, `--role <r>`, `--chunk <n>`, `--full`, `--prune-missing`, `--no-redact`, `--dry-run`, `--json`, `-o <dir>` |
  | `edit` | Atomic in-place edit of a session | `--agent <a>`, `--session <id\|path>`, `--delete <sel>\|--redact <sel>\|--scrub <sel>`, `--marker <t>`, `--dry-run` |
  | `snapshot` | Manage local conversation backups | `create [--agent a,b\|--all]`, `list`, `restore <name> [--force] [--dry-run]` |
  | `stores` | List detected local storage directories | `--agent a,b\|--all` |
  | `capabilities` | Display format support matrix | `--agent a,b\|--all` |
- **Selectors** (comma-union): `kind:<tag>`, `index:<a>[-<b>]`, `id:<id>`, `matching:<regex>`.
- **Kinds**: `user`, `assistant`, `reasoning`, `tool-call`, `tool-result`, `system`, `meta`.

---

### 2. `acativa` — Collaboration Strategy Compiler & State Engine
- **Binary Location**: `Acativa/crates/acativa/src/bin/acativa.rs`
- **Purpose**: Strategy plan compilation and durable SQLite state machine execution.
- **Commands**:
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `schema` | Export the canonical empty-schema SQL to stdout; the host owns migration | *(none; pipe to `sqlite3 <db>`)* |
  | `serve` | Open an existing migrated database and serve the `acativa.runtime.v1` NDJSON protocol on stdin/stdout | `--database <path>`, `--workflow-schema <id>`, `--projection-schema <id>`, `--ephemeral-prefix <prefix>` — **all required** |

---

### 3. `a4aa` — Adapters for All Agents Supervisor
- **Binary Location**: `Adapter-For-All-Agents/src/bin/a4aa.rs`
- **Purpose**: Supervise agent processes over ACP, RPC, CLI and serve lanes.
- **Commands**:
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `serve` | Start the `a4aa.v1` JSON-RPC 2.0 NDJSON sidecar on stdio | `--trust-host-env` (declares the launcher's callers trusted to submit `InheritAll` env policies) |
  | `fixture-agent` | Minimal deterministic ACP agent for offline integration tests | *(none; `A4AA_FIXTURE_AUTH` advertises a fixture auth method)* |
- The per-agent descriptor crates live under `Adapter-For-All-Agents/crates/a4aa-<agent>`; `a4aa-dialects` additionally provides `list` / `probe [--json] [--check-binaries] [--gate]` freshness probes for multi-agent hosts.

---

### 4. `a4aa-dsh` — DeepSeek Harness Mount Utility
- **Binary Location**: `Adapter-For-All-Agents/crates/a4aa-dsh/src/bin/a4aa-dsh.rs`
- **Purpose**: Automates mounting DeepSeek Harness bridge configuration under `$DSH_HOME` (default `~/.dsh`).
- **Commands**:
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `mount` | Mount harness configs into the DSH home | `--home <dir>`, `--base-url <https-url>` (default: the canonical Command Code URL), `--model <id>[=<name>]` (repeatable), `--replace` |

---

### 5. `aor` — Agent Operations Runtime Process Gate Evaluator
- **Binary Location**: `AgentOps-Runtime/crates/aor-runtime/src/bin/aor.rs`
- **Purpose**: Development process gate enforcement, observations, and audit chains. Put launch options before the command: `aor --data-dir <absolute-dir> --config <file> serve`. The data directory defaults to `~/.agentops`. Its `config.json` is optional, but a file explicitly selected with `--config` must exist. `storage.database` defaults to `agentops.db` and resolves relative to the data directory unless absolute.
- **Commands**:
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `registry` | Print registered gate descriptors (name, enforcement profiles, summary) | *(none)* |
  | `observe <kind> '<json>'` | Record an observation event onto the tamper chain | Kind: `dispatch`, `compact`, `verify`, `close`, `toolcall` |
  | `check <kind> '<json>'` | Evaluate an event against registered gates | Same kinds; exit `0` allow, `10` warn, `20` refuse |
  | `serve` | Resident NDJSON sidecar: `{id, method, params}` per line | Methods: `observe`, `check`, `sweep`, `records` |
  | `sweep` | Run gate sweeps (stale-state harvest, reconciliation) | *(none)* |
  | `update` | Run `auto_update` tools enabled in `config.json` | *(none)* |
  | `verify-chain` | Re-check the observation SHA-256 tamper-evidence chain | Prints `checked=<n> legacy=<n> archived=<n> broken_at=<id\|none>` |
  | `prune` | Archive and delete the oldest observations behind a chain anchor | `--keep <n>` (default 10000) |
  | `records` | Query past gate verdicts and findings | `--gate <g>`, `--trace <id>`, `--limit <n>` |
  | `memory` | Context memory store commands | `list [--kind K] [--limit N]`, `add --kind K --title T --body B [--tags a,b] [--source S]` |
  | `import` | Ingest external records | `sqlite <db> <table> <kind>`, `vault <dir>`, `inbox <file>` |
- **Exit Codes**:
  - `0`: Allow (gate passed)
  - `10`: Warn (gate passed with warnings)
  - `20`: Refuse (gate rejected operation)
  - `2`: Usage / argument invocation error

---

### 6. `awp` — Agents with Profiles CLI
- **Binary Location**: `Agents-With-Profiles/src/bin/awp.rs`
- **Purpose**: Registry document tooling and profiled agent runner.
- **Commands**:
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `inspect` | Print the resolved registry as JSON | `--config <path>`, `[--overlay <path>]...` |
  | `validate` | Load and validate the registry document only | `--config <path>`, `[--overlay <path>]...` |
  | `resolve` | Resolve an abstract profile/binding into a concrete spec | `--config <path>`, `[--overlay <path>]...`, `--profile <id>` \| `--binding <name>` |
  | `run` | Execute one session, one prompt, via `a4aa serve` | `--config <path>`, `[--overlay <path>]...`, `--profile <id>` \| `--binding <name>`, `--cwd <dir>`, `--prompt <text>` \| `--prompt-file <path\|->` |
  | `materialize` | Translate a profile's `mechanisms` into an a4aa adaptation plan | `--config <path>`, `[--overlay <path>]...`, `--profile <id>` \| `--binding <name>`, `--dialect <agent>` (required — an a4aa dialect id) |
  | `fixture-agent` | Registry smoke-check fixture; echoes prompts as message chunks | *(none)* |

---

### 7. `fairliny` — Unified Model Gateway
- **Binary Location**: `Fairliny-Gateway/src/bin/fairliny.rs`
- **Purpose**: Forwarding-only model sidecar aggregating A4MP adapters, Credential Lease leases, and Metera accounting.
- **Commands**:
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `serve` | Launch the NDJSON model gateway sidecar on stdio | `--config <routes.json>`, `--state-root <dir>`, `--no-meter`, `--handoff-fd <fd>`, `--epoch-file <file>` |

---

### 8. `flr` — Fairliny Registrar MCP Catalog Dispatcher
- **Binary Location**: `Fairliny-Registrar/src/bin/flr.rs`
- **Purpose**: Registration-based MCP service daemon and stdio connector.
- **Commands**:
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `serve` | Launch the MCP dispatcher in the foreground | `--config <services.toml>`, `[--home <dir>]`, `[--approved-digest <digest>]` |
  | `service` | Manage the detached service | `start` and `reload` take the same options as `serve`; `status` and `stop` accept `[--home <dir>]` |
  | `connector` | Stdio bridge from an admitted caller to the loopback service | `--caller <provider_id>`, `[--home <dir>]` |
- A trusted launcher may supply the approved digest of the `flr` executable as `sha256:<lowercase hex>`. It does not hash `services.toml`. A mismatch rejects a reload before stopping the active service.
- The repository also ships `flr-stub-backend`, a framed-protocol test child used by `tests/serve.rs` and as a smoke backend for `presets/`.

---

### 9. `ahe` — Agent Hook Engine
- **Binary Location**: `Hook-Engine/crates/ahe/src/bin/ahe.rs`
- **Purpose**: Execute lifecycle hook DSL programs against agent event streams.
- **Commands**:
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `run` | Execute a hook program for a single event | `--program <path>`, `--harness <agent>`, `--event <kind>`, `--state-dir <dir>` (all required); `[--session <id>]`, `[--timeout-ms <n>]`, `[--verdict <path>]`, `[--scopes <s>]`, `[--fail-closed]` |
  | `fire` | Fire a compiled lifecycle binding against a stdin payload | `--binding <path>.json`, `[--config <lifecycle.json>]`, `[--session <id>]`, `[--state-dir <dir>]` |
- `ahe fire --binding binding.json --config lifecycle.json < event.json` reads host settings such as `{"retention":{"session_ttl_secs":2592000}}` separately from the binding.

---

### 10. `va` — Virtual Agent Custody CLI
- **Binary Location**: `Virtual-Agent/src/bin/va.rs`
- **Purpose**: Profile custody, machine discovery, tamper-evident sealing, and the `a4aa.v1` session facade. All commands accept `--data-root <dir>` before or after the verb. Keep the same root for registry writes and `serve`.
- **Commands**:
  | Subcommand | Description | Key Flags |
  |---|---|---|
  | `init` | Initialize the custody directory | `--data-root <dir>` |
  | `list` | List registry entries | `[agents\|profiles\|bindings]` (default `profiles`) |
  | `find` | Probe local machine for installed agents | `--json` |
  | `show` | Inspect one registry entry | `<agent\|profile\|binding> <id>` |
  | `profile add <name>` | Add a profile from a canonical preset (id derived from materialized fields) | `--preset <codex\|cursor\|dsh\|hermes\|opencode\|pi>` (required; refuses ad-hoc argv) |
  | `set <kind> <id>` | Register or update an entity from a verified JSON fragment | `<agent\|profile\|binding>`, `--file <fragment.json>` (required) |
  | `migrate naming` | Rewrite legacy agent/profile ids to canonical form | *(none)* |
  | `rm <kind> <id>` | Remove an entity; refuses while still referenced | `<agent\|profile\|binding>` |
  | `edit` | Open the registry in `$EDITOR`; validates and seals a valid edit | *(uses `$EDITOR`, default `vi`)* |
  | `export` | Print the whole document or one profile unit | `[<profile>]`, `--out <file>` |
  | `import` | Merge a registry document | `<file>`, `--force` |
  | `snapshots` | List commits (op + content hash + version) | *(none)* |
  | `restore <snapshot>` | Roll back to a captured version | *(none)* |
  | `revert` | Undo the most recent change | *(none)* |
  | `seal` | Bless the reviewed file as the trusted baseline (edits outside `va` are refused and rolled back) | *(no `--force`; run it to seal deliberate out-of-band edits you have reviewed)* |
  | `check` | Compare bindings with `baseline.json`, including any explicit `external_registries` paths; exit non-zero on drift | *(none)* |
  | `run` / `resolve` | Delegate to `awp run` / `awp resolve` against the custody registry | `<profile\|binding> [extra awp args...]` |
  | `serve` | Run the `a4aa.v1`-compatible session facade | `--data-root <dir>`, `--adapter-bin <path>`, `--config <file>` |
- `va serve --adapter-bin /opt/bin/a4aa` overrides the adapter in trusted launch JSON (`--config`, e.g. `{"runtime":{"adapter_program":"/opt/bin/a4aa"}}`). Registry documents and session requests cannot select the executable.
- Every sanctioned write (`save`, `va edit`, `va seal`) reseals `registry.json` and `baseline.json`; a side-channel edit is refused at load, restored from `registry.sealed.json`, and archived as an `integrity-violation` snapshot.

---

### 11. `nomosica` — Rules and probes

Run `nomosica serve --db <sqlite-path>` to open the rule store and accept requests over stdio. The CLI also exposes `bind`, `bundle`, `evaluate` and `anchor`. See [Nomosica](infrastructure-matrix.md#nomosica).

### 12. `telostate` — Goals and dialogue state

Run `telostate serve --root <directory>` or `telostate serve --db <sqlite-path>`. The CLI provides `create`, `patch`, `evidence`, `close`, `rewind`, `advance-epoch` and `anchor`. See [Telostate](infrastructure-matrix.md#telostate).

## Part 2: Wire Protocols & Sidecar Contracts

### 1. `a4aa.v1` — Universal Agent Adapter Protocol
- **Transport**: JSON-RPC 2.0 line-delimited JSON (NDJSON) over stdio. Host→sidecar ingress is capped at 1 MiB per line; an oversized or malformed ingress line is terminal (sessions close, sidecar exits).
- **Methods (host → sidecar)**:
  | Method | Params | Result |
  |---|---|---|
  | `ping` | `{}` | `{protocol: "a4aa.v1", version}` |
  | `session/open` | `{spec: AgentSpec, cwd?, env?, resume?, options?: {model?, mode?, effort?, permission?}}` | `{sessionId, nativeSessionId, capabilities, agentInfo, sessionState}` |
  | `session/prompt` | `{sessionId, text, model?, effort?}` | `TurnOutcome` (`{stopReason, text?, usage?}`) |
  | `session/cancel` | `{sessionId}` | `{}` — must be an id-bearing request; notification-form cancels are ignored with a stderr warning |
  | `session/close` | `{sessionId}` | `{}` (idempotent; closes an active turn too) |
- `AgentSpec` is serialized camelCase with a flattened lane: `"lane": "acp" | "rpc" | "cli" | "serve"` plus the lane's own fields; `command.env` is an `EnvPolicy` — `{"sanitized": {"inherit": [...], "set": {...}}}` or `{"inheritAll": {"set": {...}}}`.
  ```json
  {"jsonrpc":"2.0","id":1,"method":"session/open","params":{"spec":{"id":"claude","lane":"cli","command":{"program":"claude","args":[],"env":{"sanitized":{"inherit":[],"set":{}}}},"args":["--print","--input-format","stream-json","--output-format","stream-json","--verbose","--include-partial-messages","--model","{model}","--effort","{effort}","--permission-mode","{permission}","--append-system-prompt","{instructions}"],"promptChannel":"stdin","resumeArgs":["--resume","{sessionId}"],"stdinTemplate":{"type":"user","message":{"role":"user","content":[{"type":"text","text":"{prompt}"}]}},"jsonLines":true,"sessionIdPath":"session_id","resultSelector":"result","resultPath":"result","permissionModes":["default","manual","acceptEdits","plan","auto","dontAsk","bypassPermissions"]},"cwd":"/path"}}
  ```
- **Environment boundary**: `sanitized.inherit` names and `hostEnv` indirections are confined to the inert `INHERITED_ENV` allowlist (PATH, HOME, locale, temp — never credentials); `secret` references are refused over the wire; `inheritAll` is refused unless the sidecar was launched with `--trust-host-env`.
- **Traffic (sidecar → host)**:
  - `session/event` notification — `{sessionId, event: AgentEvent}` streamed while a prompt is in flight.
  - `permission/request` request — `{sessionId, toolCallId, title, kind, contentTexts, options, raw}`; the host answers `{cancelled: true}` or `{selected: "<optionId>"}`. Unanswered permissions fail closed.
- **Errors**: typed adapter errors appear in the JSON-RPC error's `data` object as `code`, `stage`, `retryable`, `uncertainEffect`; classified refusals may add `failureClass` and `retryAfterMs`.

---

### 2. `acativa.runtime.v1` — Collaboration State Machine Protocol
- **Transport**: line-delimited JSON over the sidecar's own stdin/stdout (`acativa serve`).
- **Operations** (`OPERATIONS`, in declared order): `describe`, `admit`, `snapshot`, `lookup`, `definition`, `claim`, `event`, `complete`, `receipt`, `authorize`, `renew`, `recover`, `quota-block`, `prune`.
- `acativa serve` requires `--database`, `--workflow-schema`, `--projection-schema` and `--ephemeral-prefix`; it opens an existing migrated database and executes no effects itself — the host drives transitions through the protocol.

---

### 3. `aor serve` — Process Gate Protocol
- **Transport**: line-delimited JSON — `{id, method, params}` per line.
- **Methods**: `observe`, `check`, `sweep`, `records` — the same event kinds and gate semantics as the CLI verbs.

---

### 4. `fairliny serve` — Model Gateway Protocol
- **Transport**: line-delimited JSON over stdio. Each line carries one `{"id":N,"method":...,"params":{}}` request. Replies contain `{"id":N,"result":{...}}` or `{"id":N,"error":"..."}`. A malformed, oversized or non-UTF-8 line gets `id: null` and the loop continues. The host owns all sockets, the custody channel (`--handoff-fd`) and the epoch file (`--epoch-file`).
- **Methods**: `models.list`, `chat.complete`, `chat.stream`, `chat.cancel`, `metrics.exposition`.
- Chat params are `{dialect, body, agent?}` over three wire dialects (`openai-chat-completions`, `openai-responses`, `anthropic-messages`); the body's `model` field is the outward route name:
  ```json
  {"id":1,"method":"chat.complete","params":{"dialect":"anthropic-messages","body":{"model":"reasoning","max_tokens":256,"messages":[{"role":"user","content":"ping"}]}}}
  ```
- `chat.complete` answers `{body, losses}`; `chat.stream` relays dialect SSE frames as `stream:"data"` lines then one `stream:"end"` line; `chat.cancel` cancels an in-flight request by its `requestId`. Chat requests run on their own tasks — replies and frames for different requests may interleave; correlate by `id`.
- `metrics.exposition` returns the Prometheus/OpenMetrics text buffer for a host-mounted `/metrics` route — Fairliny never opens a metrics socket.
- `upstreamDeadlineSecs` bounds one upstream call; absent or `0` waits unbounded (the caller cancels).

---

### 5. `flr` — MCP Union Catalog Protocol
- **Transport**: MCP JSON-RPC over the `flr connector` stdio bridge, or authenticated loopback HTTP at `http://127.0.0.1:<random port>/mcp`.
- **Authentication**: Each admitted caller gets a new bearer token for each service generation. The connector reads it from owner-only discovery under `--home` (default: the platform user-data directory) and bridges the caller's stdio frames. Tokens are never logged or stored in `services.toml`.
- **Methods**: `initialize`, `ping`, `tools/list`, `tools/search`, `tools/call`, plus `notifications/cancelled`.
  - `tools/list` returns the union catalog in declaration order; a `[server] projection = "top_k"` deployment additionally accepts `{"query", "limit"}` on `tools/list` and returns only the ranked schemas.
  - `tools/search` scores the catalog with Okapi BM25 plus a character-trigram semantic pass (`{"query":"...", "limit":5}` → `{query, limit, total, semanticRerank, tools, matches}`; default 10, max 100).
  - `tools/call` routes to the owning registration and enforces its caller allowlist. An `effect = true` call whose transport fails mid-flight is reported `mcp_outcome_unknown` (`requestMayHaveExecuted`, `retryable: false`) and is never replayed by a connector.
- Sessions idle for an hour are reaped (never mid-request); a live connector replays `initialize` to mint a replacement session transparently.

---

### 6. `va serve` — Session Custody Facade
- **Transport**: full wire compatibility with `a4aa.v1`.
- **Behavior**: resolves bindings to ordered candidate chains, runs the profile verifier on each candidate before spawn, walks the chain until a candidate answers `session/open` (`error.data.attempts`/`error.data.hops` record the failover), pins custody records (`custody.profile`, spec and registry hashes, relay build version) plus an owner-scoped `sessionAddress` onto the session and served prompt results, aliases the host-facing session id across failover hops, and reopens the next candidate on a mid-run `retryable` failure — replaying the verbatim prompt only when the effect is certain or the host opted in with `replayUncertain`.

---

### 7. Nomosica rule protocol
{: id="nomosica-protocol"}

Send one JSON object per line. This request returns the engine identity and protocol version.

```json
{"protocol":"nomosica.runtime.v1","id":1,"op":"describe","payload":{}}
```

### 8. Telostate state protocol
{: id="telostate-protocol"}

Use this request with the standard `serve` protocol to inspect the engine and its available operations.

```json
{"protocol":"telostate.runtime.v1","id":1,"op":"describe","payload":{}}
```

## Part 3: Extension Port Interfaces (Rust Traits)

| Port Interface | Owning Crate | Purpose | Key Methods |
|---|---|---|---|
| `CustodyPort` | `a4mc` | Host custody surface for channel bot secrets | `channel_token(&self, channel: &ChannelId) -> Result<Option<SecretToken>, ChannelError>` |
| `LanePort` | `a4mc` | Host-installed lane answers (a struct of function pointers, installed once per process) | `scan_targets`, `conversation_list`, `open_or_resume`, `dispatch(&str, &Value)`, `outbound_hooks` |
| `Codec` | `acop` | Projection between one agent's native stores and the canonical model | `id()`, `history()`, `sessions_in_file(&self, path)`, `decode(&self, path) -> Result<Decoded>` |
| `NodeCapabilityAdapter` | `acativa` | Abstract native adapter for node execution inside the runtime | `start_invocation`, `steer_invocation`, `pause_invocation`, `resume_invocation` |
| `Dialect` (const descriptor) | `a4aa` + `a4aa-<agent>` | Per-agent descriptor driving adaptation; `Adapter`/`AgentSession` is the lane-erased runtime facade | `dialect()`, `Adapter::open_session(...)` |
| `PermissionHandler` / `SecretResolver` | `a4aa` | Host answers for permission prompts and `{"secret": "ref"}` env sources | `PermissionHandler::on_request`, `SecretResolver::resolve` |
| `Transport` | `a4mp` | Network transport abstraction for model providers | `send(&self, req, ctrl)`, `send_stream(&self, req, ctrl)` |
| `Gate` | `aor` | Policy evaluator for development events | `descriptor()`, `observe(&Event, &mut dyn GateContext)`, `sweep(&mut dyn GateContext)` |
| `CustodyPort<K>` | `credential-lease` | The custody owner's lease answer for one kind family | `lease_from_handoff(&self, handoff) -> Result<CredentialLease<K>>` |
| `BalanceSource` | `balance-detector` | Provider account balance/quota payloads for a bound account | `fetch(&self, binding: &AccountBinding) -> Result<Value, UsageFailure>` |
| `UsageSourcePort` | `agent-statistics` | Host-driven collection port: push, bounded pull, durable cursor | `publish`, `admit_observation`, `resume_request` |

---

## Part 4: Configuration Formats & Schemas

### 1. `services.toml` (Fairliny Registrar)
```toml
[server]
name = "mcp-gateway"
version = "0.1.0"
# projection = "top_k"   # optional; top_k = <1..100> bounds the projected catalog

# Optional caller-context fields: connector env var -> loopback header -> caller attribute.
[[context]]
attribute = "conversationId"
header = "x-my-conversation-id"
env = "MY_CONVERSATION_ID"

[[service]]
name = "github"
callers = ["antigravity", "claude-code", "cursor"]
control = ["github_cancel"]           # optional: tool names reserved to the control channel
[service.backend]
program = "flr-stub-backend"          # a real backend is a host-supplied framed-protocol adapter
args = ["--stub-dir", "./github-stub", "--marker", "github"]
protocol = "flr.stdio.v1"             # the child program's framed protocol label
invoke = ["echo", "{request}"]        # argv template; {request} = the serialized call envelope

[[service.tools]]
name = "github_list_repos"
description = "List accessible repositories"
input_schema_json = '{"type":"object","additionalProperties":false,"properties":{}}'
# or: input_schema = { type = "object", additionalProperties = false, properties = {} }

[[service.tools]]
name = "github_cancel"
effect = true                         # never replayed after an uncertain transport failure
input_schema_json = '{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"}},"required":["id"]}'
```
- A `[[service]]` entry needs `name`, `callers` (non-empty allowlist), `backend`, and an ordered `tools` catalog. Every tool takes exactly one schema form — `input_schema` (TOML table) or `input_schema_json` — and schemas must be closed objects. `control` names must reference declared tools. Duplicate tool names across services refuse the whole config at startup.
- The backend child speaks the bounded newline-framed protocol declared by `protocol`; `{request}` in `invoke` is substituted with the serialized call envelope. Children inherit the real environment plus `env` overrides.
- `program` is spawned through the inherited environment, so a bare `flr-stub-backend` must resolve on `PATH` when `flr` starts — export the build output directory (`export PATH="$PWD/target/release:$PATH"`) or configure a path (`program = "./target/release/flr-stub-backend"` resolves against `flr`'s working directory; an absolute path works from anywhere).
- Bearer tokens are not configured here: each admitted caller's token is minted per service generation and published through owner-only discovery; `flr connector --caller <id>` resolves it.
- In one terminal run `flr serve --config services.toml --home "$HOME/.flr-demo"`. In another, start the connector below. After initialization, `github_list_repos` echoes the call envelope in `structuredContent` with the backend marker:
  ```sh
  flr connector --caller claude-code --home "$HOME/.flr-demo"
  ```
  ```json
  {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"0.0.0"}}}
  {"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"github_list_repos","arguments":{}}}
  ```
  ```json
  {"jsonrpc":"2.0","id":2,"result":{"content":[{"type":"text","text":"{...}"}],"structuredContent":{"args":["echo","{\"name\":\"github_list_repos\",\"arguments\":{},\"caller\":{\"providerId\":\"claude-code\"}}"],"request":{"name":"github_list_repos","arguments":{},"caller":{"providerId":"claude-code"}},"marker":"github"},"isError":false}}
  ```

### 2. `CredentialHandoff` (Credential Lease)
The serialized handoff document (a closed, secret-bearing JSON object bounded by `MAX_HANDOFF_DOC_BYTES` — about 2.1 MB):
```json
{
  "schemaVersion": "<kind-family handoff schema>",
  "leaseDurationSeconds": 1800,
  "epoch": "<custody epoch — a canonical UUID>",
  "credentials": [
    {
      "kind": "api-key",
      "keys": [
        {"credentialId": "11111111-1111-4111-8111-111111111111", "expiresAtEpochSeconds": null, "secret": [138, 45, 12]}
      ]
    }
  ]
}
```
The parser rejects duplicate keys, unknown fields and oversized payloads. It cannot detect a copy or an edit that still meets the schema and field constraints. The receiver sets its own deadline from `leaseDurationSeconds`, so a copy can still work while the credentials and epoch remain valid. `--handoff-fd` keeps credential bytes out of files, arguments and environment variables, but a reader can copy them. Enforce the scope table and deadline, and rotate the shared epoch to revoke all leases and copies at once.

### 3. `routes.json` (Fairliny Gateway)
```json
{
  "upstreamDeadlineSecs": 30,
  "credentialScopes": {
    "deepseek-key": ["33333333-3333-4333-8333-333333333333"],
    "anthropic-key": ["11111111-1111-4111-8111-111111111111"]
  },
  "routes": [
    {
      "model": "fast-code",
      "provider": "deepseek",
      "upstreamModel": "deepseek-chat",
      "protocol": "openai-chat-completions",
      "auth": "api-key",
      "credentialScope": "deepseek-key"
    },
    {
      "model": "reasoning",
      "provider": "anthropic",
      "upstreamModel": "claude-opus-5-5",
      "protocol": "anthropic-messages",
      "auth": "api-key",
      "credentialScope": "anthropic-key"
    }
  ]
}
```
- Each `routes[]` entry binds an outward `model` name to exactly one surface: a catalog `provider` **or** an explicit `endpoint` (`{"baseUrl": "https://…", "protocol": "…"}`) — both or neither refuses startup. `upstreamModel` defaults to `model`; `auth` defaults to `none` and may be `none`, `api-key`, `bearer`, `cloud:<service>` or `external:<client>` (endpoint entries are limited to `none`/`api-key`/`bearer`; `authHeader` is endpoint-only).
- `credentialScopes` is the host-authorized table mapping a scope name to the `credentialId`s from the handoff it may resolve. An `api-key` or `bearer` route **must** declare `credentialScope`; a route on any other mechanism may not. A scope the table does not authorize — or whose ids the handoff lacks — resolves nothing: the route fails closed rather than borrowing another vendor's credential.
- `provider` entries may pin `protocol`/`region` and carry `vars` for templated catalog surfaces; `endpoint` entries take `endpoint.protocol` + `endpoint.baseUrl` and no top-level `protocol`, `region` or `vars`. Upstream requests never follow redirects.

---

## Part 5: Launch Options and Environment Defaults

| CLI | Launch option | Behavior when omitted |
|---|---|---|
| `fairliny serve` | `--config routes.json` | No route file is loaded. |
| `fairliny serve` | `--state-root <dir>` | Use `~/.fairliny`, then `fairliny` under `XDG_STATE_HOME` or `LOCALAPPDATA`. Without an absolute default, supply a root or use `--no-meter` to skip the journal. |
| `fairliny serve` | `--handoff-fd <fd>` | No lease handoff. Pass an inherited Unix descriptor numbered 3 or higher, not the document. |
| `fairliny serve` | `--epoch-file <file>` | Use `custody.epoch_file` in the routes file. Either source requires a handoff. With neither, the minted epoch has no rotation channel. |
| `flr` | `--home <dir>` | Use the platform user-data directory. The service and connector must share a root. |
| `va` | `--data-root <dir>` | Use an absolute `VIRTUAL_AGENT_HOME`, otherwise `.virtual-agent` under an absolute `HOME` or `USERPROFILE`. |
| `va serve` | `--adapter-bin <path>` | Use `runtime.adapter_program` from `--config`, then `A4AA_BIN`, then `a4aa` on `PATH`. |
| `aor` | `--data-dir <absolute-dir>` and `--config <file>` | Use `.agentops` under an absolute `HOME` or `USERPROFILE` and the optional `config.json` there. |
| `ahe fire` | `--config <file>` | Use the built-in lifecycle settings. |

| Environment Variable | Affected Crate | Default Value | Description |
|---|---|---|---|
| `DSH_HOME` | `a4aa-dsh` | `~/.dsh` | Home directory for DeepSeek Harness configuration mounting. |
| `COMMAND_CODE_API_KEY` | `a4aa-dsh` | *(None)* | API key written into the mounted DSH credentials file. |
| `EDITOR` | `va` | `vi` | Text editor invoked by `va edit`. |
| `A4AA_FIXTURE_AUTH` | `a4aa fixture-agent` | *(None)* | When set, the fixture advertises auth method `fixture-auth` and fails unauthorized opens. |
