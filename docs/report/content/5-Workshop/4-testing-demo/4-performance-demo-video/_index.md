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

<!-- Owner: Trung Nam. Contributor: Nhật Anh. Keep this draft pending the video and review of both editions. -->

Sending one WebChat message raises three questions. How long does Simulator wait for the API response? When does Portal receive the event? How long does each Lambda function run? In this exercise, you collect two CSV files on the same computer and compare them with CloudWatch records in Sydney (`ap-southeast-2`).

> **Sydney, 18 December 2026 · Simulated WebChat on AWS.** In **R1810**, all 20 requests returned `QUEUED` and all 20 messages reached Portal. The webhook p95 was **641.8 ms** and the send-to-Portal p95 was **1,505 ms**. All six screenshots show R1810. Part 5 uses **R1809** as a separate baseline.

## 1. Choose the right measurement

- **REST in Simulator.** The [API client](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/services/apiClient.js) uses `performance.now()` after token retrieval, just before sending, until it finishes reading JSON or encounters an error. Each call produces one row. Token retrieval can fail before recording begins. HTTP 200 with `QUEUED` confirms only that Ingest queued the request.
- **Simulator → Portal.** [Simulator](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/features/simulator/SimulatorView.jsx) sets `sentAtMs` using `Date.now()`. The [Normalizer](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/057b8cf257ef17a06083824b44bcbdb7913d01f8/functions/omni-message-normalizer/index.mjs) passes that value through as `clientSentAtMs`. [Portal](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/hooks/useInbox.js) records receipt of `NEW_MESSAGE` before updating state. This interval includes processing before WebSocket delivery. Measure DOM visibility separately to assess rendering. Telegram and outbound `OUTBOUND_MESSAGE` events fall outside this measurement.
- **Lambda.** Read `Duration` from each `REPORT` record in CloudWatch Logs. One invocation can process an SQS batch. Record initialization time and invocation counts separately for each function.

REST and Simulator-to-Portal timings can overlap. Adding or subtracting them cannot establish the time spent in SQS.

### Check the tool locally

Install the dependencies and Chromium as described in [Section 5.3.5](../../3-manual-deployment/5-frontend/). Run these commands from the frontend directory.

```bash
node --test tests/performance.test.mjs tests/latencyAndEnvCheck.test.mjs
npm run test:e2e -- performance.spec.js --workers=1
```

[Two Playwright tests](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/performance.spec.js) compare the two CSV exports after 20 sends, recompute p50/p95 and check HTTP 409 handling and clipboard failure. Use `mock` and `local-e2e` data only to validate the tool locally.

## 2. Prepare a Sydney run

1. Match the CloudFront release to `build-manifest.json` as described in Section 5.3.5. Record the deployed frontend and Lambda revisions. For R1809 and R1810 on #11, the team kept #7 for rollback. That build lacks the metrics panel. On 19 December 2026 the team deployed #15 (`ccd188e`) and retained #14 (`7c272ab`) for rollback. The measurements below remain those of #11. The `http` label only identifies the transport.
2. Confirm E01–E05 and verify two-way WebChat using [MF-03 in Section 5.4.1](../1-message-flow/). Send test data only during the agreed window. Check `VITE_SIMULATOR_WEBHOOK_AUTH=true` and `REQUIRE_SIMULATOR_AUTH=true`. Ask the owner to confirm `ALLOW_SIMULATOR=true` for the run. Record the original setting.
3. Use two independent browser profiles on the same computer so both sessions share a clock. Follow the MF-03 convention. **A receives in Portal and B sends from Simulator**. The [frontend guide](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/PERFORMANCE.md) labels the tabs in the opposite order. Name each export by role.
4. Assign a run ID. Record start and end times with the time zone, environment, browser, network, tab count, concurrent senders, channel, message size, sending interval, planned attempts and observation window after the final send. Choose a quiet period so you can identify the test traffic.

### Conditions for the two runs

Both runs used `prod` through CloudFront, frontend [PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/11) (`976d013`) and two Chromium 151.0.7922.34 sessions on the same computer. One sender sent 20 simulated WebChat messages sequentially per run, each with an eight-byte ASCII body. B waited at least 600 ms after each `QUEUED` response before the next send. Both tabs recorded for another 10 seconds after the final response.

| Condition | R1810 | R1809 baseline |
| --- | --- | --- |
| Before recording | New QA conversation, no warm-up message | Received 51 MF-09 events, reset both meters and switched conversations |
| First and last send (UTC+7) | 18:44:43.576–18:45:04.599 | 14:56:13.723–14:56:33.418 |
| Interval between send starts | 878–2,346 ms, median 1,011 ms | 900–1,354 ms, median 932 ms |

In R1810, the loaded frontend assets matched the manifest by length and SHA-256. The test harness used source revision `d81e307`. The results exclude Playwright execution time and the 51 MF-09 messages.

The [PR #12 reporting tool](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/scripts/acceptance/README.md) runs locally. Name B's file `sender.csv` and A's file `receiver.csv`. The `local-e2e` rehearsal matched all 20 pairs. Part 5 uses only AWS measurements checked against CloudWatch.

## 3. Collect two CSV files

1. To repeat R1810, skip the warm-up. For a warm-up run, send a test message before resetting both meters. In both inboxes, open **Công cụ QA và đo độ trễ** (QA and latency tools), select **Phiên mới** (new session) and confirm clearing the previous samples. Check for **Hiệu năng · http** and **Đang đo** (recording).
2. Keep A in the inbox and verify **Trực tuyến** (online). Switch B to Simulator in the same tab. For example, send 20 WebChat messages sequentially to one test conversation. Use distinct `externalMessageId` values, a fixed size and a steady interval. Record actual attempts. Run Shopee, Zalo, duplicate sends, fault tests and retries separately.
3. Wait until the chosen observation window ends. Record **Đang chờ** (pending) and select **Dừng đo** (stop) in A. Use in-app navigation to return to B's inbox and stop recording there. Stopping freezes pending rows. The underlying requests can still finish later.
4. Select **Tải CSV** (download) in each tab and save separate sender and receiver files. **Xuất CSV** copies to the clipboard. If the browser denies access, use **Tải CSV**. Verify both files before reloading, signing out or starting another session, as each action clears that tab's data.
5. Capture both full panels after stopping. Mask identifying information before sharing. As soon as testing ends or fails, have the owner restore the Simulator setting and verify it after refreshing the console.

Closing the [metrics panel](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/features/inbox/PerformancePanel.jsx) leaves recording active. Each tab holds up to 1,000 rows across REST and WS. When **Đã đủ mẫu** (full) appears, save the CSV and start a new run. Flag the truncated run so readers know where sample collection stopped.

**Figure 01 · Simulated WebChat, sender B.** Read the first POST row. The 40 CSV rows include 20 POST requests and 20 events from B’s background Portal socket. Its WS p95 was 1,514 ms. Exclude all 20 background events to avoid double counting.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/01-r1810-sender-rest.png" alt="R1810 · Simulated WebChat. Tab B recorded 20 successful webhooks, REST p50 232.8 ms and p95 641.8 ms." >}}

**Figure 02 · Simulated WebChat, receiving Portal A.** Use the `NEW_MESSAGE webchat` row from this independent session. Both application screenshots were taken at 18:45:15 (UTC+7) during R1810.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/02-r1810-portal-ws.png" alt="R1810 · Simulated WebChat. Portal A received 20 unique messages, p50 331 ms and p95 1,505 ms." >}}

## 4. Reconcile samples and calculate p50/p95

Open both `omniinbox-<mode>-<sessionStartMs>.csv` files. When importing into a spreadsheet, preserve `sessionStartMs`, `startedAtMs`, `finishedAtMs` and `clientSentAtMs` as Unix milliseconds. Check the environment in `mode`, the outcome in `outcome` and the HTTP code in `status` when available. Filter each file by session, `kind` and `operation`.

**Sender B · REST.** Filter `kind` to `REST` and `operation` to `POST /simulator/webhook/webchat`. Count every webhook call. The CSV label omits the `/prod` stage.

**Receiver A · WS.** Filter `kind` to `WS` and `operation` to `NEW_MESSAGE webchat`. Count each valid `messageId` once per session. Exclude background WS events from B.

- **Match messages.** Compare channel and `clientSentAtMs` across sequential sends. If timestamps collide within a millisecond, flag the unresolved matches. `messageAlias` and `conversationAlias` apply only within one session in one tab. WS skips empty or duplicate IDs, missing or invalid timestamps, messages sent before the session and negative latencies.
- **Count outcomes.** Separate `ok`, `pending` and `timeout`. Timeouts include HTTP 408, 504 and client-detected timeouts. The **Lỗi** (errors) column combines `http_error`, `network_error`, `invalid_json` and `business_error`. HTTP 409 is an HTTP error. A response with `ok: false` or an outbound status of `FAILED`, `SENDING` or `UNKNOWN` can count as a business error even with HTTP 200. Check history before considering a retry.
- **Calculate percentiles.** Following the [PR #11 implementation](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/services/latencyTracker.js), sort `latencyMs` in ascending order for the `n` rows with outcome `ok` in each group. Use rank `ceil(p × n / 100)`, starting at 1. With 20 successful samples, p50 is the 10th value and p95 is the 19th. Leave both blank if none succeeded. Use `latencyMs` directly for REST because elapsed time and wall-clock timestamps use different clocks. For WS, verify `latencyMs` = `finishedAtMs` − `clientSentAtMs`.
- **Cross-check.** Compare with `groupSuccess`, `groupP50Ms` and `groupP95Ms`. Each row repeats its group's values, so read them once. When combining equivalent runs, recalculate from raw samples. Run assignment, status changes and mark-read separately because all share the `PATCH /conversations/:id` label.

For each REST group, check **Total = Successful + Errors + Timeouts + Pending**. Compare send attempts, successful webhooks and unique receipts in A. If counts differ, check session limits, send times, connection gaps and saved history after exporting the CSV files. WS records only observed messages. A dash in the WS error column or a missing message alone cannot establish an error rate or a timeout.

## 5. Sydney results and verification

### From send to Portal

Each run produced 20 sends, 20 HTTP 200 `QUEUED` responses and 20 unique `NEW_MESSAGE` events in A. All 20 pairs matched by channel and `clientSentAtMs` with no errors, timeouts or pending requests. Exclude B’s background WS events in both runs and one history GET in R1809. The table shows latency in milliseconds (ms). Compute percentiles separately for each run, keeping all 20 browser samples.

| Run · metric | Min | p50 | p95 | Max |
| --- | --- | --- | --- | --- |
| **R1810 · REST** | 186.1 | 232.8 | 641.8 | 1,607.6 |
| **R1810 · WS** | 296 | 331 | 1,505 | 3,003 |
| R1809 · REST | 181 | 242.7 | 582.9 | 643.9 |
| R1809 · WS | 264 | 291 | 700 | 813 |

After disabling Simulator in R1810, the team reloaded history through REST and verified all 20 `messageId` values received in A. There were no retries or PATCH requests. At 18:45:20.724 (UTC+7), the team confirmed `ALLOW_SIMULATOR=false` and `REQUIRE_SIMULATOR_AUTH=true`. After refreshing the console, all six Ingest environment variables matched the original configuration.

**Why keep the runs separate?** The send-to-Portal p95 in R1810 exceeded the baseline by 805 ms. The first two messages took 3,003 ms and 1,505 ms, the two longest times in this run. Their timestamps coincided with two Normalizer cold starts. The measurements do not isolate network latency, SQS wait time or the effect of cold starts. These two sequential runs provide insufficient evidence to attribute the difference to a code change.

### Lambda execution times

Classify an invocation as **cold** when its `REPORT` includes `Init Duration` and **warm** when a complete record lacks that field. Leave incomplete records unclassified. Calculate p50/p95 from `Duration` for successful invocations in each group. With 18 or 19 warm samples, the p95 in Part 4 equals the maximum.

| Run · function | Warm (n) | p50 (ms) | p95 (ms) |
| --- | --- | --- | --- |
| **R1810 · Ingest** | 19 | 17.78 | 170.59 |
| **R1810 · Normalizer** | 18 | 97.17 | 466.02 |
| R1809 · Ingest | 20 | 13.51 | 55.99 |
| R1809 · Normalizer | 20 | 99.36 | 145.02 |

R1809 had 40 warm samples. R1810 had 37 warm samples and three cold samples. The cold group is too small to characterize a distribution. The table lists each invocation with its initialization time in a separate column.

| R1810 · cold | Duration (ms) | Init Duration (ms) |
| --- | --- | --- |
| Ingest | 637.25 | 340.08 |
| Normalizer (1) | 794.95 | 448.43 |
| Normalizer (2) | 793.41 | 395.13 |

### Check the second message in R1810

1. Find `seq = 2` in `5-4-4-manual-2026-12-18-R1810-matched.csv`. Simulator finished reading the HTTP 200 response after **210.5 ms**. Portal received the message **1,505 ms** after the send timestamp.
2. Find the two rows with the same `clientSentAtMs` in the R1810 Lambda CSV. Ingest recorded a `Duration` of 25.98 ms (warm). Normalizer recorded a `Duration` of 793.41 ms and an `Init Duration` of 395.13 ms (cold).
3. Sort the 20 `Portal_WS_ms` values in ascending order. The second message ranks 19th, so its latency is the **p95**. The first message took 3,003 ms and ranks 20th.

### Verify R1810 in CloudWatch

In **CloudWatch → Logs Insights**, select Sydney and **11:44:47–11:45:11 UTC on 18 December 2026**. Select both log groups, `/aws/lambda/omni-webhook-ingest` and `/aws/lambda/omni-message-normalizer`. Record the revision, runtime, architecture, memory, timeout and SQS batch settings when available. Both functions had 256 MB in R1810. The `REPORT` records alone cannot identify the backend commit.

The team captured figures 03–06 after disabling Simulator. A blurred mask covers the AWS account area in the upper-right corner.

```text
filter @type = "REPORT"
| parse @log /\/aws\/lambda\/(?<Lambda>[^:]+)$/
| stats count(*) as N, min(@duration) as Min_ms, max(@duration) as Max_ms,
    max(@maxMemoryUsed) / 1000000 as Peak_MB, sum(if(ispresent(@initDuration),1,0)) as Cold by Lambda
| sort Lambda desc
```

**Figure 03 · Simulated WebChat, overview.** Each function produced 20 `REPORT` entries. Peak memory usage reached 104 MB for Ingest and 113 MB for Normalizer.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/03-r1810-cloudwatch.png" alt="R1810 · Simulated WebChat. CloudWatch shows 40 REPORT entries, with Init Duration for one Ingest and two Normalizer invocations." >}}

Run the detail query and filter the results by function name to inspect each set of 20 rows. Read `ms` as duration, `Bill` as billed duration, `MB` as allocated memory and `Used` as peak memory usage. The query displays `Init = 0` for missing initialization times. The CSV leaves those cells blank.

```text
filter @type = "REPORT"
| parse @log /\/aws\/lambda\/(?<Lambda>[^:]+)$/
| fields @timestamp, @duration as ms, @billedDuration as Bill, @memorySize / 1000000 as MB, @maxMemoryUsed / 1000000 as Used, coalesce(@initDuration, 0) as Init
| sort Lambda desc, @timestamp asc
| display @timestamp, Lambda, ms, Bill, MB, Used, Init
```

**Figure 04 · Simulated WebChat, Ingest.** Match the row with an `Init` of 340.08 ms to the cold sample above.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/04-r1810-ingest.png" alt="R1810 · Simulated WebChat. 20 Ingest invocations with durations from 8.61 to 637.25 ms." >}}

**Figure 05 · Simulated WebChat, Normalizer.** Two rows show `Init` values of 448.43 ms and 395.13 ms.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/05-r1810-normalizer.png" alt="R1810 · Simulated WebChat. 20 Normalizer invocations with durations from 82.17 to 794.95 ms." >}}

To check individual batches, pair each Normalizer `REPORT` with its `NORMALIZER_BATCH_END` by `@requestId`. For this run, the query counts an invocation as `Matched` only for a single successful record per batch and zero failures. If batch sizes differ, check the record count for each batch.

```text
filter @log like /omni-message-normalizer$/ and (@type = "REPORT" or @message like /NORMALIZER_BATCH_END/)
| stats count(@duration) as reports, count(batchSize) as batches, max(batchSize) as size, max(succeeded) as ok, max(failed) as fail by @requestId
| stats count(*) as Invocations, sum(reports) as Reports, sum(batches) as Batches, sum(size) as Records,
    sum(ok) as Succeeded, sum(fail) as Failed, sum(if(reports=1 and batches=1 and size=1 and ok=1 and fail=0,1,0)) as Matched
```

**Figure 06 · Simulated WebChat, processing results.** All 20 batches matched, with 20 successful records and zero failures. Each observed batch contained one record. The configured batch limit remains unverified.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/06-r1810-batches.png" alt="R1810 · Simulated WebChat. CloudWatch matched 20 REPORT entries to 20 NORMALIZER_BATCH_END events with zero failed records." >}}

### Match browser samples to AWS logs

Match `clientSentAtMs` to history to retrieve the `createdAt` timestamp set by Ingest. Use the AWS clock for log correlation and the client clock for send-to-Portal latency. Estimate the start of Normalizer processing by subtracting `Duration` from the `REPORT` timestamp. The functions can overlap. Without a shared trace ID, the cross-function match relies on timing.

- **R1810.** Start each interval at one `createdAt` and end it immediately before the next. The last interval ends at the query boundary. Each interval contained one Ingest `REPORT` and one estimated Normalizer start. No records were reused.
- **R1809.** Each function had 23 `REPORT` entries from 07:56:13.673 to 07:56:43.610 UTC. Exclude the first three per function, which preceded the first measured message. Each `createdAt` matched one Ingest `REPORT` 8–56 ms later and one Normalizer start within the next 150 ms after that report. Request IDs confirmed 20 batches with one successful record each. These thresholds apply only to R1809. At inspection time for R1809, both functions used `$LATEST`, Node.js 22.x, arm64, 256 MB and a five-second timeout.

Store sanitized CSV files by run ID in `docs/report/evidence/`. Each run has three files ending in `sender.csv`, `receiver.csv` and `lambda.csv`. R1810 also has a per-message `matched.csv` file. Record sources and settings in the internal evidence index. Keep CDK results separate.

## 6. Demo video

**Video link, duration and actual playback timestamps pending.** Plan a 3–5 minute recording at 1080p using the verified AWS release. The times below are estimates. Record the demo separately to keep presentation activity out of the measurements. After editing, update them to match the final recording and verify link access in both language editions.

| Planned time | What to show |
| --- | --- |
| 00:00–00:45 | Show the architecture, CloudFront and Portal after Cognito sign-in. Identify Telegram as live and point out the **Mô phỏng** (simulated) labels on WebChat, Shopee and Zalo. |
| 00:45–02:15 | Show Portal beside the test channels. Receive, filter, assign, change status and reply in both directions. Include Telegram only with a confirmed test chat. |
| 02:15–02:35 | Compare the [duplicate send](../3-deduplication-retry-dlq/) with the saved history and corresponding logs. |
| 02:35–02:49 | Show R1810 figures 01–02. Point to the POST row in B, then NEW_MESSAGE in A. Report REST p95 of 641.8 ms and send-to-Portal p95 of 1,505 ms. |
| 02:49–03:08 | Show figures 03–05. Separate the 40 REPORT records into 37 warm and three cold invocations. Use the Init column to identify one Ingest cold start and two Normalizer cold starts. |
| 03:08–03:15 | Show figure 06. Confirm 20/20 successful batches. Give the R1809 send-to-Portal baseline p95 of 700 ms. |
| 03:15–04:15 | Use evidence of retries, the DLQ, alarms and SNS from an approved case. Label any edited waiting period with the actual elapsed time. |
| 04:15–04:45 | Present the [access checks](../2-auth-access-security/) for missing REST authentication or a missing WebSocket ticket. Identify anything still unverified. |

Use test data only. Redact passwords, JWTs, tickets, URL query strings, identifiers and customer content from images, logs and video. Keep video files outside Git. Draw performance conclusions only after reviewing the raw samples, discrepancies and deployed configuration.
