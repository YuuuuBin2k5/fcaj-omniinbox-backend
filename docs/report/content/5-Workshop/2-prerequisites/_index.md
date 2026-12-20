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
- **Source code.** Get the [backend revision used for packaging](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/tree/3e995b1fe3e8763fe6c6108d8e8c98f656b0681b) and the [frontend revision with the MF-11 tests](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/tree/005e715b912940b152e98f67d6fb0e9e7d4e47ce). Section 5.3.5 identifies the commit used to reproduce release #15.

## 2. Set a budget alert

In **Billing and Cost Management → Budgets**, check for an existing budget before creating one. Following the [Proposal](../../2-proposal/), set a monthly cost budget of **USD 10** and email alerts when actual spend reaches **80%** and **100%** of the budget. Verify the recipients and both thresholds before provisioning resources. Alerts can be delayed and costs can exceed the budget. Record its name for section 5.6. The team uses `OmniInbox-Monthly-Budget` as an example.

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
