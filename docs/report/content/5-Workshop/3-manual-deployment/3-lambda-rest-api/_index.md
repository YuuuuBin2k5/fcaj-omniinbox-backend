---
title: "Lambda & REST API"
date: 2026-12-08
weight: 3
chapter: false
pre: " <b> 5.3.3 </b> "
draft: false
params:
  owner: "Hoài Nam"
  contributors: ["Vi"]
  report_section: "5.3.3"
---

Connect the [data layer](../2-dynamodb-sqs-dlq/) to REST and SQS in your Sydney sandbox. Prepare Node.js, npm, the OmniInbox source, a Cognito user pool, SecureString parameters and roles from [the IAM section](../1-cognito-ssm-iam/). Use your own resource names and URLs.

**Build order.** Work in `ap-southeast-2`. Check permissions to create functions, pass the specific roles with `iam:PassRole`, manage REST APIs and configure log groups. Complete steps 1–4 first. Use your own HTTPS frontend origin for step 5. If you do not have a domain yet, use the API ID to set up the REST origin in [5.3.6](../6-s3-cloudfront-waf/), then return to configure the origin and CORS. Wait for the stage, WAF and CloudFront before step 6. Avoid wildcard origins.

## 1. Package from the repository root

Use Node.js 22 and npm with the [reviewed source](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/tree/3e995b1fe3e8763fe6c6108d8e8c98f656b0681b). Extract it into a new directory and open a terminal next to `package-lock.json`. Include development dependencies for the SDK. Stop on any error.

```sh
npm ci --include=dev --ignore-scripts
npm run check
node --test diagnostics/hn19-reproduction.test.mjs
npm run package:core
```

**Before uploading**, use only the five newly generated `dist/core/<function-name>.zip` files. Open each ZIP. Expect `index.mjs`, `package.json` and `package-lock.json` at the root, plus `node_modules/@aws-sdk/`. Ingest, API and Outbound also need a root-level `origin-guard.mjs`. The verifier in `scripts/verify-lambdas.mjs` follows each adapter to `shared/security/origin-guard.mjs`. The packager in `scripts/package-lambdas.mjs` embeds the implementation. Reject single-file archives, unresolved `../../shared/` imports, missing SDKs or a bundled `.env`. Never upload the function directory directly. The `PENDING` warning for `omni-ai-suggester` applies only to the optional AI feature. Leave that function out of this deployment.

Run this command for each ZIP in the table. Compare its Base64 digest with Lambda’s `CodeSha256` for that upload. The screenshot records an earlier two-function check.

```sh
node -e "const fs=require('node:fs'),c=require('node:crypto');console.log(c.createHash('sha256').update(fs.readFileSync(process.argv[1])).digest('base64'))" dist/core/omni-webhook-ingest.zip
```

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-01-packages.png" alt="An earlier package check confirmed the guard and SDK in both HTTP ZIPs." >}}

*An earlier package check confirmed the guard and SDK in both HTTP ZIPs.*

## 2. Create functions and assign permissions

Create all five functions before step 4. The `POST /messages/reply` integration requires Outbound at creation time. Section 5.3.4 connects the existing functions to WebSocket. In **Lambda → Create function → Author from scratch**, choose Node.js 22.x, arm64 and a separate role for each function. Select **Upload from → .zip file**, set handler `index.handler`, memory to 256 MB and the timeouts below. In CloudWatch Logs set each `/aws/lambda/<function>` group to seven days of retention.

| Lambda | Integration section | Seconds |
|---|---|---|
| omni-webhook-ingest | 5.3.3 | 5 |
| omni-message-normalizer | 5.3.3 | 5 |
| omni-api-handler | 5.3.3 | 10 |
| omni-outbound-sender | 5.3.4 | 15 |
| omni-ws-handler | 5.3.4 | 10 |

- **omni-webhook-ingest** — `omni-ingest-role` · Validate and enqueue
- **omni-message-normalizer** — `omni-normalizer-role` · Normalize and persist atomically
- **omni-api-handler** — `omni-api-role` · History, assignment and WS tickets
- **omni-outbound-sender** — `omni-outbound-role` · Send replies
- **omni-ws-handler** — `omni-ws-role` · Manage connections

Choose **Change default execution role → Use an existing role** and assign the corresponding role to each function. Check any existing functions before updating them. Create missing log groups as described in [5.3.7](../7-monitoring-cloudtrail/). Verify that each function is Active and its last update was Successful.

Under **Configuration → Environment variables**, set these variables on the corresponding functions. Reference secrets by parameter name only.

- Set Ingest’s `INBOUND_QUEUE_URL`, `WEBHOOK_SECRET_SSM_PATH`, `ALLOW_SIMULATOR=false` and `REQUIRE_SIMULATOR_AUTH=true`. Grant `sqs:SendMessage` on the source queue.
- Set `CONVERSATIONS_TABLE`, `MESSAGES_TABLE`, `IDEMPOTENCY_TABLE` and `WS_CONNECTIONS_TABLE` on Normalizer and API. Set `ENABLE_FAULT_INJECTION=false` on Normalizer. Scope GetItem, PutItem, UpdateItem, DeleteItem and Query to the tables each operation uses. Include the GSI for API queries. Authorize each component of a transaction.
- Outbound needs `CONVERSATIONS_TABLE`, `MESSAGES_TABLE`, `WS_CONNECTIONS_TABLE` and `TELEGRAM_TOKEN_SSM_PATH`. WS needs `IDEMPOTENCY_TABLE` and `WS_CONNECTIONS_TABLE`. Use the corresponding table names from 5.3.2.
- After 5.3.4, set `WS_ENDPOINT` on Normalizer, API and Outbound to the HTTPS management URL including the stage. Limit `execute-api:ManageConnections` to that stage’s @connections. Keep the browser’s wss URL separate.
- For Ingest, API and Outbound, set `ALLOWED_ORIGIN` to your HTTPS frontend origin without a trailing slash and `ORIGIN_VERIFY_PARAM` to the private parameter name. Scope `ssm:GetParameter` to the relevant ARNs, allow decryption where needed and grant per-function log stream creation and writes. If the domain is pending, finish setting `ALLOWED_ORIGIN` just before step 5. Keep the Simulator disabled and defer webhook registration.

**DynamoDB permissions by role.** Use the dynamodb service prefix and scope resources to each line. Trust lambda.amazonaws.com to assume the execution role.

- **Normalizer** — OmniIdempotency (GetItem, PutItem, UpdateItem). OmniConversations (GetItem, UpdateItem). OmniMessages (GetItem, PutItem). OmniWSConnections (DeleteItem, Scan).
- **API** — OmniConversations (GetItem, Query, UpdateItem). gsi-all-by-time (Query). OmniMessages (Query). OmniIdempotency (PutItem). OmniWSConnections (DeleteItem, Scan).
- **Outbound** — OmniConversations (GetItem, UpdateItem). OmniMessages (GetItem, PutItem, UpdateItem). OmniWSConnections (DeleteItem, Scan).
- **WS** — OmniIdempotency (DeleteItem), OmniWSConnections (PutItem, DeleteItem). The manual setup checks and consumes the ticket in the `$connect` integration. Use this setup with the revision pinned in step 1.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-02-normalizer-readback.png" alt="Initial GetFunctionConfiguration output for Normalizer. Check the runtime, architecture, handler, memory, timeout and update state." >}}

*Initial GetFunctionConfiguration output for Normalizer. Check the runtime, architecture, handler, memory, timeout and update state.*

**Before allowing traffic**, distinguish the SecureString parameters. `ORIGIN_VERIFY_PARAM` is for CloudFront, `WEBHOOK_SECRET_SSM_PATH` for Telegram webhooks and `TELEGRAM_TOKEN_SSM_PATH` for bot delivery. Grant access individually. If the frontend domain is unknown, keep the API undeployed and send no messages. Set `ALLOWED_ORIGIN` before exposing the stage.

## 3. Connect SQS

Grant Normalizer `sqs:ReceiveMessage`, `sqs:DeleteMessage` and `sqs:GetQueueAttributes` on the source queue. In **Add trigger → SQS**, select that queue, batch **5**, window **0 s**, maximum concurrency **5** and **Report batch item failures**. Save and verify the source ARN, destination, Enabled state and `ReportBatchItemFailures`. This limit applies to the mapping. The lab shares regional capacity and uses no reserved concurrency.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-03-batch.png" alt="Batch size 5, zero-second window, concurrency cap 5 and partial failures." >}}

*Batch size 5, zero-second window, concurrency cap 5 and partial failures.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-04-enabled.png" alt="The readback confirms an enabled mapping with partial batch responses." >}}

*The readback confirms an enabled mapping with partial batch responses.*

## 4. Create a Regional REST API

1. Choose **API Gateway → REST API → Build → Regional**. Under **Authorizers**, create a Cognito authorizer called `OmniCognitoAuth` with your user pool and `Authorization` token source.
2. Under **Resources**, create each path segment from the root, preserving braces. Create methods with **Lambda proxy integration** and a 29-second timeout. Allow invocation of each Lambda from the corresponding API, method and path. Use an ID token for Cognito rows with no OAuth scopes or API key.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-05-regional.png" alt="Select New API and a Regional endpoint when creating the REST API." >}}

*Select New API and a Regional endpoint when creating the REST API.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-06-cognito.png" alt="Select Cognito, your lab user pool and the Authorization token source." >}}

*Select Cognito, your lab user pool and the Authorization token source.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-07-proxy.png" alt="Example GET integration settings. Check method authorization separately in the next figure." >}}

*Example GET integration settings. Check method authorization separately in the next figure.*

- **POST** `/webhook/{channel}` → Ingest (NONE)
- **POST** `/simulator/webhook/{channel}` → Ingest (Cognito)
- **GET** `/conversations` → API (Cognito)
- **PATCH** `/conversations/{conversationId}` → API (Cognito)
- **GET** `/conversations/{conversationId}/messages` → API (Cognito)
- **POST** `/messages/reply` → Outbound (Cognito)
- **POST** `/ws-ticket` → API (Cognito)

The external webhook still requires Origin Guard and Telegram also requires `x-telegram-bot-api-secret-token`. Keep the simulator disabled.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-08-auth.png" alt="Six methods use Cognito. Ingest authenticates the external webhook." >}}

*Six methods use Cognito. Ingest authenticates the external webhook.*

**Check the routing.** Both webhook branches use Ingest. NONE on the external route applies only at the gateway. Use the Cognito-protected simulator path for webchat. With `ALLOW_SIMULATOR=false`, Ingest still blocks webchat even for an authenticated caller.

## 5. Configure CORS and deploy

**1.** Add **OPTIONS → Mock** to each Cognito path with Authorization NONE, passthrough Never and the `application/json` mapping template `{"statusCode":200}`. Under **Method response → 200**, declare the three headers below. Under **Integration response → 200**, map static values enclosed in single quotes.

- **Access-Control-Allow-Origin**  — Frontend HTTPS origin
- **Access-Control-Allow-Headers**  — `Content-Type,Authorization`
- **Access-Control-Allow-Methods**  — `GET,OPTIONS` / `OPTIONS,PATCH` / `OPTIONS,POST`

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-09-mock.png" alt="OPTIONS uses a mock integration, Never passthrough and a 200 template." >}}

*OPTIONS uses a mock integration, Never passthrough and a 200 template.*

**2.** Select one pair per path based on the method in step 4. For `PATCH /conversations/{conversationId}`, enter the static value `'OPTIONS,PATCH'`. In **Gateway responses**, use the same origin and headers for `DEFAULT_4XX` and `DEFAULT_5XX` with methods `GET,POST,PATCH,OPTIONS`. Preserve default statuses and templates. Proxy responses must supply their own CORS headers.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-10-default4xx.png" alt="Configure CORS headers for gateway-generated 4XX responses." >}}

*Configure CORS headers for gateway-generated 4XX responses.*

**3.** Choose **Deploy API → New stage** and name it `prod`. Set 20 requests per second and a burst of 40. Turn off caching and detailed metrics. Save the invoke hostname. Omit the scheme and `/prod` when filling in Origin domain. Keep the portal off the direct endpoint.

**4.** If no logging role is configured for the Region, open **API Gateway → Settings** and supply the ARN of `omni-apigw-cloudwatch-role` from 5.3.1. Preserve any shared logging role. Create or reuse `/aws/apigateway/omniinbox-rest-api-prod` and copy its ARN. Under **Stages → prod → Logs and tracing**, select **Errors and info logs**, turn Data tracing off, and enable Access logging. Use the ARN you copied and the JSON below. Section 5.3.7 checks the same log group. Retain logs for seven days. This lab example omits bodies, tokens and concrete resource IDs.

```json
{"requestId":"$context.requestId","extendedRequestId":"$context.extendedRequestId","requestTime":"$context.requestTime","httpMethod":"$context.httpMethod","resourcePath":"$context.resourcePath","status":"$context.status","responseLatency":"$context.responseLatency","integrationLatency":"$context.integrationLatency","responseLength":"$context.responseLength"}
```

See the [API Gateway access log variables](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-variables-for-access-logging.html) and compare with [monitoring](../7-monitoring-cloudtrail/).

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-12-logging.png" alt="Configure access logs separately from execution logs and leave Data tracing off." >}}

*Configure access logs separately from execution logs and leave Data tracing off.*

## 6. Verify the request path

In [CloudFront](../6-s3-cloudfront-waf/), use the REST domain as an HTTPS origin with an empty origin path. Allow all methods on `/prod/*`, disable caching, forward queries, Authorization and preflight headers, and exclude the viewer Host. Set `x-omni-origin-verify` only at the origin to match the SecureString. Keep the value out of browsers and logs. Once the domain exists, align Lambda and CORS origins and redeploy the lab API if changed.

1. Choose `CachingDisabled` and `AllViewerExceptHostHeader`. Keep `/prod` in the request path for both CloudFront and direct REST calls. Use the bare HTTPS frontend origin in `ALLOWED_ORIGIN` and CORS. Preserve API errors. The guard can cache a digest for 60 seconds. For 503, check the parameter path, read permissions and decryption.
2. Wait for CloudFront to show Deployed. In a private HTTP client, substitute an encoded synthetic ID where needed. Send OPTIONS without a token to each Cognito path with `Origin`, the actual verb in `Access-Control-Request-Method` and `Content-Type,Authorization` in `Access-Control-Request-Headers`. Check all three response headers. A list GET without a token should return 401.
3. Sign in to the lab’s Cognito pool. Use the same valid ID token in the client’s private Authorization field for two GETs to the history route below with `limit=1`. Change only the host from CloudFront to REST. Never supply the origin verification header yourself. Disable request history and avoid screenshots of credentials.

**Expected results.** All six preflights return 200. Expect 200 for history through CloudFront and 403 for the direct GET. For an empty lab, use the synthetic ID below. The API queries messages by key, so `messages: []` is valid. If your ID contains `#`, encode each `#` as `%23` exactly once.

```text
/prod/conversations/lab-01/messages?limit=1
```

Find one access log entry per request ID. Match the route, status and integration latency. If delivery is delayed, search again for the same ID. Check the guard failure path in the packaged code. A 403 alone or an empty integration field is inconclusive.

**Verify the deployed configuration.** Record the `prod` deployment ID before and after exporting Swagger with `extensions=apigateway`. With the same ID, check 7 application methods, 6 OPTIONS methods and all three CORS headers on each of `DEFAULT_4XX` and `DEFAULT_5XX`. If an integrations-only export omits gateway responses, repeat the export with the correct option. Missing export fields alone cannot establish a configuration error.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-13-gateway-deployed.png" alt="38f matched all three headers on both DEFAULT_4XX and DEFAULT_5XX. Runtime checks were still pending at this point." >}}

*38f matched all three headers on both DEFAULT_4XX and DEFAULT_5XX. Runtime checks were still pending at this point.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-14-runtime.png" alt="38g recorded six OPTIONS responses with status 200 and a list GET without a token returning 401." >}}

*38g recorded six OPTIONS responses with status 200 and a list GET without a token returning 401.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-15-guard.png" alt="40a matched one integration log per request. Attribution also required reviewing the Origin Guard code." >}}

*40a matched one integration log per request. Attribution also required reviewing the Origin Guard code.*

**Distinguish the two causes of a 403.** In the next example the Lambda invocation succeeded, but the handler returned 403 and logged an invalid Telegram secret. This direct test bypassed CloudFront and cannot verify the public webhook path. The screenshot predates the CORS update. Use the explicit origin from step 5.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/en/533-11-ingest-negative.png" alt="Ingest rejected the webhook in a direct Lambda test. Check both statusCode and the log warning." >}}

*Ingest rejected the webhook in a direct Lambda test. Check both statusCode and the log warning.*

Release 39d replaced only Normalizer, API and Outbound. Ingest and WS retained earlier packages. Monitor logging, API and Lambda costs. Continue to [Telegram and WebSocket](../4-telegram-websocket/).

*Verified in Sydney on 17 December 2026. Release 39d used revision 057b8cf for the three writers.*
