# MCP review checklist

## 1. Startup and packaging

- Is the server source identified and trusted?
- Is the package or image pinned to a version or digest?
- Does startup avoid `latest` tags and floating package installs?
- Does the launch path rely on remote install scripts?
- Is the runtime isolated appropriately for the risk level?

## 2. Secrets and environment

- Are secrets absent from committed config?
- Are only necessary environment variables passed through?
- Are production and development credentials separated?
- Are logs redacted for tokens, cookies, prompts, and PII?
- Is there a documented owner for secret rotation?

## 3. Authn / authz

- Does the server require authentication where appropriate?
- For HTTP authorization, is OAuth 2.1 style flow used?
- Is PKCE enabled for auth code flows?
- Is the `resource` parameter used for the intended MCP server?
- Does the server validate audience / issuer / expiry?
- Are tokens prevented from being forwarded across trust boundaries?
- Are insufficient scopes rejected with the correct error path?

## 4. Tool capability limits

- Can any tool run shell commands?
- Can any tool write files, delete files, or escape the project root?
- Can any tool execute SQL writes or schema changes?
- Can browser / HTTP tools reach arbitrary hosts?
- Are destructive tools separated from read-only tools?
- Are tool descriptions and parameter validation specific enough to reduce abuse?

## 5. Network and data egress

- Can the server call internal services or metadata endpoints?
- Can prompts or retrieved data leave the approved boundary?
- Are outbound hosts restricted where feasible?
- Are uploads, webhooks, or sync targets documented?

## 6. Logging and observability

- Are audit logs present for sensitive actions?
- Do logs avoid storing secrets and full prompt payloads?
- Is there enough telemetry to investigate misuse?
- Is debug logging disabled in production?

## 7. Operational hygiene

- Is there an owner and upgrade path?
- Are dependencies updated intentionally instead of implicitly at runtime?
- Is rollback documented?
- Are dangerous defaults called out in setup docs?
- Is there a review gate before enabling new tools or broader scopes?

## Blockers by default

Treat these as blocking unless strong compensating controls are proven:

- hardcoded credentials
- unpinned remote execution packages
- unrestricted shell execution
- filesystem write access outside intended roots
- production database write access without guardrails
- token forwarding across services without exchange / audience isolation
- missing audience validation on MCP bearer tokens
