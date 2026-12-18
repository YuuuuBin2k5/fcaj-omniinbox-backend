---
title: "Introduction"
date: 2026-12-08
weight: 1
chapter: false
pre: " <b> 5.1. </b> "
draft: false
params:
  owner: "Vi"
  contributors: ["Hoài Nam","Duy","Nhật Anh"]
  report_section: "5.1"
  screenshot_revision: "955c7cbaa70a"
---

## 1. Scope & Goals

OmniInbox is sized for a small online store (**2 support agents, ~6,000 messages/month**) with a clear scope:

- **Live channel:** Telegram — receives real webhooks from the Telegram Bot API and sends two-way replies.
- **Simulated channels:** Shopee, Zalo, and WebChat — triggered via the built-in Simulator to demonstrate omnichannel handling, stored with a simulated delivery label.
- **Core goals:** asynchronous ingestion without message loss, deduplication, real-time WebSocket updates, and optimistic conversation assignment to avoid duplicate replies. The estimated infrastructure cost is **$8.50 per month**, with a proposed monthly budget of **$10**.
- **Optional extension:** Amazon Bedrock (agent reply suggestions) is decoupled as an optional phase and does not block core flows.

## 2. System Architecture & Data Flow

Regional resources run in Sydney (ap-southeast-2), fronted by Amazon CloudFront and AWS WAF Global (managed in us-east-1). The numbered paths 1–13 in the diagram operate as follows:

{{< workshop-screenshot src="images/5-Workshop/5-1/omniinbox-architecture.png" alt="OmniInbox System Architecture" >}}

1. **Webhook ingestion at the edge:** Telegram Bot (live) and the Simulator (Shopee, Zalo, WebChat) send webhooks through AWS WAF Global and Amazon CloudFront (REST/webhooks uncached) to Amazon API Gateway (REST) and the webhook intake Lambda.
2. **Asynchronous queueing:** The intake Lambda validates the origin header and secret from SSM Parameter Store, enqueues the message into Amazon SQS (Inbound message queue), and returns immediately; messages failing after 5 receive attempts move to the Dead-letter queue (DLQ).
3. **Batch normalization:** The message normalization Lambda polls batches from SQS to normalize payloads and enforce deduplication.
4. **Save the message and update the conversation:** The normalization Lambda acquires an idempotency lock before processing the message. It then saves the message and updates the conversation in a single DynamoDB transaction. Once the write succeeds, the function marks the message as processed.
5. **Real-time event push:** After persistence succeeds, the system pushes new message events to Amazon API Gateway WebSocket using active connection records stored in DynamoDB.
6. **Direct browser updates:** The Staff Portal maintains a direct WebSocket connection (one-time ticket) with API Gateway WebSocket for live updates, bypassing the CloudFront Web ACL.
7. **Staff web & REST requests:** Agents load the web portal and invoke business APIs (list conversations, claim assignment, request WebSocket tickets, send replies) through AWS WAF and Amazon CloudFront.
8. **Handle agent requests:** API Gateway routes each authenticated REST request to either the Conversation API Lambda or the outbound reply Lambda. Each function reads the values it needs from AWS Systems Manager Parameter Store using the permissions granted to its IAM role.
9. **Outbound delivery (Telegram only):** For Telegram conversations, the outbound Lambda calls the Telegram Bot API to deliver replies; simulated channels record status locally without external HTTP calls.
10. **Static frontend delivery:** CloudFront serves static frontend assets from a private Amazon S3 bucket via Origin Access Control (OAC).
11. **Sign-in & JWT authorization:** Staff sign in directly with Amazon Cognito to obtain a JWT; API Gateway REST validates the token through a Cognito Authorizer before invoking protected APIs.
12. **Logs, metrics & audit trail:** Pipeline components emit 7-day logs and failure metrics (normalizer errors, DLQ depth) to Amazon CloudWatch, while AWS CloudTrail records management API audit events.
13. **Automated alerting:** When a CloudWatch Alarm triggers (DLQ messages or normalizer failures), Amazon SNS delivers alert notifications to administrators.

{{% notice info %}}
**Supporting components:** AWS IAM enforces separate least-privilege roles per Lambda, and the AI Suggestions (Optional) branch using Amazon Bedrock remains disabled in the baseline setup.
{{% /notice %}}
