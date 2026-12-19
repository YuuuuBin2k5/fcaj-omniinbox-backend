---
title: "Auth & Security"
date: 2026-12-18
weight: 2
chapter: false
pre: " <b> 5.4.2 </b> "
draft: true
params:
  owner: "Vi"
  contributors: ["Trung Nam","Hoài Nam","Duy"]
  report_section: "5.4.2"
---

<!-- Owner: Vi. Contributors: Trung Nam, Hoài Nam, Duy.
Updated with Duy's verified test results from 17 December 2026 (E01, E02, E04, E05, and WebSocket ticket tests) alongside E03 from section 5.3.6.
Images: static/images/5-Workshop/5-4-2/ (relative to docs/report).
-->

## Objective

Verify edge security and authentication controls for OmniInbox in the `manual-demo` environment (Sydney `ap-southeast-2`, CloudFront `E39MR637G1IOL4` / `dm57eupshw0mv.cloudfront.net`): private S3 access via OAC, uncached API routing through CloudFront + WAF, direct API Gateway origin rejection via `X-Omni-Origin-Verify`, one-time WebSocket ticket authentication (60-second TTL), and Cognito authorization.

## Test results

| ID/scenario | Preconditions and input | Expected result | Actual result | Evidence |
| --- | --- | --- | --- | --- |
| **E01 – Private S3 & OAC** | Direct S3 `GET` to `omniinbox-frontend-sydney-k7m2.../index.html` vs `GET https://dm57eupshw0mv.cloudfront.net/index.html` | Direct S3 `403 Forbidden`; CloudFront OAC `200 OK` | **Pass:** Direct S3 returned `HTTP/1.1 403 Forbidden`; CloudFront OAC returned `HTTP/1.1 200 OK` (`X-Cache: RefreshHit from cloudfront`) | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **E02 – `/prod/*` routing via CloudFront** | `GET https://dm57eupshw0mv.cloudfront.net/prod/conversations` with a valid Cognito ID Token | `200 OK`, `Content-Type: application/json` | **Pass:** Returned `HTTP/1.1 200 OK`, `Content-Type: application/json` | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **E03 – AWS WAF Block** | GET `/index.html` · same `User-Agent` · `SizeRestrictions_QUERYSTRING` | 12 B → 200 · 2049 B → 403 · CloudWatch `BlockedRequests` | **Pass** (19/12/2026) | [E03 and Telegram evidence](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/49b9341f83b828a36ffd2dec39b110954646d7e8/docs/report/evidence/5-3-5-manual-2026-12-19-E03-Telegram.md) |
| **E04 – Direct API origin rejection** | `GET https://38524anc63.execute-api.ap-southeast-2.amazonaws.com/prod/conversations` with a valid Cognito ID Token but without `X-Omni-Origin-Verify` | `403 Forbidden`, `Cache-Control: no-store` | **Pass:** Returned `HTTP/1.1 403 Forbidden`, `Content-Type: application/json`, `Cache-Control: no-store` | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **E05 – Uncached API & preserved JSON errors** | Call `GET /prod/conversations` with and without a token through CloudFront | Authenticated call uncached (`Miss from cloudfront`, `no-store`); unauthenticated call returns `401 Unauthorized` JSON, not `200` HTML | **Pass:** Authenticated call returned `Cache-Control: no-store`, `X-Cache: Miss from cloudfront`; unauthenticated call returned `HTTP/1.1 401 Unauthorized`, `Content-Type: application/json`, `X-Cache: Error from cloudfront` | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **WS-01 – Connection without ticket** | `wscat -c wss://zfvwpb2tz1.execute-api.ap-southeast-2.amazonaws.com/prod` (no `?ticket=`) | Rejected with `401` | **Pass:** `Unexpected server response: 401` | `5-4-2/03-websocket-missing-ticket-401.png` |
| **WS-02 – Valid ticket & `ping`/`PONG`** | Request ticket from `POST /prod/ws-ticket` (with Cognito ID Token) → connect to `wss://.../prod?ticket=<t1>` → send `{"action":"ping"}` | Connection succeeds (`Connected`) and returns `{"event":"PONG"}` | **Pass:** `Connected`, received `< {"event":"PONG"}` | `5-4-2/05-websocket-ticket-valid-reuse-expired.png` |
| **WS-03 – Reused ticket rejection** | Connect a second time using the same `<t1>` | Rejected with `401` (one-time ticket) | **Pass:** `error: Unexpected server response: 401` | `5-4-2/05-websocket-ticket-valid-reuse-expired.png` |
| **WS-04 – Expired ticket (>60s)** | Request a fresh `<t2>`, wait 65 seconds, then connect to `wss://.../prod?ticket=<t2>` | Rejected with `401` (Lambda expiry check) | **Pass:** `error: Unexpected server response: 401` | `5-4-2/05-websocket-ticket-valid-reuse-expired.png` |
| **WH-01 – Telegram Webhook missing / wrong secret** | `POST https://dm57eupshw0mv.cloudfront.net/prod/webhook/telegram` without and with an invalid `X-Telegram-Bot-Api-Secret-Token` header | Rejected by `omni-webhook-ingest` with `403 Forbidden`, `application/json`, `Cache-Control: no-store` | **Pass (18 Dec 2026):** Both cases returned `HTTP/2 403`, `content-type: application/json`, `cache-control: no-store`, body `{"ok":false,"error":"Forbidden"}` | `5-4-2/06-telegram-webhook-invalid-secret-403.png` |
| **CloudWatch Logs** | Review five Lambda log groups, two API Gateway access log groups and two execution log groups in Sydney. | Logs should exclude credential values and full events. | None of the 32,294 events matched the patterns checked. | [Counts by log group](../../../evidence/5-4-2-cloudwatch-2026-12-19.csv) |

**Claiming conversations and sending replies.** Two signed-in agents can act on the same conversation. See [MF-05](../1-message-flow/#mf-05-two-agents-claim-one-conversation) in section 5.4.1 for concurrent claims and [MF-11](../1-message-flow/#mf-11-pending-sends) for how the Portal handles a draft when ownership changes.

**Log review scope.** From 16:10:39 on 12 December up to but excluding 16:10:39 on 19 December 2026 (UTC+7), the nine log groups recorded 9,236 Lambda events, 2,623 access log events and 20,435 execution log events. The search covered patterns for JWTs, tokens, secrets, tickets, access keys, full event structures and request or response bodies.

Data tracing was off on both `prod` stages at review time. The API Handler, WebSocket Handler and Outbound Sender groups contained only Lambda runtime logs during this period. The findings apply only to retained events and the patterns checked.

**Retention.** Eight log groups had seven-day retention, including the WebSocket access log group. The WebSocket execution log group had no expiry.

## Evidence and conclusion

**E03.** On 19 December 2026 (UTC+7), the 09:26 screenshots cover the three-rule web ACL. At 09:30, after removing the custom rule, the team repeated the test with two rules and again observed 200/403 and one CloudWatch block. No separate screenshots were taken for the second run.

Screenshots from 17 December 2026 confirm that edge checks **E01, E02, E04, and E05** and the **WebSocket ticket** test suite (missing ticket, valid ticket + `PONG`, reused ticket, and expired ticket after 60 seconds) all passed against the Sydney deployment. Cognito tokens were entered securely without appearing in screenshots.

![E01, E02, E04, and E05 verification results in CloudShell on 17 December 2026](/images/5-Workshop/5-4-2/04-edge-e01-e02-e04-e05.png)

![WebSocket connection rejected without a ticket (HTTP 401)](/images/5-Workshop/5-4-2/03-websocket-missing-ticket-401.png)

![WebSocket verification with valid ticket (PONG), reused ticket (401), and expired ticket after 60 seconds (401)](/images/5-Workshop/5-4-2/05-websocket-ticket-valid-reuse-expired.png)

![Telegram Webhook rejected when X-Telegram-Bot-Api-Secret-Token is missing or invalid (HTTP 403)](/images/5-Workshop/5-4-2/06-telegram-webhook-invalid-secret-403.png)

## Actual issues and resolutions

The 17 December checks covered E01, E02, E04, E05 and WebSocket tickets. The team repeated E03 on 19 December 2026. All `401`/`403` responses in negative scenarios matched the intended protections.
