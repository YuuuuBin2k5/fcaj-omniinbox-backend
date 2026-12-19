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

**Cleanup plan for `manual-demo`.** OmniInbox runs in Sydney (`ap-southeast-2`), with CloudFront and WAF at global scope. The team has compiled the inventory and proposed a sequence for retiring the demo. **No AWS cleanup has taken place. All QA records remain intact.**

## 1. Cleanup sequence and responsibilities

Select a step to see its prerequisites. CloudWatch and SNS need to stay active while the team reconciles messages and identifies the last source writing to each Log Group.

{{< cleanup-flow >}}

| Owner | Scope | Proposed decision |
| --- | --- | --- |
| Nhật Anh | Portal, Simulator, release archives and 9 R3 QA records | Retain the production and rollback releases and the creation journal. R3 removal requires separate approval. |
| Duy | Telegram, WebSocket, Outbound, CloudFront, OAC and S3 hosting | Keep hosting through grading and the rollback window. Review the bot and OAC only after verifying who uses them. |
| Hoài Nam | REST API, Ingest, Normalizer, API Handler, SQS and DynamoDB | Keep consumers until every batch has been reconciled. Retain tables with active writers or unverified recovery options. |
| Trung Nam | 2 Alarms, 1 Metric Filter, 7 Log Groups and 1 SNS Topic | Retire them in this order once all writers have stopped and the evidence is archived. Retain the Topic if still in use. |
| Vĩ | WAF, Cognito, Parameter Store, IAM, CloudTrail, audit S3 and Budgets | Retain the Web ACL pending review, the shared Role and the account budget. Audit archives have a separate review date. |

### Preserve evidence and QA records {#evidence}

The seven Log Groups in [section 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/) have a **seven-day** retention period. Trung Nam needs to save redacted excerpts before expiry and record the time window, time zone and storage location. The team checks that the files needed for the report, video and cost review can be reopened. R1810 and R1809 performance data stay in separate archives.

[R1812](../4-testing-demo/1-message-flow/) passed **17/17** tests on frontend #14. The team saved screenshots before and after the single MF-06 retry. Nhật Anh holds the creation journal for **3 conversations and 6 messages**. If the team separately approves removal, Nhật Anh will match every key against that journal and stop on any discrepancy. Verification covers the source tables and the first 50 Portal conversations. MF-06 must not be retried again.

### Frontend handoff before retiring hosting {#traffic}

Nhật Anh retains the Sydney builds and evidence. Duy will consider retiring hosting once QA, recording, the demo and grading are complete and the team no longer needs rollback.

1. **Final test run.** Nhật Anh plans to stop sending from Simulator, reconcile in-flight requests and export CSVs from both tabs. A history check with the recipient helps avoid duplicate delivery when the outcome is unclear.
2. **Portal sessions.** Once the tester signs out, closes the tabs and stops `npm run dev:aws`, the browser should stop sending webhooks, requesting tickets and reconnecting to WebSocket. Hoài Nam will check the Ingest flags separately, `ALLOW_SIMULATOR=false` and `REQUIRE_SIMULATOR_AUTH=true`.
3. **Releases.** The 19 December 2026 handoff lists #15 (`ccd188e`) as production and #14 (`7c272ab`) as the immediate rollback. Nhật Anh stores #11 (`976d013`) and #7 (`6a1d087`) offline. Each release needs a ZIP, manifest, SHA-256 checksums, cache policy and S3 metadata. The internal archive excludes browser profiles, session data and `.env` files.
4. **Test configuration.** The demo copy needs to be detached from Sydney settings. With `VITE_USE_MOCK=true`, the application should use mock data only. The CDK environment will use a separate build based on its own stack outputs.

Nhật Anh is responsible for the test end time and build archive location. Duy reviews the S3 object versions needed for rollback.

### When can CloudFront stop serving traffic?

The `OmniInbox-Manual` distribution (`E39MR637G1IOL4`) uses OAC for private S3 access and routes `/prod/*` to the REST API. Duy needs to reconcile Portal traffic and pending Telegram updates. Once the demo stops serving traffic, Duy and Vĩ can review detaching `omniinbox-prod-web-acl` and wait for CloudFront to finish updating. The OAC stays until no distribution references it. CloudFront Free remains a proposal. Duy reported WAF metrics in `us-east-1` with no separate logging destination.

Release #15 replaced `index.html`, added 7 assets and reused 5 from #14 without introducing new AWS services. CloudFront passed **28/28** checks at each test location on 19 December 2026. Nhật Anh checks **13/13 files** per release against each manifest. Duy reviews object versions and delete markers in `omniinbox-frontend-sydney-k7m2`. Each shared asset counts once in the inventory. All 12 assets from #14 remain available for open tabs and rollback.

### Identify when each log source stops

Duy and Hoài Nam need to reconcile the queues before retiring WebSocket and Outbound. The handoff to Trung Nam includes sanitized settings, the last event time and the result for each source. Duy suggests allowing **2–5 minutes** to observe late logs. If new events arrive, the team keeps the Log Group and checks its source again.

| Source | Planned stopping point | Verification |
|---|---|---|
| Telegram and Ingest | Stop new updates from `/prod/webhook/telegram` before retiring the distribution. Reconcile pending updates and unfinished replies. | Check that sanitized `getWebhookInfo` shows an empty URL and zero pending updates, and that Ingest receives no new messages. Do not discard pending updates by default. |
| `OmniInbox-WebSocket-API` · `zfvwpb2tz1/prod` | After Portal and Simulator sessions close, wait for Normalizer and API Handler to stop sending via `WS_ENDPOINT`. Match `$connect`, `$disconnect` and `$default` to `omni-ws-handler`. | Check the stage and integrations before retiring the Lambda. Review access logs, execution logs if present and Lambda logs. Review `ManageConnections` permissions with Vĩ. |
| `omni-outbound-sender` | Wait until the final reply completes, CloudFront stops forwarding and REST stops invoking the function through `POST /messages/reply`. | Check the integration, invoke permissions and last Outbound log event before handing off the DynamoDB tables. |

### Reconcile SQS and the DLQ {#queues}

Hoài Nam and Vĩ need to match each resource name, ARN, account, Region and `prod` stage. The handoff includes stage settings, Lambda package hashes, sanitized logs and queue state. Duy checks `SENDING` and `UNKNOWN` messages against the history to avoid duplicate sends.

1. **Batch review.** Hoài Nam checks visible, delayed and in-flight counts and message age at several points against the batch logs. If a message is unresolved, the team keeps the consumer and agrees on how to handle it before the **four-day** source queue or **14-day** DLQ retention period expires. The plan excludes purge and redrive.
2. **Event Source Mapping.** Once the records reconcile, Hoài Nam can consider stopping polling on mapping `ref-153b4a7d`. Removal requires a `Disabled` state and completion of all prior invocations. Verification covers both the SQS source and the `omni-message-normalizer` target.

### Retire services in dependency order {#services}

1. **REST API and Lambda.** Once CloudFront stops using the origin, Hoài Nam checks domain mappings and other stages of `OmniInbox-REST-API`. Demo-specific integrations come before `omni-api-handler`, `omni-message-normalizer` and `omni-webhook-ingest`. Duy owns WebSocket and Outbound. Each function needs a review of triggers, callers, aliases, versions and invoke permissions before IAM review.
2. **SQS.** After all message moves and retries finish, the proposed order is `omni-inbound-queue` followed by `omni-inbound-dlq`. The DLQ stays until every failure has been resolved or archived and no source queue references it. Hoài Nam checks both names in SQS.
3. **DynamoDB.** Once all writers have stopped, including WebSocket and Outbound, Hoài Nam and Vĩ review PITR, AWS Backup, exports, cross-Region copies and recoverability. The proposed sequence for approved tables is `OmniWSConnections` → `OmniIdempotency` → `OmniMessages` → `OmniConversations`. Review `gsi-all-by-time` with its parent table. Each retained copy needs a retention period and estimated cost.

## 2. Two Alarms, Metric Filter and SNS Topic {#monitoring}

Once writers stop and the required evidence is archived, Trung Nam plans to retire the **two Alarms → Metric Filter → seven Log Groups in part 3 → SNS Topic**, in that order.

| Resource and purpose | Dependencies | Evidence to retain | Proposed removal criteria | Verification |
| --- | --- | --- | --- | --- |
| `OmniInbox-DLQ-Messages-Alarm` detects messages in the DLQ | `omni-inbound-dlq` → `AWS/SQS/ApproximateNumberOfMessagesVisible` → Alarm → `omni-alert-topic` | Details, History, action and queue disposition. Maximum ≥ 1 for 1 of 1 one-minute periods. | Retire this Alarm once Hoài Nam has reconciled the DLQ and the team has saved its history. | Search **All alarms** for the exact name. Record the result and timestamp. |
| `OmniInbox-Normalizer-Failures-Alarm` detects normalization failures | Metric Filter → `OmniInbox/NormalizerFailures` → Alarm → same SNS Topic | Details, History, action and both redacted emails from 14 December. Sum ≥ 1 for 1 of 1 five-minute periods. | Retire this Alarm after the final review and before its Metric Filter. | Search for the exact Alarm name and record the result. |
| Metric Filter `NormalizerFailures` counts failure events | `/aws/lambda/omni-message-normalizer` → filter → metric used by the Alarm above | Pattern `"[NORMALIZER_FAILURE]"`, namespace, metric name, value 1 and default 0. | Remove the filter from its Log Group once the Alarm no longer uses the metric and before retiring the logs. | Check the filter list on that Log Group before deleting the group. |
| SNS Topic `omni-alert-topic` delivers email alerts | Both Alarms, email subscriptions and any other publisher using this ARN | ARN, protocol, subscription status, timestamp and actual delivery evidence if available. Mask addresses. | Review the Topic last, after confirming there are no other publishers, subscriptions to retain or pending deliveries. | Look up the Topic and check **Subscriptions** for its former ARN. Record any shared resources requiring follow-up. |

At the 5.3.7 check, both Alarms showed **OK** with actions enabled and SNS showed a **Confirmed** subscription. The mailbox received both **Normalizer Alarm** emails on 14 December. Match the transitions at 21:21:47 and 22:29:47 (UTC+7) against [section 5.4.3](../4-testing-demo/3-deduplication-retry-dlq/). The team created the **DLQ Alarm** on 17 December. Its transition and email still need separate evidence. Both Alarms treat missing data as **not breaching**.

## 3. Seven Log Groups

The same two checks apply to all seven Log Groups in Sydney.

- **Before retirement**, the owner confirms that the writer has stopped and the archived excerpt can be read. Normalizer also requires the Metric Filter check in part 2. Any additional API Gateway execution logs need a separate inventory and retention review.
- **During verification**, Trung Nam will look up each full name under **CloudWatch → Logs → Log Management**. A recreated Log Group calls for a review of the active writer before continuing.

| Log Group | Purpose | Dependency to retire first | Evidence to retain |
| --- | --- | --- | --- |
| `/aws/lambda/omni-webhook-ingest` | Webhook intake | Hoài Nam, Duy · `omni-webhook-ingest` · Webhook, Simulator | `QUEUED` responses and R1810 Ingest REPORT records, with R1809 kept separately for comparison |
| `/aws/lambda/omni-message-normalizer` | Message batch processing | Hoài Nam · `omni-message-normalizer` · SQS event source mapping, Metric Filter | R1810 and R1809 REPORT records by run, batch outcomes and retry logs from 14 December |
| `/aws/lambda/omni-api-handler` | REST request handling | Hoài Nam · `omni-api-handler` · REST API prod | One QA request with timestamp, outcome and duration |
| `/aws/lambda/omni-ws-handler` | WebSocket connection handling | Duy · `omni-ws-handler` · WebSocket API prod | Connection and disconnect outcomes, status and timestamps |
| `/aws/lambda/omni-outbound-sender` | Outbound replies | Duy · `omni-outbound-sender` · Outbound integration | QA delivery outcome and any retry errors |
| `/aws/apigateway/omniinbox-rest-api-prod` | REST access logs | Hoài Nam · `prod` stage of OmniInbox-REST-API removed or its access log destination changed | Sample GET, resourcePath, status, responseLatency and integrationLatency |
| `/aws/apigateway/omniinbox-ws-api-prod` | WebSocket access logs | Duy · `prod` stage of OmniInbox-WebSocket-API removed or its access log destination changed | Sample routeKey, eventType, status and timestamp |

## 4. Shared resources and retention periods {#review}

Trung Nam records each owner’s decision in `docs/BangTaiNguyen.md`. The review procedure and open questions are in `docs/CleanUp.md`.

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

### Separate manual and CDK resources

Section 5.6 is limited to `manual-demo`. Stacks, resources retained by stack policies and CDK bootstrap resources belong to **section 5.7.3**, maintained by Vĩ. If present, `CDKToolkit`, asset buckets, ECR repositories and shared IAM Roles remain in place pending a dependency review across stacks. Retained resources and copies still need cost tracking.

## 5. Final verification checklist {#checklist}

These items define a future review. The team has recorded no cleanup results.

- [ ] **Scope.** Each entry has a name or redacted ARN, account, Region, owner, decision and rationale. Hoài Nam confirms how C2 and C5–C8 map to backend tasks before the team approves the plan.
- [ ] **Data.** Nhật Anh checks the builds, R3 journal and MF-06 evidence. Hoài Nam reconciles both queues, backups and unresolved messages.
- [ ] **Traffic.** Duy checks the webhook, WebSocket, Outbound, CloudFront and OAC associations. Vĩ reviews WAF associations, including Amplify, and remaining users of Cognito, Parameter Store and IAM.
- [ ] **Monitoring.** Trung Nam reconciles all 11 resources and checks for recreated Log Groups, active subscriptions and remaining SNS publishers. Audit logs follow a separate retention schedule.
- [ ] **Residual resources.** Each owner matches names or ARNs in the service console to the inventory. Resource Groups and Tag Editor provide an additional check for tagged resources. Each retained item needs an owner and a review date.
- [ ] **Costs.** Vĩ compares new usage after T0 with late charges and ongoing storage costs. The monthly bill can still include usage from before T0.

The review record should include each result, the time and time zone, the reviewer and a link to sanitized evidence.

Deleting a Log Group permanently deletes its stored log events. Deleting an SNS Topic also deletes its subscriptions. [AWS CloudWatch Logs](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_DeleteLogGroup.html) · [Amazon SNS](https://docs.aws.amazon.com/sns/latest/api/API_DeleteTopic.html)
