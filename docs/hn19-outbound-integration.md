# HN-19 outbound integration

Nam baseline: `1b2dcd03ce91ea965e3496e271cdc0c2fdde22a1`.
Duy source: `a658d4785080f3cb9e4332678e5885a75dab889f`, confirmed by fetch and ls-remote on 2026-12-15.
Integration branch: `fix/nam-hn19-outbound-integration`.

Duy's guard was cherry-picked with explicit conflict resolution: keep Nam's newer verifier, dependency-inclusive packager and packaging tests; retain Duy's outbound entrypoint, helper and tests. Infrastructure and unrelated documentation changes were excluded. Nam's API, normalizer, ingest and all original reproduction assertions remain unchanged.

## Conversation mutation semantics

An unassigned claim uses conditional atomic initialization/increment of version, with the original version and ownership as preconditions. A lost claim race returns 409 with the current conversation and requires refresh. It never sends while unassigned after losing a claim.

Successful delivery commits the SENDING-to-SENT message update together with one conversation mutation: version increment, eligible preview, eligible OPEN-to-IN_PROGRESS transition, and read clearing. Missing stored version initializes to 1; malformed, nonpositive, fractional, string and exhausted versions are rejected before sending. Initial ownership and successful delivery are two separate logical mutations. Failed/unknown delivery changes only message state, preserving conversation state except a claim already committed.

GAP C: read clearing is allowed only at the original snapshot version. Every conflict re-reads current state, preserves its unread count, status, assignment and unrelated fields, and retries at most three total times. It never subtracts unread or clears using a refreshed version. An older inbound can change unread/version without changing preview; it is now protected by the version precondition. Preview uses the original message timestamp and never replaces a newer preview; retrying a failed message keeps its existing message identity and preview behavior.

REST and OUTBOUND_MESSAGE carry the version of the committed conversation snapshot (or a later consistent read resolving an uncertain commit). Legacy read-only responses expose logical version 0. Failed persistence returns 500 and does not broadcast success.

## Delivery, retry and recovery

The existing conditional SENDING reservation serializes concurrent requests/retries. Deterministic requestId replay is read-only, even after unassignment: no Telegram call, record creation or version increment. Without requestId, a new invocation remains a new request, as before. Explicit retries accept only FAILED outbound records. SENDING and UNKNOWN are quarantined and return 409 for explicit retry.

Telegram sending happens outside the persistence retry loop. A confirmed cached-token 401 may refresh the token once; uncertain transport/5xx outcomes are never automatically resent. Persistence classifies retryable transaction conflicts/throttling/timeouts separately from permanent errors. Cancellation reasons must be known retryable codes. Finalization uses DynamoDB transaction client tokens: retrying unchanged state reuses its token, while a new conversation version gets a new token. This also prevents an old FAILED finalizer with a lost response from overwriting a subsequent retry reservation. Consistent reads resolve lost commit responses; conditional reservation checks prevent a second version increment.

There is no exactly-once external-delivery guarantee. A process crash after Telegram accepts a message but before final persistence can leave SENDING; UNKNOWN indicates an unconfirmed external outcome. The existing schema has no durable delivery receipt/reconciliation service. Keep these records blocked from automatic retry; an operator must reconcile them. Implementing automatic recovery would need a separate agreed contract. No schema, table or IAM expansion was made here.

## Origin guard and permissions

The API, webhook and outbound local adapters re-export the same factory from `shared/security/origin-guard.mjs`. Each factory call owns its cache. The verifier requires an exact re-export and checks the shared implementation before packaging. Use `npm run package:core` to build independent ZIPs. Copying the functions directory alone would omit the shared source.

The build writes the verified implementation at `./origin-guard.mjs` inside each ZIP, normalizing first-party files to LF. Outbound omits standalone line comments to preserve Lam Khanh Duy's original ZIP layout (commit `918a379`). The build rejects multiline syntax that could make this transformation ambiguous. No Layer or cross-function import is needed at runtime.

Duy's outbound guard contract is retained: X-Omni-Origin-Verify, configured ORIGIN_VERIFY_PARAM, 60-second hash cache, constant-time comparison, missing/duplicate/incorrect headers rejected, SSM/configuration failure closed, no secret logging. Guard executes before OPTIONS/auth/business actions; JWT and CORS remain in effect. The documented path remains `/omniinbox/prod/origin_verify_secret`; no environment values or AWS configuration were changed.

The new transaction uses only Update actions on OmniMessages and OmniConversations. Repository outbound IAM already permits GetItem/UpdateItem on both. DynamoDB transactions use the permissions of their underlying item operations; no additional IAM action is required. See [AWS transaction IAM documentation](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis-iam.html). Deployed IAM/SSM configuration was not queried; verify existing guard configuration before controlled code deployment. The older SAM baseline lacks the guard environment/SSM grant; it is not a complete configuration-deployment artifact for this handoff.

## Local acceptance

Use Node v22.24.0 and lockfile dependencies (`npm ci --ignore-scripts --no-audit --no-fund`), then:

```powershell
& 'D:\FCAJ\tools\node-v22.24.0-win-x64\node.exe' diagnostics/hn19-acceptance.mjs
```

The runner requires Git at `C:\Program Files\Git\cmd\git.exe` or `/usr/bin/git`. It creates a private local output directory under `dist/hn19-acceptance-*` and prints its path. The runner records exact revision, dirty state, Node path/version, commands, timestamps, exit codes and TAP summaries. It runs the exact historical six-file Nam regression, all unit tests, cross-writer reproduction using the shared DynamoDB fixture, official verifier, official full-core packaging and ZIP CRC/source/dependency/isolated entrypoint checks for all five core Lambdas. Optional AI guard remains pending outside the core release scope; no verifier bypass was added.

Candidates relative to Nam's verified baseline: outbound sender only. Coordinated candidates relative to pre-HN19 backend source: API handler, normalizer, webhook ingest and outbound sender. WS handler is packaged but unchanged. The exact deployed AWS baseline is unknown; compare deployed hashes before selecting updates. Deployment manifest records each core ZIP SHA256 in hex/Base64, byte size, handler and source commit. It authorizes no upload.

Frontend main was fetched into an audit-only clone at `b78bcf0093ec99c0cc5ad37f6a129c0936d81925` (merge PR #5, fix/hn-19-conversation-version). Its central PATCH helper supplies expectedVersion; assignment supplies expectedAssignedAgent; REST/WS adoption rejects older versions, and 409 handlers refresh state without automatic stale retries. The older c82d9ad local handoff archive predates HN-19 and is not the current contract. Backend contract tests and frontend source review are compatible; no real E2E acceptance is claimed. AWS remains NOT DEPLOYED.
