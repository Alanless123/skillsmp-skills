# Windows Codex Stdio MCP Debugging

Use this when a local stdio MCP server on Windows fails with errors such as:

- `timed out after X seconds`
- `handshaking with MCP server failed`
- `connection closed: initialize response`

Treat timeout as a symptom. Establish exactly which phase failed.

## 1. Snapshot the actual launch shape

Extract:

- MCP server name
- exact `command`
- exact `args`
- `startup_timeout_sec`
- any per-server `env`
- whether startup uses `python`, `node`, `npx`, `powershell`, `docker`, or a wrapper

If the launch path uses floating installers like `npx ...@latest`, flag supply-chain and first-run latency risk separately from protocol issues.

## 2. Separate launch failure from protocol failure

For stdio servers, answer these questions in order:

1. Did the client launch the process at all?
2. Did the process stay alive long enough to read stdin?
3. Did it receive `initialize`?
4. Did it reply in the same framing format the client used?

Do not jump from a timeout directly to "increase timeout".

## 3. Add startup logging at the server boundary

If evidence is missing, add temporary logging at the earliest possible point:

- process start
- main loop start
- before first stdin read
- after first message parse
- before writing the initialize response

Prefer logging to a local file. Avoid printing debug logs to stdout because that can corrupt MCP stdio.

## 4. Verify framing compatibility explicitly

Windows local MCP servers may encounter either:

- `Content-Length` framed stdio messages
- newline-delimited JSON messages

Do not assume only one format. If logs show the first stdin line is already a full JSON object, the client is using JSONL and a `Content-Length`-only parser will hang waiting for headers/body that never arrive.

Likewise, if the client sends JSONL and the server replies using `Content-Length`, the client may reject the initialize response and close the connection.

Recommended fix:

- detect the inbound framing mode from the first message
- reply using the same framing mode

## 5. Prefer minimal launch paths while debugging

For protocol debugging, reduce the launch chain:

- prefer `python server.py` over `powershell -> python -> server.py`
- prefer explicit executables over PATH-dependent wrappers when PATH may differ under Codex
- add `-NoProfile -NonInteractive` to PowerShell launches if PowerShell is required

Wrapper scripts are useful to prove whether the client spawned the process, but remove them again once you need clean stdio evidence.

## 6. Common Windows findings

### `npx` startup issues

Typical causes:

- npm cache directory permissions
- first-run package download latency
- floating `@latest` installs

Fix pattern:

- set `NPM_CONFIG_CACHE` to a writable directory
- increase `startup_timeout_sec` only after confirming startup is otherwise healthy
- pin package versions for repeatability

### Python stdio issues

Typical causes:

- server reads only `Content-Length`
- server writes debug output to stdout
- wrapper script alters stdin/stdout semantics

Fix pattern:

- keep stdout reserved for MCP messages only
- log to file instead of stdout
- support both JSONL and `Content-Length` if the client behavior is not fixed

## 7. What to conclude

Use precise language:

- `launch failure`: process not spawned or interpreter not resolved
- `read failure`: process started but never received usable `initialize`
- `protocol mismatch`: process received `initialize` but parsed or wrote the wrong framing
- `business logic slowness`: process parsed `initialize` correctly and timed out later in tool code

Only call it "server is slow" when logs prove the handshake path itself is expensive.
