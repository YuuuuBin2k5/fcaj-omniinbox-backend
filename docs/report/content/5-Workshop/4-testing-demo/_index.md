---
title: "Testing & Demo"
date: 2026-12-18
weight: 4
chapter: false
pre: " <b> 5.4. </b> "
draft: false
params:
  owner: "Trung Nam"
  contributors: []
  report_section: "5.4"
---

Follow a message from the sender to the WebSocket event in Portal, reload its history and compare the result with CloudWatch. The team used the `manual-demo` environment in **Asia Pacific (Sydney)** (`ap-southeast-2`), stage `prod`. Telegram is live. WebChat, Shopee and Zalo are **simulated** channels.

**[Watch the OmniInbox demo on YouTube](https://www.youtube.com/watch?v=oyU8aZz6aiY)** · 16:32

**[Open OmniInbox on CloudFront](https://dm57eupshw0mv.cloudfront.net/)**. The Agent Portal requires an account provided by the team. You can [view the Portal screenshots and two-way messaging results](1-message-flow/) without signing in.

## 1. AWS test results

On 18 December 2026, the R1812 suite passed [**17/17 Playwright tests**](../../evidence/5-4-1-manual-2026-12-18-R1812-final.csv) on frontend #14 (`7c272ab`) through CloudFront. The suite covers 11 message flow scenarios, MF-01 through MF-11. Performance and security checks are evaluated separately.

| Section | Expected outcome | Observed result |
| --- | --- | --- |
| [5.4.1. Message flow](1-message-flow/) | Receive and reply in the right conversation, recover history on reconnect and preserve drafts when ownership changes. | Portal recovered a missed message over REST and received the next one over WebSocket. When ownership changed, the API returned `409` and Portal kept the draft. All three simulated channels displayed the question before the reply on #14. |
| [5.4.2. Security and access control](2-auth-access-security/) | Restrict access through CloudFront, authenticate REST calls and validate WebSocket tickets. | E01–E05 passed. REST returned `401` without a token. A valid WebSocket ticket allowed `PONG`. Reused and expired tickets were rejected. The Telegram webhook returned `403` for missing or incorrect secrets. |
| [5.4.3. Deduplication, retries and DLQ](3-deduplication-retry-dlq/) | Store a duplicate only once and recover failed messages from the DLQ after retries. | In HN-19, Reply and Replay shared a `messageId` and history stayed at three messages. In both runs on 14 December, each failed message was received five times before entering the DLQ. Both redrive tasks reached `COMPLETED`. |
| [5.4.4. WebChat performance](4-performance-demo-video/) | Match each WebChat request to a Portal event and check Lambda duration. | R1810 on frontend #11 (`976d013`) matched all 20 sequential sends. REST p95 was 641.8 ms. Send-to-Portal p95 was 1,505 ms, compared with 700 ms in R1809. |

**MF-08 passed all 3/3 tests.** At 21:55 on 18 December (UTC+7), the team tested a simulated WebChat conversation created on 15 December. The DynamoDB item initially lacked the `version` attribute. REST returned `0`. Portal A sent a single claim PATCH with `expectedVersion=0`. The API returned HTTP 200 and `version=1`. Portal B received `CONVERSATION_UPDATED` over WebSocket. After reload, both sessions showed the same assignee, `OPEN` status, one unread message and one bubble. The history stayed unchanged.

**MF-06 passed 1/1.** On simulated WebChat, Portal issued one reply POST with `retryOfMessageId` referencing the `FAILED` message. The WebSocket `OUTBOUND_MESSAGE` event and reloaded history both showed `SENT` with the original message ID. Portal displayed one outbound bubble. The conversation moved from `OPEN` to `IN_PROGRESS`, the version advanced from 1 to 3 and the unread count fell from 1 to 0.

**MF-11 on #14 · 3/3 passed.** In addition to reassignment, the team checked separate WebChat conversations with a `SENDING` or `UNKNOWN` message. In each test, Portal refreshed the history with GET, kept the message ID and status, showed one outbound bubble and issued no reply POST.

**[MF-11 recheck](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/49b9341f83b828a36ffd2dec39b110954646d7e8/docs/report/evidence/5-4-1-manual-2026-12-19-MF11-ccd188e.json) · 19 December 2026.** After the channel name fix in frontend #15 (`ccd188e`), the team used test suite #16 (`005e715`) to rerun the WebChat `SENDING` and `UNKNOWN` cases. Both passed. After refresh, the history GET returned `200`. Each message kept its `messageId` and status, appeared once and had no retry button. The `UNKNOWN` notice correctly named WebChat. Portal issued zero reply POSTs in both cases. This run excluded reassignment and is separate from the 17 R1812 tests.

**[E03 through CloudFront](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/49b9341f83b828a36ffd2dec39b110954646d7e8/docs/report/evidence/5-3-5-manual-2026-12-19-E03-Telegram.md) · 19 December 2026.** Two GET requests to `/index.html` used the same `User-Agent`. A 12-byte query returned `200` and a 2,049-byte query returned `403`. CloudWatch recorded one block by `SizeRestrictions_QUERYSTRING` per run. The 09:26 screenshots (UTC+7) show the three-rule configuration. At 09:30 the team verified the two-rule configuration after removing the custom rule and keeping `NoUserAgent_HEADER` on `Count`. The second run has no separate screenshots.

## 2. Check the evidence

1. **Verify persistence.** Open two independent Cognito sessions. Compare the Portal event with the history retrieved over REST. A `QUEUED` response confirms queue acceptance. Use the `messageId` to verify that the message appears exactly once.
2. **Check notifications.** Compare CloudWatch **History** with the **Timestamp** in the SNS email. On 14 December, the Normalizer Alarm entered `ALARM` at 21:21:47 and 22:29:47 (UTC+7). Both notifications reached the inbox.
3. **Read the measurements.** Use the sender CSV for REST and the receiving Portal CSV for WebSocket. Calculate p50 and p95 separately for each run. The 40 Lambda `REPORT` records in R1810 comprise 37 warm and three cold invocations. The two browser timing intervals can overlap.

## 3. Troubleshooting & Reflection

### The Portal displayed the reply before the question

**Symptom.** On frontend #11, an agent reopened a WebChat conversation and saw the reply above the customer's question. Shopee and Zalo showed the same issue. The Simulator displayed the same conversations in the correct order.

**Screenshot and supporting data.** Read the two WebChat messages below from top to bottom. In the REST history, the reply's `createdAt` was 4,194 ms later than the question's, but the timestamp in the reply key was 713 ms earlier.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-portal.png" alt="Portal #11 shows the WebChat reply above the customer's question" >}}

**Root cause.** The Portal sorted messages by the timestamp in the message key. For outbound messages, that timestamp came from the sender's device clock. The Simulator sorted by `createdAt`, so the two interfaces displayed the same pair of messages in different orders.

**Fix and verification.** The team changed the Portal to sort by `createdAt` in [frontend PR #14](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/14). At 20:46 on 18 December 2026 (UTC+7), the team reopened all three conversations through CloudFront on build `7c272ab`. Each showed the question first, two distinct `messageId` values and one reply marked `SENT`.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-14.png" alt="Portal #14 shows the WebChat question before the reply after reload" >}}

**Lesson learned.** Reload the conversation and check message count, order and delivery status separately. A test that only checks for two messages and a `SENT` reply would miss this regression.

## 4. What the results establish {#gap-c}

- **MF-10 in the Portal, 18 December.** After synchronization, the history showed two inbound messages and one outbound message. The conversation had `version=4` and `unreadCount=1`. This run verified the displayed history. The two processing timestamps, 627 ms apart, were insufficient to establish the backend write order.
- **GAP C on DynamoDB, 19 December — Passed.** In a separate WebChat conversation in Sydney, the test harness disabled WebSocket broadcasts and injected a second inbound message after Outbound read version 1, claimed the conversation, received version 2 from `UpdateCommand` and reserved the reply as `SENDING`. Normalizer stored the new message, bringing the conversation to version 3 with two unread messages. DynamoDB rejected the first Outbound transaction because the version condition no longer held. Outbound read the conversation again and committed on the second attempt.

  The conversation moved to `IN_PROGRESS` at `version=4`, retaining `unreadCount=2` and the preview of the second inbound message. History contained two inbound messages and exactly one outbound message marked `SENT`. Both idempotency records were `DONE`. [View the transaction timeline in UTC](../../evidence/5-4-gap-c-sydney-2026-12-19.csv). This isolated check is separate from the 17 Playwright tests in R1812.
- **Alert coverage.** The two emails dated 14 December confirm delivery of Normalizer failure alerts. A separate test on 19 December confirmed delivery of the DLQ alarm email. See [comparison of SNS emails and alarm history](3-deduplication-retry-dlq/#sns-history).
- **Authentication and authorization.** [Section 5.4.2](2-auth-access-security/) reports each security check separately. The 17 message flow tests alone cannot establish complete coverage of Cognito configuration, assignment permissions or sensitive data in logs.
