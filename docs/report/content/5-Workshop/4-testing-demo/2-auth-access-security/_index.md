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
Remaining Cognito/assignment/secret-audit tests to be added by Vi, Hoài Nam, and Trung Nam.
Images: static/images/5-Workshop/5-4-2/ (relative to docs/report).
-->

## Objective

Verify edge security and authentication controls for OmniInbox in the `manual-demo` environment (Sydney `ap-southeast-2`, CloudFront `E39MR637G1IOL4` / `dm57eupshw0mv.cloudfront.net`): private S3 access via OAC, uncached API routing through CloudFront + WAF, direct API Gateway origin rejection via `X-Omni-Origin-Verify`, one-time WebSocket ticket authentication (60-second TTL), and Cognito authorization.

## Test results

| ID/scenario | Preconditions and input | Expected result | Actual result (17 Dec 2026) | Evidence |
| --- | --- | --- | --- | --- |
| **E01 – Private S3 & OAC** | Direct S3 `GET` to `omniinbox-frontend-sydney-k7m2.../index.html` vs `GET https://dm57eupshw0mv.cloudfront.net/index.html` | Direct S3 `403 Forbidden`; CloudFront OAC `200 OK` | **Pass:** Direct S3 returned `HTTP/1.1 403 Forbidden`; CloudFront OAC returned `HTTP/1.1 200 OK` (`X-Cache: RefreshHit from cloudfront`) | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **E02 – `/prod/*` routing via CloudFront** | `GET https://dm57eupshw0mv.cloudfront.net/prod/conversations` with a valid Cognito ID Token | `200 OK`, `Content-Type: application/json` | **Pass:** Returned `HTTP/1.1 200 OK`, `Content-Type: application/json` | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **E03 – AWS WAF Block** | `GET https://dm57eupshw0mv.cloudfront.net/index.html` with vs without `User-Agent` (`NoUserAgent_HEADER` in `AWSManagedRulesCommonRuleSet`) | Normal `200 OK`; missing `User-Agent` blocked with `403 Forbidden` and recorded in `BlockedRequests` | **Pass** (verified in section 5.3.6 by Vi) | `5-3-6/waf-07-e03-http.png`, `5-3-6/waf-cw-period.png` |
| **E04 – Direct API origin rejection** | `GET https://38524anc63.execute-api.ap-southeast-2.amazonaws.com/prod/conversations` with a valid Cognito ID Token but without `X-Omni-Origin-Verify` | `403 Forbidden`, `Cache-Control: no-store` | **Pass:** Returned `HTTP/1.1 403 Forbidden`, `Content-Type: application/json`, `Cache-Control: no-store` | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **E05 – Uncached API & preserved JSON errors** | Call `GET /prod/conversations` with and without a token through CloudFront | Authenticated call uncached (`Miss from cloudfront`, `no-store`); unauthenticated call returns `401 Unauthorized` JSON, not `200` HTML | **Pass:** Authenticated call returned `Cache-Control: no-store`, `X-Cache: Miss from cloudfront`; unauthenticated call returned `HTTP/1.1 401 Unauthorized`, `Content-Type: application/json`, `X-Cache: Error from cloudfront` | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **WS-01 – Connection without ticket** | `wscat -c wss://zfvwpb2tz1.execute-api.ap-southeast-2.amazonaws.com/prod` (no `?ticket=`) | Rejected with `401` | **Pass:** `Unexpected server response: 401` | `5-4-2/03-websocket-missing-ticket-401.png` |
| **WS-02 – Valid ticket & `ping`/`PONG`** | Request ticket from `POST /prod/ws-ticket` (with Cognito ID Token) → connect to `wss://.../prod?ticket=<t1>` → send `{"action":"ping"}` | Connection succeeds (`Connected`) and returns `{"event":"PONG"}` | **Pass:** `Connected`, received `< {"event":"PONG"}` | `5-4-2/05-websocket-ticket-valid-reuse-expired.png` |
| **WS-03 – Reused ticket rejection** | Connect a second time using the same `<t1>` | Rejected with `401` (one-time ticket) | **Pass:** `error: Unexpected server response: 401` | `5-4-2/05-websocket-ticket-valid-reuse-expired.png` |
| **WS-04 – Expired ticket (>60s)** | Request a fresh `<t2>`, wait 65 seconds, then connect to `wss://.../prod?ticket=<t2>` | Rejected with `401` (Lambda expiry check) | **Pass:** `error: Unexpected server response: 401` | `5-4-2/05-websocket-ticket-valid-reuse-expired.png` |
| **WH-01 – Telegram Webhook missing / wrong secret** | `POST https://dm57eupshw0mv.cloudfront.net/prod/webhook/telegram` without and with an invalid `X-Telegram-Bot-Api-Secret-Token` header | Rejected by `omni-webhook-ingest` with `403 Forbidden`, `application/json`, `Cache-Control: no-store` | **Pass (18 Dec 2026):** Both cases returned `HTTP/2 403`, `content-type: application/json`, `cache-control: no-store`, body `{"ok":false,"error":"Forbidden"}` | `5-4-2/06-telegram-webhook-invalid-secret-403.png` |
| **Cognito / Assignment / Secret audit** | TODO (to be added by Vi, Hoài Nam, Trung Nam) | TODO | Pending | TODO |

## Evidence and conclusion

Screenshots from 17 December 2026 confirm that edge checks **E01, E02, E04, and E05** (together with **E03** in section 5.3.6) and the **WebSocket ticket** test suite (missing ticket, valid ticket + `PONG`, reused ticket, and expired ticket after 60 seconds) all passed against the Sydney deployment. Cognito tokens were entered securely without appearing in screenshots.

![E01, E02, E04, and E05 verification results in CloudShell on 17 December 2026](/images/5-Workshop/5-4-2/04-edge-e01-e02-e04-e05.png)

![WebSocket connection rejected without a ticket (HTTP 401)](/images/5-Workshop/5-4-2/03-websocket-missing-ticket-401.png)

![WebSocket verification with valid ticket (PONG), reused ticket (401), and expired ticket after 60 seconds (401)](/images/5-Workshop/5-4-2/05-websocket-ticket-valid-reuse-expired.png)

![Telegram Webhook rejected when X-Telegram-Bot-Api-Secret-Token is missing or invalid (HTTP 403)](/images/5-Workshop/5-4-2/06-telegram-webhook-invalid-secret-403.png)

## Actual issues and resolutions

No security defects occurred during the E01–E05 and WebSocket ticket tests on 17 December 2026. All `401`/`403` responses in negative scenarios matched the intended protections.
