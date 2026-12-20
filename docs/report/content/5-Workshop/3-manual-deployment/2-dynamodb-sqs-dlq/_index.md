---
title: "DynamoDB, SQS & DLQ"
date: 2026-12-08
weight: 2
chapter: false
pre: " <b> 5.3.2 </b> "
draft: false
params:
  owner: "Hoài Nam"
  contributors: []
  report_section: "5.3.2"
---

Build the conversation store and inbound queue. Ingest enqueues messages in SQS. Normalizer consumes batches and writes to DynamoDB. Repeated failures move to a dead-letter queue (DLQ) for investigation.

Use your own sandbox in **Sydney (ap-southeast-2)**. [Step 5.3.1](../1-cognito-ssm-iam/) prepared the Lambda execution roles. Create resources with your deployment identity. If you rename a resource, update both environment variables and policies.

**Before creating resources.** Check the account and Region in the console. Set a budget alert in [5.2](../../2-prerequisites/). Your deployment identity needs permission to create tables, indexes and queues and configure TTL, PITR and queue policies. If a name is taken, stop and check ownership.

## 1. Create tables

In **DynamoDB → Tables → Create table**, enter each row’s name and keys. Use **String** for every key. Omit the sort key where shown by a dash. Select **Customize settings → On-demand**, retain default encryption and create the table. Wait for all four tables to become **Active**.

PK means partition key and SK means sort key. For **OmniMessages**, enter the two keys in separate fields.

| Table | PK / SK |
|---|---|
| OmniConversations | conversationId / — |
| OmniMessages | conversationId / messageId |
| OmniIdempotency | messageKey / — |
| OmniWSConnections | connectionId / — |

- **OmniConversations** — Status, version and preview
- **OmniMessages** — Conversation history
- **OmniIdempotency** — Deduplication keys and WS tickets
- **OmniWSConnections** — WebSocket connections

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/en/532-01-tables.png" alt="Four active tables and their primary keys." >}}

*Four active tables and their primary keys.*

## 2. Index, TTL and point-in-time recovery

1. Open **OmniConversations → Indexes → Create index**. Name it `gsi-all-by-time`. Use `gsi1pk` and `lastMessageAt` as the partition and sort keys (both String), with **All** attributes projected. Wait for Active. The API uses this index to list conversations by time.
2. Under **Additional settings → Time to Live**, enable TTL only on **OmniIdempotency** and **OmniWSConnections** using `ttl`. The application stores Unix seconds as a Number. Verify Enabled. TTL deletion is asynchronous, so the application must still check ticket expiry.
3. Under **Backups**, enable point-in-time recovery (PITR) for **OmniConversations** and **OmniMessages**. Leave TTL off for these tables and PITR off for the two TTL tables to match the lab. Record table and index ARNs for IAM.

**Check the schema against the code.** Normalizer writes `CONV` to `gsi1pk` and a UTC timestamp to `lastMessageAt`. The API queries this index in descending order. Index updates can lag behind table writes. Leave the conversation table without a sort key and the message table without this index.

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/en/532-03-index.png" alt="The active gsi-all-by-time index uses two string keys." >}}

*The active gsi-all-by-time index uses two string keys.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/en/532-04-ttl-idempotency.png" alt="TTL is on for OmniIdempotency with the lowercase attribute ttl." >}}

*TTL is on for OmniIdempotency with the lowercase attribute ttl.*

**Check PITR on each table.** Confirm the selection on the left, then look for On under General information. On-demand billing is independent of PITR. These setup screens show configuration only. They do not demonstrate a restore.

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/en/532-02-pitr-conversations.png" alt="OmniConversations uses on-demand billing with conversationId as its partition key and PITR enabled." >}}

*OmniConversations uses on-demand billing with conversationId as its partition key and PITR enabled.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/en/532-05-pitr-messages.png" alt="OmniMessages also has a messageId sort key. PITR is enabled on this table as well." >}}

*OmniMessages also has a messageId sort key. PITR is enabled on this table as well.*

## 3. SQS and DLQ

1. Choose **SQS → Create queue → Standard**, name it `omni-inbound-dlq`, set visibility timeout to **30 seconds**, retention to **14 days** and encryption to SSE-SQS. Copy the ARN.
2. Create `omni-inbound-queue` with the same type and encryption, **30 seconds** of visibility and **4 days** of retention. Enable **Dead-letter queue**, select the ARN and set **Maximum receives = 5**. Save the source URL for Ingest and ARN for Lambda.
3. Return to the DLQ → **Edit → Redrive allow policy → By queue**. Allow only the source ARN. Reopen both detail pages and verify both directions.

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/en/532-06-dlq.png" alt="The DLQ retains messages for 14 days with a 30-second visibility timeout." >}}

*The DLQ retains messages for 14 days with a 30-second visibility timeout.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/en/532-07-inbound.png" alt="The source queue retains messages for four days and hides them for 30 seconds." >}}

*The source queue retains messages for four days and hides them for 30 seconds.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/en/532-08-redrive.png" alt="The redrive threshold is five receives." >}}

*The redrive threshold is five receives.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/en/532-09-allow.png" alt="The DLQ’s By queue policy allows a single source queue." >}}

*The DLQ’s By queue policy allows a single source queue.*

Visibility covers six times the Normalizer’s five-second timeout with a zero-second batching window. The threshold counts receives, not five additional retries. Longer DLQ retention gives you time to investigate.

**For step 5.3.3**, record the source queue URL, both queue ARNs and all four table names privately. Ingest sends to the URL. Permissions and the event source use ARNs. Keep the queues empty until the consumer is connected. If you rename the conversation table, keep the index name because the API explicitly queries `gsi-all-by-time`.

**Before continuing**, cross-check keys, index, TTL and PITR against the settings above. Keep Lambda off the DLQ. Approximate counts cannot prove successful processing. Budget for on-demand operations, storage, index and PITR. Use synthetic data and continue to [Lambda and REST API](../3-lambda-rest-api/).

*Manual lab configuration verified in Sydney on 17 December 2026. Screenshots show earlier setup steps.*
