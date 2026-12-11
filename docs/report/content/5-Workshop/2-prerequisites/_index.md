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

- **AWS Account:** permissions to create and configure the services in the architecture (Cognito, SSM Parameter Store, IAM, DynamoDB, SQS, Lambda, API Gateway, S3, CloudFront, WAF, CloudWatch, SNS, and CloudTrail). When sharing a lab account, each member logs every created resource for tracking and cleanup.
- **Telegram Bot:** create a demo bot via BotFather in advance and keep the Bot Token private (the Telegram owner enters it directly into SSM Parameter Store during deployment).
- **Project Source Code:** clone both the backend and frontend repositories locally.

## 2. Local Tools

| Tool | Version / Requirement | Purpose |
| --- | --- | --- |
| **Node.js & npm** | Node.js 22.x | Matches Lambda runtime (Node.js 22.x / arm64) for tests, ZIP packaging, and frontend builds |
| **AWS CLI** | v2 | Runs AWS verification commands from your computer |
| **Git** | Latest stable | Source control and team documentation sync |
| **OpenSSL** | On Windows, open Git Bash and run `openssl version` to check that OpenSSL is available. | Generate the webhook secret and the CloudFront origin secret in section 5.3.1. |
| **Browser & curl** | Chrome/Edge + curl (or Postman) | Tests the Staff Portal, Simulator, webhook endpoints, and origin guard |

## 3. Regions & Resource Conventions

- **AWS Region:** deploy regional resources in **Asia Pacific (Sydney)**, the region assigned to the Lift Off Soon AWS Project environment. Use `ap-southeast-2` for the AWS CLI, service endpoints, and regional resource ARNs. Manage **AWS WAF for CloudFront** in **US East (N. Virginia) – us-east-1**.
- **Environment Isolation:** the manual deployment keeps its data, endpoints, and secrets strictly separate from the AWS CDK environment in Section 5.7.

{{% notice warning %}}
**Secret Hygiene:** never share in group chats, paste into reports, or commit to Git any Telegram Bot Token, Webhook Secret, Origin Verify Secret, demo user password, or JWT/ticket. Redact all sensitive values before saving screenshots.
{{% /notice %}}
