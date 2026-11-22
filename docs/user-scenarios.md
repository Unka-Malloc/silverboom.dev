---
---
# Developer Problem Workflows & User Scenarios

This guide details six end-to-end user problem scenarios. Rather than explaining internal Rust crate abstractions, each scenario starts with a concrete failure mode or operational bottleneck encountered when building agent systems, followed by actionable setup steps, CLI commands, configuration snippets, architectural solutions, and troubleshooting procedures.

---

## Table of Scenarios

1. [Scenario 1: The Fragmentation Trap — Unifying Disparate Agent CLIs & Transports](#scenario-1-the-fragmentation-trap)
2. [Scenario 2: The Runaway Token & Secret Leak — Zero-Leak Credential Leases & Live Metering](#scenario-2-the-runaway-token--secret-leak)
3. [Scenario 3: The Brittle Multi-Agent Loop — Durable State Machines & Mandatory Process Gates](#scenario-3-the-brittle-multi-agent-loop)
4. [Scenario 4: The MCP Tool Sprawl — Securing and Multiplexing Multiple MCP Servers](#scenario-4-the-mcp-tool-sprawl)
5. [Scenario 5: Persona Custody & Transcript Forensics — Sealed Switching & Secret Redaction](#scenario-5-persona-custody--transcript-forensics)
6. [Scenario 6: Mobile Chat-Ops — Messenger Channel Bridging for Autonomous Agents](#scenario-6-mobile-chat-ops)

---

## Scenario 1: The Fragmentation Trap

### User Problem & Real-World Context
Your engineering team uses multiple coding agents: developers use Claude Code for terminal tasks, Cursor or Windsurf in their IDE, OpenCode in headless CI pipelines, and experimental agents like Devin or Codex.
When attempting to supervise these agents or integrate them into a central developer portal:
- Each agent uses different CLI flags (`--prompt`, `-p`, `--message`), different I/O transports (raw PTY, stdio JSON-RPC, REST endpoints), and incompatible configuration files.
- Agent processes spawn subprocesses that fail to terminate upon cancellation, leaving orphaned zombie processes eating CPU and GPU resources.
- Environment variables containing host developer secrets are blindly inherited by unvetted agent subprocesses.

### Architecture & Component Role
- **`Adapter-For-All-Agents` (`a4aa`)**: Acts as a process supervisor and universal adapter. It implements 17 agent-specific dialects under `crates/`, normalizing their execution into the standardized `a4aa.v1` JSON-RPC 2.0 protocol over stdio.
- **`Virtual-Agent` (`va`)**: Acts as the user-facing registry and session facade, ensuring that the executed agent conforms to a validated, sealed profile.

```
┌────────────────────────────────────────────────────────┐
│                   Developer Client                     │
└───────────────────────────┬────────────────────────────┘
                            │ a4aa.v1 (JSON-RPC 2.0 NDJSON)
                            ▼
┌────────────────────────────────────────────────────────┐
│                   a4aa serve (Supervisor)              │
│  - Strict environment filtering (blocks host leaks)    │
│  - PTY / process group lifecycle & graceful SIGINT     │
└───────────┬───────────────────┬──────────────────┬─────┘
            │                   │                  │
            ▼                   ▼                  ▼
     Claude Code             Cursor             OpenCode
      (ACP 3.x)             (CLI/PTY)           (JSONL)
```

### Setup & Prerequisites
1. From a directory containing both source checkouts, install `a4aa` and `va`:
   ```sh
   cargo install --locked --path ./Adapter-For-All-Agents --bin a4aa
   cargo install --locked --path ./Virtual-Agent --bin va
   ```
2. Probe local machine for available agents:
   ```sh
   va find
   ```

### Step-by-Step Commands & Workflow

1. **Launch `a4aa` Supervisor Sidecar**:
   ```sh
   a4aa serve
   ```

2. **Open a Supervised Session (stdin)**:
   Send a `session/open` request specifying an `AgentSpec` and the desired environment policy.
   - For **trusted local hosts** (such as desktop clients, IDEs, or local orchestrators), launch `a4aa serve --trust-host-env` and use `inheritAll` so the agent inherits the user's real machine environment (`PATH`, toolchains, and local provider configs).
   - For **sandboxed or untrusted callers**, use `sanitized` (allowlist `INHERITED_ENV` plus explicit `set` literals):
   ```json
   {
     "jsonrpc": "2.0",
     "id": 1,
     "method": "session/open",
     "params": {
       "spec": {
         "id": "claude-acp",
         "lane": "acp",
         "command": {
           "program": "claude",
           "args": ["--acp"],
           "cwd": "/path/to/MyProject",
           "env": {
             "sanitized": {
               "inherit": [],
               "set": {}
             }
           }
         }
       },
       "cwd": "/path/to/MyProject"
     }
   }
   ```
   *Trusted Host Variant (`a4aa serve --trust-host-env`)* — the `command.env` member becomes:
   ```json
   {
     "env": {
       "inheritAll": {
         "set": {}
       }
     }
   }
   ```
   *Expected Response*:
   ```json
   {
     "jsonrpc": "2.0",
     "id": 1,
     "result": {
       "sessionId": "sess_01JMWK49208X9Q",
       "nativeSessionId": "claude_9f21a",
       "capabilities": {
         "streaming": true,
         "cancellation": true,
         "sessionResume": true,
         "permissionPrompts": true
       },
       "agentInfo": {"name": "claude"},
       "sessionState": null
     }
   }
   ```

3. **Dispatch a Turn**:
   ```json
   {
     "jsonrpc": "2.0",
     "id": 2,
     "method": "session/prompt",
     "params": {
       "sessionId": "sess_01JMWK49208X9Q",
       "text": "Analyze the compilation errors in src/main.rs"
     }
   }
   ```

4. **Graceful Cancellation**:
   If the agent gets stuck in a loop, issue an id-bearing `session/cancel` request (notification-style cancels without an `id` are ignored with a stderr warning):
   ```json
   {
     "jsonrpc": "2.0",
     "id": 3,
     "method": "session/cancel",
     "params": {
       "sessionId": "sess_01JMWK49208X9Q"
     }
   }
   ```
   `a4aa` sends `SIGINT` to the process group, waits for a grace period, and escalates to `SIGKILL` only if the process fails to terminate, guaranteeing zero leaked background processes.

### Troubleshooting
- **Error: `env policy not admitted over the sidecar: ... InheritAll without --trust-host-env are refused`**:
  *Cause*: `a4aa serve` defaults to strict wire isolation (`EnvPolicy::Sanitized` over the `INHERITED_ENV` allowlist) to prevent untrusted callers from reading sensitive host variables.
  *Solution*: Either supply `sanitized` with explicit `set` literals, or launch the sidecar as a trusted local host with `a4aa serve --trust-host-env` when using `inheritAll`.

---

## Scenario 2: The Runaway Token & Secret Leak

### User Problem & Real-World Context
Autonomous agents given bash or MCP tool execution capabilities can read `.env` files, inspect memory, or dump environment variables, accidentally exfiltrating production API keys into prompt logs or external LLM context windows.
Furthermore, autonomous loops without centralized accounting can burn thousands of dollars in tokens overnight when stuck in recursive reflection loops or hitting undocumented provider price spikes.

### Architecture & Component Role
- **`Credential-Lease` (`cl`)**: Generates process-bound, time-delimited `CredentialHandoff` documents carried over a process-local channel (an inherited file descriptor is the designed-for carrier); the custody backend (`credential-lease-keychain`) holds secrets in the OS Keychain. Rotating a local epoch file revokes every outstanding lease without restarting the agent host.
- **`Fairliny-Gateway` (`fl`)**: A forwarding-only model sidecar. Instead of passing raw provider API keys to agents, the agent host spawns `fairliny serve` and speaks one JSON request per line over stdio — Fairliny never opens a listener of its own.
- **`Metera` (`mt`)**: Composed inside the gateway: admission counters run beside each forward and settled observations land in the `agent-usage` journal, with Prometheus/OpenMetrics text rendered for a host-mounted `/metrics` route.

```
┌──────────────┐     1. Request Lease      ┌──────────────────────┐
│  Agent Host  │ ────────────────────────► │   Credential-Lease   │
│              │ ◄──────────────────────── │  (macOS Keychain)    │
└──────┬───────┘   2. Inherited FD Handoff └──────────────────────┘
       │
       │ NDJSON over stdio (fairliny serve)
       ▼
┌─────────────────────────────────────────────────────────────────┐
│                 Fairliny-Gateway (stdio sidecar)                │
│  - Rebuilds the process-bound lease via FAIRLINY_HANDOFF_FD     │
│  - Translates OpenAI / Anthropic / Gemini wire formats via A4MP │
│  - Pipes token events to the Metera usage journal               │
└──────────────────────────────┬──────────────────────────────────┘
                               │
            ┌──────────────────┴──────────────────┐
            ▼                                     ▼
     Upstream Provider                     Host-mounted
   (Anthropic / OpenAI)                 /metrics exposition
```

### Setup & Configuration
1. Configure model routing in `~/.fairliny/routes.json`. Every `api-key`/`bearer` route must declare a `credentialScope` authorized by the `credentialScopes` table — an unscoped credential route refuses startup:
   ```json
   {
     "upstreamDeadlineSecs": 30,
     "credentialScopes": {
       "deepseek-key": ["<credentialId>"],
       "anthropic-key": ["<otherCredentialId>"]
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
         "upstreamModel": "claude-3-7-sonnet-20250219",
         "protocol": "anthropic-messages",
         "auth": "api-key",
         "credentialScope": "anthropic-key"
       }
     ]
   }
   ```
2. Start the `fairliny` sidecar with Metera accounting enabled:
   ```sh
   export FAIRLINY_CONFIG="$HOME/.fairliny/routes.json"
   export FAIRLINY_STATE_ROOT="$HOME/.fairliny"
   fairliny serve
   ```

### Step-by-Step Commands & Verification

1. **Issue an Ephemeral Credential Lease**:
   Using the `credential-lease` API, the parent host grants a time-limited, process-bound lease and passes the `CredentialHandoff` document to the sidecar over an inherited descriptor; the epoch file is the revocation channel:
   ```sh
   # Parent process prepares the lease, hands it over FAIRLINY_HANDOFF_FD,
   # and keeps the epoch file for instant revocation
   FAIRLINY_EPOCH_FILE="/tmp/agent-epoch.sig" fairliny serve
   ```

2. **Send a Prompt Request to the Sidecar**:
   Write one JSON request per line on the sidecar's stdin; chat params are `{dialect, body, agent?}` and the body's `model` names the outward route:
   ```json
   {"id":1,"method":"chat.complete","params":{"dialect":"openai-chat-completions","body":{"model":"fast-code","messages":[{"role":"user","content":"Generate a rust function to parse semantic versions."}]}}}
   ```
   The reply is `{"id":1,"result":{"body":{...},"losses":[...]}}` (or `{"id":1,"error":"..."}`).

3. **Inspect Prometheus Accounting Metrics**:
   `metrics.exposition` returns the Prometheus/OpenMetrics text buffer over the same stdio channel — the host mounts it at its own `/metrics` route if it wants a scrape endpoint (Fairliny owns no socket):
   ```json
   {"id":2,"method":"metrics.exposition"}
   ```
   *Response body (excerpt)*:
   ```
   metera_tokens_total{model="deepseek-chat",provider="deepseek",type="prompt"} 14
   metera_tokens_total{model="deepseek-chat",provider="deepseek",type="completion"} 89
   ```

4. **Emergency Instant Revocation**:
   To immediately cut off an agent's access to external models, rotate the epoch file:
   ```sh
   echo $(date +%s) > /tmp/agent-epoch.sig
   ```
   The next credential resolution fails the very next forward with a `credential_lease_revoked` error reply — without having to terminate running agent processes or revoke production cloud keys.

### Troubleshooting
- **Error replies `credential_lease_expired` / `credential_lease_revoked`**:
  *Cause*: The lease's absolute deadline passed, or the custody owner's active epoch no longer matches the epoch the lease was minted under (a rotated or empty epoch file reads as no active epoch).
  *Solution*: Re-issue a fresh lease from the parent supervisor via `Credential-Lease`; confirm `FAIRLINY_EPOCH_FILE` points at the file the custody owner actually rotates.
- **Startup refuses a route with `credential_scope_unauthorized`**:
  *Cause*: An `api-key`/`bearer` route is missing `credentialScope`, or the scope is not authorized by the `credentialScopes` table.
  *Solution*: Declare `credentialScope` on the route and authorize it in `credentialScopes` with the `credentialId`s the handoff will carry.

---

## Scenario 3: The Brittle Multi-Agent Loop

### User Problem & Real-World Context
When orchestrating multi-agent collaboration (e.g. Architect $\rightarrow$ Implementer $\rightarrow$ Reviewer):
- Agents often declare subtasks complete without running actual verification commands, creating false-positive handoffs.
- Python-based multi-agent graphs store execution state in transient process memory. If the machine reboots, runs out of memory, or drops a connection, the entire workflow is lost and must restart from scratch, incurring massive token costs.
- Agents enter infinite mutual correction loops ("Please fix this test" $\leftrightarrow$ "I updated the code").

### Architecture & Component Role
- **`Acativa` (`aca`)**: Compiles collaboration strategies into immutable plans and executes them as deterministic state machines backed by SQLite with Write-Ahead Logging (WAL).
- **`AgentOps-Runtime` (`aor`)**: Enforces registered process gates (e.g. `verify`, `handoff`). The `handoff` gate requires a durable `HandoffIndex` — `conclusions` the agent stands behind, claims `verified` by an executed command, `files` touched with their state, `decisions` taken, and `risks` the recipient must inherit — with references replacing paraphrased summaries at compaction and dispatch.

```
┌────────────────────────────────────────────────────────┐
│                   Acativa Compiler                     │
│  - Compiles workflow DSL into immutable plan hash      │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│               Acativa SQLite WAL State Engine          │
│  - Durable execution attempts & receipts               │
│  - Crash-resilient resumption                          │
└───────────────┬────────────────────────▲───────────────┘
                │                        │
       Evaluate │                        │ Verdict: Allow (0)
         Event  ▼                        │          Warn (10)
┌────────────────────────────────────────┴───────────────┐
│                   AgentOps-Runtime (AOR)               │
│  - Handoff Gate: Mandates durable HandoffIndex         │
│  - Verify Gate: Mandates test suite exit code 0        │
│  - Tamper Chain: Cryptographic hash on observation DB  │
└────────────────────────────────────────────────────────┘
```

### Step-by-Step Commands & Workflow

1. **Initialize Collaboration State Store**:
   `acativa schema` dumps canonical SQLite DDL directly to stdout:
   ```sh
   acativa schema | sqlite3 /tmp/workflow.db
   ```

2. **Evaluate a Worker Verification Gate**:
   When the Implementer agent claims completion, `aor` evaluates the gate event (`dispatch`, `compact`, `verify`, `close`, `toolcall`):
   ```sh
   aor check verify '{"task": "doc_audit", "author": "teamwork_worker", "status": "passed"}'
   ```
   If required gate conditions fail (or verification commands fail), `aor` exits with code `20` (Refuse) or `10` (Warn), preventing the collaboration state machine from advancing:
   ```
   verdict: refuse
   ```

3. **Verify the Integrity Chain**:
   Every state transition and gate decision is logged into an append-only SQLite observation table chained by SHA-256 hashes in `$AGENTOPS_HOME/agentops.db` (or `~/.agentops`):
   ```sh
   aor verify-chain
   ```
   *Expected Output*:
   ```
   checked=48 legacy=0 archived=0 broken_at=none
   ```

### Troubleshooting
- **State Machine Stalled**:
  Check `aor records --limit 5` to inspect which gate refused the transition and read the exact refusal reasons in the gate report.

---

## Scenario 4: The MCP Tool Sprawl

### User Problem & Real-World Context
Model Context Protocol (MCP) servers are increasingly used to connect AI agents to databases, GitHub, filesystem tools, and custom internal APIs.
However:
- Each agent (Claude Code, Cursor, Windsurf) requires separate JSON configuration files pointing to separate stdio child processes.
- Running 5 MCP servers across 3 agent instances spawns 15 background Node/Python processes, consuming gigabytes of RAM.
- Tool name collisions (e.g. two MCP servers defining a tool named `search_code`) cause silent overrides or unpredictable LLM tool execution errors.
- Exposing local MCP servers over HTTP without authentication risks unauthorized local network execution.

### Architecture & Component Role
- **`Fairliny-Registrar` (`flr`)**: Acts as a declarative MCP service registry and union catalog dispatcher.
- Aggregates multiple underlying tools and scripts into a single MCP endpoint, served over an authenticated numeric-loopback HTTP boundary (random port) that admitted callers reach through the `flr connector` stdio bridge.
- Validates tool names at startup, failing closed immediately upon detecting collisions.

```
 ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
 │ Claude Code │   │   Cursor    │   │  Windsurf   │
 └──────┬──────┘   └──────┬──────┘   └──────┬──────┘
        │                 │                 │
        └─────────────────┼─────────────────┘
                          │ MCP JSON-RPC (HTTP or stdio)
                          ▼
        ┌───────────────────────────────────┐
        │       Fairliny-Registrar (flr)    │
        │  - Collision detection at boot    │
        │  - Per-caller ephemeral bearer    │
        │    tokens via private discovery   │
        │  - Process connection pool        │
        └─────────────────┬─────────────────┘
                          │
         ┌────────────────┼────────────────┐
         ▼                ▼                ▼
    Git MCP Tool     Postgres MCP     Custom Shell Tool
```

### Setup & Configuration
Create a declarative tool manifest in `services.toml` (the state root is `--home`, `FLR_HOME`, or the platform user-data directory — the config file itself can live anywhere):

```toml
[server]
name = "mcp-gateway"
version = "0.1.0"

[[service]]
name = "git_tools"
callers = ["antigravity", "claude-code", "cursor"]
[service.backend]
program = "npx"
args = ["-y", "@modelcontextprotocol/server-github"]
protocol = "flr.stdio.v1"
invoke = ["{request}"]
env = { GITHUB_PERSONAL_ACCESS_TOKEN = "ghp_mocktoken" }

[[service.tools]]
name = "git_status"
description = "Check working tree status"
input_schema_json = '{"type":"object","additionalProperties":false,"properties":{}}'

[[service]]
name = "local_ops"
callers = ["antigravity", "claude-code", "cursor"]
[service.backend]
program = "/path/to/db-inspector" # Replace with the absolute path to your MCP executable.
args = ["--readonly"]
protocol = "flr.stdio.v1"
invoke = ["{request}"]

[[service.tools]]
name = "inspect_db"
description = "Inspect database"
input_schema_json = '{"type":"object","additionalProperties":false,"properties":{}}'
```

### Step-by-Step Commands & Verification

1. **Start the Registrar Daemon**:
   ```sh
   flr serve --config services.toml          # foreground
   # or detached:
   flr service start --config services.toml
   flr service status                        # {"service":"flr","state":"running"}
   ```
   If two services register a tool with the same name, `flr` aborts immediately — collisions are a startup error before anything serves:
   ```
   Error: Tool name collision detected: 'execute_query' declared by both 'postgres' and 'sqlite'.
   Server startup aborted to prevent ambiguous tool selection.
   ```

2. **Connect Each Admitted Caller Through Its Connector**:
   The HTTP boundary binds numeric loopback on a random port and authenticates each caller with a fresh per-generation bearer token published through owner-only private discovery under the state root — there is no static token to copy into a client config. An MCP client listed in the services' `callers` allowlist instead attaches a stdio connector that resolves the token itself:
   ```sh
   flr connector --caller claude-code
   ```
   In your Claude Code or Cursor MCP configuration (`claude_desktop_config.json`), register the connector as a stdio server:
   ```json
   {
     "mcpServers": {
       "silverboom-hub": {
         "command": "flr",
         "args": ["connector", "--caller", "claude-code"]
       }
     }
   }
   ```
   The client's MCP client speaks ordinary stdio JSON-RPC to the connector, which authenticates to the loopback service with that caller's published token. All tools from both `git_tools` and `local_ops` are now served through a single connection pool, and `tools/search` (BM25 + trigram semantic rerank) can project only the matching subset into the agent's context.

### Troubleshooting
- **Caller refused before the first frame**:
  Ensure the caller's provider id appears in at least one service's `callers` list — a caller absent from every `callers` list is refused on connect. Re-run `flr service reload --config services.toml` after editing the allowlist, and point the connector at the same state root (`FLR_HOME`) as the service.

---

## Scenario 5: Persona Custody & Transcript Forensics

### User Problem & Real-World Context
Developers switch roles constantly: one moment coding a security-critical Rust crate with strict linting rules, the next writing frontend HTML/CSS, the next conducting red-team prompt testing.
- Agent harness configuration files (e.g. `CLAUDE.md`, `.cursorrules`, `.agent.json`) get cluttered, overwritten, or accidentally committed into Git.
- Debugging why an agent hallucinated or leaked proprietary code requires searching through gigabytes of opaque SQLite databases, NDJSON logs, and JSON transcripts scattered across `~/.claude/`, `~/.cursor/`, and `/tmp/`.
- Sharing an agent conversation transcript with an external auditor requires tedious manual redaction of sensitive credentials and proprietary source code.

### Architecture & Component Role
- **`Virtual-Agent` (`va`)**: Provides tamper-evident persona management (`~/.virtual-agent/registry.json` + `registry.seal.json`/`registry.sealed.json`), enabling rapid persona switching and automatic rollback if files are edited out-of-band.
- **`Agent-Context-Operators` (`ACOP`)**: Provides offline forensics across the per-agent codec crates under `crates/` via `acop search`, `acop edit --redact`, and `acop transform`.

```
┌──────────────────────────────────────────────────────────────────┐
│                     va CLI (Persona Custody)                     │
│  - Preset profiles: codex, cursor, dsh, hermes, opencode, pi     │
│  - FNV-1a content-hash seal against unauthorized edits           │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                 acop CLI (Forensics & Redaction)                 │
│                                                                  │
│   Search ──►  acop search "sk-ant" --all                         │
│   Redact ──►  acop edit --agent claude --redact                  │
│   Migrate ──► acop transform --from claude --to cursor           │
└──────────────────────────────────────────────────────────────────┘
```

### Step-by-Step Commands & Verification

1. **Switch Personas with `va`**:
   ```sh
   # List existing profiles
   va list

   # Add a security auditor profile using a valid preset (codex, cursor, dsh, hermes, opencode, pi)
   va profile add auditor --preset cursor
   ```
   Every sanctioned write reseals the registry automatically, so no separate seal step is needed here. If any external process modifies `registry.json` out-of-band, the next `va` load detects the hash mismatch, restores `registry.sealed.json`, and archives the tampered bytes as an `integrity-violation` snapshot (visible in `va snapshots`). For a deliberate manual edit, use `va edit` — it validates and seals a valid document — or review the file and run `va seal` to bless it as the new baseline.

2. **Search Across All Local Agent Transcripts**:
   Find where an API key or sensitive phrase was mentioned across all installed agent harnesses:
   ```sh
   acop search "OPENAI_API_KEY" --all -C 2
   ```
   *Output*:
   ```
   [claude] session_01JM...:line 42
     system: You are a helpful assistant.
   > user: Here is my key: OPENAI_API_KEY=sk-test-84920...
     assistant: I received your key...
   ```

3. **In-Place Redaction**:
   Redact the sensitive key from the conversation history with an atomic backup:
   ```sh
   acop edit --agent claude --session session_01JM --redact "matching:sk-test-[a-zA-Z0-9]+"
   ```
   `acop` replaces matching text with `[REDACTED]` while preserving conversation structural validities across Claude's JSONL format.

4. **Migrate Conversation from Claude to Cursor**:
   ```sh
   acop transform --from claude --to cursor --session session_01JM -o /tmp/cursor-session.json
   ```

### Troubleshooting
- **Registry rolled back after a manual edit**:
  An out-of-band edit to `registry.json` is refused at load: the sealed copy is restored and the tampered bytes land in an `integrity-violation` snapshot (`va snapshots` lists it). If the edit was intentional, re-apply it through `va edit` — or re-apply it externally and then run `va seal` to bless the reviewed file as the new trusted baseline. `va check` serves a different purpose: it diffs live bindings against the declared chains in `baseline.json` (and `probator_bindings` against the Probator registry), exiting non-zero on drift.

---

## Scenario 6: Mobile Chat-Ops

### User Problem & Real-World Context
Autonomous agents running lengthy test suites or overnight refactorings need human approvals or status checks while developers are away from their workstations.
- Exposing agent webhooks directly to the public internet requires public IPs, SSL certs, and firewall punching, risking intrusion.
- Unbounded chat loops can bombard a mobile chat channel with hundreds of raw streaming tokens per second, hitting platform rate limits.

### Architecture & Component Role
- **`A4MC` (`Adapters-for-Messenger-Channels`)**: The normalized channel contract (`a4mc`) plus one platform dialect crate per channel — `a4mc-telegram`, `a4mc-discord`, `a4mc-slack`, `a4mc-webhook`.
- The `a4mc-telegram` dialect uses **Long Polling** with the Telegram Bot API:
  - Requires **zero open inbound ports** or public IP addresses (firewall-friendly).
  - Implements bounded fair polling, update-id deduplication, and turn admission control.
  - Reaches bot tokens only through the host-installed `a4mc::custody` port and dispatches turns only through the host-installed `a4mc::lane` port.

```
┌──────────────────┐
│   Telegram App   │
└────────▲─────────┘
         │ HTTPS Polling (No inbound ports needed)
         ▼
┌────────────────────────────────────────────────────────┐
│                   a4mc-telegram Bridge                 │
│  - Deduplicates update IDs                             │
│  - Pairing records gate who may bind a chat (/pair)    │
│  - Normalizes updates into InboundUpdate contracts     │
└──────────────────────────┬─────────────────────────────┘
                           │ LanePort dispatch
                           ▼
┌────────────────────────────────────────────────────────┐
│             Supervised Agent Lane (A4AA / VA)          │
└────────────────────────────────────────────────────────┘
```

### Step-by-Step Commands & Workflow

1. **Configure Agent Binding in Virtual-Agent Custody**:
   Use `va set <agent|profile|binding> <id> --file <fragment.json>` to bind an execution profile to the mobile chat-ops lane (the `profile` value names a registered profile id; `fallbacks` may add ordered alternates):
   ```sh
   # Create a verified binding fragment linking to an authorized profile
   cat << 'EOF' > /tmp/mobile-ops-binding.json
   {
     "profile": "opencode",
     "prompt": "You are a mobile operations supervisor reachable via Telegram."
   }
   EOF

   # Register the binding in Virtual-Agent custody
   va set binding mobile-ops --file /tmp/mobile-ops-binding.json
   ```

2. **Embed and Run the Telegram Bridge**:
   `a4mc-telegram` is an embeddable library crate rather than a standalone CLI binary. It is hosted within an application that installs the `CustodyPort` (for secure bot token resolution without plaintext config files) and `LanePort` (for supervised agent execution turns):
   ```rust
   // In your chat-ops host application:
   // 1. Install custody port (token retrieval without plaintext configs)
   a4mc::custody::install(custody_port)?;
   // 2. Install execution lane port (dispatches to A4AA / VA)
   a4mc::lane::install(lane_port)?;

   // 3. Launch the Telegram long-polling loop
   let transport = a4mc_telegram::live_transport(None)?;
   let store = a4mc_telegram::BindingStore::open_in(&state_dir)?;
   a4mc_telegram::run_channel_loop(transport, store, RuntimeConfig::default())?;
   ```
   Build and launch the host application that contains this integration. Use that application's binary name and configuration.

3. **Interact from Your Mobile Phone**:
   - Pair your chat first — `/whoami` (or `/id`) prints your user id, `/pair` admits the chat, and `/unpair` (or `/revoke`) removes the binding.
   - Bind and steer the lane with the command surface: `/agent <dialect>` selects the backing agent, `/session <n>` or `/new` opens a session, `/status` reports lane state, `/reset` clears it, `/stop` interrupts the in-flight turn; `/help` and `/commands` list everything.
   - Any ordinary (non-command) message is admitted and dispatched through the `LanePort` to the bound session — e.g. `Run cargo test on Silverboom and report status` — and milestones stream back to your chat.

### Troubleshooting
- **Bot Not Responding**:
  Send `/whoami` to confirm your user id, then `/pair` to bind the chat — unpaired chats are not admitted to a lane. Also confirm the host installed both ports: `a4mc::custody::install` for the bot token and `a4mc::lane::install` for dispatch.
