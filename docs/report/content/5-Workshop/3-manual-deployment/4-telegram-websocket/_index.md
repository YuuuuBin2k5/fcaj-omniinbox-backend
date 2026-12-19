---
title: "Telegram & WebSocket"
date: 2026-12-18
weight: 4
chapter: false
pre: " <b> 5.3.4 </b> "
draft: false
params:
  owner: "Duy"
  contributors: ["Hoài Nam","Nhật Anh"]
  report_section: "5.3.4"
---

## Objective

Connect Telegram to OmniInbox in both directions and update conversations in the portal over WebSocket. The team's manual demo used Sydney (`ap-southeast-2`); screenshots and fixed values below are deployment evidence. Before integrating, verify that your Cognito, SSM, four DynamoDB tables, SQS and core Lambda functions are in the same Region. Use the role ARNs and resource names created in sections 5.1–5.3.2.

## Completed steps

1. **Prepare the bot.** Create a bot in BotFather and verify receiving and sending through the Telegram Bot API before integrating it with AWS. In your account, store its token in Parameter Store as a Standard `SecureString`; use the parameter path referenced by `TELEGRAM_TOKEN_SSM_PATH`. The screenshot prepared for section 5.3.1 records the team's parameter version with the value hidden.

   ![Create the bot in BotFather](/images/5-Workshop/5-3-4/01-telegram-botfather-bot-created.png)
2. **Create the WebSocket Lambda.** Configure `omni-ws-handler` with Node.js 22.x, arm64, 256 MB of memory, a 10-second timeout, the `index.handler` entry point, and the `omni-ws-role` execution role. Set `IDEMPOTENCY_TABLE=OmniIdempotency` for ticket consumption and `WS_CONNECTIONS_TABLE=OmniWSConnections` for connection records. After deploying the code, a direct Lambda test with a `$connect` event without a ticket returned `401 Missing ticket`.

   ![WebSocket Lambda creation form](/images/5-Workshop/5-3-4/04-lambda-ws-handler-create-form.png)
3. **Create the WebSocket API.** Set up `OmniInbox-WebSocket-API` in API Gateway with `$request.body.action` as the route selection expression. Attach `$connect`, `$disconnect`, and `$default` to the same Lambda. Enable two-way communication on `$default` so the client can receive responses, then redeploy the `prod` stage. Under **Stages → prod**, throttling is configured to **Rate 20 requests/second** and **Burst 40**, with **CloudWatch logs** set to `Errors and info logs`, **Data tracing** disabled (to avoid logging WebSocket tickets in query strings), and **Custom access logging** enabled in JSON format targeting `/aws/apigateway/omniinbox-ws-api-prod` (7-day retention).

   ![Configure the route selection expression](/images/5-Workshop/5-3-4/20-websocket-create-api-route-selection-expression.png)

   ![Add the three predefined routes](/images/5-Workshop/5-3-4/21-websocket-create-predefined-routes.png)

   ![Name the stage prod](/images/5-Workshop/5-3-4/24-websocket-create-prod-stage.png)

   ![Configure CloudWatch logs and Custom access logging on stage prod](/images/5-Workshop/5-3-4/27-websocket-prod-logs-and-tracing-edit.png)

   ![Stage prod showing Rate 20 Burst 40 throttling and active access logging](/images/5-Workshop/5-3-4/28-websocket-prod-stage-throttling-and-logging.png)
4. **Verify the API.** Use your API's WebSocket URL (`wss://<api-id>.execute-api.<region>.amazonaws.com/<stage>`) and management endpoint (`https://<api-id>.execute-api.<region>.amazonaws.com/<stage>`) in the relevant frontend settings and Lambda environment variables. Find the API ID and stage in API Gateway. A connection without a ticket returned HTTP `401` in the team's test; repeat the check for your deployment and record your result.
5. **Prepare the outbound Lambda.** If you have not created it in 5.3.3, create `omni-outbound-sender` with 256 MB of memory and a 15-second timeout. Set its environment variables from your DynamoDB table names, SecureString parameter paths, WebSocket management endpoint, and CloudFront origin. Use the environment variable names and role policy shown in 5.3.3, substituting your API ID, stage, Region and account-specific ARN. The screenshots below record the team's deployment; its CloudFront domain and API ID are examples only.

   ![Outbound Lambda creation form](/images/5-Workshop/5-3-4/06-lambda-outbound-sender-create-form.png)

   ![Choose to update code from a ZIP file](/images/5-Workshop/5-3-4/18-lambda-code-update-zip-menu.png)

   ![ZIP file selection dialog](/images/5-Workshop/5-3-4/19-lambda-code-update-zip-dialog.png)

![Outbound Lambda Node.js 22.x runtime and arm64 architecture](/images/5-Workshop/5-3-4/14-lambda-outbound-sender-runtime-node22-arm64.png)
6. **Register the Telegram webhook through CloudFront.** In AWS CloudShell in the same Region, set `TELEGRAM_TOKEN_SSM_PATH` and `WEBHOOK_SECRET_SSM_PATH` to the SecureString parameter paths configured in 5.3.1. Read each with `aws ssm get-parameter --with-decryption` into a shell variable without printing its value. Call Telegram `setWebhook` for `https://<your-cloudfront-domain>/prod/webhook/telegram`, passing `secret_token` as your webhook secret and `allowed_updates` as `["message"]`. Telegram sends this value in the `X-Telegram-Bot-Api-Secret-Token` header; the Ingest handler rejects requests without a matching header. Call `getWebhookInfo` to verify the URL and check for delivery errors, then clear the shell variables. The screenshot records the team's URL and result; use your own domain and parameter paths.

   ![Register the Telegram webhook through CloudFront and verify with getWebhookInfo in CloudShell](/images/5-Workshop/5-3-4/07-telegram-setwebhook-and-info.png)

## Tests after integration

- **WebSocket.** Missing-ticket rejection (`401`), valid ticket from `POST /prod/ws-ticket` with `{"action":"ping"}` returning `{"event":"PONG"}`, reused-ticket rejection (`401`), and expired-ticket rejection after 60 seconds (`401`) all passed and are recorded in section 5.4.2; real-time `CONVERSATION_UPDATED` delivery to the portal is recorded in section 5.4.1.
- **Telegram and outbound.** The webhook through CloudFront (`https://dm57eupshw0mv.cloudfront.net/prod/webhook/telegram`) is registered and verified via `getWebhookInfo` above, missing/invalid webhook secret rejection (`403`) is verified in section 5.4.2, and live two-way Telegram messaging (`INBOUND` / `OUTBOUND`, `deliveredVia: "telegram"`, `status: "SENT"`) is verified in section 5.4.1.

## Evidence and conclusion

Screenshots from 9, 17, and 18 December 2026 confirm the Lambda configurations, Sydney IAM permissions, WebSocket API settings (20/40 throttling and access logging), `ALLOWED_ORIGIN` + `origin-guard.mjs` on the outbound function, and Telegram webhook registration through CloudFront. All WebSocket ticket tests, edge security tests E01–E05 + WH-01 (section 5.4.2), and live two-way Telegram tests (section 5.4.1) passed.

![WebSocket Lambda configuration](/images/5-Workshop/5-3-4/01-omni-ws-handler-config.png)

![WebSocket Lambda environment variables](/images/5-Workshop/5-3-4/02-omni-ws-handler-env.png)

![WebSocket Lambda execution role](/images/5-Workshop/5-3-4/03-omni-ws-handler-role.png)

![Three WebSocket routes](/images/5-Workshop/5-3-4/01-websocket-routes.png)

![Two-way communication on the default route](/images/5-Workshop/5-3-4/02-websocket-default-two-way.png)

### Verified IAM, Runtime, and Deployed Code in AWS

The additional screenshots below (with AWS Account IDs redacted) confirm:
- `omni-ws-handler` runs **Node.js 22.x**, **arm64**, handler `index.handler`, deployed package SHA256 `ebeITun61E1LFtRLkAf9itkgcqRE0S6Fm/qdmVH6588=`; `omni-ws-role` grants `PutItem`/`DeleteItem` on `OmniWSConnections` and `DeleteItem` on `OmniIdempotency` in Sydney (`ap-southeast-2`).
- `omni-outbound-sender` runs **Node.js 22.x**, **arm64**, uses `omni-outbound-role` with `execute-api:ManageConnections` scoped to `zfvwpb2tz1/prod/POST/@connections/*`, and includes `origin-guard.mjs` alongside `index.mjs` (synced in PR #7 `3e995b1`).

![omni-ws-handler code properties, SHA256, and Node.js 22.x arm64 runtime](/images/5-Workshop/5-3-4/09-lambda-ws-handler-code-properties-node22-arm64.png)

![omni-ws-role DynamoDB permissions on OmniWSConnections and OmniIdempotency in Sydney](/images/5-Workshop/5-3-4/10-lambda-ws-handler-role-dynamodb-permissions.png)

![Outbound Lambda configuration](/images/5-Workshop/5-3-4/04-omni-outbound-sender-config.png)

![Outbound Lambda environment variables](/images/5-Workshop/5-3-4/05-omni-outbound-sender-env.png)

![omni-outbound-role execute-api:ManageConnections permission on the Sydney WebSocket API](/images/5-Workshop/5-3-4/15-lambda-outbound-sender-role-manage-connections.png)

![omni-outbound-sender source code in AWS Lambda with origin-guard.mjs](/images/5-Workshop/5-3-4/17-lambda-outbound-sender-source-with-origin-guard-file.png)

## Actual issues and resolutions

No issues were recorded during the initial setup. HTTP 401 for a missing ticket was expected.
