---
title: "Telegram & WebSocket"
date: 2026-12-09
weight: 4
chapter: false
pre: " <b> 5.3.4 </b> "
draft: true
params:
  owner: "Duy"
  contributors: ["Hoài Nam","Nhật Anh"]
  report_section: "5.3.4"
---

## Objective

Connect Telegram to OmniInbox in both directions and update conversations in the portal over WebSocket. The team selected Sydney (`ap-southeast-2`) for the manual demo. The screenshots show the components configured in Sydney so far. Before integration, verify Cognito, SSM, the four DynamoDB tables, SQS, and the five core Lambda functions in that Region. Reconcile the IAM ARNs and the Region documented in sections 5.1–5.2 with Vi and Hoài Nam.

## Completed steps

1. **Prepare the bot.** Create the bot in BotFather and verify receiving and sending through the Telegram Bot API before integrating it with AWS. In the team account, store the token at `/omniinbox/prod/telegram_bot_token` as a Standard `SecureString`. The screenshot prepared for section 5.3.1 shows version 3 with the value hidden.

   ![Create the bot in BotFather](/images/5-Workshop/5-3-4/01-telegram-botfather-bot-created.png)
2. **Create the WebSocket Lambda.** Configure `omni-ws-handler` with Node.js 22.x, arm64, 256 MB of memory, a 10-second timeout, the `index.handler` entry point, and the `omni-ws-role` execution role. Set `IDEMPOTENCY_TABLE=OmniIdempotency` for ticket consumption and `WS_CONNECTIONS_TABLE=OmniWSConnections` for connection records. After deploying the code, a direct Lambda test with a `$connect` event without a ticket returned `401 Missing ticket`.

   ![WebSocket Lambda creation form](/images/5-Workshop/5-3-4/04-lambda-ws-handler-create-form.png)
3. **Create the WebSocket API.** Set up `OmniInbox-WebSocket-API` in API Gateway with `$request.body.action` as the route selection expression. Attach `$connect`, `$disconnect`, and `$default` to the same Lambda. Enable two-way communication on `$default` so the client can receive responses, then redeploy the `prod` stage. Under **Stages → prod → Default route settings**, set the rate to **20 requests per second** and burst to **40**. This throttling configuration is pending Console verification.

   ![Configure the route selection expression](/images/5-Workshop/5-3-4/20-websocket-create-api-route-selection-expression.png)

   ![Add the three predefined routes](/images/5-Workshop/5-3-4/21-websocket-create-predefined-routes.png)

   ![Name the stage prod](/images/5-Workshop/5-3-4/24-websocket-create-prod-stage.png)
4. **Test and hand over.** A `wscat` connection to `wss://…/prod` without a ticket returned HTTP `401` as expected. Share the WebSocket URL with the frontend owner, the `https://…/prod` management endpoint with the backend owner, and the API ID with the IAM owner. The API Gateway test screenshot is ready for inclusion in section 5.4.2.
5. **Prepare the outbound Lambda.** Create `omni-outbound-sender` with 256 MB of memory and a 15-second timeout, then save six environment variables for DynamoDB, SSM, and WebSocket. The configuration screenshots are included below. The guarded code package, frontend origin configuration, and live reply test are pending integration.

   ![Outbound Lambda creation form](/images/5-Workshop/5-3-4/06-lambda-outbound-sender-create-form.png)

   ![Choose to update code from a ZIP file](/images/5-Workshop/5-3-4/18-lambda-code-update-zip-menu.png)

   ![ZIP file selection dialog](/images/5-Workshop/5-3-4/19-lambda-code-update-zip-dialog.png)

![Outbound Lambda Node.js 22.x runtime and arm64 architecture](/images/5-Workshop/5-3-4/14-lambda-outbound-sender-runtime-node22-arm64.png)

## Tests after integration

- **WebSocket.** Once both DynamoDB tables and `POST /ws-ticket` are ready, sign in and request a fresh ticket. Connect with it, send `{"action":"ping"}`, and check for `{"event":"PONG"}`. Try connecting with the consumed ticket, then separately try an unused ticket older than 60 seconds. Both attempts should be rejected. Check that the frontend obtains a fresh ticket when reconnecting.
- **Telegram and outbound.** Once the CloudFront/WAF setup in section 5.3.6 and the inbound pipeline are ready, register `https://<cloudfront-domain>/prod/webhook/telegram` with the `secret_token` stored in Parameter Store. Check the URL with `getWebhookInfo`, send a test message in Telegram, and reply from the portal. Record both the incoming message in the portal and the reply received in Telegram.

## Evidence and conclusion

The screenshots from 9 December 2026 record the WebSocket Lambda and API configuration. The deployed endpoint rejected a connection without a ticket. A valid connection, PONG, reconnection, and the two-way Telegram flow through AWS still require live verification.

![WebSocket Lambda configuration](/images/5-Workshop/5-3-4/01-omni-ws-handler-config.png)

![WebSocket Lambda environment variables](/images/5-Workshop/5-3-4/02-omni-ws-handler-env.png)

![WebSocket Lambda execution role](/images/5-Workshop/5-3-4/03-omni-ws-handler-role.png)

![Three WebSocket routes](/images/5-Workshop/5-3-4/01-websocket-routes.png)

![Two-way communication on the default route](/images/5-Workshop/5-3-4/02-websocket-default-two-way.png)

### Configuration and versions to verify in AWS

The existing screenshot confirms the attached `omni-ws-role` and shows CloudWatch Logs permissions. Capture **IAM → Roles → omni-ws-role → Permissions → omni-ws-permissions** or the DynamoDB permissions in Lambda. Verify `PutItem` and `DeleteItem` on `OmniWSConnections` and `DeleteItem` on `OmniIdempotency`. Check that the ARNs match Sydney.

Capture **Code → Runtime settings** for both functions to verify Node.js 22.x, arm64, and `index.handler`. Capture **Configuration → Permissions** for the outbound execution role. Record the commit or ZIP checksum for `omni-ws-handler` after matching the deployed package. For `omni-outbound-sender`, record the version after uploading the package with the origin guard. Deployed code versions for both functions remain unverified.

![Outbound Lambda configuration](/images/5-Workshop/5-3-4/04-omni-outbound-sender-config.png)

![Outbound Lambda environment variables](/images/5-Workshop/5-3-4/05-omni-outbound-sender-env.png)

## Actual issues and resolutions

No issues were recorded during the initial setup. HTTP 401 for a missing ticket was expected.
