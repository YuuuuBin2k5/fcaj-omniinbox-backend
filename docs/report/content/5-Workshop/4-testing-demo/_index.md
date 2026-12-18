---
title: "Testing & Demo"
date: 2026-12-18
weight: 4
chapter: false
pre: " <b> 5.4. </b> "
draft: true
params:
  owner: "Trung Nam"
  contributors: []
  report_section: "5.4"
---

Follow a message from the sender to the WebSocket event in Portal, reload its history and compare the result with CloudWatch. The team used the `manual-demo` environment in **Asia Pacific (Sydney)** (`ap-southeast-2`), stage `prod`. Telegram is live. WebChat, Shopee and Zalo are **simulated** channels.

## 1. AWS test results

On 18 December 2026, the team ran the R1812 message flow suite on frontend #14 (`7c272ab`) through CloudFront. The 17 Playwright tests recorded **13 PASS, 0 FAIL and 4 BLOCKED**. The four blocked tests require suitable QA conversations on AWS. Performance measurements and security checks are reported separately.

| Section | Expected outcome | Observed result |
| --- | --- | --- |
| [5.4.1. Message flow](1-message-flow/) | Receive and reply in the right conversation, recover history on reconnect and preserve drafts when ownership changes. | Portal recovered a missed message over REST and received the next one over WebSocket. When ownership changed, the API returned `409` and Portal kept the draft. All three simulated channels displayed the question before the reply on #14. |
| [5.4.2. Security and access control](2-auth-access-security/) | Restrict access through CloudFront, authenticate REST calls and validate WebSocket tickets. | E01–E05 passed. REST returned `401` without a token. A valid WebSocket ticket allowed `PONG`. Reused and expired tickets were rejected. The Telegram webhook returned `403` for missing or incorrect secrets. |
| [5.4.3. Deduplication, retries and DLQ](3-deduplication-retry-dlq/) | Store a duplicate only once and recover failed messages from the DLQ after retries. | In HN-19, Reply and Replay shared a `messageId` and history stayed at three messages. In both runs on 14 December, each failed message was received five times before entering the DLQ. Both redrive tasks reached `COMPLETED`. |
| [5.4.4. Performance and demo video](4-performance-demo-video/) | Match each WebChat request to a Portal event and check Lambda duration. | R1810 on frontend #11 (`976d013`) matched all 20 sequential sends. REST p95 was 641.8 ms. Send-to-Portal p95 was 1,505 ms, compared with 700 ms in R1809. |

## 2. Check the evidence

1. **Verify persistence.** Open two independent Cognito sessions. Compare the Portal event with the history retrieved over REST. A `QUEUED` response confirms queue acceptance. Use the `messageId` to verify that the message appears exactly once.
2. **Check notifications.** Compare CloudWatch **History** with the **Timestamp** in the SNS email. On 14 December, the Normalizer Alarm entered `ALARM` at 21:21:47 and 22:29:47 (UTC+7). Both notifications reached the inbox. The DLQ Alarm was created on 17 December and requires separate verification.
3. **Read the measurements.** Use the sender CSV for REST and the receiving Portal CSV for WebSocket. Calculate p50 and p95 separately for each run. The 40 Lambda `REPORT` records in R1810 comprise 37 warm and three cold invocations. The two browser timing intervals can overlap.

## 3. Remaining checks

- **QA data for R1812.** MF-06 requires a `FAILED` message eligible for retry. MF-08 requires a legacy conversation without the `version` attribute. MF-11 requires separate conversations with `SENDING` and `UNKNOWN` messages.
- **MF-10 (GAP C).** The UI test passed. Check AWS logs to confirm that the inbound write occurred after Outbound read the conversation version and before it finished writing the send result. Verify the unread count after that write.
- **Handoff.** Complete the Cognito, assignment and sensitive data review evidence in section 5.4.2. Add the DLQ Alarm email in section 5.4.3 and the final demo video link in section 5.4.4.
