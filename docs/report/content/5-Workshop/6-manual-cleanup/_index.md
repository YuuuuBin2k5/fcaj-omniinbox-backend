---
title: "Clean Up"
date: 2026-12-08
weight: 6
chapter: false
pre: " <b> 5.6. </b> "
draft: true
params:
  owner: "Trung Nam"
  contributors: ["Vi","Hoài Nam","Duy","Nhật Anh"]
  report_section: "5.6"
---

**Status on 18 December 2026 · Draft for owner review.** Retain the Sydney `manual-demo` environment (`ap-southeast-2`) through the demo and grading period. Vi and the owners will agree on the cleanup date. The AWS cleanup steps below are pending.

## 1. Preserve the evidence and agree on the order

1. Trung Nam and each owner check resource names, ARNs, account, Region and shared use. Record **retain** or **delete** for each resource. For resources still in use, name the owner and record a review date.
2. Save evidence within the **seven-day** retention period of the seven Log Groups in [section 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/). Record sanitized log excerpts, the time window and time zone, configuration and storage location. Reopen the evidence needed for the report, video and cost review.
3. Once the team agrees to end the demo, Nhật Anh and Duy stop Simulator, webhook and test traffic. Hoài Nam reconciles the queue, DLQ, in-flight work and data to retain before stopping consumers. Duy and Vi coordinate CloudFront, WAF and OAC dependencies. Each API and Lambda owner confirms its log source has stopped. Keep monitoring active during this stage.
4. Once owners confirm evidence collection is complete, remove the **two Alarms → Metric Filter → seven Log Groups → SNS Topic**, in that order. The CloudTrail and log bucket owner sets a separate audit retention date.

**R3 test data.** [R1812](../4-testing-demo/1-message-flow/) passed all 17 tests. The team saved screenshots before and after the single MF-06 retry. Keep all three conversations and six messages until the team separately approves their removal. Nhật Anh holds the creation journal and checks all nine keys before removal. Stop and reconcile any unexpected changes. After removal, check both the base tables and the first 50 conversations in Portal. Do not rerun MF-06.

### Frontend handoff before retiring hosting

Nhật Anh retains the Sydney builds and evidence. Preserve QA records under review. Duy may retire hosting only after the team confirms that QA, recording, the demo and grading are complete, in-flight requests have been reconciled and rollback is no longer needed.

1. **End the test run.** Stop sending from Simulator and stop the test runners. Wait for outstanding requests to settle. If delivery is uncertain, check the history and the recipient before deciding whether to resend. Stop measurement and export the CSV from both tabs before signing out.
2. **Close each session.** Sign out of each Portal session, close all Portal and Simulator tabs, and stop `npm run dev:aws` if running. Check that the test browser no longer sends webhooks, requests tickets or reconnects to WebSocket. Ask the Ingest owner to reload the configuration and confirm `ALLOW_SIMULATOR=false` and `REQUIRE_SIMULATOR_AUTH=true`. Closing a browser only stops traffic from that machine.
3. **Preserve the releases.** Retain production #14 (`7c272ab`) and immediate rollback #11 (`976d013`). Keep #7 (`6a1d087`) offline for historical reference for the agreed period. For each release, keep the ZIP, manifest, SHA-256 checksums, cache policy and a separate S3 metadata backup in internal storage. Verify each file against its manifest. Keep sanitized CSVs and approved evidence. Exclude browser profiles, session data and `.env` files.
4. **Remove demo settings.** Once the evidence is safe, remove test variables from the process and Sydney settings from the dedicated demo copy. Run `npm run dev` with `VITE_USE_MOCK=true` and check that it makes no requests to the Sydney API, Cognito or WebSocket. For a CDK test, build separately from that stack’s outputs.

Record the stop time, archive custodian and retention decision in `docs/CleanUp.md`. Before removing S3 backups, Duy checks which object versions are needed for rollback.

### Coordinate integrations and hosting cleanup

These steps follow the workshop configuration. Wait for Hoài Nam to reconcile the queues before retiring WebSocket and outbound delivery. Duy and Vi still need to verify the live inventory and identify shared resources before cleanup.

| Owner | Prerequisites and sequence | Verification |
| --- | --- | --- |
| Nhật Anh and Duy | Release #14 replaced `index.html`, added 7 assets and reused 5 assets from #11. It added no AWS services. Inventory older assets and count shared assets once. | The handoff recorded 28/28 CloudFront static file checks at 22:27:55 on 18 December 2026 (UTC+7). Nhật Anh confirmed that 13/13 files in each release matched its manifest. Keep previous assets for open tabs and rollback. |
| Duy | Preserve redacted Telegram webhook status. After the demo, stop new traffic, reconcile outstanding replies and remove the dedicated demo webhook. | Check webhook status with Duy, pending updates and Ingest logs. Reconcile each uncertain delivery. |
| Duy and Hoài Nam | After closing Portal sessions, check active connections and sends. Retire dedicated WebSocket and outbound integrations, invoke permissions and resources before their tables. | Check the `prod` stage, `omni-ws-handler`, `omni-outbound-sender` and remaining DynamoDB writers. |
| Duy and Vi | Save sanitized configuration and S3 version inventory. Stop the demo distribution before removing protection. Check associations with `omniinbox-prod-web-acl`, the REST origin and OAC. Remove dedicated resources only after all references are gone. | Verify distribution status, Web ACL and OAC associations. Inventory object versions and delete markers in `omniinbox-frontend-sydney-k7m2` before deciding whether to remove the bucket. |

### Retire the backend after stopping producers

Hoài Nam checks the account, Region, `prod` stage and each ARN with Vi. Save stage settings, Lambda package hashes, sanitized logs and queue state first. Duy confirms the status of the webhook, WebSocket and outbound delivery. Set aside `SENDING` and `UNKNOWN` messages for a history check to avoid duplicate sends.

1. **Check the queues.** In SQS, sample visible, delayed and in-flight counts and message age several times. Reconcile batch logs and individual failures. If work remains, pause to agree on its disposition before the four-day source queue or 14-day DLQ retention expires. Keep required consumers running until processing finishes. Leave purge and redrive to a separate decision.
2. **Remove the Event Source Mapping.** Once the queue contents are accounted for, stop polling and wait for `Disabled`. Wait for existing invocations to finish before removing the mapping. Check both the SQS source and the `omni-message-normalizer` target.
3. **Retire REST and Lambda.** Once Duy confirms CloudFront has stopped using the origin, check domain mappings and other stages. Remove only dedicated demo resources. After all triggers and callers stop, check and remove `omni-api-handler`, `omni-message-normalizer` and `omni-webhook-ingest`. Review remaining aliases, versions and invoke permissions. Retain roles still in use.
4. **Remove the queues.** Confirm retries and message moves have ended. Remove `omni-inbound-queue` first. Remove `omni-inbound-dlq` only after handling or preserving every failed record and clearing all source queue references. Look up both names in SQS again.
5. **Retire DynamoDB and check backups.** Wait for every writer to stop, including WebSocket and outbound delivery. Check PITR, AWS Backup, exports, cross-Region copies and restore capability with Vi before deletion. Retain any table with unresolved questions. For approved tables, remove them in sequence from `OmniWSConnections` → `OmniIdempotency` → `OmniMessages` → `OmniConversations`. Check the `gsi-all-by-time` GSI with its parent table. Record retention deadlines and charges for each remaining copy.

Once logging sources stop and evidence is preserved, continue to part 2.

## 2. Two Alarms, Metric Filter and SNS Topic

| Resource and purpose | Dependencies | Evidence to retain | Cleanup after sign-off | Verification |
| --- | --- | --- | --- | --- |
| `OmniInbox-DLQ-Messages-Alarm` detects messages in the DLQ | `omni-inbound-dlq` → `AWS/SQS/ApproximateNumberOfMessagesVisible` → Alarm → `omni-alert-topic` | Details, History, action and queue disposition. Maximum ≥ 1 for 1 of 1 one-minute periods. | Once Hoài Nam records the queue state, open **CloudWatch → Alarms**, select the exact name and choose **Actions → Delete**. | Search **All alarms** for the exact name. Record the result and timestamp. |
| `OmniInbox-Normalizer-Failures-Alarm` detects normalization failures | Metric Filter → `OmniInbox/NormalizerFailures` → Alarm → same SNS Topic | Details, History, action and both redacted emails from 14 December. Sum ≥ 1 for 1 of 1 five-minute periods. | After the final review, delete this Alarm in **All alarms** before removing its filter. | Search for the exact Alarm name and record the result. |
| Metric Filter `NormalizerFailures` counts failure events | `/aws/lambda/omni-message-normalizer` → filter → metric used by the Alarm above | Pattern `"[NORMALIZER_FAILURE]"`, namespace, metric name, value 1 and default 0. | Open the Log Group → **Metric filters**. Once the Alarm is removed, select the filter and choose **Delete**. | Check the filter list on that Log Group before deleting the group. |
| SNS Topic `omni-alert-topic` delivers email alerts | Both Alarms, email subscriptions and any other publisher using this ARN | ARN, protocol, subscription status, timestamp and actual delivery evidence if available. Mask addresses. | After removing both Alarms, check for other publishers, subscription owners and outstanding notifications. For a dedicated demo Topic, select its ARN in **SNS → Topics** and choose **Delete**. | Look up the Topic and check **Subscriptions** for its former ARN. Record any shared resources requiring follow-up. |

At the 5.3.7 check, both Alarms showed **OK** with actions enabled and SNS showed a **Confirmed** subscription. The mailbox received both **Normalizer Alarm** emails on 14 December. Match the transitions at 21:21:47 and 22:29:47 (UTC+7) against [section 5.4.3](../4-testing-demo/3-deduplication-retry-dlq/). The team created the **DLQ Alarm** on 17 December. Its transition and email still need separate evidence. Both Alarms treat missing data as **not breaching**.

## 3. Seven Log Groups

Apply both steps below to each row in Sydney.

- **Remove the Log Group:** Once the owner confirms logging has stopped and the saved excerpts can be opened, open **CloudWatch → Logs → Log Management**, select the exact name and choose **Delete log group**. For Normalizer, first verify filter removal in part 2.
- **Verify the Log Group:** Search **Log Management** for its full name. Check again once the owner finishes retiring the source. If the group reappears, record it and identify the active source with the owner.

| Log Group | Purpose | Dependency to retire first | Evidence to retain |
| --- | --- | --- | --- |
| `/aws/lambda/omni-webhook-ingest` | Webhook intake | Hoài Nam, Duy · `omni-webhook-ingest` · Webhook, Simulator | `QUEUED` responses and R1810 Ingest REPORT records, with R1809 kept separately for comparison |
| `/aws/lambda/omni-message-normalizer` | Message batch processing | Hoài Nam · `omni-message-normalizer` · SQS event source mapping, Metric Filter | R1810 and R1809 REPORT records by run, batch outcomes and retry logs from 14 December |
| `/aws/lambda/omni-api-handler` | REST request handling | Hoài Nam · `omni-api-handler` · REST API prod | One QA request with timestamp, outcome and duration |
| `/aws/lambda/omni-ws-handler` | WebSocket connection handling | Duy · `omni-ws-handler` · WebSocket API prod | Connection and disconnect outcomes, status and timestamps |
| `/aws/lambda/omni-outbound-sender` | Outbound replies | Duy · `omni-outbound-sender` · Outbound integration | QA delivery outcome and any retry errors |
| `/aws/apigateway/omniinbox-rest-api-prod` | REST access logs | Hoài Nam · `prod` stage of OmniInbox-REST-API removed or its access log destination changed | Sample GET, resourcePath, status, responseLatency and integrationLatency |
| `/aws/apigateway/omniinbox-ws-api-prod` | WebSocket access logs | Duy · `prod` stage of OmniInbox-WebSocket-API removed or its access log destination changed | Sample routeKey, eventType, status and timestamp |

## 4. Owner handoff and residual checks

Trung Nam records each resource decision in `docs/CleanUp.md` and the linked inventories. Duy confirms that writers have stopped. Hoài Nam verifies queues, tables and backups. Nhật Anh checks that the team can reopen the required release archives.

1. **Identity and access.** Vi reviews test users, the Cognito App Client, IAM roles and three SSM parameters under `/omniinbox/prod/` named `telegram_bot_token`, `webhook_secret` and `origin_verify_secret`. Record only names and consumers. Once dependent services stop, retire dedicated demo permissions and check remaining associations. Delete only approved parameters, test accounts and app clients with no remaining consumers. Look up each name again and verify access for retained services. Keep access for final verification.
2. **Audit logs.** Vi checks the scope of `omniinbox-prod-trail` and its destination bucket. Keep the trail active during cleanup. Verify the final event, archive readability and audit retention deadline. Keep the bucket on its own retention schedule, separate from the seven-day CloudWatch policy.
3. **Costs.** Assign an owner and review date to each retained backup, S3 version or log. Vi tracks the budget through reconciliation of the final usage period.

### Post-cleanup checks

After cleanup, Trung Nam reconciles each name/ARN in the service console against the handoff inventory and tagged resources in Resource Groups/Tag Editor. Record **deleted**, **retain until…** or **still present**, with verification time, reviewer and evidence link. When Billing updates, Vi checks new charges by service and usage period. Record CDK environment cleanup separately in section 5.7.3.

Deleting a Log Group permanently deletes its stored log events. Deleting an SNS Topic also deletes its subscriptions. [AWS CloudWatch Logs](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_DeleteLogGroup.html) · [Amazon SNS](https://docs.aws.amazon.com/sns/latest/api/API_DeleteTopic.html)
