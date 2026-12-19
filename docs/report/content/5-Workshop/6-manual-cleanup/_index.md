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

This section explains how to remove the resources created in [section 5.3](../3-manual-deployment/) after the workshop. For OmniInbox, first stop incoming traffic, then account for queued messages before retiring storage and monitoring.

> **Note.** The `manual-demo` environment remains available for the demonstration and for checking the test results. The steps below describe the procedure. No AWS resources or test records were deleted as part of this section.

{{< cleanup-flow >}}

## 1. Prepare for cleanup {#evidence}

1. Open the [AWS Management Console](https://console.aws.amazon.com/), verify the account and select **Asia Pacific (Sydney)** (`ap-southeast-2`). Use the **Global** scope for CloudFront and its Web ACL.
2. Match resource names to the configuration you created during the workshop. Keep any resource that another service uses or whose scope you cannot verify.
3. Save the conversation history, [test results](../4-testing-demo/) and backups you may need for recovery. Check that you can read the archived data before continuing.

| Data | What to check |
| --- | --- |
| CloudWatch Logs | The seven Log Groups in [section 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/#monitoring) retain events for **7 days**. Export the events you need before they expire. |
| Performance and alerts | Keep separate CSV files for R1809 and R1810, Lambda `REPORT` lines, Alarm history and SNS emails. Redact identifiers before sharing. |
| Frontend | Check the build, manifest, SHA-256 checksums and S3 object metadata. Keep assets shared with the rollback release until the rollback window closes. |
| DynamoDB | Review conversations, messages, deduplication keys and any backups or exports. The nine records for three test conversations remain in the demonstration environment. |

## 2. Stop incoming messages {#traffic}

1. In **Customer Simulator**, select **Dừng đo** (Stop measuring) if a measurement is running. Export the sender and receiver CSV files. Stop sending test messages from simulated channels.
2. In **Agent Portal**, reopen the history for messages marked `SENDING` or `UNKNOWN`. Check each `messageId` before ending the session to avoid duplicate sends. Sign out and close the Portal and Simulator tabs.
3. For a dedicated workshop bot, remove the Telegram webhook configured in [section 5.3.4](../3-manual-deployment/4-telegram-websocket/). Preserve pending updates. Check `getWebhookInfo` and reconcile `pending_update_count` with the logs for `omni-webhook-ingest`.
4. Check other sources of REST API traffic. Continue only after Ingest stops receiving new requests and you can account for every outstanding reply.

**Keep the Normalizer Lambda function, WebSocket, CloudWatch and SNS running while you check the queues.** Removing Normalizer too early can leave messages already accepted by Ingest in SQS.

## 3. Check Amazon SQS and the DLQ {#queues}

1. Open **Amazon SQS → Queues**, select `omni-inbound-queue` and open **Monitoring**.
2. Check visible, in-flight and delayed messages using `ApproximateNumberOfMessagesVisible`, `ApproximateNumberOfMessagesNotVisible` and `ApproximateNumberOfMessagesDelayed`. Compare several periods with the Normalizer logs for each batch.
3. Open `omni-inbound-dlq`. If failed messages remain, pause here to preserve and investigate each one as described in [section 5.4.3](../4-testing-demo/3-deduplication-retry-dlq/). Do not use **Purge** to empty the queue.
4. Once all messages have been processed or preserved, open **Lambda → Functions → omni-message-normalizer**. Under **Configuration → Triggers**, select the `omni-inbound-queue` trigger and choose **Disable**. Wait for the `Disabled` state and for active invocations to finish before removing the trigger.

**Expected result.** The queue receives no new messages, no batches are in progress and no Event Source Mapping connects the queue to Normalizer. The retention periods in [section 5.3.2](../3-manual-deployment/2-dynamodb-sqs-dlq/) are 4 days for the source queue and 14 days for the DLQ.

## 4. Remove application services {#services}

### CloudFront, AWS WAF and S3

1. Under **CloudFront → Distributions**, select `OmniInbox-Manual`. Check the two origins, the S3 frontend bucket and the REST API that handles `/prod/*`.
2. When you no longer need the demo, choose **Disable** and wait for the CloudFront update to finish. Detach the workshop Web ACL, wait for the change to propagate and select **Delete** for the disabled distribution. See [AWS guidance on deleting a distribution](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/HowToDeleteDistribution.html).
3. In **AWS WAF**, review the resources associated with `omniinbox-prod-web-acl`. Only [delete the Web ACL](https://docs.aws.amazon.com/waf/latest/developerguide/web-acl-deleting.html) once every association has been removed. The demonstration environment retains this Web ACL because its Amplify associations could not be verified.
4. Check the **Origin Access Control (OAC)** configured in [section 5.3.6](../3-manual-deployment/6-s3-cloudfront-waf/). Delete the OAC only after all distributions have stopped using it.
5. In **Amazon S3 → General purpose buckets**, select the frontend bucket `omniinbox-frontend-sydney-k7m2`. After verifying the archive and object versions, choose **Empty** and then **Delete** if the bucket is dedicated to this workshop.

> **Warning.** [Emptying a bucket](https://docs.aws.amazon.com/AmazonS3/latest/userguide/empty-bucket.html) can remove earlier object versions as well. The CloudTrail log bucket has a separate retention check in step 6.

### API Gateway and Lambda

1. Open **API Gateway → APIs**. Review the `prod` stage, domain mappings, integrations and other stages of `OmniInbox-WebSocket-API` and `OmniInbox-REST-API`. For an API dedicated to the workshop, select it and choose **Delete**. Preserve shared APIs and any stages outside the workshop.
2. Open **Lambda → Functions** and check the triggers and invoke permissions for each function below. Once a function has no remaining callers or active invocations, select it and choose **Actions → Delete**.
3. Check the remaining APIs, Lambda functions and invoke permissions. Keep the IAM Roles until all dependent services have stopped using them.

| Lambda function | Dependencies to check |
| --- | --- |
| `omni-webhook-ingest` | Telegram webhook, Simulator and REST API |
| `omni-message-normalizer` | SQS Event Source Mapping and active batches |
| `omni-api-handler` | REST routes and conversation updates |
| `omni-ws-handler` | WebSocket routes `$connect`, `$disconnect` and `$default` |
| `omni-outbound-sender` | `POST /messages/reply` and outbound Telegram replies |

### SQS and DynamoDB

1. In **Amazon SQS → Queues**, check retries and redrive tasks again. Once they finish, [delete the source queue](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/step-delete-queue.html) `omni-inbound-queue` first. Delete `omni-inbound-dlq` only after reconciling failed messages and verifying that no source queue references the DLQ.
2. Open **DynamoDB → Tables**. Check writers, backups and exports for each table. Compare **Point-in-time recovery (PITR)** for `OmniMessages` and `OmniConversations` with the settings in section 5.3.2. Keep any table whose history you still need.
3. For eligible workshop tables, select `OmniWSConnections`, `OmniIdempotency`, `OmniMessages` and `OmniConversations` in turn and choose **Delete** for each table. Review the `gsi-all-by-time` index with `OmniConversations`.

### Amazon Cognito and Parameter Store

1. Open **Amazon Cognito → User pools → omniinbox-agent-pool**. Check the two test accounts, the `omniinbox-web-client` App Client, the domain and any applications still using the User Pool. Remove dedicated resources only after disconnecting their integrations. Check [deletion protection](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-deletion-protection.html) before considering User Pool removal.
2. In **Systems Manager → Parameter Store**, search for `/omniinbox/prod/` and check each parameter below. Choose **Delete** only for unused parameters. Keep secret values out of screenshots and reports.

| Parameter | Prerequisite for deletion |
| --- | --- |
| `webhook_secret` | The Telegram webhook and Ingest have stopped using it. |
| `origin_verify_secret` | CloudFront, Ingest, API Handler and Outbound no longer use the origin verification value. |
| `telegram_bot_token` | The webhook and Outbound have stopped, and no other application shares the bot. |

## 5. Clean up Amazon CloudWatch and Amazon SNS {#monitoring}

### Delete the Alarms and Metric Filter

1. Go to **CloudWatch → Alarms → All alarms**. Open **History** for each Alarm and save the state transitions needed to match the SNS emails.
2. Select `OmniInbox-DLQ-Messages-Alarm` and `OmniInbox-Normalizer-Failures-Alarm` from [section 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/#dlq-alarm). Choose **Actions → Delete** and check the Alarm list again.
3. Open **Logs → Log Management → /aws/lambda/omni-message-normalizer**. Under **Metric filters**, select `NormalizerFailures` and choose **Delete**. Verify that the filter no longer appears in the Log Group.

### Delete the Log Groups and SNS Topic

1. In **Log Management**, find the Log Groups below. Open each Log Group and check **Last event time** under **Log streams**. Once you have verified the archived logs, return to the list, select the Log Group and choose **Actions → Delete log group(s)**.

| Source | Log Group |
| --- | --- |
| Ingest Lambda | `/aws/lambda/omni-webhook-ingest` |
| Normalizer Lambda | `/aws/lambda/omni-message-normalizer` |
| API Handler Lambda | `/aws/lambda/omni-api-handler` |
| WebSocket Lambda | `/aws/lambda/omni-ws-handler` |
| Outbound Lambda | `/aws/lambda/omni-outbound-sender` |
| REST API | `/aws/apigateway/omniinbox-rest-api-prod` |
| WebSocket API | `/aws/apigateway/omniinbox-ws-api-prod` |

2. Cross-check the [inventory in Section 5.4.2](../4-testing-demo/2-auth-access-security/). In addition to the five Lambda log groups and two API Gateway access log groups, check the REST API and WebSocket execution log groups separately. At the time of review, eight of the nine log groups had **Retention** set to **1 week**. The WebSocket execution log group had no automatic expiry.
3. After stopping the log sources, look up each name again. If a log group reappears, check which Lambda function or stage is still writing logs.
4. Go to **Amazon SNS → Topics** and open `omni-alert-topic`. Check its publishers and subscriptions. If only the two retired Alarms used this Topic and no notifications are pending, choose **Delete**. Review **Topics** and **Subscriptions** again.

> **Note.** [Deleting a Log Group](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_DeleteLogGroup.html) removes its stored log events. [Deleting an SNS Topic](https://docs.aws.amazon.com/sns/latest/api/API_DeleteTopic.html) also removes its subscriptions.

## 6. Review remaining resources and costs {#review}

### IAM and CloudTrail

1. Open **IAM → Roles** and match `omni-ingest-role`, `omni-normalizer-role`, `omni-api-role`, `omni-ws-role` and `omni-outbound-role` to the [IAM configuration](../3-manual-deployment/1-cognito-ssm-iam/). Check service references and recent use before [deleting a Role](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_manage_delete.html) dedicated to a Lambda function.
2. Keep `omni-apigw-cloudwatch-role` because **API Gateway → Settings** in Sydney uses this Role at the account and Region level. Leave AWS managed policies intact.
3. Open **CloudTrail → Trails → omniinbox-prod-trail** in Sydney. Verify delivery of the last management event to S3 as described in [section 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/#cloudtrail). Consider removing a dedicated workshop trail only when you no longer need to record events.
4. [Deleting a trail leaves its logs in S3](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-delete-trails-console.html). Keep `aws-cloudtrail-logs-<ACCOUNT_ID>-c61a9bdc` until the retention period ends. Check for other writers, object versions, delete markers and incomplete multipart uploads before retiring the bucket.

### Verify the outcome {#checklist}

| Where to check | Expected result |
| --- | --- |
| Each service console | Resources selected for removal no longer appear. Shared resources are still available. |
| CloudWatch and SNS | Retired sources produce no new logs. Workshop Alarms, the Metric Filter and dedicated subscriptions are no longer active. |
| S3, DynamoDB and AWS Backup | Each retained copy has a purpose, a retention period and a storage cost to track. |
| Billing and Cost Management | Once billing data updates, review **Bills** and **Cost Explorer** if enabled. Separate new usage from late charges and remaining storage costs. |

Consider checking again after **24 hours** and **48 hours**, then compare the final bill. The monthly total may include usage from before cleanup. Keep `OmniInbox-Monthly-Budget` (USD 10 per month) through reconciliation and leave the shared account budget unchanged.

This procedure covers manually created resources only. Stacks, resources retained by stack policies and bootstrap resources such as `CDKToolkit` fall under **section 5.7.3**.
