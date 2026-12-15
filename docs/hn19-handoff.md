# HN-19 source recovery and handoff

This branch recovers Nam's local `HN19-Conversation-Version-v1` implementation. It is a source handoff, not an AWS deployment or whole-system acceptance.

## Provenance

The original run was an **uncommitted working tree**, based on `4e321bb3ea90551076a72b65c3da49b0b6ec3516`, on `fix/nam-origin-guard`. That base commit does not contain the HN-19 implementation. The archived `HN19-Nam-20261215-060040-d6f4f38d/manifest.json` explicitly records `WorkingTreeSnapshot: true`. All eight archived files pass their manifest SHA-256 checks and match the recovered local files byte for byte. The original evidence remains unchanged; this branch's committed revision must have a separate acceptance run.

The original PowerShell history records Node **v22.24.0** and the following exact test argument list (order preserved):

```powershell
$node = "D:\FCAJ\tools\node-v22.24.0-win-x64\node.exe"
$testFiles = @(
    "tests/hn19-nam-concurrency.test.mjs",
    "tests/normalizer-atomic-recovery.test.mjs",
    "tests/message-normalizer.test.mjs",
    "tests/api-handler.test.mjs",
    "tests/nam-origin-guard.test.mjs",
    "tests/webhook-ingest.test.mjs"
)
& $node --test @testFiles
```

The historical command piped combined stdout/stderr through `Tee-Object` into `37a-02-hn19-nam-local-regression.txt`. It reported 60 passed, zero failed. The separate `node --test diagnostics/hn19-reproduction.test.mjs` reported four passed and one failed (GAP C). Neither result established a Git commit identity.

## Recovered contract and implementation audit

The baseline guides (`docs/api-spec.md`, `docs/database-schema.md`, `docs/HoaiNam.md`, `docs/Duy.md`, `docs/NhatAnh.md`) predate HN-19 and do not specify `expectedVersion`. The available HN-19 contract identifier, accepted patch, snapshot and tests define the behavior below. The merged frontend source/revision was not supplied in this backend checkout; compatibility is verified at the JSON contract level, with live/frontend E2E still required.

| Component | Audited behavior |
| --- | --- |
| API | Every nonempty PATCH requires a numeric safe-integer `expectedVersion`, from 0 through `MAX_SAFE_INTEGER - 1`. Missing/null/string/negative/fractional/overflow input returns 400 before mutation. Assignment also requires a nonempty string `expectedAssignedAgent`, up to 128 characters. |
| API CAS | One conditional DynamoDB Update writes only requested attributes and `version = expectedVersion + 1`. It requires the conversation to exist. Logical version 0 matches only an absent stored version; positive versions require equality. Assignment and optional preview guards are conjoined. No read/replace write is used. |
| API responses | Conditional failure uses a consistent read: 404 for a missing row; otherwise 409 with `{ error, conversation }`. GET, successful PATCH and `CONVERSATION_UPDATED` expose version; missing legacy version is presented as 0. Internal `gsi1pk`/`lastMessageId` are stripped. |
| Normalizer | New/legacy conversations become version 1. Existing valid positive versions increment once in the transaction containing message Put, conversation Update, and owner-conditional idempotency DONE. Duplicate DONE changes neither version nor unread. |
| Normalizer races | Conditional version/status/preview checks force a fresh consistent read on conflict, with three total attempts. ADD unreadCount preserves concurrent increments; late messages preserve preview and ordering. Exhaustion fails the SQS record without committing message/version/unread or DONE. Invalid stored versions are rejected rather than repaired. |
| Normalizer recovery | The HN-18 canonical message identity, lock ownership and atomic DONE prerequisites are retained, including replay after a lost response and stale-worker protection. These prerequisites were part of the original 60-test suite. |

The recovery includes the original API/ingest origin-guard prerequisites and their tests because the original suite includes eight guard tests and nine ingest tests. The verifier/packager and their tests are required to accept the helper imports and produce complete SDK-inclusive packages for the recovered functions, including normalizer-only packaging. No Duy-owned function or infrastructure file is changed. Existing CORS headers and local WIP are preserved. The branch is based on `origin/main` at `5af402a`; backend source at that base matches the original base before recovery.

## Remaining dependencies

- **Duy / outbound:** latest fetched `origin/fix/outbound-origin-guard` is `a658d4785080f3cb9e4332678e5885a75dab889f`. Its changes add origin verification, not HN-19 versioning. Conversation writes for initial assignment, successful-send unread/preview, fallback preview and OPEN-to-IN_PROGRESS lack version increments. The success-path unread guard compares `lastMessageAt` and `lastMessageId`; a late inbound can increment unread/version while preserving both preview values, allowing unseen unread to be erased (GAP C). Duy must coordinate version-aware guards/increments for every conversation write, preserve unread across races, avoid increments on replay/duplicate, and rerun the cross-writer suite. This branch deliberately leaves that source untouched.
- **Nhật Anh / frontend:** verify the merged frontend sends `expectedVersion` on every PATCH, includes `expectedAssignedAgent` on assignment, adopts returned versions from REST/WS, and handles 409 `{error, conversation}` by refreshing state before retry. Confirm exact merged frontend SHA during integration.
- **Integration:** all writers must agree on legacy migration and version semantics before coordinated deployment. Cross-writer 5/5 and frontend/AWS E2E have not been established. Core packaging can remain blocked by Duy's unsynchronized origin guard source; successful Nam-only packages do not imply core release readiness.
- **AWS:** no Lambda, API Gateway, IAM, SSM, CloudFront, DynamoDB or SQS mutation is authorized by this handoff. No deployment is performed.

## Reproduction gates

Use a clean checkout of this branch, Node 22 and `npm ci`. Run the exact six-file command above, then `npm run check`, `npm run package:nam`, and `npm run package:normalizer`. Run the cross-writer diagnostic separately; it intentionally exits nonzero while GAP C remains unresolved. Record the actual commit, command, exit code and raw output in a new evidence run. Never relabel the old 60/60 evidence as a test of the new commit.
