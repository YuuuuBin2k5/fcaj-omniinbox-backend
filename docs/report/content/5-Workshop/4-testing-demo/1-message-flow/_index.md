---
title: "Message Flow"
date: 2026-12-18
weight: 1
chapter: false
pre: " <b> 5.4.1 </b> "
draft: true
params:
  owner: "Nhật Anh"
  contributors: ["Duy","Trung Nam"]
  report_section: "5.4.1"
---

<!-- Owner: Nhật Anh. Contributors: Duy, Trung Nam.
Updated with Duy's verified real two-way Telegram and real-time WebSocket test results from 18 December 2026 on FE PR #11 (976d013).
Simulated channel tests (WebChat, Shopee, Zalo) and full E2E results to be added by Nhật Anh and Trung Nam.
Images: static/images/5-Workshop/5-4-1/ (relative to docs/report).
-->

## Objective

Verify end-to-end two-way messaging on the AWS `manual-demo` environment (Sydney `ap-southeast-2`, CloudFront `dm57eupshw0mv.cloudfront.net`, FE PR #11 `976d013`): real Telegram inbound messages flowing through webhook → SQS → Normalizer → DynamoDB and pushed to the Portal over WebSocket, agent claim/update events (`CONVERSATION_UPDATED`), and real outbound replies delivered back to Telegram (`OUTBOUND`, `deliveredVia: "telegram"`).

## Test results

| ID/scenario | Preconditions and input | Expected result | Actual result (18 Dec 2026) | Evidence |
| --- | --- | --- | --- | --- |
| **MF-TG-01 – Real Telegram Inbound** | Send `TEST` from the Telegram app to the bot configured with the CloudFront webhook | Stored in `OmniMessages` (`direction: INBOUND`, `status: RECEIVED`) and displayed in real time on the Portal (`Telegram · Thật`) | **Pass:** Portal displayed `TEST` (`06:02`, `Telegram · Thật`) and `OmniMessages` recorded `INBOUND` / `RECEIVED` at `2026-12-17T23:02:51.000Z` | `5-4-1/01-telegram-inbound-portal-realtime.png`, `5-4-1/03-telegram-two-way-dynamodb-messages.png` |
| **MF-TG-02 – Real-time conversation update (`CONVERSATION_UPDATED`)** | Authenticated agent connected to WebSocket (`wss://.../prod?ticket=...`) claims or updates the conversation in the Portal | WebSocket pushes `{"event":"CONVERSATION_UPDATED",...}` to connected clients | **Pass:** DevTools Network → WS Messages received `CONVERSATION_UPDATED` with `assignedAgent`, `status`, and `unreadCount` at `06:05:15.460` | `5-4-1/02-websocket-conversation-updated.png` |
| **MF-TG-03 – Real Telegram Outbound** | Reply `Reply` from the Portal to the Telegram conversation | `omni-outbound-sender` delivers via Telegram Bot API and persists `OmniMessages` (`direction: OUTBOUND`, `status: SENT`, `deliveredVia: "telegram"`) | **Pass:** `OmniMessages` recorded `OUTBOUND` / `SENT` / `deliveredVia: "telegram"` / `content: "Reply"` at `2026-12-17T23:04:04.311Z` | `5-4-1/03-telegram-two-way-dynamodb-messages.png` |
| **MF-SIM – Simulated channels (WebChat / Shopee / Zalo) & E2E** | TODO (to be added by Nhật Anh & Trung Nam during the `ALLOW_SIMULATOR` test window) | TODO | Pending | TODO |

## Evidence and conclusion

Screenshots from 18 December 2026 verify real **two-way Telegram messaging** (inbound from Telegram to the Portal and outbound from the Portal back to Telegram) and real-time **WebSocket `CONVERSATION_UPDATED`** delivery on the Sydney AWS deployment running FE PR #11 (`976d013`). Simulated channels (`WebChat`, `Shopee`, `Zalo`) and full E2E metrics remain pending for Nhật Anh's coordinated test window with `ALLOW_SIMULATOR` enabled.

![OmniInbox Portal showing real inbound Telegram message (TEST) on FE PR #11](/images/5-Workshop/5-4-1/01-telegram-inbound-portal-realtime.png)

![Browser DevTools WebSocket Messages capturing real-time CONVERSATION_UPDATED event](/images/5-Workshop/5-4-1/02-websocket-conversation-updated.png)

![DynamoDB OmniMessages query confirming both INBOUND and OUTBOUND Telegram records (deliveredVia: telegram, status: SENT)](/images/5-Workshop/5-4-1/03-telegram-two-way-dynamodb-messages.png)

## Actual issues and resolutions

No functional issues occurred during the real two-way Telegram and WebSocket verification on 18 December 2026.
