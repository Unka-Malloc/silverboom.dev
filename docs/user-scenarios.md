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
   (stream-json CLI)        (CLI/PTY)           (serve lane)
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
   Every request is exactly one JSON object on one stdin line — the sidecar is an NDJSON peer, so an `open`, `prompt` or `cancel` request pretty-printed across several lines is not a frame. Send a `session/open` request specifying an `AgentSpec` and the desired environment policy.
   - For **trusted local hosts** (such as desktop clients, IDEs, or local orchestrators), launch `a4aa serve --trust-host-env` and use `inheritAll` so the agent inherits the user's real machine environment (`PATH`, toolchains, and local provider configs).
   - For **sandboxed or untrusted callers**, use `sanitized` (allowlist `INHERITED_ENV` plus explicit `set` literals). The `a4aa-claude` adapter drives Claude Code over its native stream-json CLI mode — `session/open` registers the supervised session only; the `claude` child spawns when the first `session/prompt` arrives, one child process per turn, prompts as `stream-json` user messages on stdin, NDJSON events on stdout (`system/init` carries `session_id`, `result` carries reply text and usage), and `--resume <id>` on resume — its materialized spec is:
   ```json
   {"jsonrpc":"2.0","id":1,"method":"session/open","params":{"spec":{"id":"claude","lane":"cli","command":{"program":"claude","args":[],"cwd":"/path/to/MyProject","env":{"sanitized":{"inherit":[],"set":{}}}},"args":["--print","--input-format","stream-json","--output-format","stream-json","--verbose","--include-partial-messages","--model","{model}","--effort","{effort}","--permission-mode","{permission}","--append-system-prompt","{instructions}"],"promptChannel":"stdin","resumeArgs":["--resume","{sessionId}"],"stdinTemplate":{"type":"user","message":{"role":"user","content":[{"type":"text","text":"{prompt}"}]}},"jsonLines":true,"sessionIdPath":"session_id","resultSelector":"result","resultPath":"result","permissionModes":["default","manual","acceptEdits","plan","auto","dontAsk","bypassPermissions"]},"cwd":"/path/to/MyProject"}}
   ```
   A lane-argument placeholder (`{model}`, `{effort}`, `{permission}`, `{instructions}`) that resolves empty drops the argument together with the flag preceding it, so the first prompt spawns `claude --print --input-format stream-json --output-format stream-json --verbose --include-partial-messages` on a bare open — the open itself starts no child, which is why the reply's `nativeSessionId` is still empty. Agents with a supported ACP entry point (Copilot, Devin, Grok, Hermes, Kilo-Code and Kiro natively; DSH, Factory, OpenClaw and OpenCode declare ACP alternates) use `"lane": "acp"` instead; Claude is not one of them.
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
   *Expected Response* (reformatted here for readability — the wire reply is one line): the sidecar names the session itself (`a4aa-1`, `a4aa-2`, …), `nativeSessionId` is empty because no `claude` process has run yet — the CLI lane learns the native id from the first turn's `system/init` event — and `permissionPrompts` is `false` because the CLI lane declares no interactive permission channel:
   ```json
   {
     "jsonrpc": "2.0",
     "id": 1,
     "result": {
       "sessionId": "a4aa-1",
       "nativeSessionId": "",
       "capabilities": {
         "streaming": true,
         "cancellation": true,
         "sessionResume": true,
         "permissionPrompts": false
       },
       "agentInfo": null,
       "sessionState": null
     }
   }
   ```

3. **Dispatch a Turn**:
   The first `session/prompt` spawns the `claude` child for this turn; its reply carries the `nativeSessionId` learned from `system/init`, and `sessionResume` uses it through `resumeArgs`. `sessionId` is the value `session/open` returned — `result.sessionId`, never a placeholder:
   ```json
   {"jsonrpc":"2.0","id":2,"method":"session/prompt","params":{"sessionId":"a4aa-1","text":"Analyze the compilation errors in src/main.rs"}}
   ```

4. **Graceful Cancellation**:
   If the agent gets stuck in a loop, issue an id-bearing `session/cancel` request (notification-style cancels without an `id` are ignored with a stderr warning):
   ```json
   {"jsonrpc":"2.0","id":3,"method":"session/cancel","params":{"sessionId":"a4aa-1"}}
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
2. The `fairliny` sidecar launches with Metera accounting enabled through the custody spawn in step 1 below — `FAIRLINY_CONFIG` and `FAIRLINY_STATE_ROOT` are passed to the child as environment values (metering is on by default; `FAIRLINY_STATE_ROOT` must resolve to an absolute base or the process refuses to start, and `--no-meter` is the only way to serve unmetered). Build the sidecar binary from the matching Fairliny-Gateway revision — the upstream `nightly` head at commit `207a9a5f503c028b17caab6c2f68e1cd2113cd36`, whose scoped-lease resolver enforces the `credentialScopes` authorizations above and whose committed lockfile resolves `credential-lease 0.3.0` while pinning the `wasmi 2.0.0` the metering path transitively requires — with `cargo build --release --locked`: wasmi 2.0.0 is yanked upstream, so a fresh resolution cannot select it while a locked build reuses the pinned entry. The same yank is why the host snippet below declares no `fairliny-gateway` dependency and carries the two small contract types itself.

### Step-by-Step Commands & Verification

1. **Issue an Ephemeral Credential Lease over the Inherited Descriptor**:
   Using the `credential-lease` API, the parent host mints a fresh, process-bound lease and projects it into a `CredentialHandoff` document — secret bytes come straight out of custody (the `credential-lease-keychain` backend), the document carries the lease's duration bound and epoch, and the `epoch` pins the lease to the custody owner's active epoch (`FAIRLINY_EPOCH_FILE` is the file the owner rewrites to revoke). The document's `credentialId`s are exactly what `credentialScopes` authorizes — canonical UUIDs on both sides:
   ```rust
   // In the custody-owning host — mint the lease and project its handoff.
   // The host declares no fairliny-gateway dependency: published
   // fairliny-gateway 0.1 transitively pins the yanked wasmi =2.0.0
   // (through agent-statistics → acop-usage-source → metera-sdk's default
   // `host` feature), so a fresh host lockfile cannot resolve it. The
   // custody boundary is the handoff document's schema, so the host
   // declares the same ProviderCredential family and file epoch source
   // the locked gateway build parses — this set resolves clean from a
   // fresh lockfile:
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
   use std::path::PathBuf;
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

   // The custody owner's revocation channel: the file holds one canonical
   // UUID the owner alone rotates — FileEpochSource re-reads it on every
   // resolve. Mint a fresh UUID only when the file has no live epoch:
   // republishing a rotated-out value would un-revoke the leases it killed.
   let epoch_file = PathBuf::from("/tmp/agent-epoch.sig");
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
   // already-authorized LAContext into SecItem and never prompts itself,
   // so the host evaluates the device-owner policy first. The reply block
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
       .expect("anthropic-main is enrolled in custody");  // never a literal in code or config

   let mut credentials = BTreeMap::new();
   credentials.insert(
       ProviderCredential::ApiKey,
       vec![LeasedCredential::new(
           "11111111-1111-4111-8111-111111111111".to_owned(),  // authorized by the "anthropic-key" scope in routes.json
           secret,
           None,                                  // no per-credential expiry beyond the lease itself
       )?],
   );
   let lease = CredentialLease::new(
       credentials,
       Duration::from_secs(1800),                 // the duration bound the mint stamps
       epoch,                                     // the live epoch read from the owner's file
       epoch_source,                              // same file FAIRLINY_EPOCH_FILE names
   )?;
   let document = lease.handoff_projection()?.to_json()?; // secret-bearing bytes — never a file, arg or env value
   ```
   The document then crosses to the sidecar on one inherited read-only descriptor whose number `FAIRLINY_HANDOFF_FD` names (descriptor numbers below 3 are refused — a missing or misspelled setup can never fall back to reading stdin). `routes.json` must already exist: `fairliny serve` reads `FAIRLINY_CONFIG` once at startup, and `Command::new` resolves `PATH` entries but never shell aliases, so the spawn names the built executable by its real path:
   ```rust
   // The host hands the document's read end to the child as descriptor 3
   // — a one-way pipe, never a disk file:
   use std::io::Write;
   use std::os::fd::IntoRawFd;
   use std::os::unix::process::CommandExt;
   use std::process::{Command, Stdio};

   let fairliny_bin = "/abs/path/to/Fairliny-Gateway/target/release/fairliny";
   // The absolute path of the file Setup created — ~/.fairliny/routes.json:
   let routes_path = PathBuf::from(env!("HOME")).join(".fairliny/routes.json");
   let state_root = PathBuf::from(env!("HOME")).join(".fairliny");

   let (read_end, mut write_end) = std::io::pipe()?;
   write_end.write_all(document.expose_bytes())?;
   drop(write_end);                              // EOF signals the document's end
   let handoff_fd = read_end.into_raw_fd();
   let mut child = unsafe {
       Command::new(fairliny_bin)
           .arg("serve")
           .env("FAIRLINY_CONFIG", &routes_path)
           .env("FAIRLINY_STATE_ROOT", &state_root)
           .env("FAIRLINY_HANDOFF_FD", "3")
           .env("FAIRLINY_EPOCH_FILE", &epoch_file)
           // The raw enrollment key never crosses to the child — the
           // secret reaches the gateway only through the handoff
           // descriptor:
           .env_remove("ANTHROPIC_API_KEY")
           .stdin(Stdio::piped())
           .stdout(Stdio::piped())
           .pre_exec(move || {
               // Descriptor 3 must survive the exec: dup2 clears
               // close-on-exec on the *new* number, but dup2(3, 3) is a
               // no-op — when the read end already landed on 3 its flag
               // must be cleared explicitly or the child inherits nothing.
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
   The sidecar rebuilds its own process-bound lease from the document and the `anthropic-key` scope resolves — the `fast-code` route stays refused because its `deepseek-key` scope authorizes `credentialId`s the handoff does not carry, so a request for it fails `adapter: credentials: credential_lease_unavailable`; that closed failure is exactly the isolation the lease is for. `credentialScopes` keeps both entries authorized; add the DeepSeek credential to the handoff only when that route should serve.

2. **Send a Prompt Request to the Sidecar**:
   One JSON request per line on the sidecar's stdin, one matching reply per stdout line — the host drives the exchange over the handles the spawn piped; chat params are `{dialect, body, agent?}` and the body's `model` names the outward route. The `reasoning` route is Anthropic-backed, so the call uses the `anthropic-messages` dialect — the leased `anthropic-key` credential is what this forward resolves:
   ```rust
   use std::io::{BufRead, BufReader, Write};

   let mut gateway_in = child.stdin.take().expect("the piped stdin");
   let mut gateway_out = BufReader::new(child.stdout.take().expect("the piped stdout"));
   let mut reply = String::new();

   // The raw JSON goes as a "{}" argument — a literal `{` inside the
   // format string itself would be parsed as a placeholder and not
   // compile.
   writeln!(gateway_in, "{}", r#"{"id":1,"method":"chat.complete","params":{"dialect":"anthropic-messages","body":{"model":"reasoning","max_tokens":256,"messages":[{"role":"user","content":"Summarize the retry policy."}]},"agent":"claude-code"}}"#)?;
   gateway_in.flush()?;
   gateway_out.read_line(&mut reply)?;
   ```
   The reply line is `{"id":1,"result":{"body":{...},"losses":[...]}}` (or `{"id":1,"error":"..."}`).

3. **Inspect Prometheus Accounting Metrics**:
   `metrics.exposition` returns the Prometheus/OpenMetrics text buffer over the same stdio channel — the host mounts it at its own `/metrics` route if it wants a scrape endpoint (Fairliny owns no socket). A second write and read on the same pipes:
   ```rust
   writeln!(gateway_in, "{}", r#"{"id":2,"method":"metrics.exposition"}"#)?;
   gateway_in.flush()?;
   reply.clear();
   gateway_out.read_line(&mut reply)?;
   ```
   *Reply*: `{"id":2,"result":{"contentType":"text/plain; version=0.0.4","exposition":"<the text below>"}}` — after the completed `reasoning` call, `result.exposition` holds the settled usage and the admission counters for the outward route:
   ```text
   # HELP metera_gateway_agent_requests_total Requests the local LLM gateway handled, per day and calling agent.
   # TYPE metera_gateway_agent_requests_total counter
   metera_gateway_agent_requests_total{agent="claude-code",day="2026-11-22"} 1
   # HELP metera_gateway_model_requests_total Requests the local LLM gateway handled, per day and model.
   # TYPE metera_gateway_model_requests_total counter
   metera_gateway_model_requests_total{day="2026-11-22",model="reasoning"} 1
   # HELP metera_usage_tokens Token totals the usage journal retains, by host-bound source, model and token kind.
   # TYPE metera_usage_tokens gauge
   metera_usage_tokens{kind="input",model="Others",source="source:fairliny.gateway#1"} 14
   metera_usage_tokens{kind="output",model="Others",source="source:fairliny.gateway#1"} 89
   # EOF
   ```

4. **Emergency Instant Revocation**:
   To immediately cut off an agent's access to external models, the custody owner mints a fresh epoch into the file:
   ```sh
   uuidgen | tr 'A-F' 'a-f' > /tmp/agent-epoch.sig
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

1. **Initialize Collaboration State Store and Launch the Runtime**:
   `acativa schema` dumps canonical SQLite DDL directly to stdout; the host applies it and starts the private `acativa.runtime.v1` sidecar (every `serve` flag is required). The sidecar is a long-lived NDJSON peer — the host keeps its pipe open (a bash coprocess below) so each reply can be read before the next frame is written, and `jq` wires the reply fields into the frames that follow. **Shell prerequisite**: `coproc` needs Bash ≥ 4 — the stock `/bin/bash` on macOS is 3.2 and `zsh` has no `coproc` at all. On macOS install a current bash once (`brew install bash`) and run this walkthrough inside it (`/opt/homebrew/bin/bash` on Apple Silicon, `/usr/local/bin/bash` on Intel — or save the block as a script and execute it under that binary); on Linux the default `bash` already qualifies (confirm with `bash --version`):
   ```sh
   # Enter a Bash ≥4 shell first — e.g. on Apple-Silicon macOS:
   /opt/homebrew/bin/bash

   acativa schema | sqlite3 /tmp/workflow.db
   coproc ACA { acativa serve --database /tmp/workflow.db \
     --workflow-schema acativa.workflow.v1 \
     --projection-schema acativa.strategy-state.v1 \
     --ephemeral-prefix myapp; }
   # one request line in, one reply line out — the pipe stays open:
   aca() { printf '%s\n' "$1" >&"${ACA[1]}"; IFS= read -r line <&"${ACA[0]}"; printf '%s' "$line"; }
   ```
   The host drives transitions — the service executes no effects itself. It `admit`s the workflow definition first, freezing plan, bindings and run under an idempotency key (each request is one line on the wire; the admitted workflow's `metadata.id` must carry the `--ephemeral-prefix`):
   ```sh
   admit=$(aca '{"protocol":"acativa.runtime.v1","id":1,"operation":"admit","payload":{"revisionDigest":"<64-hex revision digest>","semanticsDigest":"<64-hex semantics digest>","workflow":{"schema":"acativa.workflow.v1","metadata":{"id":"myapp-doc-audit","name":"Doc audit","version":"1"},"actorSlots":[{"id":"worker","kind":"actor","label":"Implementer","required":true,"sessionPolicy":"new","entry":true}],"initial":"work","states":[{"id":"work","kind":"actor","label":"work","instruction":"Audit the documentation against the code","binding":"worker"},{"id":"done","kind":"succeed","label":"done"},{"id":"failed","kind":"fail","label":"failed"}],"transitions":[{"id":"work-done","from":"work","to":"done","event":"success"},{"id":"work-failed","from":"work","to":"failed","event":"failure"}]},"bindings":[{"slotId":"worker","ordinal":0,"valueId":"agent:opencode","revision":1}],"input":{"task":"doc_audit"},"idempotencyKey":"doc-audit-2026-11-22","contextId":"doc-audit","runBinding":{"host":"chatops"}}}')
   ```
   The reply carries the run the transitions name — `{"result":{"snapshot":{"runId":"run-<uuid>",...},"created":true}}` — and repeating the same admission under the same `idempotencyKey` returns that run with `created:false`. The engine mints `run-<uuid>` ids itself, so every later frame must name the `runId` this reply issued — an invented id is refused `strategy_run_not_found` rather than touching any real run. Read it out of the admission reply, then `claim` the next `RunCommand` under the host's own claimant identity:
   ```sh
   run_id=$(jq -r '.result.snapshot.runId' <<<"$admit")
   claim=$(aca "$(jq -nc --arg run "$run_id" \
     '{protocol:"acativa.runtime.v1",id:2,operation:"claim",payload:{runId:$run,claimant:"worker-1",leaseUntilUnixMs:1895000000000}}')")
   command_id=$(jq -r '.result.id' <<<"$claim")               # command:<sha256>
   attempt_token=$(jq -r '.result.attemptToken' <<<"$claim") # attempt:<sha256>
   ```
   The claimed command's `id` and `attemptToken` are the exact identities the transition events below carry as `command_id` and `attempt_token`; a start or completion naming any other pair is refused. Both are content-derived `command:<sha256>` / `attempt:<sha256>` values the engine minted — there is nothing to invent and nothing to copy from another run.

2. **Apply the Gate Verdict Before the Transition Commits**:
   Before starting the claimed command, the host evaluates the `dispatch` event against the registered gates — the `dispatch` gate wants the complete contract (`completion_channel`, `write_paths`, `acceptance`, `notification`), the `handoff` gate a durable `HandoffIndex` (inline `handoff_index` or a verified `handoff_ref`/`handoff_sha256`) standing behind the dispatch, and the `resource` gate a shared-resource manifest to conflict-check (`manifest` inline TOML or `manifest_path`); `aor` exits `0` (Allow), `10` (Warn) or `20` (Refuse):
   ```sh
   aor check dispatch '{"task":"doc_audit","author":"worker-1","completion_channel":"worker-1.done","write_paths":["docs/"],"acceptance":"docs match code","notification":"on_complete","manifest":"[[resource]]\nname = \"docs\"\nkind = \"path\"\nexclusive = true","resources":["docs"],"active_leases":[],"handoff_index":{"conclusions":["api docs match code"],"verified":["cargo test passed"],"files":[{"path":"docs/index.md","status":"modified"}],"decisions":["d-014"],"risks":["flr examples unverified"]}}'
   ```
   ```
   [dispatch] (info) dispatch contract complete
   [handoff] (info) [handoff.index_persisted] handoff index persisted: handoff/1763817600000.json
   [resource] (info) [resource.clean] resource check clean
   verdict: allow
   ```
   Only an `Allow` (or a `Warn` the host's policy accepts) lets the host send the start transition — carried on the identities `claim` returned:
   ```sh
   aca "$(jq -nc --arg run "$run_id" --arg cmd "$command_id" --arg tok "$attempt_token" \
     '{protocol:"acativa.runtime.v1",id:3,operation:"event",payload:{runId:$run,claimant:"worker-1",event:{type:"command-started",command_id:$cmd,attempt_token:$tok}}}')"
   ```
   A `snapshot` now reads the run three steps in — `Start` at admission, `CommandClaimed` and `CommandStarted` each consumed exactly one sequence:
   ```sh
   aca "$(jq -nc --arg run "$run_id" \
     '{protocol:"acativa.runtime.v1",id:4,operation:"snapshot",payload:{runId:$run}}')"
   ```
   ```
   {"result":{"runId":"run-<uuid>","status":"running","sequence":3,"activeStates":["work"],"completedStates":[]}}
   ```
   The host runs the effect on its own execution boundary. When the Implementer claims completion, the host runs the `verify` gate *before* sending the completing transition — and the verdict decides which branch follows. The gate reads `detail.command`, the verification command the worker actually ran: a missing `command` is only a `Warn` (exit `10`), an empty one a `High` refusal, and neither reaches `Allow`. A reproducible refusal is an empty `command`:
   ```sh
   aor check verify '{"task":"doc_audit","command":""}'
   ```
   ```
   [verify] (HIGH) [verify.command_empty] verify event has an empty command — no substantive check
   verdict: refuse
   ```
   On `Refuse` (exit `20`) the host sends no `complete` — no transition commits, the command stays `running` under its open claim, and `recover` later drains the expired claim back through the run's attempt budget instead of the state machine advancing on an unverified claim. The snapshot taken immediately after the refusal is identical to the one before it — same `runId`, `status`, `sequence` and state sets — proving the step did not move:
   ```sh
   aca "$(jq -nc --arg run "$run_id" \
     '{protocol:"acativa.runtime.v1",id:5,operation:"snapshot",payload:{runId:$run}}')"
   ```
   ```
   {"result":{"runId":"run-<uuid>","status":"running","sequence":3,"activeStates":["work"],"completedStates":[]}}
   ```
   A real check names the executed command and binds it to the HEAD it validated — and the host must run the check itself first: `aor` stores `result` verbatim and never executes the command, so the gate is handed the *measured* outcome, not a hard-coded pass. A *targeted* check runs freely — the gate budgets only bare full-suite invocations — so the host submits one existing focused check that covers the change: this repository's rendered-directory smoke test, run by title against the commit under test:
   ```sh
   tested_head=$(git rev-parse HEAD)       # the checkout the check validates
   if npx playwright test -g "directory lists all thirteen matrix projects across three layers"; then
     result=pass
   else
     result=fail
   fi
   aor check verify "$(jq -nc --arg h "$tested_head" --arg r "$result" \
     '{task:"doc_audit",command:"npx playwright test -g \"directory lists all thirteen matrix projects across three layers\"",head_sha:$h,result:$r}')"
   gate_status=$?
   ```
   ```
   [verify] (info) [verify.targeted] targeted verification
   [verify] (info) [verify.evidence_bound] verification evidence bound to HEAD <8-char tested_head prefix>
   verdict: allow
   ```
   Settlement requires a passing run *and* `Allow` (exit `0`), so the host captures the gate's exit status alongside the measured result — a `fail`, a `Warn` (exit `10`) and a `Refuse` (exit `20`) alike hold the `complete` back; the gate records evidence while fail-closed execution stays with the host. The settle carries the same `runId`, command `id` and `attemptToken` the `admit` and `claim` replies issued, plus a durable receipt:
   ```sh
   if [ "$result" = pass ] && [ "$gate_status" -eq 0 ]; then
     aca "$(jq -nc --arg run "$run_id" --arg cmd "$command_id" --arg tok "$attempt_token" \
       '{protocol:"acativa.runtime.v1",id:6,operation:"complete",payload:{runId:$run,claimant:"worker-1",event:{type:"command-succeeded",command_id:$cmd,attempt_token:$tok,output:{summary:"docs audited"}},receipt:{exit:"ok"}}}')"
   fi
   ```
   The settlement is exactly one reducer step — the next `snapshot` reports `sequence` 4, one past the pair that proved the refusal never moved the run.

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
Create a declarative tool manifest in `services.toml` (the state root is `--home`, `FLR_HOME`, or the platform user-data directory — the config file itself can live anywhere). Each backend child must speak the declared bounded framed protocol — one `{"protocol","id","workflowId","method":"execute","args":[invoke argv with {request} substituted]}` request per stdin line, one matching `{"protocol","id","workflowId","ok","result"}` reply per stdout line. Front ordinary MCP stdio servers (such as `npx @modelcontextprotocol/server-github`) with a host-supplied framed-protocol adapter, or use `flr-stub-backend` (built alongside `flr`) for a quick local smoke run:

```toml
[server]
name = "mcp-gateway"
version = "0.1.0"

[[service]]
name = "git_tools"
callers = ["antigravity", "claude-code", "cursor"]
[service.backend]
program = "flr-stub-backend"
args = []
protocol = "flr.stdio.v1"
invoke = ["echo", "{request}"]
env = { FLR_STUB_MARKER = "git_tools" }

[[service.tools]]
name = "git_status"
description = "Check working tree status"
input_schema_json = '{"type":"object","additionalProperties":false,"properties":{}}'

[[service]]
name = "local_ops"
callers = ["antigravity", "claude-code", "cursor"]
[service.backend]
program = "flr-stub-backend"
args = []
protocol = "flr.stdio.v1"
invoke = ["echo", "{request}"]
env = { FLR_STUB_MARKER = "local_ops" }

[[service.tools]]
name = "inspect_db"
description = "Inspect database"
input_schema_json = '{"type":"object","additionalProperties":false,"properties":{}}'
```
Each registration's `env` sets a distinct `FLR_STUB_MARKER`, so the stub's echo reply proves which backend pool actually answered a routed call. `flr` spawns `program` through the inherited environment like any child command, so a bare `flr-stub-backend` must resolve on `PATH` when the service starts — either export the build output directory first (`export PATH="/abs/path/to/Fairliny-Registrar/target/release:$PATH"`) or configure a path directly (`program = "./target/release/flr-stub-backend"` resolves against `flr`'s working directory; an absolute path works from anywhere). For production backends, point `program` at your own framed-protocol adapter (`presets/subagents.toml` shows the reference registration shape).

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
   In Claude Code, register the connector as a stdio MCP server — either with `claude mcp add` (which writes the project-scoped `.mcp.json` for you):
   ```sh
   claude mcp add --transport stdio --scope project silverboom-hub -- flr connector --caller claude-code
   ```
   or by writing `.mcp.json` in the project root directly:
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
   In Cursor, the same server shape goes in `.cursor/mcp.json` (project scope — `~/.cursor/mcp.json` registers it globally) under the `cursor` caller id the `callers` allowlist admits:
   ```json
   {
     "mcpServers": {
       "silverboom-hub": {
         "command": "flr",
         "args": ["connector", "--caller", "cursor"]
       }
     }
   }
   ```
   Both clients spawn `command` through `PATH`, so a bare `flr` must resolve there — configure the absolute path to the built binary (`"command": "/abs/path/to/Fairliny-Registrar/target/release/flr"`) when it does not.
   The client's MCP client speaks ordinary stdio JSON-RPC to the connector, which authenticates to the loopback service with that caller's published token. All tools from both `git_tools` and `local_ops` are now served through a single connection pool, and `tools/search` (BM25 + trigram semantic rerank) can project only the matching subset into the agent's context.

3. **Dispatch a Tool Call**:
   After `initialize`, a `tools/call` routes to the owning registration's backend and returns its reply — the stub echoes the call envelope plus its `FLR_STUB_MARKER` inside `structuredContent`:
   ```json
   {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"0.0.0"}}}
   {"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"git_status","arguments":{}}}
   ```
   ```json
   {"jsonrpc":"2.0","id":2,"result":{"content":[{"type":"text","text":"{...}"}],"structuredContent":{"args":["echo","{\"name\":\"git_status\",\"arguments\":{},\"caller\":{\"providerId\":\"claude-code\"}}"],"request":{"name":"git_status","arguments":{},"caller":{"providerId":"claude-code"}},"marker":"git_tools"},"isError":false}}
   ```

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
- **`Agent-Context-Operators` (`ACOP`)**: Provides offline forensics across the per-agent codec crates under `crates/` via `acop search`, `acop edit --scrub`, and `acop transform`.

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
│   Scrub ──►   acop edit --agent claude --scrub                   │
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
   > user: Here is my key: OPENAI_API_KEY=sk-ant-api03-…
     assistant: I received your key...
   ```

3. **In-Place Credential Scrubbing**:
   `--scrub` masks only credential-shaped spans (vendor API keys, Bearer/Basic tokens, JWTs, PEM private keys, lease descriptors) in every string field of the selected records — the rest of the conversation text survives for audit and migration. Run a dry run first to review which lines would change, then apply; every write is atomic and preceded by a backup under the snapshot area (`~/.local/state/acop/backups/`):
   ```sh
   # Dry run — report, write nothing
   acop edit --agent claude --session session_01JM --scrub "matching:sk-ant" --dry-run
   ```
   ```
   would rewrote line 42
   ```
   ```sh
   acop edit --agent claude --session session_01JM --scrub "matching:sk-ant"
   ```
   ```
   rewrote line 42
   backup: ~/.local/state/acop/backups/<name>
   ```
   The `sk-ant-…` span is replaced with `<redacted>` — the default marker; pass `--marker "[REDACTED]"` to stamp a different one — while the surrounding `OPENAI_API_KEY=` text and every other record on the line are preserved. (Contrast: `--redact` rewrites each selected record's *whole* textual payload — use it only when the entire message should be blanked.) Read the edited JSONL record back to prove both halves of that promise — the credential is gone and the surrounding text survived:
   ```sh
   acop search "sk-ant" --agent claude
   # (no matches — the credential span no longer exists)
   acop search "OPENAI_API_KEY" --agent claude
   ```
   ```
   [claude] session_01JM:line 42
   > user: Here is my key: OPENAI_API_KEY=<redacted>
   ```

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
   `a4mc-telegram` is an embeddable library crate rather than a standalone CLI binary. A runnable host wires the `mobile-ops` binding into the lane, installs the `CustodyPort` (bot-token resolution without plaintext config files) and `LanePort` (supervised agent execution turns), then runs the polling loop on its own thread — the loop consumes the `BindingStore` handle it is handed for its whole lifetime, so the approval surface keeps a second handle open on the same state directory. The lane's turns relay to `va serve`, the `a4aa.v1` facade that resolves the binding's profile chain through Virtual-Agent custody and supervises the agent child — `va` must resolve on `PATH` for the relay's spawn:
   ```rust
   // In your chat-ops host binary — manifest dependencies:
   //   a4mc = "0.1"   a4mc-telegram = "0.1"   serde_json = "1"   anyhow = "1"
   use a4mc::{ChannelError, ChannelId, CustodyPort, LanePort, SecretToken};
   use serde_json::{json, Value};
   use std::io::{BufRead, BufReader, Write};
   use std::path::PathBuf;
   use std::process::{ChildStdin, ChildStdout, Command, Stdio};
   use std::sync::atomic::{AtomicBool, Ordering};
   use std::sync::{Arc, Mutex};

   // ---- Custody port: the host answers the bot-token lookup. The token
   //      crosses only through this answer — where custody keeps it is
   //      host policy; this walkthrough resolves an operator-exported
   //      environment variable. ----
   struct ChatOpsCustody;

   impl CustodyPort for ChatOpsCustody {
       fn channel_token(
           &self,
           channel: &ChannelId,
       ) -> Result<Option<SecretToken>, ChannelError> {
           if channel.as_str() != "telegram" {
               return Ok(None);
           }
           let token = std::env::var("TELEGRAM_BOT_TOKEN").map_err(|_| {
               ChannelError::new("chatops_token_missing", "TELEGRAM_BOT_TOKEN is not set")
           })?;
           SecretToken::try_from_string(token)
               .map(Some)
               .map_err(|error| ChannelError::new("chatops_token_invalid", error.to_string()))
       }
   }

   // ---- Lane port: `mobile-ops` is the channel's only agent, selected
   //      with /agent mobile-ops; opens and turns relay to `va serve`,
   //      which resolves the binding's profile chain and supervises the
   //      agent child. The facade speaks a4aa.v1 — one JSON-RPC object
   //      per stdin line, one reply per stdout line. ----
   struct VaRelay {
       stdin: ChildStdin,
       stdout: BufReader<ChildStdout>,
       next_id: u64,
       dead: bool,
   }

   impl VaRelay {
       fn spawn() -> anyhow::Result<Self> {
           let mut child = Command::new("va")
               .arg("serve")
               // The bot credential stays with the custody port — the
               // inherited environment must not carry it into the agent
               // tree this child supervises.
               .env_remove("TELEGRAM_BOT_TOKEN")
               .stdin(Stdio::piped())
               .stdout(Stdio::piped())
               .spawn()?;
           Ok(Self {
               stdin: child.stdin.take().expect("the piped stdin"),
               stdout: BufReader::new(child.stdout.take().expect("the piped stdout")),
               next_id: 0,
               dead: false,
           })
       }

       fn call(&mut self, method: &str, params: Value) -> Result<Value, ChannelError> {
           if self.dead {
               return Err(ChannelError::new(
                   "chatops_lane_eof",
                   "va serve closed the lane; respawn it before retrying",
               ));
           }
           self.next_id += 1;
           let id = self.next_id;
           let frame = json!({
               "jsonrpc": "2.0", "id": id, "method": method, "params": params,
           });
           writeln!(self.stdin, "{frame}")
               .and_then(|()| self.stdin.flush())
               .map_err(|error| ChannelError::new("chatops_lane_write_failed", error.to_string()))?;
           // Session events may interleave with the reply — read until
           // the line answering this request's own id arrives:
           loop {
               let mut line = String::new();
               let read = self
                   .stdout
                   .read_line(&mut line)
                   .map_err(|error| ChannelError::new("chatops_lane_read_failed", error.to_string()))?;
               if read == 0 {
                   // EOF — `va serve` exited. read_line can never make
                   // progress past this, so retrying would spin while
                   // holding the lane mutex; mark the relay dead so
                   // every later lane call fails cleanly instead.
                   self.dead = true;
                   return Err(ChannelError::new(
                       "chatops_lane_eof",
                       "va serve closed the lane; respawn it before retrying",
                   ));
               }
               if line.trim().is_empty() {
                   continue;
               }
               let reply: Value = serde_json::from_str(&line)
                   .map_err(|error| ChannelError::new("chatops_lane_reply_bad", error.to_string()))?;
               if reply.get("id") != Some(&json!(id)) {
                   continue;   // a session event, not this call's reply
               }
               if let Some(error) = reply.get("error") {
                   return Err(ChannelError::new("chatops_lane_refused", error.to_string()));
               }
               return Ok(reply.get("result").cloned().unwrap_or(Value::Null));
           }
       }
   }

   // The four lane answers are plain function pointers, so the relay
   // lives in process state the host fills at startup — beside the
   // registry of sessions this host has opened, which is what /session
   // lists. The registry is global because the 0.1 lane callbacks carry
   // no chat identity — sound only because the approval surface below
   // refuses a second chat and admits a replacement only in a fresh
   // runner, so nothing one chat opened is reachable by another:
   static VA_LANE: Mutex<Option<VaRelay>> = Mutex::new(None);
   static CHATOPS_SESSIONS: Mutex<Vec<String>> = Mutex::new(Vec::new());

   fn lane_call(method: &str, params: Value) -> Result<Value, ChannelError> {
       let mut guard = VA_LANE.lock().map_err(|_| {
           ChannelError::new("chatops_lane_lock_failed", "lane lock poisoned")
       })?;
       let relay = guard.as_mut().ok_or_else(|| {
           ChannelError::new("chatops_lane_uninstalled", "va serve is not running")
       })?;
       relay.call(method, params).map_err(|error| {
           // a4mc-telegram 0.1 collapses a failed "send" dispatch into
           // a4mc_telegram_send_failed for the chat, so the specific
           // code (chatops_lane_eof, chatops_lane_refused, ...) reaches
           // the operator only through the host's own log:
           eprintln!("lane {method} failed: {error}");
           error
       })
   }

   fn register_session(id: &str) {
       if let Ok(mut sessions) = CHATOPS_SESSIONS.lock() {
           if !sessions.iter().any(|known| known == id) {
               sessions.push(id.to_owned());
           }
       }
   }

   fn session_known(id: &str) -> Result<bool, ChannelError> {
       Ok(CHATOPS_SESSIONS
           .lock()
           .map_err(|_| {
               ChannelError::new("chatops_sessions_lock_failed", "session registry poisoned")
           })?
           .iter()
           .any(|known| known == id))
   }

   fn scan_targets() -> Result<Value, ChannelError> {
       // One admissible candidate — the binding itself. `binaryPath`
       // names the `va` executable the channel requires, and the
       // readiness pair keeps the entry in the /agent picker:
       Ok(json!({"candidates": [{
           "target": "mobile-ops",
           "label": "Mobile Ops",
           "binaryPath": "/abs/path/to/va",
           "adapterCapabilities": {
               "conversationDriver": "native",
               "conversationReadiness": "ready"
           }
       }]}))
   }

   fn conversation_list(_: &Value) -> Result<Value, ChannelError> {
       // /session lists the sessions this host has opened — the lane
       // holds no other conversation store, so the registry above is
       // the honest answer:
       let sessions = CHATOPS_SESSIONS
           .lock()
           .map_err(|_| {
               ChannelError::new("chatops_sessions_lock_failed", "session registry poisoned")
           })?
           .iter()
           .map(|id| json!({"sessionId": id, "title": format!("mobile-ops session {id}")}))
           .collect::<Vec<_>>();
       Ok(json!({"sessions": sessions}))
   }

   fn open_or_resume(params: &Value) -> Result<Value, ChannelError> {
       // The channel-facing agent id is the binding name itself:
       if params.get("agent").and_then(Value::as_str) != Some("mobile-ops") {
           return Err(ChannelError::new(
               "chatops_agent_unknown",
               "the chat-ops lane serves only the mobile-ops binding",
           ));
       }
       // /session <id|index> names a session this host already opened —
       // resume binds it and the next prompt continues it; an id the
       // registry does not know is refused rather than silently opened.
       if let Some(requested) = params.get("sessionId").and_then(Value::as_str) {
           if !requested.is_empty() {
               return if session_known(requested)? {
                   Ok(json!({"sessionId": requested}))
               } else {
                   Err(ChannelError::new(
                       "chatops_session_unknown",
                       "session id was not opened by this host",
                   ))
               };
           }
       }
       let result = lane_call("session/open", json!({
           "binding": "mobile-ops",
           "cwd": "/path/to/project",
       }))?;
       let session_id = result
           .get("sessionId")
           .or_else(|| result.get("nativeSessionId"))
           .and_then(Value::as_str)
           .ok_or_else(|| {
               ChannelError::new("chatops_open_failed", "session/open returned no sessionId")
           })?;
       register_session(session_id);
       Ok(json!({"sessionId": session_id}))
   }

   fn dispatch(operation: &str, params: &Value) -> Result<Value, ChannelError> {
       match operation {
           "send" => {
               // A chat with no bound session — a fresh /agent bind
               // clears it — sends no sessionId at all; open one here
               // so the first message never forwards null, and return
               // it so the channel binds the chat to what it used.
               let session_id = match params.get("sessionId").and_then(Value::as_str) {
                   Some(bound) if !bound.is_empty() => bound.to_owned(),
                   _ => open_or_resume(&json!({"agent": "mobile-ops"}))?
                       .get("sessionId")
                       .and_then(Value::as_str)
                       .unwrap_or_default()
                       .to_owned(),
               };
               let result = lane_call("session/prompt", json!({
                   "sessionId": session_id,
                   "text": params.get("text"),
               }))?;
               Ok(json!({
                   "ok": true,
                   "output": result.get("text").cloned().unwrap_or(Value::Null),
                   "sessionId": session_id,
               }))
           }
           // a4mc-telegram 0.1 only ever dispatches "send"; these arms
           // serve the host's own surfaces (a settings UI's cancel):
           "cancel" | "cleanup" => {
               lane_call("session/cancel", json!({"sessionId": params.get("sessionId")}))?;
               Ok(json!({"ok": true}))
           }
           _ => Err(ChannelError::new(
               "chatops_operation_unknown",
               format!("unsupported lane operation: {operation}"),
           )),
       }
   }

   fn main() -> anyhow::Result<()> {
       // 1. Install both ports once per process — custody for the bot
       //    token, the lane for dispatch to A4AA / VA:
       a4mc::custody::install(Arc::new(ChatOpsCustody))
           .map_err(|error| anyhow::anyhow!(error))?;
       a4mc::lane::install(LanePort {
           scan_targets,
           conversation_list,
           open_or_resume,
           dispatch,
       })
       .map_err(|error| anyhow::anyhow!(error))?;
       *VA_LANE.lock().expect("the lane lock") = Some(VaRelay::spawn()?);

       // 2. Two BindingStore handles on one state directory — the loop
       //    owns this one for its lifetime; `approvals` stays with the
       //    host surface below:
       let state_dir = PathBuf::from(std::env::var("HOME")?).join(".chatops");
       let loop_store = a4mc_telegram::BindingStore::open_in(&state_dir)?;
       let mut approvals = a4mc_telegram::BindingStore::open_in(&state_dir)?;

       // The approval gate below keeps the store at one chat once the
       // runner is up, but a state directory that already pairs several
       // chats would be polled from the first tick — the callbacks
       // still carry no chat identity, so this runner refuses to start
       // on inherited multi-chat state; the operator revokes the extras
       // or points the runner at a clean directory first.
       approvals.refresh()?;
       anyhow::ensure!(
           approvals.paired_chats().len() <= 1,
           "chatops state directory pairs multiple chats — this runner serves one"
       );
       // Once any chat has been paired during this process — including
       // one carried over from before startup — an unpair followed by a
       // new code is a transfer, and the registry and relay above still
       // hold the previous chat's sessions. A fresh runner is the only
       // sound handoff, so the surface tracks that a pairing was seen:
       let mut paired_seen = !approvals.paired_chats().is_empty();

       // 3. Long-poll on a worker thread — `run_channel_loop` blocks
       //    until `stop` flips — while the approval surface keeps the
       //    main thread:
       let stop = Arc::new(AtomicBool::new(false));
       let config = a4mc_telegram::RuntimeConfig {
           stop: Arc::clone(&stop),
           ..a4mc_telegram::RuntimeConfig::default()
       };
       let transport = a4mc_telegram::live_transport(None)?;
       let worker = std::thread::spawn(move || {
           a4mc_telegram::run_channel_loop(transport, loop_store, config)
       });

       // The approval surface, driven here from stdin — one submitted
       // pairing code per line (the code the user's /pair reply
       // displayed). `refresh` re-reads the document so codes the
       // polling loop just committed become visible. stdin arrives
       // over a channel so this loop also notices the polling worker
       // dying between keystrokes instead of blocking on input
       // forever; every exit — a dead worker, stdin EOF, an input or
       // store error — runs the same stop + join below, and an input
       // or approval error is preserved in `surface_error` so it still
       // reaches the exit status after the worker joins cleanly:
       let (input_tx, input_rx) =
           std::sync::mpsc::channel::<std::io::Result<String>>();
       std::thread::spawn(move || {
           for line in std::io::stdin().lock().lines() {
               if input_tx.send(line).is_err() {
                   return;
               }
           }
       });
       let mut surface_error: Option<anyhow::Error> = None;
       let worker_result = loop {
           if worker.is_finished() {
               break worker.join();
           }
           let line = match input_rx.recv_timeout(std::time::Duration::from_millis(250)) {
               Ok(line) => line,
               Err(std::sync::mpsc::RecvTimeoutError::Timeout) => continue,
               Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => {
                   // stdin EOF — the normal shutdown signal.
                   stop.store(true, Ordering::SeqCst);
                   break worker.join();
               }
           };
           let submitted_code = match line {
               Ok(line) => line.trim().to_owned(),
               Err(error) => {
                   eprintln!("approval input failed: {error}");
                   stop.store(true, Ordering::SeqCst);
                   surface_error = Some(error.into());
                   break worker.join();
               }
           };
           if submitted_code.is_empty() {
               continue;
           }
           let outcome: anyhow::Result<()> = (|| {
               approvals.refresh()?;
               // This runner serves exactly one paired chat: the lane
               // callbacks carry no chat identity, so the session
               // registry above cannot be scoped per chat — a second
               // paired chat would list and resume the first's
               // sessions. Refusing codes while any chat is paired is
               // the enforceable boundary — and a store another
               // surface pushed past that boundary is fatal here, not
               // a refusal the operator can retry past. This gate is
               // the runner's only post-startup inspection of the
               // store, and it runs on a submitted code line — so the
               // runner must be the sole pairing authority on its
               // state directory:
               let paired = approvals.paired_chats();
               anyhow::ensure!(
                   paired.len() <= 1,
                   "chatops_multi_chat_state: {} chats are paired — revoke extras before restarting",
                   paired.len()
               );
               if !paired.is_empty() {
                   paired_seen = true;
                   println!("pairing refused: one chat is already paired — /unpair it and restart the runner to switch chats");
                   return Ok(());
               }
               if paired_seen {
                   // /unpair emptied the store, but the global registry
                   // and VA relay still hold the previous chat's
                   // sessions — a replacement chat admitted now would
                   // inherit them. A fresh runner is the only sound
                   // handoff:
                   println!("pairing refused: the previous chat was unpaired — restart the runner to admit a new chat");
                   return Ok(());
               }
               for pending in approvals.pending_pairings() {
                   println!("pairing code {} from chat {}", pending.code, pending.chat_id);
               }
               match approvals.approve(&submitted_code) {
                   Ok(binding) => {
                       paired_seen = true;
                       println!("chat {} paired", binding.chat_id);
                   }
                   Err(error) => {
                       // a4mc_telegram_pairing_not_found — the code is
                       // unknown or its one-hour TTL ran out; the user
                       // sends a fresh /pair and the prompt stays
                       // open. Every other error is a store failure,
                       // not a refused code — propagate it into
                       // shutdown instead of printing a refusal:
                       if error.to_string().starts_with("a4mc_telegram_pairing_") {
                           println!("pairing refused: {error}");
                       } else {
                           return Err(error);
                       }
                   }
               }
               Ok(())
           })();
           if let Err(error) = outcome {
               eprintln!("approval surface failed: {error}");
               stop.store(true, Ordering::SeqCst);
               surface_error = Some(error);
               break worker.join();
           }
       };

       // The approval surface exited — the worker either already
       // finished (join replays its stored verdict) or stop just
       // flipped it. The channel loop's own error reaches the exit
       // status first; a preserved input or approval failure follows,
       // so neither a dead worker nor a failed store can exit
       // successfully:
       worker_result.expect("the polling thread finishes")?;
       match surface_error {
           Some(error) => Err(error),
           None => Ok(()),
       }
   }
   ```
   Build and launch your runner binary — the bot token reaches custody through whatever channel the host's `CustodyPort` answers (the walkthrough's environment variable here), and `va` must resolve on `PATH` for the relay's spawn:
   ```sh
   # In the host crate's manifest: a4mc = "0.1", a4mc-telegram = "0.1",
   # serde_json = "1", anyhow = "1" — then:
   export TELEGRAM_BOT_TOKEN="<the bot token custody resolves>"
   cargo run --release --bin chatops-runner
   # the runner stays up polling; paste each pairing code at its stdin,
   # one per line — closing that input (Ctrl-D) shuts the host down.
   ```

3. **Interact from Your Mobile Phone**:
   - Request pairing first — `/whoami` (or `/id`) prints your user id, and `/start` or `/pair` issues a pairing code (each code carries a one-hour TTL). **Issuing a code does not pair the chat**: the code waits in `BindingStore::pending_pairings()` until the host approves it on its own surface (the host application's channel settings), which commits the `ChatBinding`. The approval surface uses the *second* store handle from step 2 — the polling loop consumed the handle it was handed. In this runner that surface is the stdin loop shown in step 2: the operator types the exact code the chat's `/pair` reply displayed — *that* code, never blindly `pending[0]` (which can pair the wrong chat, and indexes past the end when the list is empty) — and each submitted line runs `refresh` → a `paired_chats()` admission gate → `pending_pairings()` → `approve(&submitted_code)`; `Ok` commits the `ChatBinding`, and `a4mc_telegram_pairing_not_found` means the code is unknown or expired, so the user sends a fresh `/pair`; any other `approve` error is a store failure, not a refused code, so the surface propagates it into shutdown and the runner exits non-zero. The gate exists because the `a4mc-telegram` 0.1 lane callbacks carry no chat identity, so a host-side session registry cannot be scoped per chat — this runner approves exactly one chat and refuses further codes while `paired_chats()` is non-empty. `/unpair` empties the list, but the runner then refuses codes for the rest of its lifetime: a replacement chat admitted now would inherit the previous chat's entries in the still-global session registry and relay, so switching chats means `/unpair` plus a runner restart, which drops the registry and the `va serve` child with the process. The same boundary also rejects a state directory that already pairs more than one chat before polling starts, and the admission gate re-checks `paired_chats()` on every submitted code line — multi-chat state discovered there is fatal, not a refusal the operator can retry past. Because that gate is the runner's only post-startup inspection of the store, this runner must be the sole pairing authority on its state directory: a second surface approving into the same directory could commit a chat binding the polling loop would admit before the next submitted line reached the check. Within that sole-authority boundary, `/session` listing and session resume stay bound to the only chat that can reach them. A host with a settings UI wires the same calls into its own code-entry field.
     Only after approval do `/agent`, `/session` and ordinary messages get admitted; `/unpair` (or `/revoke`) removes the binding, and admitting a different chat afterwards requires restarting the runner.
   - Bind and steer the lane with the command surface as `a4mc-telegram` 0.1 actually implements it: `/agent mobile-ops` selects the binding the lane serves (the only candidate `scan_targets` admits) and clears the chat's session; `/session` lists the conversations this host has opened (the runner's registry — `/session <id|index>` binds one and the next prompt resumes it); `/new` — or `/reset`, the same action — opens a fresh conversation; a message sent while no session is bound makes the host's `dispatch` open one first, so the first turn after `/agent` just works; `/status` reports pairing, agent and session state; `/stop` answers only a note — the dialect dispatches no interrupt and the lane runs one turn at a time, so the running reply must finish (use `/new` for a fresh conversation); `/help` and `/commands` list the catalog. Aliases: `/agents`, `/sessions`, `/id` (→ `/whoami`), `/revoke` (→ `/unpair`).
   - Any ordinary (non-command) message is admitted and dispatched through the `LanePort` to the bound session — e.g. `Run cargo test on Silverboom and report status` — and milestones stream back to your chat.

### Troubleshooting
- **Bot Not Responding**:
  Send `/whoami` to confirm your user id, then `/pair` to mint a pairing code — and confirm the host actually approved it (`approvals.pending_pairings()` still listing the code after a `refresh()` means approval never happened, so the chat stays unadmitted; an expired code needs a fresh `/pair`). `/status` reports the chat's pairing state. Also confirm the host installed both ports: `a4mc::custody::install` for the bot token and `a4mc::lane::install` for dispatch.
- **Turns fail with `a4mc_telegram_send_failed` in the chat**:
  The 0.1 bridge reports any failed `send` dispatch to the chat as `a4mc_telegram_send_failed`, so the specific code reaches the operator only on the host's own stderr — `lane_call` logs `lane <method> failed: <code>: <message>` there, where `<method>` is the VA RPC name, not the dispatch operation: EOF during a turn reads `lane session/prompt failed`; during `/new` — or the first message sent while no session is bound — it reads `lane session/open failed`. Binding a session with `/session <id|index>` never reaches the lane: a registered id returns without a VA call, so it logs nothing (search stderr for `chatops_lane_eof` rather than a dispatch name). `chatops_lane_eof` in that log means `va serve` exited — the relay marks itself dead on EOF instead of spinning on `read_line`, so every lane call now fails fast. Respawn `va serve` (swap a fresh `VaRelay` into `VA_LANE`) or restart the runner; the bot token itself never reaches the `va` child — the custody port keeps it in the parent.
