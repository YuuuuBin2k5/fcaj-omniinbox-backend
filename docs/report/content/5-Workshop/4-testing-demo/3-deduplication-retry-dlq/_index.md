---
title: "Deduplication, Retry & DLQ"
date: 2026-12-08
weight: 3
chapter: false
pre: " <b> 5.4.3 </b> "
draft: true
params:
  owner: "Hoài Nam"
  contributors: ["Trung Nam"]
  report_section: "5.4.3"
---

Distinguish an SQS delivery from a business message. Prepare the [queues and tables](../../3-manual-deployment/2-dynamodb-sqs-dlq/), [Normalizer and mapping](../../3-manual-deployment/3-lambda-rest-api/) and read access to metrics and synthetic records in your sandbox. Run the tests from the repository root with Node.js and dependencies installed. Leave fault injection off. No Telegram traffic is needed.

**Choose your path.** If your lab is empty, start with the local tests in step 2 and inspect their inputs and write conditions. For live table, log and DLQ checks, use existing synthetic data from [message flow](../1-message-flow/). Otherwise use the historical figures and skip redrive. You can complete the code walkthrough without inducing failures.

## 1. Trace one message

Ingest authenticates and enqueues an envelope in SQS Standard. A queue acknowledgement only confirms enqueueing. Normalizer validates each record and derives a stable key. Telegram uses `telegram#chatId#msgId` and webchat uses `channel#customerId#externalMessageId`. Preserve the source identity across retries even if the SQS ID changes.

1. Find `PROCESSING` in `functions` → `omni-message-normalizer` → `index.mjs`. A conditional write establishes ownership and fixes `canonicalMessageId` and `canonicalCreatedAtMs`. Skip duplicates already marked DONE and retry when a fresh lock is held.
2. Reclaim a lock only when it is more than 20 seconds old and its status, timestamp, previous owner and identity still match. Retain that identity. Legacy records with insufficient information require investigation.
3. Locate `TransactWriteCommand`. Three changes commit or fail together.

| Table | Condition and effect |
|---|---|
| OmniMessages | Insert only when the message key is absent |
| OmniConversations | Check status and version, increment unread and protect the preview |
| OmniIdempotency | Match owner and identity before moving to DONE |

**Three retry paths.** The lock is acquired before the transaction with a TTL of 86,400 seconds. For retryable conflicts the handler rereads the conversation and attempts the transaction up to three times including the first attempt. Failed records can return through SQS. After redrive compare business keys because the SQS ID can change. WebSocket delivery sits outside the transaction.

**Trace a stored webchat message.** In **DynamoDB → Explore items**, choose **Query**. This example uses `lab-01` for `customerId` and `m-01` for `externalMessageId`. Substitute the IDs of a single synthetic message already in your lab.

1. In `OmniIdempotency`, look up `messageKey` equal to `webchat#lab-01#m-01`. For a newly processed message, check that `state` is `DONE` and note its `canonicalMessageId`.
2. In `OmniMessages`, use `CONV#webchat#lab-01` for `conversationId` and the recorded `canonicalMessageId` for `messageId`. Verify that `direction` is `INBOUND`.
3. In `OmniConversations`, query the same `conversationId`. If you have snapshots before and after a replay of that message, compare `version` and `unreadCount`. With no intervening writes, replay should leave both unchanged.

The screenshot shows a separate historical test. A DONE key alone cannot establish atomicity.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-05-done-record.png" alt="The DynamoDB item has state DONE. The ttl attribute sets the key’s expiry." >}}

*The DynamoDB item has state DONE. The ttl attribute sets the key’s expiry.*

## 2. Check replay

```sh
node --test tests/normalizer-atomic-recovery.test.mjs
node --test tests/message-normalizer.test.mjs
```

Check the TAP output for failures. Compare loss of a response after commit with failure before commit. Expect one stored message, one unread increment and DONE for a single source message. HN-18 passed 20/20 regression checks after the fix. AWS evidence covers both same-record and new-envelope replay. This covers the lifetime of the deduplication record. It cannot guarantee exactly-once delivery forever or a single WS notification.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-01-replay.png" alt="Replaying the record and changing the envelope both preserve one message and one unread." >}}

*Replaying the record and changing the envelope both preserve one message and one unread.*

## 3. Isolate record failures

For the mixed-batch test compare `batchItemFailures[].itemIdentifier` with the SQS `record.messageId`. Expect only failed SQS IDs. Verify ReportBatchItemFailures under **Lambda → Normalizer → Triggers**. An invocation failure can cause the entire batch to return. Unsuccessful records become eligible for another receive after visibility expires.

HN-13 directly tested five records with four successes and one failure. The observed mixed batch through the live mapping contained two records. Across deliveries, four good messages succeeded and the remaining message failed on five receives. Batch size is an upper bound.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-02-partial.png" alt="Four valid records persisted and only the failing ID was returned." >}}

*Four valid records persisted and only the failing ID was returned.*

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-03-attempts.png" alt="The mixed batch contained two records. Test message r5 failed on five receives." >}}

*The mixed batch contained two records. Test message r5 failed on five receives.*

## 4. Verify DLQ recovery

1. Under **SQS → source queue → Dead-letter queue**, check the destination and threshold of five. Inspect age, in-flight count and DLQ depth. Compare receive attempts with sanitized test logs.
2. Only in an authorized, isolated lab, verify the entire DLQ belongs to the test, resolve the cause and confirm a healthy consumer with fault injection off. Stop if scope is unclear or real data is present.
3. If the lab batch needs recovery, choose **DLQ → Start DLQ redrive → source queue** and cap the rate to consumer capacity. Monitor the task and stop on recurring errors. Never purge to recover. Compare business keys, DONE records, unread count and unaffected messages before and after.

**Permissions and stop conditions.** The operator needs permissions to start, list and cancel tasks, read and delete from the DLQ, and send to the destination. See [SQS redrive permissions](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-configure-dead-letter-queue-redrive.html). Proceed only with identified test data. Never automatically resend outbound deliveries marked `SENDING` or `UNKNOWN`.

HN-14 moved one message back, bringing the total from four to five, with five DONE records and five unread. The original four retained their identities.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-04-quarantine.png" alt="HN-14 found one isolated message and four persisted records before recovery." >}}

*HN-14 found one isolated message and four persisted records before recovery.*

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-06-recovery.png" alt="Redrive took the count from four to five, with five DONE records and fault injection off." >}}

*Redrive took the count from four to five, with five DONE records and fault injection off.*

## 5. Check ordering and monitoring

Compare the canonical timestamp with `lastMessageAt`. Ties use `lastMessageId`. A late older message is stored and increments unread and version without replacing the preview. A newer inbound message can reopen a RESOLVED conversation while preserving assignment.

Check concurrent writes locally.

```sh
node --test diagnostics/hn19-reproduction.test.mjs
```

In GAP C, an inbound message commits between the outbound read and write. Check that the new unread count survives. See the [isolated DynamoDB test in Sydney](../). Browser responses alone cannot establish the AWS write order.

In the Normalizer’s newer-before-older test, verify both messages exist and the preview stays current as observed in HN-17. HN-20 measured five direct invocations of five records each, peaking at 1,260.30 ms against a 5,000 ms timeout. These pre-39d measurements exclude SQS wait and UI latency.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-07-ordering.png" alt="Both messages persisted and the newer preview survived." >}}

*Both messages persisted and the newer preview survived.*

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-08-timing.png" alt="Five direct invocations, one observed cold start and four possible warm starts." >}}

*Five direct invocations, one observed cold start and four possible warm starts.*

In **CloudWatch → Metrics**, align UTC windows for Lambda Errors, Throttles, Duration and SQS ApproximateAgeOfOldestMessage, ApproximateNumberOfMessagesVisible and ApproximateNumberOfMessagesNotVisible. Track DLQ visible depth and `NORMALIZER_RECORD_FAILED` logs separately. Partial failures may leave Errors unchanged. Missing data is unknown. Limit query ranges to control cost and exclude message content.

**Check monitoring.** Use `[NORMALIZER_FAILURE]` for the alarm filter and `NORMALIZER_RECORD_FAILED` to correlate attempts. Both lines can describe one failure. For the DLQ check Maximum ≥ 1 over one minute, 1 of 1, with missing data treated as `notBreaching`. To verify notification, match the retry timeline to DLQ arrival, an ALARM transition and a sanitized SNS email. An OK state alone cannot establish delivery.

#### Match SNS emails to CloudWatch {#sns-history}

In the screenshot below, read **State Change** and **Timestamp** in the two AWS Notifications emails dated 14 December 2026. Match each timestamp to the **History** tab of `OmniInbox-Normalizer-Failures-Alarm` in Sydney. The email body uses UTC, while Gmail displays local time in Vietnam to the minute.

| Run | OK → ALARM in email (UTC) | Gmail (UTC+7) | Return to OK in History (UTC+7) |
| --- | --- | --- | --- |
| A | 14:21:47 | 21:21 | 21:28:47 |
| B | 15:29:47 | 22:29 | 22:36:47 |

Both emails match the Normalizer alarm’s transitions from `OK` to `ALARM`.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/543-07-normalizer-sns-email-received.png" alt="Two SNS emails showing the Normalizer Alarm changing from OK to ALARM in Sydney" >}}

#### Verify the DLQ alarm and recover the message {#dlq-recovery}

The two runs on 14 December tested automatic retries. The DLQ alarm was created on 17 December 2026. A separate run in Sydney on 19 December checked whether SNS delivered an email when a message appeared in the DLQ and whether redrive persisted that message exactly once.

**1. Check the baseline.** With the Telegram webhook paused, both queues were empty in three consecutive checks. One synthetic WebChat message went directly to `omni-inbound-dlq`. This run did not inject a Normalizer failure.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-dlq-01.png" alt="Paused webhook and three empty queue samples" >}}

**2. Compare the email with Alarm History.** Locate **State Change** and **Timestamp** in the email. The transition at 12:41:06 UTC corresponds to 19:41:06 in Vietnam.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-dlq-02.png" alt="SNS email and DLQ alarm transition" >}}

**3. Verify redrive.** Two checks before redrive showed one visible DLQ message and an empty inbound queue. Redrive moved the message to `omni-inbound-queue`. The Normalizer log contained one `COMMITTED` entry in the same time window. To identify the message, compare the business keys in DynamoDB. The query returned exactly one `INBOUND` message in state `RECEIVED` and one `DONE` idempotency record.

| Vietnam time (UTC+7) | Result |
| --- | --- |
| 19:37:43 | Amazon SQS acknowledged one message. |
| 19:41:06 | `OmniInbox-DLQ-Messages-Alarm` changed from `OK` to `ALARM`. The SNS email showed the same transition at 12:41:06 UTC. |
| 19:44:25 | Redrive to `omni-inbound-queue` started. The task reached `COMPLETED` with exactly one message moved. |
| 19:47:06 | The alarm returned to `OK` automatically. The one-minute Maximum for `ApproximateNumberOfMessagesVisible` was zero at both 19:45 and 19:46. |

The Telegram webhook was restored at 19:48:37 with `pending_update_count = 0`. Both queues were empty at 19:50:37 and 19:51:13. No new Telegram message was available to verify end-to-end delivery during this observation window.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-dlq-03.png" alt="Restored webhook and empty queues" >}}

[View the UTC event timeline](../../../../evidence/5-4-3-dlq-20261219.csv).

**Read each series separately.** In Graphed metrics, choose a one-minute period. Use Sum for sent and deleted counts and Maximum for visible, in-flight and delayed counts. Two series showing 1 at 09:57 UTC do not mean two messages were in the DLQ. The stacked height cannot tell you the retry count.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/en/543-09-sqs-metrics.png" alt="CloudWatch on 17 December 2026, 09:55–10:05 UTC. This window is separate from HN-14 fault testing and the 11:52 UTC REST sample." >}}

*CloudWatch on 17 December 2026, 09:55–10:05 UTC. This window is separate from HN-14 fault testing and the 11:52 UTC REST sample.*

*The HN-20 measurements on 14 December 2026 predate 39d. Logic checked against merged code on 17 December 2026. HN-07 verified distinct keys locally for two chats sharing a message ID. This does not establish live persistence or an alarm transition from queue screenshots.*

Continue to [performance measurement](../4-performance-demo-video/) and separate client latency from Lambda execution time.
