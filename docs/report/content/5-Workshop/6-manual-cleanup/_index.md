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

**Workshop scope.** Prepare a cleanup plan for the `manual-demo` environment in Sydney (`ap-southeast-2`). Document the inventory, proposed sequence and verification criteria only. Leave all QA data and AWS resources unchanged. Use the steps below as a reference for the report.

## 1. Preserve the evidence and agree on the order

1. Trung Nam and each owner check resource names, ARNs, account, Region and shared use. Record **retain** or **delete** for each resource. For resources still in use, name the owner and record a review date.
2. Save evidence within the **seven-day** retention period of the seven Log Groups in [section 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/). Record sanitized log excerpts, the time window and time zone, configuration and storage location. Reopen the evidence needed for the report, video and cost review.
3. Once the team agrees to end the demo, Nhật Anh and Duy stop Simulator, webhook and test traffic. Hoài Nam reconciles the queue, DLQ, in-flight work and data to retain before stopping consumers. Duy and Vĩ coordinate CloudFront, WAF and OAC dependencies. Each API and Lambda owner confirms its log source has stopped. Keep monitoring active during this stage.
4. Once owners confirm evidence collection is complete, remove the **two Alarms → Metric Filter → seven Log Groups → SNS Topic**, in that order. The CloudTrail and log bucket owner sets a separate audit retention date.

**R3 test data.** [R1812](../4-testing-demo/1-message-flow/) passed all 17 tests. The team saved screenshots before and after the single MF-06 retry. Keep all three conversations and six messages until the team separately approves their removal. Nhật Anh holds the creation journal and checks all nine keys before removal. Stop and reconcile any unexpected changes. After removal, check both the base tables and the first 50 conversations in Portal. Do not rerun MF-06.

### Frontend handoff before retiring hosting

Nhật Anh retains the Sydney builds and evidence. Preserve QA records under review. Duy may retire hosting only after the team confirms that QA, recording, the demo and grading are complete, in-flight requests have been reconciled and rollback is no longer needed.

1. **End the test run.** Stop sending from Simulator and stop the test runners. Wait for outstanding requests to settle. If delivery is uncertain, check the history and the recipient before deciding whether to resend. Stop measurement and export the CSV from both tabs before signing out.
2. **Close each session.** Sign out of each Portal session, close all Portal and Simulator tabs, and stop `npm run dev:aws` if running. Check that the test browser no longer sends webhooks, requests tickets or reconnects to WebSocket. Ask the Ingest owner to reload the configuration and confirm `ALLOW_SIMULATOR=false` and `REQUIRE_SIMULATOR_AUTH=true`. Closing a browser only stops traffic from that machine.
3. **Preserve the releases.** Retain production #15 (`ccd188e`) and immediate rollback #14 (`7c272ab`). Keep #11 (`976d013`) and #7 (`6a1d087`) offline for historical reference for the agreed period. For each release, keep the ZIP, manifest, SHA-256 checksums, cache policy and a separate S3 metadata backup in internal storage. Verify each file against its manifest. Keep sanitized CSVs and approved evidence. Exclude browser profiles, session data and `.env` files.
4. **Remove demo settings.** Once the evidence is safe, remove test variables from the process and Sydney settings from the dedicated demo copy. Run `npm run dev` with `VITE_USE_MOCK=true` and check that it makes no requests to the Sydney API, Cognito or WebSocket. For a CDK test, build separately from that stack’s outputs.

Record the stop time, archive custodian and retention decision in `docs/CleanUp.md`. Before removing S3 backups, Duy checks which object versions are needed for rollback.

### Coordinate integrations and hosting cleanup

These steps follow the workshop configuration. Wait for Hoài Nam to reconcile the queues before retiring WebSocket and outbound delivery. Duy and Vĩ still need to verify the live inventory and identify shared resources before cleanup.

| Owner | Prerequisites and sequence | Verification |
| --- | --- | --- |
| Nhật Anh and Duy | #15 replaced `index.html`, added 7 assets and reused 5 from #14. Retain all 12 assets from #14 for open tabs and rollback. No new AWS services were added. | On 19 December 2026, CloudFront passed 28/28 checks at each location. Verify all 13 files per release against the manifest. Inventory S3 object versions separately and count shared assets once. |
| Duy | Preserve redacted Telegram webhook status. After the demo, stop new traffic, reconcile outstanding replies and remove the dedicated demo webhook. | Check webhook status with Duy, pending updates and Ingest logs. Reconcile each uncertain delivery. |
| Duy and Hoài Nam | After closing Portal sessions, check active connections and sends. Retire dedicated WebSocket and outbound integrations, invoke permissions and resources before their tables. | Check the `prod` stage, `omni-ws-handler`, `omni-outbound-sender` and remaining DynamoDB writers. |
| Duy and Vĩ | Save sanitized configuration and S3 version inventory. Stop the demo distribution before removing protection. Check associations with `omniinbox-prod-web-acl`, the REST origin and OAC. Remove dedicated resources only after all references are gone. | Verify distribution status, Web ACL and OAC associations. Inventory object versions and delete markers in `omniinbox-frontend-sydney-k7m2` before deciding whether to remove the bucket. |

### Log sources assigned to Duy

Duy and Hoài Nam review the three sources below before handing them over to Trung Nam. Record sanitized settings, the last event time and the verification result. Duy suggests allowing **2–5 minutes** to observe late logs. If new events appear, retain the Log Group and recheck its source.

| Source | Planned stopping point | Verification |
|---|---|---|
| Telegram and Ingest | Stop new updates from `/prod/webhook/telegram` before retiring the distribution. Reconcile pending updates and unfinished replies. | Check that sanitized `getWebhookInfo` shows an empty URL and zero pending updates, and that Ingest receives no new messages. Do not discard pending updates by default. |
| `OmniInbox-WebSocket-API` · `zfvwpb2tz1/prod` | After Portal and Simulator sessions close, wait for Normalizer and API Handler to stop sending via `WS_ENDPOINT`. Match `$connect`, `$disconnect` and `$default` to `omni-ws-handler`. | Check the stage and integrations before retiring the Lambda. Review access logs, execution logs if present and Lambda logs. Review `ManageConnections` permissions with Vĩ. |
| `omni-outbound-sender` | Wait until the final reply completes, CloudFront stops forwarding and REST stops invoking the function through `POST /messages/reply`. | Check the integration, invoke permissions and last Outbound log event before handing off the DynamoDB tables. |

**Hosting.** The `OmniInbox-Manual` distribution (`E39MR637G1IOL4`) uses OAC for private S3 and routes `/prod/*` to REST. Review the WAF association with Vĩ after the distribution stops serving traffic. Consider removing the OAC only when no distribution references it. Inventory versions and delete markers in `omniinbox-frontend-sydney-k7m2` against the build list above. CloudFront Free remains a proposal. Duy reported WAF metrics in `us-east-1` with no separate logging destination.

### Retire the backend after stopping producers

Hoài Nam checks the account, Region, `prod` stage and each ARN with Vĩ. Save stage settings, Lambda package hashes, sanitized logs and queue state first. Duy confirms the status of the webhook, WebSocket and outbound delivery. Set aside `SENDING` and `UNKNOWN` messages for a history check to avoid duplicate sends.

1. **Check the queues.** In SQS, sample visible, delayed and in-flight counts and message age several times. Reconcile batch logs and individual failures. If work remains, pause to agree on its disposition before the four-day source queue or 14-day DLQ retention expires. Keep required consumers running until processing finishes. Leave purge and redrive to a separate decision.
2. **Remove the Event Source Mapping.** Once the queue contents are accounted for, stop polling and wait for `Disabled`. Wait for existing invocations to finish before removing the mapping. Check both the SQS source and the `omni-message-normalizer` target.
3. **Retire REST and Lambda.** Once Duy confirms CloudFront has stopped using the origin, check domain mappings and other stages. Remove only dedicated demo resources. After all triggers and callers stop, check and remove `omni-api-handler`, `omni-message-normalizer` and `omni-webhook-ingest`. Review remaining aliases, versions and invoke permissions. Retain roles still in use.
4. **Remove the queues.** Confirm retries and message moves have ended. Remove `omni-inbound-queue` first. Remove `omni-inbound-dlq` only after handling or preserving every failed record and clearing all source queue references. Look up both names in SQS again.
5. **Retire DynamoDB and check backups.** Wait for every writer to stop, including WebSocket and outbound delivery. Check PITR, AWS Backup, exports, cross-Region copies and restore capability with Vĩ before deletion. Retain any table with unresolved questions. For approved tables, remove them in sequence from `OmniWSConnections` → `OmniIdempotency` → `OmniMessages` → `OmniConversations`. Check the `gsi-all-by-time` GSI with its parent table. Record retention deadlines and charges for each remaining copy.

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

### Vĩ’s inventory and retention decisions

Vĩ reported the following Sydney configuration on 19 December 2026. **Retain** shared resources and those with unresolved dependencies.

1. **AWS WAF · Global (`us-east-1`).** Web ACL `omniinbox-prod-web-acl` contains `omniinbox-rate-limit-ip` and `AWS-AWSManagedRulesCommonRuleSet`. Save rule order, actions and sanitized metrics. Vĩ confirmed the CloudFront association but lacked permission to list Amplify associations. **Retain the Web ACL** until both are verified. Removing the CloudFront association alone does not establish exclusive use. Keep the AWS managed rule group.
2. **Cognito.** Both test users were `Confirmed`. Save sanitized sign-in and authorization evidence. After Portal sessions close, check users, App Client `omniinbox-web-client`, callbacks and integrations. Check authorizers, Lambda, domains and deletion protection before considering User Pool `omniinbox-agent-pool`. Recheck Users, App Clients and User Pools.
3. **SSM Parameter Store.** Record only names and consumers under `/omniinbox/prod/`. Retain `webhook_secret` until both the webhook and Ingest stop. Retain `origin_verify_secret` until the origin configuration is retired and Ingest, API and Outbound no longer use it. Retain `telegram_bot_token` until the webhook and Outbound stop. Duy checks whether the bot is shared. Verify each path with Vĩ.
4. **IAM.** Each of the five Lambda roles below has its listed inline policy and `AWSLambdaBasicExecutionRole`. Save sanitized trust policies and attachments. Review dedicated roles only after all Lambda versions and services release them. **Keep `omni-apigw-cloudwatch-role` and its `AmazonAPIGatewayPushToCloudWatchLogs` attachment** because API Gateway Settings references the role at account and Region level in Sydney. Verify the ARN in Settings. Keep AWS managed policies.
5. **CloudTrail and audit S3.** The multi-region `omniinbox-prod-trail` had Sydney as its home Region and was `Logging` at handoff. Keep it active until late in the proposed sequence. Verify final event delivery to S3, other writers and archive readability. [Deleting a trail leaves logs in S3](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-delete-trails-console.html). **Retain** `aws-cloudtrail-logs-<ACCOUNT_ID>-c61a9bdc` until the audit review. No Lifecycle rule was configured. Versioning and Object Lock were off. Review shared prefixes, copies, older versions, delete markers and incomplete multipart uploads.
6. **AWS Budgets.** Vĩ confirmed creation of `OmniInbox-Monthly-Budget` on 19 December 2026. The **USD 10 monthly** budget tracks actual costs across the account, excluding credits. The recipient email was verified. Alerts use 80% (USD 8) and 100% (USD 10) thresholds. No Budget Actions stop services automatically. Retain this budget through final reconciliation. **Leave the account’s `My-200$-budget` (USD 200) unchanged.** Verify both names in Budgets.

**Proposed review milestones.** T0 is a hypothetical date after the demo, grading and rollback window. This plan schedules no deletions.

| Milestone | Review |
|---|---|
| Before T0 | Save evidence within the seven-day log retention period and record costs by day, service and Region. |
| T0 + 24 and 48 hours | Vĩ and Trung Nam review Bills and Cost Explorer if enabled. Separate late postings from new usage. |
| T0 + 7 days | Hoài Nam and Vĩ review demo backups, exports and recovery needs. |
| T0 + 30 days | Vĩ reviews audit retention, remaining writers and any extension requirements. |
| Final bill | Separate demo costs, intentionally retained resources and unrelated account usage. Check subsequent bills if archives remain. |

### Roles and policies

| IAM Role | Policy |
| --- | --- |
| `omni-ingest-role` | `omni-ingest-permissions` |
| `omni-normalizer-role` | `omni-normalizer-permissions` |
| `omni-api-role` | `omni-api-permissions` |
| `omni-ws-role` | `omni-ws-permissions` |
| `omni-outbound-role` | `omni-outbound-permissions` |
| `omni-apigw-cloudwatch-role` | `AmazonAPIGatewayPushToCloudWatchLogs` |

### Post-cleanup checks

After cleanup, Trung Nam reconciles each name/ARN in the service console against the handoff inventory and tagged resources in Resource Groups/Tag Editor. Record **deleted**, **retain until…** or **still present**, with verification time, reviewer and evidence link. When Billing updates, Vĩ checks new charges by service and usage period. Record CDK environment cleanup separately in section 5.7.3.

Deleting a Log Group permanently deletes its stored log events. Deleting an SNS Topic also deletes its subscriptions. [AWS CloudWatch Logs](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_DeleteLogGroup.html) · [Amazon SNS](https://docs.aws.amazon.com/sns/latest/api/API_DeleteTopic.html)
