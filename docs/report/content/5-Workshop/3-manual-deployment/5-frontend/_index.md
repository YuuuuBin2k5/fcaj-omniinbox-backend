---
title: "Frontend UI"
date: 2026-12-18
weight: 5
chapter: false
pre: " <b> 5.3.5 </b> "
draft: true
params:
  owner: "Nhật Anh"
  contributors: ["Duy"]
  report_section: "5.3.5"
---

<!-- Owner: Nhật Anh. Contributor: Duy. Keep this draft until the team reviews the screenshots and both editions. -->

Run **Agent Portal** and **Customer Simulator** locally, configure Amazon Cognito sign-in, then build the frontend for Sydney (`ap-southeast-2`). Telegram is the only live channel. Shopee, Zalo and WebChat carry the **Mô phỏng** (simulated) badge even when AWS processes their messages.

> **Release verified on 18 December 2026.** CloudFront served frontend [PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/11) at `976d013`. Two clean builds produced the same 13 files with identical hashes. The team verified Cognito sign-in in two independent sessions, account switching and two-way messaging. The PR #7 package (`6a1d087`) was retained for rollback.

## 1. Choose how to run the app

- **Develop without AWS.** Run `npm run dev` with `VITE_USE_MOCK=true`. The browser stores data in `localStorage`. Tabs on the same origin exchange events through `BroadcastChannel`.
- **Test real APIs from your machine.** Run `npm run dev:aws`. Vite listens on `127.0.0.1:5174`, disables mock mode for that process and proxies `/prod/*` to CloudFront.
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

After installing the npm packages, run these commands from the frontend repository root. Install Chromium once for the Playwright version in use.

```bash
npx playwright install chromium
npm run test:e2e -- --workers=1 --reporter=list
```

The [local suite](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/README.md) contains 23 tests on the PR #11 source tree. The mock suite includes 21 tests covering MF-01 through MF-11 and two [performance tests](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/performance.spec.js). The new tests check exports from two tabs, p50/p95 calculations, HTTP 409 handling and clipboard failure.

To rehearse the AWS acceptance procedure locally, run this separate command after the first suite finishes.

```bash
npm run test:e2e:aws:local
```

This command checks the safety controls and then runs 17 tests with simulated data. Both suites start Vite on `127.0.0.1:5189` and block external requests. They require no AWS credentials. Keep the `:local` suffix for rehearsal because `npm run test:e2e:aws` can write live data.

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
- Vite exposes `VITE_*` values to browser code. Keep passwords, JWTs, WebSocket tickets, bot tokens, webhook secrets and origin secrets out of these variables. CloudFront adds the origin verification header. Keep local environment files out of Git.

When the team authorizes access to the live AWS environment, run `npm run dev:aws` and open `http://127.0.0.1:5174/#login`. Select **Đăng nhập** (sign in). If the first sign-in returns `NEW_PASSWORD_REQUIRED`, enter a new password that meets the pool policy and select **Đổi mật khẩu** (change password). Check the inbox. Portal prefers a non-UUID `cognito:username`, then uses the email if available. Compare this identity with `assignedAgent` when claiming a conversation.

**After sign-in.** Check the inbox and the **Trực tuyến** (online) indicator. The screenshot shows the receiving Portal on CloudFront after Cognito sign-in during [run R1810](../../4-testing-demo/4-performance-demo-video/) on 18 December 2026. The search limits the list to the simulated WebChat test conversation.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/02-r1810-portal-ws.png" alt="Inbox after Cognito sign-in with the online indicator and the R1810 simulated WebChat conversation" >}}

## 4. Build and hand off the frontend

Use a clean source directory. Keep previous build copies outside it so Tailwind cannot pick them up and change the CSS. On your workstation, keep the public IDs and URLs from Step 3 in `.env.local` and create `.env.production.local` alongside it. Check for `VITE_*` shell variables that could override the files. Set these two production flags.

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

**If bundle names differ from the manifest**, check empty variables too. When the team omitted `VITE_AUTH_HEADER_PREFIX=`, several JavaScript filenames changed even though `check-env` passed. Keep the empty assignment in the environment file and use the release’s exact set of variables. PR #11 used the default agent list with no additional `VITE_AGENT_LIST` setting.

### Identify the release and rollback packages

Zip the **contents** of `dist/` with `index.html` at the archive root and 12 files under `assets/`. Record the commit, build time, public inputs, size and SHA-256 of the archive and every file, including lazy-loaded modules. Upload only the web files to S3. Keep archives, manifests and evidence outside the website.

| Purpose | Web archive | Manifest | ZIP SHA-256 | HTML SHA-256 |
| --- | --- | --- | --- | --- |
| Released #11 | `frontend-976d013.zip` | `build-manifest.json` | `bd057c91c61f` | `d80c8a90c3d8` |
| Rollback #7 | `rollback-6a1d087.zip` | `rollback-manifest.json` | `11ba90c0ac95` | `bab0e5f15ac0` |

The table shows the first 12 characters of each digest to identify the 17 December packages. Verify the full SHA-256 values in the manifest for your build. If you have the `HN19-main-976d013` handoff, run these commands with Python 3.10 or later from the directory containing `verify.py`. Both commands read local files only.

```bash
python verify.py candidate
python verify.py baseline
```

The #11 build passed 87/87 unit tests. Offline Chromium loaded the landing page, sign-in screen and every module from both archives. This check did not use Cognito credentials.

### Coordinate the switch with the CloudFront owner

1. Before the approved release window, save the S3 object versions or backups, including `Content-Type`, `Cache-Control` and encryption settings. Verify that the rollback package still matches the live site. Stop and establish a new baseline if they differ. Save drafts, pause writes and close old tabs.
2. Keep the old files. Upload the 11 newly named assets first. Verify all 12 assets, including `assets/vendor-motion-CjMwq0pQ.js` shared with #7. Use `application/javascript` for JS and `text/css` for CSS. Set `public,max-age=31536000,immutable` for hashed JS and CSS. Four vendor files in #7 lacked that header at the sampled edge, including the shared file. Check its S3 metadata even if the sync tool skips unchanged content.
3. Confirm that API Handler, Normalizer and Outbound all handle `version`. Upload `index.html` **last**, with `text/html; charset=utf-8` and `no-cache,max-age=0,must-revalidate`. In [CloudFront](../6-s3-cloudfront-waf/), invalidate `/` and `/index.html`. Include the shared asset path if its headers need refreshing. Wait for **Completed**, then start a fresh session.
4. If the page goes blank, sign-in fails or a module fails to load, pause write tests and agree with the team on whether to roll back. For rollback, verify the #7 assets, restore the saved metadata and switch the old HTML back last. Invalidate the affected paths and verify against `rollback-manifest.json`. Release #7 lacks the MF-10 fix and the #11 metrics panel. Rolling back the frontend leaves application data intact. For CDK testing, build separately using that environment's outputs.

## 5. Verify the CloudFront deployment

On 17 December 2026 at about 20:17 (UTC+7), the team checked `/`, `/index.html` and 12 assets at `SGN50-P4`. All 14 URLs matched **#7** in two uncompressed runs and one run requesting gzip. This observation applies only to that edge location and time. The `/prod/*` behavior used `Managed-CachingDisabled` and `Default (*)` used `Managed-CachingOptimized`.

**After the PR #11 release**, at 07:31 on 18 December 2026 (UTC+7), the team checked 14 URLs at `HAN51-P2` against the `976d013` manifest. All 28 checks passed across `identity` and `gzip`. Both `/` and `/index.html` returned `no-cache,max-age=0,must-revalidate`. All 12 assets returned `public,max-age=31536000,immutable`. The root and the HTML path refer to the same file, giving 14 URLs for 13 files.

**Reading after an account switch.** During E05 at 08:56, two sessions made 11 GET and two PATCH requests on a QA conversation. All 13 returned HTTP 200 with `no-store` and no `Age` header. The second session saw the change on its first read. The team restored the original business status. See [messaging results](../../4-testing-demo/1-message-flow/) and [access checks](../../4-testing-demo/2-auth-access-security/).

**Post-test check for R1809.** CloudFront continued to serve #11. The team used the test suite at `d81e307` (PR #13) to check a 51-message history and the #11 metrics panel to measure [20 simulated WebChat messages](../../4-testing-demo/4-performance-demo-video/). At 14:56:41 (UTC+7), the team confirmed that Ingest was back to `ALLOW_SIMULATOR=false` with `REQUIRE_SIMULATOR_AUTH=true` throughout. Keep `VITE_SIMULATOR_WEBHOOK_AUTH=true` in the build. This flag tells the browser to authenticate Simulator requests. Ingest controls whether it accepts them.

With this handoff, use `python verify.py baseline --live` before the switch or after restoring #7. Run `python verify.py candidate --live` **only after releasing #11**. These commands read public static files. Check HTTP 200, MIME types, SHA-256 after decompression and cache headers for both `identity` and `gzip` requests. For #7, review any `CACHE_MISMATCH` warning even if the command succeeds. For #11, a cache policy mismatch fails verification. If HTML or assets differ, stop write tests and notify the release owner. Open **Developer Tools → Network** before signing in.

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
