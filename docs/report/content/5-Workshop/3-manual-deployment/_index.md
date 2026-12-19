---
title: "Manual Deployment"
date: 2026-12-08
weight: 3
chapter: false
pre: " <b> 5.3. </b> "
draft: false
params:
  owner: "Vi"
  contributors: []
  report_section: "5.3"
---

This section walks through manually deploying **OmniInbox** on the AWS Console in **ap-southeast-2 (Sydney)** (with CloudFront WAF managed globally in **us-east-1**). The steps cover security, data, compute, edge delivery, and monitoring.

{{% notice note %}}
**Build order:** complete 5.3.1–5.3.3 steps 1–4 to create the data layer, Lambdas and REST API. Then do 5.3.6 to create CloudFront, WAF and the REST origin; return to 5.3.3 to set the exact frontend origin and CORS and finish the API checks. Continue with 5.3.4 to create the WebSocket resources and register Telegram, then 5.3.5 to build and upload the frontend. Use your own account, Region, IDs and domain throughout. The screenshots and values in later sections document the team's deployment.
{{% /notice %}}

## Contents

1. [5.3.1. Cognito, SSM & IAM](1-cognito-ssm-iam/)
2. [5.3.2. DynamoDB, SQS & DLQ](2-dynamodb-sqs-dlq/)
3. [5.3.3. Lambda & REST API](3-lambda-rest-api/)
4. [5.3.4. Telegram & WebSocket](4-telegram-websocket/)
5. [5.3.5. Frontend UI](5-frontend/)
6. [5.3.6. S3, CloudFront & WAF](6-s3-cloudfront-waf/)
7. [5.3.7. Monitoring & Trail](7-monitoring-cloudtrail/)
