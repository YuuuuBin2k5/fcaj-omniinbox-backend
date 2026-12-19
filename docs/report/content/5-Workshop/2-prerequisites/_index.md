---
title: "Prerequisites"
date: 2026-12-08
weight: 2
chapter: false
pre: " <b> 5.2. </b> "
draft: false
params:
  owner: "Vi"
  contributors: ["Nhật Anh","Duy"]
  report_section: "5.2"
---

## 1. Required Accounts & Services

- **AWS Account:** permissions to create and configure the services in the architecture (Cognito, SSM Parameter Store, IAM, DynamoDB, SQS, Lambda, API Gateway, S3, CloudFront, WAF, CloudWatch, SNS, and CloudTrail). In a shared lab account, record resources you create so you can identify and remove them during cleanup.
- **Telegram Bot:** create your demo bot via BotFather in advance and keep its Bot Token private. Enter it directly into SSM Parameter Store during deployment.
- **Project Source Code:** clone the backend and frontend repositories locally.

## 2. Set a budget alert

In AWS Billing and Cost Management, open **Budgets → Create budget** and create a monthly cost budget for this account. Choose a limit that fits your own lab, then add an email alert at a threshold you select. Confirm the budget appears under **Budgets** before creating resources. This is an alert, not a spending cap. In section 5.6, use the budget name and limit you created; `OmniInbox-Monthly-Budget` is the team's example name.

## 3. Local Tools

| Tool | Version / Requirement | Purpose |
| --- | --- | --- |
| **Node.js & npm** | Node.js 22.x | Matches Lambda runtime (Node.js 22.x / arm64) for tests, ZIP packaging, and frontend builds |
| **AWS CLI** | v2 | Runs AWS verification commands from your computer |
| **Git** | Latest stable | Retrieve a specific source revision and inspect changes |
| **OpenSSL** | On Windows, open Git Bash and run `openssl version` to check that OpenSSL is available. | Generate the webhook secret and the CloudFront origin secret in section 5.3.1. |
| **Browser & curl** | Chrome/Edge + curl (or Postman) | Tests the Staff Portal, Simulator, webhook endpoints, and origin guard |

## 4. Regions & Resource Conventions

- **AWS Region:** deploy regional resources in **Asia Pacific (Sydney)**, the region assigned to the Lift Off Soon AWS Project environment. Use `ap-southeast-2` for the AWS CLI, service endpoints, and regional resource ARNs. Manage **AWS WAF for CloudFront** in **US East (N. Virginia) – us-east-1**.

{{% notice warning %}}
**Secret Hygiene:** never share in group chats, paste into reports, or commit to Git any Telegram Bot Token, Webhook Secret, Origin Verify Secret, demo user password, or JWT/ticket. Redact all sensitive values before saving screenshots.
{{% /notice %}}
