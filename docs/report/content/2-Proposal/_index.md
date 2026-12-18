---
title: "Proposal"
date: 2026-12-08
weight: 2
chapter: false
pre: " <b> 2. </b> "
params:
  screenshot_revision: "955c7cbaa70a"
---

# OmniInbox — Omnichannel Customer Support Inbox

## 1. Executive Summary

OmniInbox helps online stores consolidate customer messages into a unified interface where support agents can read and reply to conversations. The initial release targets small and medium stores with about 2 support agents, integrating Telegram as a live channel alongside three simulated channels (Shopee, Zalo, and WebChat). The solution uses an AWS Serverless architecture with regional resources deployed in Sydney (ap-southeast-2), combined with Amazon CloudFront and AWS WAF Global to distribute and protect web and API traffic while minimizing server management overhead.

## 2. Problem Statement

### Current Problem
Online stores engage customers across multiple platforms to maximize reach, causing messages to scatter across separate apps. With limited staff, this leads to missed inquiries, slow response times, and difficulty tracking which agent owns each conversation.

### Solution
Build a unified chat portal where new messages appear in real time without page reloads, conversation history is persisted, and agents reply directly from a single interface. Each conversation tracks its status (open, pending, resolved) and assigned agent.

### Benefits & Return on Investment (ROI)
- Reduces time spent switching between messaging apps.
- Supports conversation handoff between agents and prevents duplicate replies to the same customer.
- For 2 support agents and 6,000 messages per month, the estimated infrastructure cost is **$8.50 per month**, excluding optional AI features and taxes. We propose setting a **$10 monthly budget** in AWS Budgets and receiving alerts when costs reach **80% and 100%** of that budget.

## 3. Solution Architecture

Regional AWS resources are placed in Sydney (ap-southeast-2), while Amazon CloudFront and AWS WAF Global operate outside that Region. Web requests, REST API calls, and webhooks pass through CloudFront protected by an AWS WAF Web ACL; CloudFront routes traffic to Amazon S3 or Amazon API Gateway. Incoming messages flow through queues and processors before being stored and pushed to support agents.

### OmniInbox Architecture

{{< workshop-screenshot src="images/2-Proposal/omniinbox-architecture.png" alt="OmniInbox Architecture" >}}

### AWS Services Used
- **Amazon API Gateway (REST and WebSocket) & AWS Lambda:** ingest, process, and send messages; push new updates to browsers in real time.
- **Amazon SQS & Amazon DynamoDB:** decouple message processing with queues and store conversations and messages.
- **Amazon CloudFront & AWS WAF:** a single distribution attached to a Global Web ACL to filter requests, enforce rate limits, and route web, REST API, and webhook traffic.
- **Amazon S3:** hosts static web assets in a private bucket accessible only by CloudFront via Origin Access Control (OAC).
- **Amazon Cognito, AWS IAM & AWS Systems Manager Parameter Store:** authenticate agents, enforce least-privilege access, and store secrets.
- **Amazon CloudWatch, Amazon SNS & AWS CloudTrail:** monitor health, deliver alarms, and audit configuration changes.
- **Amazon Bedrock (Optional):** generates reply suggestions for support agents.

### Component Design
- **Communication Channels:** Telegram (live channel) and three simulated channels (Shopee, Zalo, WebChat), always labeled as "Simulated".
- **Web & API Entry Point:** WAF inspects requests at CloudFront; static assets are served from S3, while REST API and webhook requests are forwarded to API Gateway with caching disabled. The Web ACL attaches to CloudFront without a separate endpoint.
- **Message Processors:** normalize payloads, enforce deduplication, persist records, and dispatch replies back to the originating channel.
- **Agent Portal:** view, assign, and reply to conversations; authenticate directly against Cognito and receive real-time updates over a ticket-authenticated WebSocket connection. Both direct connections bypass the CloudFront Web ACL.

## 4. Technical Implementation

### Implementation Phases
1. **Requirements & Architecture Design:** finalize scope, channels, inbound/outbound flows, and the architecture diagram.
2. **Cost Estimation & Sizing:** prepare a pay-as-you-go baseline estimate for the approved architecture; defer CloudFront flat-rate plan comparisons and cost-tuning experiments until operational baseline metrics exist.
3. **Frontend & AWS Service Integration:** build the agent portal and configure CloudFront + WAF, API Gateway, SQS/DLQ, DynamoDB, Cognito, and the Telegram bot webhook.
4. **Testing, Hardening & Demo:** verify inbound/outbound messaging, deduplication, error/DLQ handling, security controls, and alarms; confirm REST API/webhook responses are uncached and direct API origin access is blocked to prevent WAF bypass; finalize documentation and demo.

### Technical Requirements
- An AWS account and a Telegram Bot.
- Foundational knowledge of web applications and AWS Serverless services.
- Frontend built with React/Vite; backend business logic running on Node.js 22.x on AWS Lambda (arm64 architecture).

## 5. Timeline & Milestones

- **Weeks 1–8:** learn and practice core AWS services.
- **Week 9:** finalize project scope, architecture, and cost estimation.
- **Weeks 10–11:** build and integrate frontend, backend, and AWS infrastructure.
- **Week 12:** test, finalize documentation, and deliver the demo.

## 6. Budget Estimation

### Cost Assumptions

- **Workload Scale:** 2 support agents, 8 hours/day, 22 days/month; 6,000 messages/month (3,000 inbound and 3,000 outbound replies).
- **Web & API Traffic:** 10,000 static web requests and 12,000 REST API/webhook requests routed through the same CloudFront distribution and WAF (~22,000 requests/month total); API/webhook paths are uncached.
- **Data Transfer:** estimated 1.12 GB/month from CloudFront to viewers (1 GB static web + 0.12 GB API responses) and 0.12 GB/month from CloudFront to the API origin. An additional 0.18 GB/month is allocated for WebSocket, Telegram, and other direct traffic (REST responses served through CloudFront are not double-counted).
- **WebSocket & Lambda:** 21,120 connection minutes, 20,000 WebSocket messages, and at least 176 sessions/month. Adjusted Lambda load is ~19,276 invocations and 905.27 GB-seconds; the 12,000 REST requests include additional WebSocket ticket requests.
- **Baseline Comparison Basis:** excludes CloudFront Free/flat-rate plans, Savings Bundles, and AWS credits; metered items are estimated at list prices before free-tier allowances. Cognito Lite and free-tier baseline items follow published pricing without adding services outside the approved architecture.

### Monthly Infrastructure Cost Estimate

| Item | USD/month |
| --- | ---: |
| API Gateway (REST + WebSocket) | 0.08 |
| AWS Lambda | 0.02 |
| Amazon SQS | 0.26 |
| Amazon DynamoDB | 0.06 |
| Amazon S3 | 0.03 |
| Amazon CloudFront (web + REST API/webhook) | 0.17 |
| Amazon Cognito | 0.00 |
| AWS WAF (1 Global Web ACL, 2 rules, 22,000 requests) | 7.01 |
| CloudWatch, SNS, CloudTrail, Parameter Store | 0.85 |
| Direct data transfer outside CloudFront | 0.02 |
| **Core Baseline Total (excluding Bedrock and tax)** | **8.50** |
| Amazon Bedrock (optional, billed separately) | 0.06 |

## 7. Risk Assessment

### Risk Matrix

| Risk | Likelihood | Impact |
| --- | --- | --- |
| Connection drop or message processing failure | Medium | High |
| Unauthorized access | Medium | High |
| Cost exceeding budget | Medium | Medium |

### Mitigation Measures
Use SQS queues and retry/DLQ policies; enforce Cognito authentication and least-privilege IAM roles; filter traffic with WAF at CloudFront and guard against direct REST API origin access. Configure CloudWatch error alarms and AWS Budgets at **$10/month** with alerts at 80% and 100%.

### Contingency Plan
Retain failed messages in the DLQ for reprocessing after resolution. Allow manual conversation refresh if real-time WebSocket updates drop. Fall back to canned response templates if optional AI is unavailable.

## 8. Expected Outcomes

### Technical Deliverables
A working demo supporting live two-way Telegram messaging alongside simulated multichannel flows in a single unified inbox with conversation status and assignment tracking.

### Long-Term Value
Provides a foundation for adding additional live channels and AI assistance while serving as a practical AWS Serverless reference tailored to small e-commerce operations.
