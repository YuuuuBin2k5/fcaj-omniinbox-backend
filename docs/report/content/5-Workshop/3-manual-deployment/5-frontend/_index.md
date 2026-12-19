---
title: "Frontend UI"
date: 2026-12-19
weight: 5
chapter: false
pre: " <b> 5.3.5 </b> "
draft: false
params:
  screenshot_revision: "c2779d104ab3"
  owner: "Nhật Anh"
  contributors: ["Duy"]
  report_section: "5.3.5"
---

<!-- Owner: Nhật Anh. Contributor: Duy. Keep this draft until the team reviews the screenshots and both editions. -->

Run **Agent Portal** and **Customer Simulator** locally, configure Amazon Cognito sign-in, then build the frontend for Sydney (`ap-southeast-2`). Telegram is the only live channel. Shopee, Zalo and WebChat carry the **Mô phỏng** (simulated) badge even when AWS processes their messages.

> **Release on 19 December 2026.** CloudFront serves [frontend #15](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/15) (`ccd188e`). Keep #14 (`7c272ab`) for rollback. [PR #16](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/16) (`005e715`) only updates the AWS tests used to recheck MF-11.
>
> The build and Network screenshots, account switch and two-way messaging checks on #11 remain for reference. The E01–E05 table records the checks on #14.

## 1. Choose how to run the app

- **Develop without AWS.** Run `npm run dev` with `VITE_USE_MOCK=true`. The browser stores data in `localStorage`. Tabs on the same origin exchange events through `BroadcastChannel`.
- **Test real APIs from your machine.** This command is available only in the documented frontend test checkout. Run `npm run` in the repository root and confirm `dev:aws` is listed before using `npm run dev:aws`; the current local checkout may not include this script. In the documented checkout, Vite listens on `127.0.0.1:5174`, disables mock mode for that process and proxies `/prod/*` to CloudFront.
- **Prepare a release.** Run `npm run build`. Once deployed, CloudFront reads static files from private S3 through OAC. AWS WAF protects the distribution. The `/prod/*` behavior routes REST requests to Regional API Gateway.

In both AWS modes the browser connects directly to Cognito and API Gateway WebSocket. Only `dev:aws` proxies REST requests. Neither `npm run preview` nor the `dist/` bundle includes that proxy.

## 2. Run a local mock conversation

Use Node.js 22 and npm. Open a terminal in the frontend repository root, next to `package-lock.json`. Create `.env.local` with the line `VITE_USE_MOCK=true`. Run these commands in order.

```bash
npm ci --ignore-scripts
npm test
npm run dev
```

1. Open the URL printed by Vite, go to `#login` and select one of the available mock agents. No Cognito password is required. Look for **Mock** in the inbox.
2. Open `#simulator` in a second tab on the same origin. Choose WebChat, enter a test message and select **Gửi tin mô phỏng** (send simulated message).
3. Return to `#inbox`, open the matching conversation, select **Nhận ca** (claim) if unassigned and reply. Check that Simulator shows one reply. Reload the inbox to verify the history.

These two tabs share mock data. Use separate browser profiles for the two Cognito users in Section 5.4.1.

### Run the Chromium tests

The Playwright commands below apply to the documented test checkout. First run `npm run` and check that `test:e2e` is listed, then install the Playwright version declared by that checkout and Chromium once.

```bash
npx playwright install chromium
npm run test:e2e -- --workers=1 --reporter=list
```

The team's #15 test checkout recorded 34 local Playwright tests passing. These include two performance tests that check exports from two tabs, p50/p95 calculations, HTTP 409 handling and clipboard failures using mock data. This is historical evidence for that checkout, not a result for every source revision or the current local frontend repository.

To rehearse the AWS acceptance procedure locally, run this separate command after the first suite finishes.

```bash
npm run test:e2e:aws:local
```

In the documented #16 test checkout, this command ran 9 safety checks followed by 17 tests with simulated data. Both suites started Vite on `127.0.0.1:5189` and blocked external requests. This historical result does not establish that the scripts exist in another checkout. Check `npm run` before running them. Keep the `:local` suffix for rehearsal because `npm run test:e2e:aws` can write live data.

## 3. Configure Sydney and sign in

Stop Vite. Keep mock mode as the default in `.env.local` and add the public values below. Replace each placeholder in `< >` with the corresponding value from your workshop environment.

```dotenv
VITE_USE_MOCK=true
VITE_COGNITO_USER_POOL_ID=ap-southeast-2_<POOL_ID>
VITE_COGNITO_CLIENT_ID=<WEB_CLIENT_ID>
VITE_REST_API_URL=https://<DISTRIBUTION>.cloudfront.net/prod
VITE_WS_URL=wss://<WS_API_ID>.execute-api.ap-southeast-2.amazonaws.com/prod
VITE_AUTH_HEADER_PREFIX=
VITE_ENABLE_AI=false
VITE_ENABLE_FAULT_UI=false
```

- Get the **User pool ID** and the **Client ID** of the public web app client without a client secret from [Section 5.3.1](../1-cognito-ssm-iam/). The optional `VITE_AGENT_LIST` configures the assignment list. Use agent identifiers that match the API.
- Use the WebSocket URL from [Section 5.3.4](../4-telegram-websocket/) and the CloudFront URL from [Section 5.3.6](../6-s3-cloudfront-waf/). You can develop with mock data while these services are being set up. The REST URL must contain exactly one `/prod` stage.
- In the [Section 5.3.3](../3-lambda-rest-api/) configuration confirmed on 14 December, the `COGNITO_USER_POOLS` authorizer reads `Authorization` with no scopes configured. Leave `VITE_AUTH_HEADER_PREFIX` empty to send `Authorization: <ID_TOKEN>` directly, without `Bearer`.
- Before using assignment or status actions, confirm the frontend checkout sends the `expectedVersion` value required by the backend's conditional `PATCH /conversations/{id}` contract. Match the frontend and backend release versions; a frontend that omits this field does not satisfy the backend request contract.
- Vite exposes `VITE_*` values to browser code. Keep passwords, JWTs, WebSocket tickets, bot tokens, webhook secrets and origin secrets out of these variables. CloudFront adds the origin verification header. Keep local environment files out of Git.

When the team authorizes access to the live AWS environment, run `npm run dev:aws` and open `http://127.0.0.1:5174/#login`. Select **Đăng nhập** (sign in). If the first sign-in returns `NEW_PASSWORD_REQUIRED`, enter a new password that meets the pool policy and select **Đổi mật khẩu** (change password). Check the inbox. Portal prefers a non-UUID `cognito:username`, then uses the email if available. Compare this identity with `assignedAgent` when claiming a conversation.

**After sign-in.** Check the inbox and the **Trực tuyến** (online) indicator. The screenshot shows the receiving Portal on CloudFront after Cognito sign-in during [run R1810](../../4-testing-demo/4-performance-demo-video/) on 18 December 2026. The search limits the list to the simulated WebChat test conversation.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/02-r1810-portal-ws.png" alt="Inbox after Cognito sign-in with the online indicator and the R1810 simulated WebChat conversation" >}}

## 4. Build and hand off the frontend

To reproduce #15, use a clean source directory at [`ccd188e`](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/commit/ccd188e65f01f2bfce17842be4352dd06643ae3c). Keep previous build copies outside it so Tailwind cannot pick them up and change the CSS. The team built #15 from a Git archive with the 9 public inputs in the manifest, without loading `.env.local`. To practice with environment files, keep the public IDs and URLs from Step 3 in `.env.local` and create `.env.production.local` alongside it. Check for `VITE_*` shell variables that could override the files. Set these two production flags.

```dotenv
VITE_USE_MOCK=false
VITE_SIMULATOR_WEBHOOK_AUTH=true
```

`dev:aws` enables Simulator authentication automatically. Set the flag explicitly for the build to use the Cognito-protected `POST /prod/simulator/webhook/{channel}` route. Confirm that API Gateway has this dedicated route before using it. The frontend flag does not enable ingestion in Lambda. Leave AI and the DLQ fault button disabled.

```bash
git rev-parse HEAD
npm test
npm run build
```

The `prebuild` hook runs `scripts/check-env.mjs`. It checks mock mode, required fields, the CloudFront REST URL, the `wss://` prefix and selected secret variable names. If the Simulator route warning appears, verify the route described above. Inspect the compiled endpoints and flags as well. `check-env OK` confirms only the local configuration checks.

**Rebuilding PR #11 on 18 December 2026.** The team built `976d013` in a separate directory with Node.js 22.21.0, npm 11.6.2 and Vite 6.4.6. All 87 unit tests passed. After `npm run build`, the team separately compared each file’s size and SHA-256 with `build-manifest.json`. All **13/13 files** matched the release. This check produced local files only.

{{< workshop-screenshot src="images/5-Workshop/5-3-5/02-production-build-check-env.png" alt="Terminal for 976d013 showing the Simulator route warning, check-env OK, Vite output and 13 of 13 dist files matching the manifest" >}}

**If bundle names differ from the manifest**, check empty variables too. When the team omitted `VITE_AUTH_HEADER_PREFIX=`, several JavaScript filenames changed even though `check-env` passed. Keep the empty assignment in the environment file and use the release’s exact set of variables. PR #15 used the default agent list with no additional `VITE_AGENT_LIST` setting.

### Identify the release and rollback packages

Zip the **contents** of `dist/` with `index.html` at the archive root and 12 files under `assets/`. Record the commit, build time, public inputs, size and SHA-256 of the archive and every file, including lazy-loaded modules. Upload only the web files to S3. Keep archives, manifests and evidence outside the website.

| Purpose | Web archive | Manifest | ZIP SHA-256 | HTML SHA-256 |
| --- | --- | --- | --- | --- |
| Released #15 | `frontend-ccd188e.zip` | `build-manifest.json` | `8ee06e053ab4` | `c21669e53ce5` |
| Rollback #14 | `rollback-7c272ab.zip` | `rollback-manifest.json` | `ea63ee189b09` | `3571f4936bc7` |

The table shows the first 12 characters of each digest to identify the 19 December packages. Verify the full SHA-256 values in the manifest for your build. If you have the `HN19-main-ccd188e` handoff, run these commands with Python 3.10 or later from the directory containing `verify.py`. Both commands read local files only.

```bash
python verify.py candidate
python verify.py baseline
```

Release #15 passed 102/102 unit tests. All 13 files matched in size and SHA-256 across two clean builds. Before switching, the team verified all 13 files of #14 on S3 and saved a separate backup with object metadata. The rollback ZIP contains only static files.

### Coordinate the switch with the CloudFront owner

1. Before the approved release window, save the S3 object versions or backups, including `Content-Type`, `Cache-Control` and encryption settings. Verify that the rollback package still matches the live site. Stop and establish a new baseline if they differ. Save drafts, pause writes and close old tabs.
2. Retain the previous assets. For #15, upload the 7 new filenames and verify all 12 assets, including the 5 shared with #14. Use `application/javascript` for JS and `text/css` for CSS. Set `public,max-age=31536000,immutable` for hashed assets. Check metadata on shared objects as well.
3. Confirm that API Handler, Normalizer and Outbound all handle `version`. Upload `index.html` **last**, with `text/html; charset=utf-8` and `no-cache,max-age=0,must-revalidate`. In [CloudFront](../6-s3-cloudfront-waf/), invalidate `/` and `/index.html`. Include the shared asset path if its headers need refreshing. Wait for **Completed**, then start a fresh session.
4. If a critical regression occurs, stop write tests and agree on rollback. Verify the 12 assets from #14, restore its `index.html` last with the saved metadata, invalidate the HTML paths and check `rollback-manifest.json`. On #14 the WebChat `UNKNOWN` warning can name Telegram in error. A frontend rollback leaves stored data intact. Build the CDK version separately from the test environment outputs.

## 5. Verify the CloudFront deployment

### Release #15 on 19 December 2026

From `HN19-main-ccd188e`, run `python verify.py baseline --live` while #14 is still served or after restoring it. Run `python verify.py candidate --live` after switching to #15. Verify HTTP 200, MIME types, byte counts, SHA-256 after decompression and cache headers. Stop write tests on any mismatch.

At 07:57 (UTC+7), after CloudFront completed invalidation for `/` and `/index.html`, `SGN50-P4` and `SYD3-P3` each passed **28/28** checks. Each location served `/`, `/index.html` and 12 assets with both `identity` and `gzip` requested. All cache headers matched. S3 retained all 12 assets from #14.

Chromium loaded the sign-in page in a new session and again on reload with no JavaScript errors. The team then checked [two MF-11 WebChat states](../../4-testing-demo/1-message-flow/) on #15.

### E03 on #15 {#e03-query}

On 19 December the team used [`SizeRestrictions_QUERYSTRING`](https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-baseline.html) to check WAF before and after removing the custom Telegram rule. This rule in `AWSManagedRulesCommonRuleSet` blocks query strings longer than 2,048 bytes.

During an approved test window, send two GET requests to `/index.html` through CloudFront. Keep the same `User-Agent` and `Accept-Encoding: identity`. Use `e03=` followed by 8 or 2,045 ASCII `a` characters. The queries total 12 and 2,049 bytes respectively, excluding the `?`. Compare the HTTP results with [CloudWatch](https://docs.aws.amazon.com/waf/latest/developerguide/waf-metrics.html) in `us-east-1`. Select `AWS/WAFV2`, `BlockedRequests` and Sum over 60 seconds.

| Time on 19 December 2026 (UTC+7) | Web ACL | CloudFront edge | Short / long GET | Blocks by this rule |
| --- | --- | --- | --- | --- |
| 09:26 | 3 rules | `SYD3-P3` | 200 / 403 | 1 |
| 09:30 | 2 rules | `SGN50-P4` | 200 / 403 | 1 |

**Both images show the 09:26 check before removal.** The HTML SHA-256 starts with `c21669e53ce5`, matching the #15 manifest. The four bars at 02:26 UTC describe one blocked request at the ACL, group, rule and label levels. Do not add them together.

{{< workshop-screenshot src="images/5-Workshop/5-3-5/06-e03-query-http.png" alt="CloudShell in Sydney shows HTTP 200 for a 12-byte query and HTTP 403 for a 2,049-byte query" >}}

{{< workshop-screenshot src="images/5-Workshop/5-3-5/07-e03-query-cloudwatch.png" alt="CloudWatch at 02:26 UTC shows one block across the ACL, group, rule and SizeRestrictions_QueryString label" >}}

**09:30 check after removal.** CloudWatch recorded one block under the same rule and the `SizeRestrictions_QueryString` label at 02:30 UTC. The team verified these values during the session without a separate screenshot. The web ACL retained the limit of 1,000 requests per IP over 300 seconds and the Core rule set. With `NoUserAgent_HEADER` still on Count, a missing User-Agent alone no longer warrants expecting HTTP 403. See the [Telegram check](../../4-testing-demo/1-message-flow/#telegram-waf).

The CloudFront console enabled the Free option. The distribution stayed on pay-as-you-go. Runtime behaviour and savings under Free remain unverified.

### Earlier checks

On 17 December 2026 at about 20:17 (UTC+7), the team checked `/`, `/index.html` and 12 assets at `SGN50-P4`. All 14 URLs matched **#7** in two uncompressed runs and one run requesting gzip. This observation applies only to that edge location and time. The `/prod/*` behavior used `Managed-CachingDisabled` and `Default (*)` used `Managed-CachingOptimized`.

**After the PR #11 release**, at 07:31 on 18 December 2026 (UTC+7), the team checked 14 URLs at `HAN51-P2` against the `976d013` manifest. All 28 checks passed across `identity` and `gzip`. Both `/` and `/index.html` returned `no-cache,max-age=0,must-revalidate`. All 12 assets returned `public,max-age=31536000,immutable`. The root and the HTML path refer to the same file, giving 14 URLs for 13 files.

**Reading after an account switch.** During E05 at 08:56, two sessions made 11 GET and two PATCH requests on a QA conversation. All 13 returned HTTP 200 with `no-store` and no `Age` header. The second session saw the change on its first read. The team restored the original business status. See [messaging results](../../4-testing-demo/1-message-flow/) and [access checks](../../4-testing-demo/2-auth-access-security/).

**Post-test check for R1809.** CloudFront continued to serve #11. The team used the test suite at `d81e307` (PR #13) to check a 51-message history and the #11 metrics panel to measure [20 simulated WebChat messages](../../4-testing-demo/4-performance-demo-video/). At 14:56:41 (UTC+7), the team confirmed that Ingest was back to `ALLOW_SIMULATOR=false` with `REQUIRE_SIMULATOR_AUTH=true` throughout. Keep `VITE_SIMULATOR_WEBHOOK_AUTH=true` in the build. This flag tells the browser to authenticate Simulator requests. Ingest controls whether it accepts them.

**Switch to #14 on 18 December 2026.** CloudFront completed invalidation of `/` and `/index.html` at 20:44 (UTC+7). Both `SGN50-P4` and `SYD3-P3` passed 28/28 checks (14 URLs × 2 modes) with no cache policy mismatches. S3 retained all 12 previous assets. Both an existing tab and a new browser session loaded the sign-in page. Open **Developer Tools → Network** before signing in to check API traffic.

### E01–E05 on #14 {#e01e05-on-frontend-14}

On the evening of 18 December 2026 (UTC+7), the team repeated the checks after releasing #14. Simulator remained disabled. Build `7c272ab` passed all 28 static file checks at SGN50-P4.

| Check | Observed on AWS Sydney |
| --- | --- |
| E01 | CloudFront returned 200 and the SHA-256 matched. S3 denied direct access with 403. OAC always signs using SigV4. |
| E02 | `/prod/*` reached the correct stage. An unauthenticated GET returned 401 JSON. The same URL with a valid session returned 200. |
| E03 | Reading `/index.html` with a User-Agent returned 200. Omitting it returned 403. CloudWatch recorded one block. |
| E04 | The same JWT and list GET through CloudFront, directly to REST and through CloudFront again returned 200 → 403 → 200. |
| E05 | After switching accounts in the same tab, the first read showed the resolved conversation at version 4. After restoration, both sessions showed `IN_PROGRESS` at version 5. |

{{< workshop-screenshot src="images/5-Workshop/5-3-5/04-e01-e03-powershell.png" alt="PowerShell checks S3, REST and CloudFront GET requests with and without a User-Agent at 14:11 UTC" >}}

**Reading E03 on #14.** Section 5.3.6 describes the initial setup. Here, `NoUserAgent_HEADER` counts and labels the request. The rule `block-no-user-agent-except-telegram-webhook` blocks labelled requests except POST to the exact path `/prod/webhook/telegram`. In CloudWatch, select Sum over one minute in `us-east-1`. At 14:11 UTC, the left axis shows one block and the right axis shows one count. Both metrics refer to the same check.

{{< workshop-screenshot src="images/5-Workshop/5-3-5/05-e03-cloudwatch.png" alt="AWS WAF in CloudWatch shows one BlockedRequests event for the custom rule and one CountedRequests event for NoUserAgent_HEADER" >}}

**Cache checks in E05.** A changed a WebChat QA conversation from `IN_PROGRESS` to `RESOLVED`. B signed in and read it, then A restored it. Both PATCH requests included the expected version, assignee and last message time. All 11 GET and two PATCH responses returned 200 with `no-store`, `Miss from cloudfront` and no `Age`. API Gateway access logs matched all 16 request IDs across E04 and E05. Simulator authentication remained enabled.

### Check the application after release

| Check | Expected observation |
| --- | --- |
| Inbox | `GET /prod/conversations` returns JSON. When opening a conversation, `#` in its ID appears as `%23` in the path. The client uses `cache: "no-store"`. Check server-side caching separately in E05. |
| WebSocket | `POST /prod/ws-ticket` issues a single-use ticket. The `wss://` connection opens and Portal displays **Trực tuyến** (online). On reconnect the client requests a new ticket and refreshes the list and open conversation. |
| Navigation and session | Reload `#inbox` and `#simulator`. Sign out, switch accounts and verify that the previous session's data disappears. Preserve REST error status and JSON by avoiding a global 403/404 fallback to `index.html`. |

**Check the frontend assets.** Duy’s screenshot from [Section 5.3.6](../6-s3-cloudfront-waf/) shows the browser loading JavaScript and CSS for PR #11 through CloudFront.

{{< workshop-screenshot src="images/5-Workshop/5-3-6/69-hn19-browser-network-pr11-assets.png" alt="Network panel showing the HTML document and PR #11 JavaScript and CSS assets served through CloudFront" >}}

**Check REST in Portal.** Sign in on the CloudFront domain and confirm that the inbox shows **Trực tuyến** (online). In DevTools, select **Network → Fetch/XHR**, filter by `/prod/conversations` and click **Đồng bộ danh sách** (refresh list) in Portal. Verify status **200** on the `conversations?limit=50` row. Close request details and hide ticket URLs before taking a screenshot.

{{< workshop-screenshot src="images/5-Workshop/5-3-5/03-cloudfront-portal-network.png" alt="CloudFront Portal online with the R1810 simulated WebChat conversation. Network shows HTTP 200 for conversations?limit=50" >}}

On 18 December 2026 at 19:37:49 (UTC+7), `GET /prod/conversations?limit=50` returned HTTP 200. The team separately confirmed JSON and `Cache-Control: no-store`. The R1810 search filters only the visible list. The team left conversations unopened and sent no messages during this check. The **Time** column measures the individual request shown. See [Section 5.4.4](../../4-testing-demo/4-performance-demo-video/) for p50/p95.

If REST returns HTML, check the `/prod/*` behavior, stage path and CloudFront error pages. For an HTTP 400 on PATCH, check the loaded JavaScript and the `expectedVersion` field. For a Simulator 403, compare the response with the Ingest configuration and WAF logs before diagnosing the cause.

After recording E01–E05 and the actual deployed versions, continue to [5.4.1. Message Flow](../../4-testing-demo/1-message-flow/).
