---
title: "Message Flow"
date: 2026-12-08
weight: 1
chapter: false
pre: " <b> 5.4.1 </b> "
draft: true
params:
  owner: "Nhật Anh"
  contributors: ["Duy","Trung Nam"]
  report_section: "5.4.1"
---

<!-- STATUS OF SECTION 5.4.1: Contract assertions and 34/34 frontend Local Mock unit tests pass locally; live end-to-end tests on AWS Sydney (ap-southeast-2) have NOT been executed yet.
Owner: Nhật Anh. Contributors: Duy, Trung Nam.
Store sanitized real screenshots in static/images/5-Workshop/5-4-1/ (relative to docs/report). Keep draft: true until live AWS test results and evidence are captured. -->

## Objective

Verify the full end-to-end message lifecycle of **OmniInbox** on **AWS Sydney (`ap-southeast-2`)** through the live CloudFront distribution (`VITE_USE_MOCK=false`), while strictly separating:

- **Verified locally (Mock Mode):** client-side business invariants (conversation isolation, `NEW_MESSAGE`/`OUTBOUND_MESSAGE` ordering, `409` ownership protection, `FAILED` message retry, `messageId` deduplication, `sentAtMs` tracking, `cache: "no-store"`) passing `34/34` unit tests in the frontend repository.
- **Not yet tested on live AWS:** two-way Telegram Bot messaging over the Internet, simulated Shopee/Zalo/WebChat delivery via CloudFront + WAF -> API Gateway -> SQS -> DynamoDB -> WebSocket, and live WebSocket reconnection with one-time ticket re-issuance.

## Prerequisites Before Test Execution

- **From Vi:** Cognito `omniinbox-agent-pool` and demo accounts `agent.minh@omniinbox.local`, `agent.lan@omniinbox.local` confirmed.
- **From Hoài Nam & Duy:** REST API (Section 5.3.3), Telegram Bot + WebSocket (Section 5.3.4), S3 + CloudFront + WAF + Origin Guard (Section 5.3.6, E01–E05 verified), `ALLOW_SIMULATOR=true` on `omni-webhook-ingest`, and `ALLOWED_ORIGIN` aligned to the CloudFront domain.
- **From Nhật Anh & Duy:** production frontend bundle (`VITE_USE_MOCK=false`) deployed to CloudFront.
- **From Trung Nam:** CloudWatch Logs (`7-day retention`) enabled to correlate server logs with each test run.

## Test Plan and Results Matrix

| ID/scenario | Preconditions and input | Expected result | Actual result | Evidence |
| --- | --- | --- | --- | --- |
| **MF-01** Live Telegram inbound | Personal Telegram account messages the team's live bot; Portal is signed in as `agent.minh` on CloudFront URL. | Message renders in real time with the `telegram` badge (no simulation label), conversation status `OPEN`, incremented `unreadCount`, clean ingest/normalizer logs. | Not executed on AWS | Planned: `01-telegram-inbound-e2e.png` |
| **MF-02** Live Telegram outbound reply | From the CloudFront Portal, `agent.minh` replies inside the `MF-01` conversation (including Vietnamese Unicode text). | Customer's Telegram app receives the reply; `OmniMessages` stores `deliveredVia: "telegram"`, `status: "SENT"`, conversation moves to `IN_PROGRESS` assigned to `agent.minh`. | Not executed on AWS | Planned: `02-telegram-outbound-phone.png` |
| **MF-03** Simulated channels (Shopee / Zalo / WebChat) | Open `#simulator` on CloudFront, send 1 message per channel (`shopee`, `zalo`, `webchat`) with `sentAtMs`, then reply from Portal. | Both Portal and Simulator reply pane update in real time; UI displays **`Mô phỏng`** badges, DB stores `deliveredVia: "simulator"`, and no outbound Telegram API call is made. | Not executed on AWS | Planned: `03-simulator-channels-badge.png` |
| **MF-04** Idempotency deduplication | In `#simulator`, trigger **Repeat same Message ID** (2 back-to-back `POST` requests with identical `channel`, `customerId`, `externalMessageId`), then repeat once with a different `customerId`. | Duplicate pair creates **only 1 message** in Portal (`OmniIdempotency` drops the second); different `customerId` pair creates **2 separate messages**. | Not executed on AWS *(key format `channel#customerId#msgId` passes local unit tests)* | Planned: `04-idempotency-dedup.png` + CloudWatch `[IDEMPOTENCY]` log |
| **MF-05** Optimistic locking conflict (`409`) | Open two browsers: Tab 1 (`agent.minh`) and Tab 2 (`agent.lan`) viewing the same `unassigned` conversation. Tab 1 claims it first; Tab 2 attempts to claim without refreshing. | Tab 1 receives `200 OK`; Tab 2 receives `409 ASSIGNMENT_CONFLICT`, shows who claimed it (`agent.minh`), and syncs the updated record. | Not executed on AWS *(reducer conflict handling passes local unit tests)* | Planned: `05-assignment-conflict-409.png` |
| **MF-06** Retry failed outbound (`FAILED` -> `SENT`) | Induce a controlled temporary outbound Telegram failure, restore connectivity, and click **Retry** (`retryOfMessageId`). | First attempt shows `FAILED` (keeps conversation open/unread intact); retry updates the **same `messageId`** in place to `SENT` without creating a duplicate bubble. | Not executed on AWS *(retry state update passes local unit tests)* | Planned: `06-retry-failed-message.png` |
| **MF-07** WebSocket reconnect & resync | With Portal open on CloudFront, toggle browser Offline for 10s while sending a new message via Simulator/Telegram, then restore network. | UI shows reconnecting state, requests a fresh ticket via `POST /ws-ticket`, reconnects `wss://...`, and triggers `onResync()` to fetch missed messages. | Not executed on AWS | Planned: `07-ws-reconnect-resync.png` |

## Evidence and conclusion

- **Current status:** Client reducer state handling, `messageId` deduplication, `409` handling, `cache: "no-store"`, and `mockBackend` pass `34/34` unit tests locally; **live end-to-end testing on AWS Sydney (`ap-southeast-2`) has not been executed yet**, so no live latency or pass/fail conclusion can be recorded yet for Section 5.4.1.
- **Handoff note for Section 5.4.4 (with Trung Nam):** During live `MF-01`–`MF-07` runs, keep Simulator and Portal on the **same machine (shared clock)** so `clientSentAtMs` accurately measures time to WebSocket `NEW_MESSAGE` receipt, export raw samples via `LatencyTracker` CSV into `docs/report/evidence/`, and record any timeouts/errors explicitly (never infer cold starts solely from idle time). Redact `ID token`, `ticket`, and sensitive chat identifiers before adding screenshots to `static/images/5-Workshop/5-4-1/`.

## Actual issues and resolutions

No issues recorded on live AWS yet (online E2E testing has not been executed).
