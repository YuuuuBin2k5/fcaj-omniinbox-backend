---
title: "Metrics & Demo"
date: 2026-12-18
weight: 4
chapter: false
pre: " <b> 5.4.4 </b> "
draft: true
params:
  owner: "Trung Nam"
  contributors: ["Nhật Anh"]
  report_section: "5.4.4"
---

<!-- Owner: Trung Nam. Contributor: Nhật Anh. Keep this draft pending the video, screenshots in static/images/5-Workshop/5-4-4/ and review of both language editions. -->

Sending one WebChat message raises three questions. How long does Simulator wait for the API response? When does Portal receive the event? How long does each Lambda function run? In this exercise, you collect two CSV files on the same computer and compare them with CloudWatch records in Sydney (`ap-southeast-2`).

> **Sydney, 18 December 2026.** The team measured 20 WebChat messages on [PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/11) at `976d013` using paired CSV files from run R1809. Playwright test durations are excluded from message latency. The team checked the samples against CloudWatch. The demo video is pending.

## 1. Choose the right measurement

| Source | Start and end | Interpretation |
| --- | --- | --- |
| REST in Simulator | The [API client](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/services/apiClient.js) uses `performance.now()` after token retrieval, just before sending, until it finishes reading JSON or encounters an error. | Each call produces one row. Token retrieval can fail before recording begins. HTTP 200 with `QUEUED` confirms only that Ingest queued the request. |
| Simulator → Portal | [Simulator](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/features/simulator/SimulatorView.jsx) sets `sentAtMs` using `Date.now()`. The [Normalizer](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/057b8cf257ef17a06083824b44bcbdb7913d01f8/functions/omni-message-normalizer/index.mjs) passes that value through as `clientSentAtMs`. [Portal](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/hooks/useInbox.js) records receipt of `NEW_MESSAGE` before updating state. | This interval includes processing before WebSocket delivery. Measure DOM visibility separately to assess rendering. Telegram and outbound `OUTBOUND_MESSAGE` events fall outside this measurement. |
| Lambda | Read `Duration` from each `REPORT` record in CloudWatch Logs. | One invocation can process an SQS batch. Record initialization time and invocation counts separately for each function. |

REST and Simulator-to-Portal timings can overlap. Adding or subtracting them cannot establish the time spent in SQS.

### Check the tool locally

Install the dependencies and Chromium as described in [Section 5.3.5](../../3-manual-deployment/5-frontend/). Run these commands from the frontend directory.

```bash
node --test tests/performance.test.mjs tests/latencyAndEnvCheck.test.mjs
npm run test:e2e -- performance.spec.js --workers=1
```

[Two Playwright tests](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/performance.spec.js) compare the two CSV exports after 20 sends, recompute p50/p95 and check HTTP 409 handling and clipboard failure. Use `mock` and `local-e2e` data only to validate the tool locally.

## 2. Prepare a Sydney run

1. Match the CloudFront release to `build-manifest.json` as described in Section 5.3.5. Record the deployed frontend and Lambda revisions. The #7 rollback build lacks the #11 metrics panel. The `http` label only identifies the transport.
2. Confirm E01–E05 and verify two-way WebChat using [MF-03 in Section 5.4.1](../1-message-flow/). Send test data only during the agreed window. Check `VITE_SIMULATOR_WEBHOOK_AUTH=true` and `REQUIRE_SIMULATOR_AUTH=true`. Ask the owner to confirm `ALLOW_SIMULATOR=true` for the run. Record the original setting.
3. Use two independent browser profiles on the same computer so both sessions share a clock. Follow the MF-03 convention. **A receives in Portal and B sends from Simulator**. The [frontend guide](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/PERFORMANCE.md) labels the tabs in the opposite order. Name each export by role.
4. Assign a run ID. Record start and end times with the time zone, environment, browser, network, tab count, concurrent senders, channel, message size, sending interval, planned attempts and observation window after the final send. Choose a quiet period so you can identify the test traffic.

**Run R1809.** After receiving all 51 events for MF-09, the team reset both meters and used a separate conversation. One session sent 20 WebChat messages sequentially, each with an eight-byte ASCII body. The sender waited at least 600 ms after each `QUEUED` response before sending again. Actual start intervals ranged from 900 to 1,354 ms with a median of 932 ms. The observation period lasted 10 seconds after the final response.

The [PR #12 reporting tool](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/scripts/acceptance/README.md) runs locally. Name B's file `sender.csv` and A's file `receiver.csv`. The `local-e2e` rehearsal matched all 20 pairs. Reserve the table in Part 5 for verified AWS measurements in `http` mode.

## 3. Collect two CSV files

1. Send a warm-up message and verify that A receives it. In both inboxes, open **Công cụ QA và đo độ trễ** (QA and latency tools), select **Phiên mới** (new session) and confirm clearing the previous samples. Check for **Hiệu năng · http** and **Đang đo** (recording).
2. Keep A in the inbox and verify **Trực tuyến** (online). Switch B to Simulator in the same tab. For example, send 20 WebChat messages sequentially to one test conversation. Use distinct `externalMessageId` values, a fixed size and a steady interval. Record actual attempts. Run Shopee, Zalo, duplicate sends, fault tests and retries separately.
3. Wait until the chosen observation window ends. Record **Đang chờ** (pending) and select **Dừng đo** (stop) in A. Use in-app navigation to return to B's inbox and stop recording there. Stopping freezes pending rows. The underlying requests can still finish later.
4. Select **Tải CSV** (download) in each tab and save separate sender and receiver files. **Xuất CSV** copies to the clipboard. If the browser denies access, use **Tải CSV**. Verify both files before reloading, signing out or starting another session, as each action clears that tab's data.

Closing the [metrics panel](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/features/inbox/PerformancePanel.jsx) leaves recording active. Each tab holds up to 1,000 rows across REST and WS. When **Đã đủ mẫu** (full) appears, save the CSV and start a new run. Flag the truncated run so readers know where sample collection stopped.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/01-simulator-rest.png" alt="Sender B's REST panel after recording stops, showing the WebChat webhook group, sample counts and outcomes" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-4/02-portal-ws.png" alt="Portal A's WS panel from the same run, showing unique WebChat messages and percentiles" >}}

## 4. Reconcile samples and calculate p50/p95

Open both `omniinbox-<mode>-<sessionStartMs>.csv` files. When importing into a spreadsheet, preserve `sessionStartMs`, `startedAtMs`, `finishedAtMs` and `clientSentAtMs` as Unix milliseconds. Check the environment in `mode`, the outcome in `outcome` and the HTTP code in `status` when available. Filter each file by session, `kind` and `operation`.

| File | kind | operation | What to count |
| --- | --- | --- | --- |
| B sends | `REST` | `POST /simulator/webhook/webchat` | All webhook calls. The CSV label omits the `/prod` stage. |
| A receives | `WS` | `NEW_MESSAGE webchat` | Valid messages counted once per `messageId` in the session. B may have a background Portal socket, so exclude B's WS rows. |

- **Match messages.** Compare channel and `clientSentAtMs` across sequential sends. If timestamps collide within a millisecond, flag the unresolved matches. `messageAlias` and `conversationAlias` apply only within one session in one tab. WS skips empty or duplicate IDs, missing or invalid timestamps, messages sent before the session and negative latencies.
- **Count outcomes.** Separate `ok`, `pending` and `timeout`. Timeouts include HTTP 408, 504 and client-detected timeouts. The **Lỗi** (errors) column combines `http_error`, `network_error`, `invalid_json` and `business_error`. HTTP 409 is an HTTP error. A response with `ok: false` or an outbound status of `FAILED`, `SENDING` or `UNKNOWN` can count as a business error even with HTTP 200. Check history before considering a retry.
- **Calculate percentiles.** Following the [PR #11 implementation](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/services/latencyTracker.js), sort `latencyMs` in ascending order for the `n` rows with outcome `ok` in each group. Use rank `ceil(p × n / 100)`, starting at 1. With 20 successful samples, p50 is the 10th value and p95 is the 19th. Leave both blank if none succeeded. Use `latencyMs` directly for REST because elapsed time and wall-clock timestamps use different clocks. For WS, verify `latencyMs = finishedAtMs - clientSentAtMs`.
- **Cross-check.** Compare with `groupSuccess`, `groupP50Ms` and `groupP95Ms`. Each row repeats its group's values, so read them once. When combining equivalent runs, recalculate from raw samples. Run assignment, status changes and mark-read separately because all share the `PATCH /conversations/:id` label.

For each REST group, check **Total = Successful + Errors + Timeouts + Pending**. Compare send attempts, successful webhooks and unique receipts in A. If counts differ, check session limits, send times, connection gaps and saved history after exporting the CSV files. WS records only observed messages. A dash in the WS error column or a missing message alone cannot establish an error rate or a timeout.

## 5. Compare Lambda timings and record results

In **CloudWatch → Logs Insights**, select Sydney, the run window and one log group at a time for Ingest, Normalizer or the function serving the API under test. Record function name, revision, runtime, architecture, memory, timeout and SQS batch size where applicable. Retrieve individual invocations with this query.

```text
filter @type = "REPORT"
| fields @timestamp, @duration, @initDuration, @maxMemoryUsed
| sort @timestamp asc
```

Check coverage for the entire run and isolate unrelated traffic where possible. Classify a **cold** invocation only when its `REPORT` includes `Init Duration`. For this report, label complete records without that field **warm** and document this convention when comparing runs. Leave incomplete records unclassified. An idle period alone cannot establish a cold start. Check errors and timeouts per function and record any unknown outcomes. Calculate p50/p95 for `@duration` within each group of verified successful invocations. Keep `@initDuration` separate.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/03-lambda-report.png" alt="Logs Insights results for one function and run window, showing Duration and Init Duration where present, with identifiers hidden" >}}

### AWS results in Sydney, R1809

Chromium 151.0.7922.34, two independent sessions on the same computer. Messages were sent on 18 December 2026 from 14:56:13.723 to 14:56:33.418 (UTC+7). All 20 pairs matched by channel and send time with no missing or extra messages, errors, timeouts or pending requests. One GET and 20 events from B’s background Portal were excluded from these measurements. These measurements cover this sequential workload only.

| Measurement | Total / successful | p50 (ms) | p95 (ms) | Discrepancies and source data |
| --- | --- | --- | --- | --- |
| REST WebChat webhook | 20/20 | 242.7 | 582.9 | Sender B, HTTP 200 QUEUED |
| WS WebChat → Portal | 20/20 | 291 | 700 | A received 20 unique NEW_MESSAGE events |
| Ingest warm | 20/20 | 13.51 | 55.99 | HTTP 200 QUEUED, matched by time |
| Normalizer warm | 20/20 | 99.36 | 145.02 | 20 batches, one successful record each |
| Lambda cold | 0 samples | — | — | No Init Duration in the 40 matched records |

**CloudWatch comparison.** Each function had 23 `REPORT` records from 07:56:13.673 to 07:56:43.610 UTC. We matched `clientSentAtMs` to the stored messages to recover the server timestamp `createdAt` from Ingest. The first three records for each function preceded the first measured message. We matched the remaining 20 records by AWS timestamps. There was no end-to-end trace ID. We used only the client clock for end-to-end latency.

In R1809 each `createdAt` matched one Ingest `REPORT` 8–56 ms later. For each Ingest `REPORT`, the team looked for a Normalizer invocation whose estimated start time (its `REPORT` timestamp minus `Duration`) fell in the next 150 ms. Each match was unique. Matching request IDs against `NORMALIZER_BATCH_END` confirmed one successful record in each of the 20 batches. The configured batch limit was not verified. These time windows apply only to this run.

At the time of inspection, `omni-webhook-ingest` and `omni-message-normalizer` used `$LATEST`, Node.js 22.x, arm64, 256 MB and a five-second timeout. All 20 samples per function qualified as warm under the convention above. We used ranks 10 and 19 of `Duration` for p50 and p95. See `5-4-4-manual-2026-12-18-R1809-lambda.csv` for the individual samples. The `$LATEST` label does not identify a unique deployed commit.

Store sanitized CSV files and log extracts under `docs/report/evidence/`, `5-4-4-manual-2026-12-18-R1809-sender.csv` and `5-4-4-manual-2026-12-18-R1809-receiver.csv`. Record the source, collector and configuration in the evidence index. Compare optimization runs against the baseline under the same workload. Keep CDK results separate. Ask the owner to restore and verify the original Simulator setting after testing.

## 6. Demo video

**Video link, duration and actual playback timestamps pending.** Plan a 3–5 minute recording at 1080p using the verified AWS release. The times below are estimates. Record the demo separately to keep presentation activity out of the measurements. After editing, update them to match the final recording and verify link access in both language editions.

| Planned time | What to show |
| --- | --- |
| 00:00–00:45 | Show the architecture, CloudFront and Portal after Cognito sign-in. Identify Telegram as live and point out the **Mô phỏng** (simulated) labels on WebChat, Shopee and Zalo. |
| 00:45–02:15 | Show Portal beside the test channels. Receive, filter, assign, change status and reply in both directions. Include Telegram only with a confirmed test chat. |
| 02:15–03:00 | Demonstrate [deduplication](../3-deduplication-retry-dlq/) with one saved message and corresponding logs. Briefly show both metrics panels from a separate run. |
| 03:00–04:00 | Use evidence of retries, the DLQ, alarms and SNS from an approved case. Label any edited waiting period with the actual elapsed time. |
| 04:00–04:30 | Present the [access checks](../2-auth-access-security/) for missing REST authentication or a missing WebSocket ticket. Identify anything still unverified. |

Use test data only. Redact passwords, JWTs, tickets, URL query strings, identifiers and customer content from images, logs and video. Keep video files outside Git. Draw performance conclusions only after reviewing the raw samples, discrepancies and deployed configuration.
