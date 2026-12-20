---
title: "Monitoring & CloudTrail"
date: 2026-12-08
weight: 7
chapter: false
pre: " <b> 5.3.7 </b> "
draft: false
params:
  owner: "Trung Nam"
  contributors: ["Vi"]
  report_section: "5.3.7"
---

CloudWatch tracks message processing, and Amazon SNS sends email alerts. When investigating an error, use AWS CloudTrail to check which configuration changes occurred around the same time.

[Lambda Log Groups](#lambda-log-groups) · [SNS](#sns-alerts) · [DLQ alarm](#dlq-alarm) · [Metric Filter](#normalizer-metric-filter) · [Normalizer alarm](#normalizer-alarm) · [REST API](#rest-access-logging) · [WebSocket](#websocket-access-logging) · [CloudTrail](#cloudtrail)

## Monitor message processing with Amazon CloudWatch and Amazon SNS {#monitoring}

If a message does not appear in the Portal, you can trace it through the Ingest logs, the SQS queue and the Normalizer logs. In this section, you will configure CloudWatch to monitor these stages and use Amazon SNS to receive email when Normalizer reports an error or a message appears in the DLQ.

### 1. Create five Lambda log groups {#lambda-log-groups}

In **Asia Pacific (Sydney)** (`ap-southeast-2`), create a Log Group for each Lambda function and set **Retention** to **1 week**. Separate Log Groups let you inspect each stage of message processing independently.

#### Open Amazon CloudWatch

1. Open the [AWS Management Console](https://console.aws.amazon.com/). Enter <code data-copy>CloudWatch</code> in the search bar at the top of the page. Under **Services**, choose **CloudWatch**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-01-cw-search.png" alt="The CloudWatch result under Services in the AWS Console" >}}

2. In the upper-right corner, check that the Region is **Asia Pacific (Sydney)** (<code data-copy>ap-southeast-2</code>). In the left navigation pane, expand **Logs** and choose **Log Management**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-02-cw-logs.png" alt="The Sydney Region and Log Management in the navigation pane" >}}

#### Log group names for the five Lambda functions

| Lambda | Log group | Retention |
| --- | --- | --- |
| <code data-copy>omni-api-handler</code> | <code data-copy>/aws/lambda/omni-api-handler</code> | **1 week** |
| <code data-copy>omni-message-normalizer</code> | <code data-copy>/aws/lambda/omni-message-normalizer</code> | **1 week** |
| <code data-copy>omni-outbound-sender</code> | <code data-copy>/aws/lambda/omni-outbound-sender</code> | **1 week** |
| <code data-copy>omni-webhook-ingest</code> | <code data-copy>/aws/lambda/omni-webhook-ingest</code> | **1 week** |
| <code data-copy>omni-ws-handler</code> | <code data-copy>/aws/lambda/omni-ws-handler</code> | **1 week** |

In **Log Management**, search for each name in the table. If the log group exists, open it and check **Retention**. If needed, choose **Edit retention setting**, select **1 week** and save. Choose **Create log group** only for names that are missing.

#### Create the omni-webhook-ingest Log Group {#log-group-webhook-ingest}

1. On the **Log groups** tab, choose **Create log group** in the upper-right corner.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="The Create log group button in the upper-right corner" >}}

2. In **Log group name**, enter <code data-copy>/aws/lambda/omni-webhook-ingest</code>. Check that the part after <code data-copy>/aws/lambda/</code> matches the function name in the table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-04-cw-name.png" alt="The Log group name field for the omni-webhook-ingest function" >}}

3. Below the group name field, open **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-05-cw-retention-menu.png" alt="The Retention setting dropdown below the group name" >}}

4. Choose **1 week (7 days)** to set a seven-day retention period.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-06-cw-retention-week.png" alt="The 1 week (7 days) option in the retention list" >}}

5. Check that **Retention setting** is **1 week (7 days)** and **Log class** is **Standard**. Leave **KMS key ARN** blank and keep **Deletion protection** at its default setting.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-07-cw-class.png" alt="The form showing seven-day retention, Standard, the KMS field, and Deletion protection" >}}

6. Scroll to the bottom of the form and choose **Create**. When you return to the **Log groups** tab, find <code data-copy>/aws/lambda/omni-webhook-ingest</code> in the list.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-08-cw-submit.png" alt="The Create button at the bottom of the log group form" >}}

#### Create the omni-api-handler Log Group {#log-group-api-handler}

1. On the **Log groups** tab, choose **Create log group** in the upper-right corner.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="The Create log group button in the upper-right corner" >}}

2. In **Log group name**, enter <code data-copy>/aws/lambda/omni-api-handler</code>. Check that the part after <code data-copy>/aws/lambda/</code> matches the function name in the table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-02-name.png" alt="The Log group name field for the omni-api-handler function" >}}

3. Below the group name field, open **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-03-retention.png" alt="The Retention setting dropdown below the group name" >}}

4. Choose **1 week (7 days)** to set a seven-day retention period.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-04-seven-days.png" alt="The 1 week (7 days) option in the retention list" >}}

5. Check that **Retention setting** is **1 week (7 days)** and **Log class** is **Standard**. Leave **KMS key ARN** blank and keep **Deletion protection** at its default setting.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-05-standard.png" alt="The form showing seven-day retention, Standard, the KMS field, and Deletion protection" >}}

6. Scroll to the bottom of the form and choose **Create**. When you return to the **Log groups** tab, find <code data-copy>/aws/lambda/omni-api-handler</code> in the list.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-06-submit.png" alt="The Create button at the bottom of the log group form" >}}

#### Create the omni-message-normalizer Log Group {#log-group-message-normalizer}

1. On the **Log groups** tab, choose **Create log group** in the upper-right corner.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="The Create log group button in the upper-right corner" >}}

2. In **Log group name**, enter <code data-copy>/aws/lambda/omni-message-normalizer</code>. Check that the part after <code data-copy>/aws/lambda/</code> matches the function name in the table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-02-name.png" alt="The Log group name field for the omni-message-normalizer function" >}}

3. Below the group name field, open **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-03-retention.png" alt="The Retention setting dropdown below the group name" >}}

4. Choose **1 week (7 days)** to set a seven-day retention period.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-04-seven-days.png" alt="The 1 week (7 days) option in the retention list" >}}

5. Check that **Retention setting** is **1 week (7 days)** and **Log class** is **Standard**. Leave **KMS key ARN** blank and keep **Deletion protection** at its default setting.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-05-standard.png" alt="The form showing seven-day retention, Standard, the KMS field, and Deletion protection" >}}

6. Scroll to the bottom of the form and choose **Create**. When you return to the **Log groups** tab, find <code data-copy>/aws/lambda/omni-message-normalizer</code> in the list.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-06-submit.png" alt="The Create button at the bottom of the log group form" >}}

#### Create the omni-outbound-sender Log Group {#log-group-outbound-sender}

1. On the **Log groups** tab, choose **Create log group** in the upper-right corner.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="The Create log group button in the upper-right corner" >}}

2. In **Log group name**, enter <code data-copy>/aws/lambda/omni-outbound-sender</code>. Check that the part after <code data-copy>/aws/lambda/</code> matches the function name in the table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-02-name.png" alt="The Log group name field for the omni-outbound-sender function" >}}

3. Below the group name field, open **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-03-retention.png" alt="The Retention setting dropdown below the group name" >}}

4. Choose **1 week (7 days)** to set a seven-day retention period.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-04-seven-days.png" alt="The 1 week (7 days) option in the retention list" >}}

5. Check that **Retention setting** is **1 week (7 days)** and **Log class** is **Standard**. Leave **KMS key ARN** blank and keep **Deletion protection** at its default setting.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-05-standard.png" alt="The form showing seven-day retention, Standard, the KMS field, and Deletion protection" >}}

6. Scroll to the bottom of the form and choose **Create**. When you return to the **Log groups** tab, find <code data-copy>/aws/lambda/omni-outbound-sender</code> in the list.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-06-submit.png" alt="The Create button at the bottom of the log group form" >}}

#### Create the omni-ws-handler Log Group {#log-group-ws-handler}

1. On the **Log groups** tab, choose **Create log group** in the upper-right corner.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="The Create log group button in the upper-right corner" >}}

2. In **Log group name**, enter <code data-copy>/aws/lambda/omni-ws-handler</code>. Check that the part after <code data-copy>/aws/lambda/</code> matches the function name in the table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-02-name.png" alt="The Log group name field for the omni-ws-handler function" >}}

3. Below the group name field, open **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-03-retention.png" alt="The Retention setting dropdown below the group name" >}}

4. Choose **1 week (7 days)** to set a seven-day retention period.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-04-seven-days.png" alt="The 1 week (7 days) option in the retention list" >}}

5. Check that **Retention setting** is **1 week (7 days)** and **Log class** is **Standard**. Leave **KMS key ARN** blank and keep **Deletion protection** at its default setting.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-05-standard.png" alt="The form showing seven-day retention, Standard, the KMS field, and Deletion protection" >}}

6. Scroll to the bottom of the form and choose **Create**. When you return to the **Log groups** tab, find <code data-copy>/aws/lambda/omni-ws-handler</code> in the list.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-06-submit.png" alt="The Create button at the bottom of the log group form" >}}

#### Verify the log groups

1. After creating all five groups, return to the **Log groups** tab and enter <code data-copy>/aws/lambda/omni-</code> in the filter box. Compare the five matches with the names in the table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-09-cw-filter.png" alt="The OmniInbox prefix filter and five matching log groups" >}}

2. Check the **Retention** column. All five rows should show **1 week**. Check the **Log class** column to confirm that all five groups use **Standard**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-10-cw-result.png" alt="The five Lambda log groups and the 1 week retention setting for each" >}}

### 2. Create a topic and subscription in Amazon SNS {#sns-alerts}

Create one SNS topic for both CloudWatch alarms. Use an email address you can access to confirm the subscription.

#### Open Amazon SNS

1. Enter <code data-copy>SNS</code> in the AWS Management Console search box. Under **Services**, choose **Simple Notification Service**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-01-sns-search.png" alt="Simple Notification Service in the AWS Console search results" >}}

2. In the Amazon SNS navigation pane, choose **Topics**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-02-sns-topics.png" alt="Topics in the Amazon SNS navigation pane" >}}

#### Create a Standard topic

1. On the **Topics** page, choose **Create topic**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-03-sns-create-topic.png" alt="Create topic button on the Topics page" >}}

2. Under **Details**, choose **Standard** for **Type**. For **Name**, enter <code data-copy>omni-alert-topic</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-04-sns-topic-details.png" alt="Standard selected as Type and omni-alert-topic entered as Name" >}}

3. Scroll to the bottom of the page and choose **Create topic**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-05-sns-topic-submit.png" alt="Create topic button at the bottom of the form" >}}

#### Subscribe an email address to alerts

1. Open the <code data-copy>omni-alert-topic</code> topic. On the **Subscriptions** tab, choose **Create subscription**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-06-sns-add-subscription.png" alt="Create subscription button on the omni-alert-topic Subscriptions tab" >}}

2. Check that the **Topic ARN** points to <code data-copy>omni-alert-topic</code>. For **Protocol**, choose **Email**. For **Endpoint**, enter the email address that will receive alerts.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-07-sns-protocol-endpoint.png" alt="Email protocol and the Endpoint field with an example address" >}}

3. Choose **Create subscription**. In the inbox for the address you entered, open the Amazon SNS confirmation email and choose **Confirm subscription**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-08-sns-subscription-submit.png" alt="Create subscription button and the confirmation reminder" >}}

4. Return to the topic’s **Subscriptions** tab and refresh the page. Verify that **Status** shows **Confirmed** and **Protocol** shows **EMAIL**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-09-sns-subscription-confirmed.png" alt="Confirmed EMAIL subscription on omni-alert-topic" >}}

### 3. Create a CloudWatch alarm for the DLQ {#dlq-alarm}

This alarm monitors `omni-inbound-dlq` from [section 5.3.2](../2-dynamodb-sqs-dlq/). When the **Maximum** of `ApproximateNumberOfMessagesVisible` reaches at least 1 in a one-minute period, the alarm enters the `ALARM` state and sends a notification through SNS.

#### Select the DLQ metric

1. In CloudWatch, open **Alarms** and choose **Create alarm**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-01-dlq-create-alarm.png" alt="Create alarm button in CloudWatch" >}}

2. Under **Data source**, choose **Metrics**. For **Type**, choose **Classic**, then choose **Select metric**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-02-dlq-select-metric.png" alt="Metrics and Classic options with the Select metric button" >}}

3. On the **Browse** tab, scroll through **AWS namespaces** and choose **SQS**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-03-dlq-sqs-namespace.png" alt="SQS in the AWS namespaces list" >}}

4. Choose **Queue Metrics** to browse metrics by **QueueName**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-04-dlq-queue-metrics.png" alt="Queue Metrics in the SQS namespace" >}}

5. Select the row with <code data-copy>omni-inbound-dlq</code> as **QueueName** and <code data-copy>ApproximateNumberOfMessagesVisible</code> as **Metric name**. Choose **Select metric** at the bottom of the dialog.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-05-dlq-visible-metric.png" alt="Selected metric for omni-inbound-dlq" >}}

#### Set the threshold and SNS action

1. Set **Statistic** to **Maximum** and **Period** to **1 minute**. Under **Conditions**, choose **Static**, select **Greater/Equal**, and enter <code data-copy>1</code> as the threshold.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-06-dlq-conditions.png" alt="Maximum over 1 minute and a Greater/Equal threshold of 1" >}}

2. Expand **Additional configuration**. Set **Datapoints to alarm** to **1 out of 1** and **Missing data treatment** to **Treat missing data as good (not breaching threshold)**. Choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-07-dlq-missing-data.png" alt="Datapoints to alarm, Missing data treatment, and the Next button" >}}

3. In **Configure actions**, keep **In alarm** selected. Choose **Select an existing SNS topic**, select <code data-copy>omni-alert-topic</code>, then scroll down and choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-08-dlq-sns-action.png" alt="In alarm notification to omni-alert-topic" >}}

#### Name and verify the alarm

1. In **Add alarm details**, enter <code data-copy>OmniInbox-DLQ-Messages-Alarm</code> for **Alarm name**, then choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-09-dlq-alarm-name.png" alt="Alarm name field and the Next button" >}}

2. In **Preview and create**, verify the **Greater/Equal 1** threshold, **1 out of 1** datapoints, and the **In alarm** notification to <code data-copy>omni-alert-topic</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-10-dlq-preview.png" alt="Preview showing the alarm conditions and SNS action" >}}

3. Scroll to the bottom of the page and choose **Create alarm**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-11-dlq-submit.png" alt="Create alarm button at the bottom of Preview and create" >}}

4. Under **Alarms**, open <code data-copy>OmniInbox-DLQ-Messages-Alarm</code> and check the **Details** tab. The screenshot shows **OK** for **State** and **Actions enabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-12-dlq-details.png" alt="DLQ alarm details showing an OK state" >}}

### 4. Create a metric filter for normalizer failures {#normalizer-metric-filter}

The metric filter counts each new log event containing <code data-copy>[NORMALIZER_FAILURE]</code>. CloudWatch uses this metric to evaluate the alarm in the next section.

#### Open Metric filters

1. In CloudWatch, go to **Logs** → **Log Management**, then search for and open <code data-copy>/aws/lambda/omni-message-normalizer</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-01-normalizer-log-group.png" alt="The omni-message-normalizer Log Group search result" >}}

2. On the Log Group details page, open the **Metric filters** tab.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-02-normalizer-filter-tab.png" alt="The Log Group’s Metric filters tab" >}}

3. Choose **Create metric filter**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-03-normalizer-create-filter.png" alt="Create metric filter button" >}}

#### Enter and test the filter pattern

1. For **Filter pattern**, enter <code data-copy>"[NORMALIZER_FAILURE]"</code> with the quotation marks. Under **Test pattern**, choose **Custom log data**. Enter <code data-copy>ERROR [NORMALIZER_FAILURE] Sample normalization error</code> and <code data-copy>INFO Sample message processed</code> on separate lines, then choose **Test pattern**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-04-normalizer-pattern.png" alt="Filter pattern with two lines of custom log data" >}}

2. Check **Results**. Only the line with <code data-copy>[NORMALIZER_FAILURE]</code> matches the pattern. Scroll down and choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-05-normalizer-pattern-result.png" alt="Test pattern matches exactly one of the two sample log lines" >}}

#### Assign the metric and verify the result

1. In **Assign metric**, enter <code data-copy>NormalizerFailures</code> for **Filter name** and **Metric name**. Use <code data-copy>OmniInbox</code> for **Metric namespace**. Set **Metric value** to <code data-copy>1</code> and **Default value** to <code data-copy>0</code>. Leave **Unit** and **Dimensions** blank, then choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-06-normalizer-assign-metric.png" alt="Filter name, namespace, metric name, and values in Assign metric" >}}

2. In **Review and create**, verify the pattern and metric settings, then choose **Create metric filter**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-07-normalizer-review-filter.png" alt="Filter pattern review and the Create metric filter button" >}}

3. On the **Metric filters** tab, verify that <code data-copy>NormalizerFailures</code> writes to <code data-copy>OmniInbox/NormalizerFailures</code> with a **Metric value** of **1** and a **Default value** of **0**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-08-normalizer-filter-details.png" alt="Configured NormalizerFailures Metric Filter on the Log Group" >}}

### 5. Create a CloudWatch alarm for normalizer failures {#normalizer-alarm}

The alarm uses the total number of matching log events in each five-minute period. One failure in the evaluation period is enough to reach the alarm threshold.

#### Set the alarm conditions

1. On the **Metric filters** tab of <code data-copy>/aws/lambda/omni-message-normalizer</code>, select the <code data-copy>NormalizerFailures</code> filter and choose **Create alarm**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-01-normalizer-create-alarm.png" alt="Selected Metric Filter and Create alarm button" >}}

2. Verify <code data-copy>OmniInbox</code> as **Namespace** and <code data-copy>NormalizerFailures</code> as **Metric name**. Set **Statistic** to **Sum** and **Period** to **5 minutes**. Under **Conditions**, choose **Static**, select **Greater/Equal**, and enter <code data-copy>1</code> as the threshold.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-02-normalizer-alarm-conditions.png" alt="NormalizerFailures with a five-minute Sum and a Greater/Equal threshold of 1" >}}

3. Under **Additional configuration**, set **Datapoints to alarm** to **1 out of 1** and **Missing data treatment** to **Treat missing data as good (not breaching threshold)**. Choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-03-normalizer-alarm-missing-data.png" alt="Datapoints to alarm and missing data treatment for the normalizer alarm" >}}

#### Configure notifications and create the alarm

1. In **Configure actions**, choose **In alarm** and **Select an existing SNS topic**. Select <code data-copy>omni-alert-topic</code>, scroll down, and choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-04-normalizer-alarm-sns.png" alt="SNS topic for In alarm notifications" >}}

2. For **Alarm name**, enter <code data-copy>OmniInbox-Normalizer-Failures-Alarm</code>, then choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-05-normalizer-alarm-name.png" alt="Alarm name field for the normalizer alarm" >}}

3. In **Preview and create**, verify the threshold, number of datapoints, and SNS topic.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-06-normalizer-alarm-review.png" alt="Preview showing the normalizer alarm conditions and SNS action" >}}

4. Scroll to the bottom of the page and choose **Create alarm**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-07-normalizer-alarm-submit.png" alt="Create alarm button at the bottom of Preview and create" >}}

5. Under **Alarms**, open <code data-copy>OmniInbox-Normalizer-Failures-Alarm</code>. On the **Details** tab, verify **Threshold**, **Statistic**, **Period**, and **Actions**. The screenshot shows **OK** for **State** and **Actions enabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-08-normalizer-alarm-details.png" alt="Normalizer alarm details showing an OK state" >}}

### 6. Enable access logging for the REST API {#rest-access-logging}

Open the `prod` stage of the REST API from [section 5.3.3](../3-lambda-rest-api/). The access log records the HTTP method, resource path, status code and latency for each request.

#### Create the destination Log Group

1. In CloudWatch, open **Logs** → **Log Management**. On the **Log groups** tab, search for `/aws/apigateway/omniinbox-rest-api-prod`. Reuse it if present; otherwise choose **Create log group**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-00-api-create-log-group.png" alt="Create log group button in CloudWatch Log Management" >}}

2. If creating the group, enter <code data-copy>/aws/apigateway/omniinbox-rest-api-prod</code> for **Log group name**, set **Retention setting** to **1 week (7 days)** and **Log class** to **Standard**. For an existing group, check and update its retention if needed.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-00a-rest-log-group-settings.png" alt="Name, retention, and class of the REST Log Group" >}}

3. Scroll to the bottom of the form and choose **Create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-00b-rest-log-group-submit.png" alt="Create button in the REST Log Group form" >}}

#### Configure logging on the prod stage

1. Enter <code data-copy>API Gateway</code> in the AWS Management Console search box. Under **Services**, choose **API Gateway**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-01-api-gateway-search.png" alt="API Gateway in the Services search results" >}}

2. In **APIs**, open <code data-copy>OmniInbox-REST-API</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-02-rest-api-list.png" alt="OmniInbox-REST-API in the APIs list" >}}

3. In the API navigation pane, choose **Stages**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-03-rest-stages.png" alt="Stages item for the REST API" >}}

4. Select the <code data-copy>prod</code> stage. Under **Logs and tracing**, choose **Edit**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-04-rest-stage-edit.png" alt="The prod stage and Logs and tracing Edit button for the REST API" >}}

5. Check **Logging level** is **Errors and info logs**, **Data tracing** is off and **Access logging** is active. These are the settings described in 5.3.3. If access logging is not yet configured, enable it and use the existing `/aws/apigateway/omniinbox-rest-api-prod` destination rather than creating another group. If its ARN ends with `:*`, remove that suffix. Use the single-line JSON below as the canonical format for both sections.

   ```json
   {"requestId":"$context.requestId","extendedRequestId":"$context.extendedRequestId","requestTime":"$context.requestTime","httpMethod":"$context.httpMethod","resourcePath":"$context.resourcePath","status":"$context.status","responseLatency":"$context.responseLatency","integrationLatency":"$context.integrationLatency","responseLength":"$context.responseLength"}
   ```

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-05-rest-logging-settings.png" alt="REST API logging form with the destination Log Group and Log format field" >}}

6. Scroll to the bottom of the form and choose **Save**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-07-rest-logging-save.png" alt="Save button at the bottom of the REST API logging form" >}}

#### Verify the access log in CloudWatch

1. On the <code data-copy>prod</code> stage, verify that **Access logging** shows **Active** and points to the Log Group you created.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-06-rest-stage-verified.png" alt="Active access logging on the REST API prod stage" >}}

2. Open the Log Group link under **Access log destination**. In CloudWatch, select a stream whose **Last event time** is close to when you last used OmniInbox.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-08-rest-log-stream.png" alt="Log streams tab of the REST Log Group" >}}

3. Expand a log event to read the JSON. The screenshot shows a <code data-copy>GET</code> request to <code data-copy>/conversations/{conversationId}/messages</code> with a <code data-copy>status</code> of <code data-copy>200</code>. Use <code data-copy>responseLatency</code> and <code data-copy>integrationLatency</code> to inspect the timing of that request.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-09-rest-access-event.png" alt="REST log with GET, status 200, and latency fields" >}}

### 7. Enable custom access logging for the WebSocket API {#websocket-access-logging}

Use the `prod` stage of the WebSocket API from [section 5.3.4](../4-telegram-websocket/) to record connection details in CloudWatch Logs. At the end of this step, you will verify a successful `CONNECT` event.

The API Gateway execution log group is separate from the custom access log group created below. In CloudWatch, find the execution group created for your WebSocket API and `prod` stage and set its retention to **1 week (7 days)** as well. The group's generated name includes your API ID and stage; do not substitute the custom access log group. This is the recommended lab setting. The [19 December audit CSV](../../../evidence/5-4-2-cloudwatch-2026-12-19.csv) records `no_expiry` for this execution log group in the demo.

#### Create the destination Log Group

1. In **CloudWatch → Logs → Log Management**, look for `/aws/apigateway/omniinbox-ws-api-prod`. If it exists from 5.3.4, check retention, copy its ARN and skip to stage configuration. Otherwise choose **Create log group**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-00-api-create-log-group.png" alt="Create log group button in CloudWatch Log Management" >}}

2. Enter <code data-copy>/aws/apigateway/omniinbox-ws-api-prod</code> for **Log group name**. Set **Retention setting** to **1 week (7 days)** and **Log class** to **Standard**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-00a-ws-log-group-settings.png" alt="Name, retention, and class of the WebSocket Log Group" >}}

3. Scroll to the bottom of the form and choose **Create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-00b-ws-log-group-submit.png" alt="Create button in the WebSocket Log Group form" >}}

#### Configure logging on the prod stage

1. In **APIs**, open <code data-copy>OmniInbox-WebSocket-API</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-01-ws-api-list.png" alt="OmniInbox-WebSocket-API in the APIs list" >}}

2. In the API navigation pane, choose **Stages**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-02-ws-stages.png" alt="Stages item for the WebSocket API" >}}

3. Select the <code data-copy>prod</code> stage. Under **Logs and tracing**, choose **Edit**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-03-ws-stage-edit.png" alt="The prod stage and Logs and tracing Edit button for the WebSocket API" >}}

4. Set **CloudWatch logs** to **Errors and info logs**, leave **Data tracing** off, and enable **Custom access logging**. For **Access log destination ARN**, enter the ARN of <code data-copy>/aws/apigateway/omniinbox-ws-api-prod</code>. If the ARN copied from CloudWatch ends with `:*`, remove `:*` before pasting it. Paste the single-line JSON below into **Log format**.

   ```json
   {"requestId":"$context.requestId","ip":"$context.identity.sourceIp","requestTime":"$context.requestTime","routeKey":"$context.routeKey","status":"$context.status","connectionId":"$context.connectionId","eventType":"$context.eventType","error":"$context.error.message"}
   ```

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-04-ws-logging-settings.png" alt="WebSocket API logging form with the destination Log Group and Log format field" >}}

5. Scroll to the bottom of the form and choose **Save changes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-05-ws-logging-save.png" alt="Save button at the bottom of the WebSocket API logging form" >}}

#### Verify the access log in CloudWatch

1. On the <code data-copy>prod</code> stage, verify that **Custom access logging** shows **Active** and points to the Log Group you created.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-06-ws-stage-verified.png" alt="Active access logging on the WebSocket API prod stage" >}}

2. Under **CloudWatch** → **Log Management**, search for <code data-copy>/aws/apigateway/omniinbox-</code>. Verify **1 week** in the **Retention** column, then open <code data-copy>/aws/apigateway/omniinbox-ws-api-prod</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-07-api-log-group-retention.png" alt="Both access log groups showing a retention of 1 week" >}}

3. In the Log Group, select a stream whose **Last event time** is close to when you last used OmniInbox.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-08-ws-log-stream.png" alt="Log streams tab of the WebSocket Log Group" >}}

4. In **Filter events**, enter <code data-copy>{ $.eventType = "CONNECT" }</code> and press **Enter**. Expand a matching event.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-09-ws-connect-filter.png" alt="Log events filtered to the CONNECT event type" >}}

5. In the JSON, verify <code data-copy>routeKey</code> is <code data-copy>$connect</code>, <code data-copy>eventType</code> is <code data-copy>CONNECT</code>, and <code data-copy>status</code> is <code data-copy>200</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-10-ws-connect-event.png" alt="WebSocket CONNECT event with status 200" >}}

## Trace configuration changes with AWS CloudTrail {#cloudtrail}

In this section, you will check how AWS CloudTrail delivers account activity logs to Amazon S3 and look up the creation of the OmniInbox web ACL from section **5.3.6**.

A **trail** specifies which events CloudTrail records and where it delivers the log files. **Event history** lets you look up management events from the past 90 days in each AWS Region, even without a trail. If you created the web ACL before enabling the trail, you can still look up the event in part 5. A new trail delivers logs for activity from the time logging starts.

### 1. Check for an existing trail

#### Open AWS CloudTrail

1. In the [AWS Management Console](https://console.aws.amazon.com/), enter `CloudTrail` in the search bar at the top. Under **Services**, choose **CloudTrail**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-open-service.png" alt="CloudTrail under Services in the AWS Management Console" >}}

2. On the **AWS CloudTrail** page, choose **Trails** in the left navigation pane.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-trails-menu.png" alt="Trails in the left navigation pane of AWS CloudTrail" >}}

#### Check the list of trails

1. On the **Trails** page, check the list under **Name**. In this exercise, the list is empty and displays **No trails to display.**

2. Choose **Create trail** in the upper right to open **Choose trail attributes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-01-inventory.png" alt="The Trails page showing No trails and the Create trail button in the upper right" >}}

### 2. Create a trail for OmniInbox

#### Name the trail and choose an S3 bucket

1. On the **Choose trail attributes** page, locate **General details**. Enter `omniinbox-prod-trail` in **Trail name**.

2. Leave **Enable for all accounts in my organization** unchecked to create the trail for the workshop account only.

3. Under **Storage location**, choose **Create new S3 bucket** to store the logs in a dedicated bucket.

4. In **Trail log bucket and folder**, keep the bucket name suggested by CloudTrail. Copy it for part 3. The line below the field shows where CloudTrail will store the logs in the bucket.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-bucket.png" alt="The trail name omniinbox-prod-trail, the Create new S3 bucket option and the suggested bucket name" >}}

#### Configure encryption and enable log file validation

1. Just below the bucket name, clear **Enabled** under **Log file SSE-KMS encryption**. Amazon S3 still encrypts the log files with S3 managed keys (**SSE-S3**).

2. Expand **Additional settings**. Under **Log file validation**, keep **Enabled** selected. CloudTrail delivers digest files to S3 so you can check the integrity of the log files.

3. Under **Recursive logging**, clear **Enabled** to suppress recurring events generated by CloudTrail log delivery.

4. Under **SNS notification delivery**, leave **Enabled** unchecked. This exercise does not require a notification for each log file delivered to S3.

5. Scroll down to **CloudWatch Logs**. Leave **Enabled** unchecked because this trail sends logs only to Amazon S3.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-validation.png" alt="Only Log file validation is enabled among the encryption, validation and delivery options" >}}

#### Tag the trail

1. Scroll down to **Tags** and choose **Add tag**.

2. Enter `Project` in **Key** and `OmniInbox` in **Value**. This tag identifies the project’s trail. CloudTrail still records management events across the account.

3. Choose **Next** in the lower right to continue to **Choose log events**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-tags.png" alt="The Project tag set to OmniInbox and the Next button below Tags" >}}

#### Select management events

1. On the **Choose log events** page, locate **Events**. Under **Event type**, select only **Management events** to record actions that manage AWS resources, such as creating a web ACL in section **5.3.6**.

2. Leave **Data events**, **Insights events** and **Network activity events** unchecked.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-event-type.png" alt="Management events is the only event type selected" >}}

3. Scroll down to **Management events**. Under **API activity**, select both **Read** and **Write** to record actions that view or change settings.

4. Leave **Exclude AWS KMS events** and **Exclude Amazon RDS Data API events** unchecked.

5. Choose **Next** in the lower right to continue to **Review and create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-api-activity.png" alt="Read and Write selected under API activity with both exclusion options unchecked" >}}

#### Review the settings and create the trail

1. On **Review and create**, check that the trail name is `omniinbox-prod-trail` and the bucket name matches the one you copied earlier.

2. Scroll down to **Management events**. **API activity** shows **All** because you selected both **Read** and **Write**. Check that **Exclude AWS KMS events** and **Exclude Amazon RDS Data API events** both show **No**.

3. Check that **Data events**, **Insights events** and **Network activity events** are all listed as unconfigured. Choose **Create trail** in the lower right.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-review.png" alt="Review and create showing API activity set to All and the Create trail button at the bottom" >}}

4. When CloudTrail returns to **Trails**, look for **Trail successfully created**. Find `omniinbox-prod-trail` in the **Name** column. On the same row, **Home region** shows **Asia Pacific (Sydney)** and **Multi-region trail** shows **Yes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-created.png" alt="Trail successfully created confirmation and the omniinbox-prod-trail row on the Trails page" >}}

### 3. Confirm event coverage and log storage

#### Check the trail status

1. On the **Trails** page, find `omniinbox-prod-trail` in the **Name** column. Check that **Home region** shows **Asia Pacific (Sydney)**, then choose the trail name.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-open-details.png" alt="The omniinbox-prod-trail link in the Name column on the Trails page" >}}

2. In **General details**, check that **Trail logging** shows **Logging**. This means the trail is recording events.

3. Check that **Multi-region trail** shows **Yes** and **Log file validation** shows **Enabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-02-settings.png" alt="General details showing Logging, Multi-region trail set to Yes and Log file validation set to Enabled" >}}

4. Scroll down to **Management events**. Check that **API activity** shows **All**, which corresponds to the **Read** and **Write** options you selected in part 2.

5. Check that **Exclude AWS KMS events** and **Exclude Amazon RDS Data API events** both show **No**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-03-management.png" alt="Management events showing API activity set to All and both exclusions set to No" >}}

#### Locate the S3 bucket and log folders

1. Scroll back to **General details**. Under **Trail log location**, compare the bucket name with the one you saved in part 2. In this exercise, `AWSLogs` follows the bucket name directly.

2. Choose the link under **Trail log location** to open the log folder in Amazon S3.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-location.png" alt="The Trail log location link to the account folder under AWSLogs" >}}

3. In **Amazon S3**, check the path at the top of the page. The folder after `AWSLogs/` is named after your AWS account ID.

4. On the **Objects** tab, locate `CloudTrail/` and `CloudTrail-Digest/`. The `CloudTrail/` folder holds the log files you will check in part 4. The `CloudTrail-Digest/` folder holds the files used to verify log integrity.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-log-folders.png" alt="CloudTrail-Digest and CloudTrail folders on the Amazon S3 Objects tab" >}}

#### Check public access and log retention

1. In the path at the top of the page, choose the bucket name just before `AWSLogs/` to return to the bucket page.

2. Choose the **Permissions** tab and scroll down to **Block public access (bucket settings)**.

3. Check that **Block all public access** shows **On**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-permissions.png" alt="The Permissions tab showing Block all public access set to On" >}}

4. Choose the **Management** tab and check **Lifecycle rules**. In this exercise, the bucket has no rules. Record **No automatic expiration configured** in the log retention field of the resource inventory.

### 4. Verify delivery to S3

#### Open the user pool in Amazon Cognito

In part 3, you checked that the trail records both read and write activity. In this part, you will open the user pool’s **Overview** page to generate a read request. Use the time of that request to look for a new log file in Amazon S3.

1. In the AWS Management Console, enter `Cognito` in the search bar at the top. Under **Services**, choose **Cognito**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-cognito-search.png" alt="Cognito under Services in the AWS Management Console" >}}

2. In the left navigation pane, choose **User pools**. Find `omniinbox-agent-pool` in the **User pool name** column and choose its name.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-cognito-user-pools.png" alt="The omniinbox-agent-pool link in the Amazon Cognito User pools list" >}}

3. When **Overview** opens, record the date, time and time zone on your computer. Under **User pool information**, compare **User pool ID** with the ID saved in section **5.3.1**. Leave the user pool settings unchanged.

#### Open the log bucket in Amazon S3

1. In the AWS Management Console, enter <code data-copy>S3</code> in the search bar at the top. Under **Services**, choose **S3**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-s3-search.png" alt="S3 under Services in the AWS Management Console" >}}

2. In the left navigation pane, choose **General purpose buckets**. In the **Name** column, find the bucket you verified in part 3 and choose its name. In this exercise, the name starts with `aws-cloudtrail-logs-`.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-s3-bucket.png" alt="The CloudTrail log bucket in Asia Pacific (Sydney) under General purpose buckets" >}}

3. On the **Objects** tab, choose the `AWSLogs/` folder.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-awslogs.png" alt="The AWSLogs folder on the Objects tab of the log bucket" >}}

4. In `AWSLogs/`, choose the folder named after your AWS account ID.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-account-folder.png" alt="The AWS account folder under AWSLogs" >}}

#### Find log files by Region and date

1. In the **Name** column, choose `CloudTrail/` to view activity logs. The `CloudTrail-Digest/` folder holds the files used to verify log integrity.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-cloudtrail-folder.png" alt="The CloudTrail-Digest and CloudTrail folders in the account folder" >}}

2. Choose `ap-southeast-2/` for **Asia Pacific (Sydney)**, where you opened the OmniInbox user pool.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-region.png" alt="The ap-southeast-2 folder in the list of CloudTrail Regions" >}}

3. CloudTrail organizes files by delivery date in **UTC**. Choose the folder for the year. In this example, the delivery date is December 15, 2026, so choose **2026/**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-year.png" alt="The 2026 folder under ap-southeast-2" >}}

4. In the year folder, choose the month. For December, choose **12/**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-month.png" alt="The December folder under 2026" >}}

5. In the month folder, choose the day. For December 15, choose **15/**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-day.png" alt="The folder for the 15th under December" >}}

#### Check the log delivery time

1. On the **Objects** tab, look for files ending in `.json.gz`. Compare **Last modified** with the time you opened **Overview** in Amazon Cognito. Check the time zone shown in the column.

2. Find a file with a **Last modified** time later than the time you recorded. If no new file appears, wait a few minutes and choose the refresh button to the left of **Copy S3 URI** in the **Objects** panel.

3. Record the Region and delivery time. In the screenshot, the last file is in `ap-southeast-2` and its **Last modified** time is **15:30:54 (UTC+07:00)** on **December 15, 2026**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-04-delivery.png" alt="CloudTrail .json.gz file with a Last modified time of 15:30:54 (UTC+07:00) on December 15, 2026" >}}

The file list confirms that CloudTrail delivered logs to Amazon S3. To identify which file contains the user pool read event, inspect the records inside the file.

### 5. Locate an actual OmniInbox change in Event history

In this part, look up `CreateWebACL` and compare it with the web ACL you created in section **5.3.6**. Use the date you created the web ACL. You can leave the existing web ACL and its rules in place.

#### Choose the Region and time range

1. Enter `CloudTrail` in the top search bar and choose **CloudTrail**. In the left navigation pane, choose **Event history**.

2. In the upper right, select **United States (N. Virginia)** to look up the creation of the CloudFront web ACL.

3. Above the event list, choose **Filter by date and time**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-history-menu.png" alt="Event history in United States (N. Virginia) with the Filter by date and time button" >}}

4. Choose **Absolute range**. Set the start and end dates and times to include the creation of the web ACL in section **5.3.6**. In this example, the range starts at **00:00:00** on **December 1, 2026** and ends at **23:59:59** on **December 15, 2026**.

5. Under **Time zone**, select **Local time zone** and choose **Apply**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-history-time.png" alt="Absolute range from December 1 to December 15, 2026 in the local time zone" >}}

#### Find the event by name

1. Under **Lookup attributes**, choose the **×** next to **false** to remove the **Read-only** filter.

2. Open **Lookup attributes** and select **Event name**.

3. Enter `CreateWebACL` in the adjacent search box and press **Enter**.

4. Check that **Event source** shows `wafv2.amazonaws.com`. Compare **Event time** with the time you created the web ACL in section **5.3.6**. In the screenshot, **Event history** returns one event at **00:07:40** on **December 15, 2026**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-05-history.png" alt="CreateWebACL result at 00:07:40 on December 15, 2026 with wafv2.amazonaws.com as the event source" >}}

#### Verify the event details

1. In the **Event name** column, choose the `CreateWebACL` link to open the event details.

2. In **Details**, compare **Event time** with the time in the event list. In the screenshot, CloudTrail recorded the action at **00:07:40 (UTC+07:00)** on **December 15, 2026**.

3. Check that **Event source** shows `wafv2.amazonaws.com` and **AWS region** shows `us-east-1`. The dash under **Error code** indicates that CloudTrail recorded no error for the web ACL creation request.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-06-event.png" alt="CreateWebACL details showing the event time, wafv2.amazonaws.com event source and us-east-1 Region" >}}

See [creating a trail in the console](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-create-a-trail-using-the-console-first-time.html), [locating log files](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/get-and-view-cloudtrail-log-files.html) and [searching Event history](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events-console.html).
