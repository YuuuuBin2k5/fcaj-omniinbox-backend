---
title: "Message Flow"
date: 2026-12-19
weight: 1
chapter: false
pre: " <b> 5.4.1 </b> "
draft: false
params:
  screenshot_revision: "e4e9a52a60c4"
  owner: "Nhật Anh"
  contributors: ["Duy","Trung Nam"]
  report_section: "5.4.1"
---

<!-- Owner: Nhật Anh. Contributors: Duy, Trung Nam. Keep this page in draft while the team reviews both languages and the evidence. -->

Follow one test message from submission to the recipient's screen, then reload the page and check the stored history. **HTTP 200 with `QUEUED` only confirms that Ingest placed the request on the queue.** To verify delivery, match the WebSocket event with the message on screen and the saved history.

> **Frontend #15 in Sydney, 19 December 2026.** The two MF-11 WebChat tests for `SENDING` and `UNKNOWN` passed **2/2** on CloudFront `ccd188e`. The `UNKNOWN` warning now names WebChat correctly. This run covered only those two states.

> **Frontend #14 in Sydney.** On 18 December 2026, R1812 passed **17/17 Playwright tests** on CloudFront `7c272ab`, covering MF-01 through MF-11. A separate DynamoDB check of GAP C was completed on 19 December and is not counted among those 17 tests.

> **Release used for the 13 passing Sydney tests on 18 December 2026.** CloudFront served frontend PR #11 (`976d013`), matching the manifest across 14 URLs. On 17 December the team compared API Handler, Normalizer and Outbound code with [HN-19 `057b8cf`](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/commit/057b8cf257ef17a06083824b44bcbdb7913d01f8). The two reruns used the [PR #13](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/13) test suite against the same application. The PR #12 pagination change was not deployed for this session.

Before testing your deployment, compare the SHA-256 of each deployed Lambda ZIP with the ZIP you intend to use. Check `index.mjs` and `origin-guard.mjs` in the same package; comparing only the handler can miss a different Origin Guard. Record each function's revision separately. References to `7080dcf` and HN-19 below identify the team's historical package, not a required version for your deployment.

### Rehearse before using AWS

These rehearsal commands apply to the documented frontend test checkout. First run `npm run` in the frontend directory and confirm both scripts are listed; the current local checkout may not include them. Install that checkout's Playwright version and Chromium as described in [Section 5.3.5](../../3-manual-deployment/5-frontend/). The first command opens two mock MF-10 tests. The second rehearses the AWS suite locally, including safety checks and 17 Playwright tests. Both use simulated data.

```bash
npm run test:e2e -- --grep MF-10 --headed
npm run test:e2e:aws:local
```

If the Telegram webhook returns 403, record MF-01 and MF-02 as blocked. You can test the simulated channels independently once their prerequisites are met.

## 1. Prepare two independent sessions

1. Verify your [frontend build on CloudFront](../../3-manual-deployment/5-frontend/), Lambda versions and E01–E05 checks in the AWS Console. See the [CloudFront and WAF configuration](../../3-manual-deployment/6-s3-cloudfront-waf/). Use two separate browser profiles on the same machine. Sign in to Cognito with two test accounts, A and B. Open `#inbox` in A and `#simulator` in B. Use only your confirmed Telegram test bot and test chat.
2. For tests that create messages through Simulator, first confirm the Cognito route `POST /prod/simulator/webhook/{channel}`, `VITE_SIMULATOR_WEBHOOK_AUTH=true` and `REQUIRE_SIMULATOR_AUTH=true`. Record the original Lambda `ALLOW_SIMULATOR` setting. In **Lambda → omni-webhook-ingest → Configuration → Environment variables**, enable `ALLOW_SIMULATOR=true` only for the approved test window, then restore the recorded value immediately afterward and verify it in the console. Telegram uses the separate `POST /prod/webhook/telegram` endpoint.
3. Open **Developer Tools → Network** before connecting. Label each socket locally using the `clientType` from `POST /prod/ws-ticket` and its corresponding WebSocket connection. Portal can stay active in the background while Simulator is visible. Inspect **Messages** on the correct WebSocket. Never save the ticket or its URL.
4. Use a distinct test marker for each run, such as `MF03-WEB-01`. Record the time, channel, session and consistent aliases for conversation and message IDs. If a message appears only after a history GET, record it as recovered through synchronization and leave real-time delivery unverified.

| Event | Receiving connections |
| --- | --- |
| `NEW_MESSAGE` | Only `portal` receives inbound messages. |
| `CONVERSATION_UPDATED` | Only `portal` receives status, assignment or unread changes. |
| `OUTBOUND_MESSAGE` | `portal` receives outbound updates. `simulator` receives simulated-channel replies only and excludes Telegram. |

### Run Playwright on AWS during an approved test window

You can also follow the MF steps below manually. For [Playwright on Sydney](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/005e715b912940b152e98f67d6fb0e9e7d4e47ce/e2e-aws/README.md), first verify the deployed build as described in Section 5.3.5. The suite opens two independent Cognito sessions. Signing in can change read state, and sending messages or issuing PATCH requests writes live data.

1. Point `OMNI_MANIFEST` to the `build-manifest.json` that matches the deployed release. The suite checks the hashes and sizes of files loaded by the browser. Verify all 14 URLs, cache settings, OAC and Lambda revisions separately. For the 19 December MF-11 run, use the #15 manifest (`ccd188e`) and the #16 Playwright suite (`005e715`).
2. Load `OMNI_A_USER`, `OMNI_A_PASSWORD`, `OMNI_B_USER` and `OMNI_B_PASSWORD` from secure storage into the process environment. Use distinct test accounts that have completed the initial password change. Keep values out of command lines, `VITE_*`, Git and screenshots.
3. Only during the approved window, choose one case with `OMNI_AWS_CASE` and set `OMNI_AWS_CONFIRM` to `SYDNEY_PROD_HN19`. For a full run, start with `MF-03` after checking the Ingest flags. This command selects WebChat only.For the two MF-11 status checks alone, skip this command and use the filter in the MF-11 section.

```bash
npm run test:e2e:aws -- --grep webchat
```

Keep one worker and the supplied reporter. Leave tracing, video, automatic screenshots, debug and retries disabled. Check which tests ran and which were skipped. A WebChat run leaves Shopee and Zalo unverified. If a response is lost, check history and delivery with the recipient before considering another run.

### Prepare the test data

For tests that require existing WebChat data, select separate QA conversations on the first page of 50. Use a `customerId` matching `^qa[a-z0-9_-]{6,38}$` and the display name `QA <customerId>`. Review the [case prerequisites](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/005e715b912940b152e98f67d6fb0e9e7d4e47ce/e2e-aws/README.md). Leave existing conversations unchanged. The fixture preparation and `Run-One.ps1` used for the team's R1812 run are not included in the workshop files; without that reviewed toolkit and its prepared data, treat `FAILED`, `SENDING`, `UNKNOWN` and legacy-missing-version cases below as historical evidence, not as steps you can reproduce by changing live records. Run only cases whose data prerequisites you can create and verify safely.

**R1812 fixture evidence.** One authorized operator used the R3 QA toolkit to create three WebChat conversations in a single conditional transaction. Each had one inbound and one outbound message. The team matched all nine records to the plan and found all three conversations in the latest 50 entries of `gsi-all-by-time` and on the first Portal page. This records the team's controlled test setup; the toolkit and fixture creation procedure are not supplied here, so these preloaded-state cases are not a self-service lab step.

| Automated case | Additional requirements |
| --- | --- |
| MF-01, MF-02 | Set `OMNI_CHAT_ID` to the private test chat ID, using 5–16 digits with no leading zero. Use a fresh `OMNI_MARKER` matching `^qa-[a-z0-9-]{8,40}$` for each test. After `TELEGRAM_READY`, send it once within 90 seconds. MF-02 requires an unassigned chat and `OMNI_SEND_TELEGRAM=ONCE`. |
| MF-06 | Point `OMNI_CUSTOMER` to an unassigned `OPEN` case with one unread message, preview `qa-in-0` and exactly one `FAILED` outbound message containing `qa-reply-<customerId>`. Set `OMNI_RETRY_FAILED=ONCE` only for an approved direct Playwright run. With QA R3, leave it unset. `Run-One.ps1` sets it after confirmation. |
| MF-08 legacy | Set `OMNI_LEGACY` to an unassigned conversation missing the `version` attribute. |
| MF-09 | Change `OMNI_CUSTOMER` to an unassigned case with exactly 51 unread messages. |
| MF-11 | Choose distinct cases with `OMNI_SENDING` and `OMNI_UNKNOWN`. Each must have an outbound `qa-reply-<customerId>` in the corresponding state on the latest history page. |

## 2. Verify two-way messaging

### MF-01. Receive a Telegram message in Portal

Send a fresh marker from your Telegram test account to the bot. Use a new conversation and leave it unopened to avoid automatic mark-read. In CloudWatch, correlate the webhook request ID with the Ingest log, SQS message, Normalizer invocation and DynamoDB record. In A, look for `NEW_MESSAGE` with `direction=INBOUND`. The new conversation has status `OPEN`, an increased `unreadCount` and no **Mô phỏng** badge. Open it, reload and confirm exactly one message with the same `messageId`.

**Real Telegram message in Portal.** In Duy’s MF-TG-01 run at 06:02 on 18 December 2026 (UTC+7), `TEST` appears once under **Telegram · Thật** (real Telegram). Identifying details are masked. The team checked the event and reloaded history in a separate MF-01 run at 09:27.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/01-telegram-inbound-e2e.png" alt="The 06:02 TEST message in a real Telegram conversation in Portal during Duy’s MF-TG-01 run" >}}

**MF-01 on #14.** The team reused a private test chat returned to the queue with no owner and zero unread messages. At 21:28 on 18 December 2026 (UTC+7), both Portals received the same `NEW_MESSAGE` exactly once. After reload, each showed one copy of the new message, `OPEN`, version 8 and one unread message. Look for the first marker in the two screenshots below. Testing conversation creation requires a chat that has never contacted the bot.

### MF-02. Reply to Telegram from Portal

For the manual test, use A to reply in the MF-01 conversation using a Vietnamese sentence with diacritics. Check `POST /prod/messages/reply`, a `SENT` record with `deliveredVia=telegram` and the message received on the Telegram device. For a new unassigned conversation, check that A becomes the owner and the status changes to `IN_PROGRESS`. Verify again after reload. B's Simulator socket must not receive the Telegram reply.

**Receipt on Telegram Desktop.** On 18 December 2026 (UTC+7), the device received the main reply at 09:28. At 09:30 the team sent a second reply with a new marker to check `OUTBOUND_MESSAGE` in the other Portal session. The two rows represent two separate sends.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-telegram-desktop-replies.png" alt="Telegram Desktop showing two distinct QA replies at 09:28 and 09:30" >}}

**Portal history.** At 20:06 on 18 December 2026 (UTC+7), the team reopened the conversation on CloudFront. Both reply markers match the Telegram Desktop capture above. The two screenshots were taken at different times.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-telegram-portal-history.png" alt="Portal history showing both matching Telegram replies at 09:28 and 09:30" >}}

**MF-02 on #14.** At 21:29 (UTC+7), the team sent a second marker from Telegram. A replied once. The API returned 200 with `SENT` and `deliveredVia=telegram`. Match both inbound markers and the reply to the second marker in Telegram Desktop and Portal history. The Portal screenshot shows a readback at 21:31. The two older replies are blurred.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-telegram-desktop-14.png" alt="Telegram Desktop shows two new QA markers and a single reply to the MF-02 marker" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-telegram-portal-14.png" alt="Portal #14 shows two inbound Telegram messages, one sent reply and an in-progress conversation" >}}

| Event | Portal A | Portal B | Version | Unread |
| --- | --- | --- | ---: | ---: |
| MF-01 · `NEW_MESSAGE` | 21:28:06.123 | 21:28:06.119 | 8 | 1 |
| MF-02 · `NEW_MESSAGE` | 21:29:25.736 | 21:29:25.750 | 9 | 2 |
| MF-02 · `OUTBOUND_MESSAGE` | 21:29:30.093 | 21:29:30.094 | 11 | 0 |

The table uses Chromium receive times (UTC+7). Each Portal received one frame per message ID. Session B also had a passive socket with `clientType=simulator`. It received no events for the Telegram conversation during observation. Ingest kept `ALLOW_SIMULATOR=false`. Both Portals showed exactly three new messages after reload. A owned the conversation with status `IN_PROGRESS`.

### MF-03. WebChat, Shopee and Zalo

In B, select each channel in turn, enter a test customer ID and distinct message, then select **Gửi tin mô phỏng** (send simulated message). Keep that conversation open in Simulator. In A, verify `NEW_MESSAGE` before reloading, the **Mô phỏng** badge and the correct `conversationId`. Reply from Portal. In B, check for `OUTBOUND_MESSAGE` on the `simulator` socket and one reply in the correct conversation. Verify `deliveredVia=simulator` and the history after reload. Record each channel separately.

**Identify a simulated channel.** During [run R1810](../4-performance-demo-video/), the sending tab displayed the **Mô phỏng** (simulated) badge on the WebChat conversation and the `POST /simulator/webhook/webchat` row in the metrics panel. This screenshot illustrates only the WebChat send step. To verify both directions, match each channel’s reply in Simulator to its outbound message in Portal.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/01-r1810-sender-rest.png" alt="R1810 sender showing the simulated WebChat conversation and the webhook POST row in the metrics panel" >}}

**Reading back all three channels.** Between 20:04 and 20:05 (UTC+7), the team reloaded each conversation on CloudFront. The first two images for each channel show Portal and the phone in Simulator on #11, respectively. Match the question and reply markers on the phone. The composer and send ID on the left are for a future request. No messages were sent during this review. The realtime results in the summary table come from the morning run.

**Display order in PR #11.** Each conversation contains one inbound message and one reply. Portal places the reply first because the outbound key uses the sending device’s clock. Simulator orders the same messages correctly by `createdAt`. For WebChat, the reply was created 4,194 ms after the question, but its key timestamp was 713 ms earlier. Check ordering separately from the message count and `SENT` status. See the [frontend fix](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/14).

**Recheck on #14 (`7c272ab`).** At 20:46 on 18 December 2026 (UTC+7), the team signed in through Cognito and reopened the three QA conversations on Portal via CloudFront. For WebChat, Shopee and Zalo, each question appeared before its reply in `createdAt` order. Each history contained two unique message IDs, one `SENT` reply, a matching preview and zero unread messages. REST returned `200` and `no-store`. This readback sent no messages or conversation PATCH requests.

**New messages in R1812.** For each channel, the first two screenshots show Portal and Simulator on #11. The third shows a new QA conversation after reloading Portal on #14. The question precedes the reply on all three channels. Playwright separately checked `NEW_MESSAGE` on both Portals and `OUTBOUND_MESSAGE` on the sending Portal and receiving Simulator.

**WebChat**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-portal.png" alt="WebChat on Portal PR #11 with the reply above the question" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-simulator.png" alt="WebChat history on Simulator with the same question and SENT reply" >}}

**Portal #14 after reload**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-14.png" alt="WebChat on Portal #14 after reload with the question above the reply" >}}

**Shopee**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-shopee-portal.png" alt="Shopee on Portal PR #11 with the reply above the question" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-shopee-simulator.png" alt="Shopee history on Simulator with the same question and SENT reply" >}}

**Portal #14 after reload**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-shopee-14.png" alt="Shopee on Portal #14 after reload with the question above the reply" >}}

**Zalo**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-zalo-portal.png" alt="Zalo on Portal PR #11 with the reply above the question" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-zalo-simulator.png" alt="Zalo history on Simulator with the same question and SENT reply" >}}

**Portal #14 after reload**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-zalo-14.png" alt="Zalo on Portal #14 after reload with the question above the reply" >}}

### MF-04. Deduplicate by customer

Record the `externalMessageId` and select **Gửi trùng ID (Test chống trùng)** (send duplicate ID). Two requests sharing the channel, `customerId` and external ID must produce one stored message and one unread increment if left unread. Switch customers, re-enter the original ID because the form generates a new one, and send once. The second customer must have a separate message. Check the `channel#customerId#externalMessageId` key against [Section 5.4.3](../3-deduplication-retry-dlq/). Counting UI bubbles alone can conceal duplicate writes.

**Readback.** Two QA customers shared the same external ID. At 20:06 (UTC+7), REST returned one inbound message for each customer. Both conversations had `version=1` and one unread message. The images show persisted history. The MF-04 test at 11:52 checked the duplicate submission.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/04-dedup-customer-a.png" alt="First QA customer with one stored message after duplicate submission" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/04-dedup-customer-b.png" alt="Second QA customer with an independent message using the same external ID" >}}

## 3. Handle failures

### MF-05. Two agents claim one conversation

Open `#inbox` in both profiles. Select the same `unassigned` conversation, record version `v` and compose a draft in each session. Have both agents select **Nhận ca** (claim) nearly simultaneously. Verify that both PATCH requests actually sent `expectedVersion=v` and `expectedAssignedAgent=unassigned`. If either session received the WebSocket update before clicking, repeat with a fresh conversation.

For a manual test, choose a conversation that is already read to isolate the claim from automatic mark-read. The [Playwright test](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/e2e-aws/flows.spec.js#L57-L94) marks both tabs as hidden and releases both claim requests together. If the winning tab sends an additional mark-read PATCH, compare responses in write order. That update can increment `version` again.

With no other writes, one request returns 200 with version `v+1` and the other returns 409 with `{ error, conversation }`. Before reloading, check that the losing session shows the current owner, keeps the draft and any quoted message, disables the composer and does not automatically replay the PATCH. After reload, verify the persisted owner and version in both sessions.

**R1812 · #14.** Two PATCH requests used `expectedVersion=1`. One returned 200 and the other 409. The screenshot shows the session that retained the draft.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/05-assignment-conflict-409.png" alt="The agent who lost the claim still sees the draft in the locked editor" >}}

### MF-06. Retry only a confirmed failure

1. Use a test message with a confirmed delivery failure. Keep its original `messageId` for comparison, capture the initial state and mask identifying details. Never change the bot token to induce failure.
2. Confirm that the message was never delivered, the cause has been resolved and the operator has approval. Choose either a manual run or Playwright. For a manual test, select **Thử lại tin này** (retry this message) once. For a Playwright run, let the test click the button. If the request times out or the result is unclear, stop and check history.
3. Verify exactly one POST to `/prod/messages/reply` with `retryOfMessageId` equal to the original ID. On the Portal socket, look for `OUTBOUND_MESSAGE` with the same ID and status `SENT`. Reload and reopen the conversation. Check for one record with that ID, one outbound bubble and no retry button.

**Before retry · R1812.** The conversation was `OPEN` and unassigned, with `version=1`, one unread message and preview `qa-in-0`. History contained exactly one `FAILED` outbound message.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/06-failed-before-retry.png" alt="Unassigned WebChat conversation with one unread message and a retry button under the failed reply" >}}

**After retry · R1812.** The [MF-06 test](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/7c272abbc822b615d032222dd658bf69f4382d75/e2e-aws/flows.spec.js#L96-L117) verified one POST and the same `messageId` in the WebSocket event and reloaded history. An independent Portal session also received the `SENT` event. Agent A owned the conversation, now `IN_PROGRESS` with `version=3` and `unreadCount=0`. History returned one inbound and one outbound message. DynamoDB still held the nine R3 records with no additional message.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/06-sent-after-retry.png" alt="Portal shows one recorded simulated reply, an in-progress conversation and zero unread messages" >}}

The test name keeps its `-failed` suffix. The check mark and **Đã ghi mô phỏng** (recorded in the simulator) confirm that WebChat recorded the reply. This test covers the simulated channel on AWS.

### MF-07. Recover after disconnection

Disconnect only session A and confirm its socket has closed. While A is offline, have B send a Simulator message to the conversation open in A. Reconnect A. Verify a fresh ticket request, a new connection and GET requests for the conversation list and history. The missed message must appear exactly once. Send another message after A displays **Trực tuyến** (online) to confirm real-time delivery over the new socket.

**History after reconnect.** The 20:04 (UTC+7) capture shows exactly three messages, including the initial message and the ones ending in `-miss` and `-live`. Check the original session separately for disconnect and ticket renewal timing.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/07-recovered-history.png" alt="Three messages in MF-07 history after synchronization" >}}

**R1812 · #14.** Portal disconnected after the first message. On reconnection it retrieved the second message over REST and received the third over WebSocket.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/07-ws-reconnect-resync.png" alt="Portal shows a connection warning with only the first message visible" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/07-live-after-resync.png" alt="All three messages after recovery and live delivery on the new connection" >}}

## 4. Verify HN-19 behavior

### MF-08. Change status and mark messages read

Open a new unassigned conversation with an unread message. Select **Đánh dấu đã đọc** (mark read), **Đánh dấu chưa đọc** (mark unread), **Đánh dấu đã đọc**, **Nhận ca** (claim), **Hoàn tất ca** (resolve) and **Hoàn tác** (undo) in order. With no other writes, six successful PATCH requests restore `OPEN`, set `unreadCount=0` and increase the version by 6. Check that each PATCH uses `expectedVersion` from the snapshot at the time of the action. For resolution with a last-message timestamp and for read-state changes, also inspect `expectedLastMessageAt`. For a legacy record without a version attribute, the API returns 0 and the first successful PATCH advances it to 1. Do not store a literal version of 0 in DynamoDB to simulate this case.

Have a new message arrive between the read and update to exercise a stale PATCH. On 409, verify that the session adopts the current conversation without replaying the stale request. Check two additional cases locally. The client must flag a malformed version or `Number.MAX_SAFE_INTEGER` before sending a PATCH. If a PATCH reaches the API with a missing or invalid `expectedVersion`, the API returns 400. Leave live records unchanged when testing these cases.

**After the conflict.** At 20:04 (UTC+7), REST still returned `version=2` and two unread messages. The screenshot shows the state after reload. The 13:02 run checked HTTP 409 and the PATCH count.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/08-unread-history.png" alt="MF-08 conversation retaining two unread messages" >}}

**R1812 · #14.** The PATCH used version 1 after the conversation reached version 2. Portal received 409, retained two unread messages and did not retry.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/08-status-read-conflict.png" alt="Portal reports 409 and retains two unread messages" >}}

**MF-08 legacy on #14 at 21:55 (UTC+7).** The team matched the 15 December WebChat message to the archived QA record before claiming the conversation. DynamoDB had no `version` attribute and the API returned `version=0`. The old customer key predates the current naming convention. The temporary test copy selected only the verified conversation using hashes of the conversation and message IDs.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/08-legacy-before-claim.png" alt="Unassigned WebChat conversation with one incoming message from 15 December before the claim" >}}

A selected **Nhận ca** (claim). Portal sent one PATCH with `expectedVersion=0` and `expectedAssignedAgent=unassigned`. The API returned 200 with `version=1`. B received `CONVERSATION_UPDATED` over WebSocket. Playwright simulated a hidden tab to prevent automatic read receipts. After reload both sessions showed the same owner, `OPEN`, one unread message and one bubble. The history and preview were unchanged.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/08-legacy-after-reload.png" alt="The new owner sees the same single message from 15 December and the resolve action after reload" >}}

The screenshots show the UI. The team checked the version through REST and strongly consistent DynamoDB reads. To repeat the first write, select another verified QA record with no `version` attribute. Releasing this conversation would increment its version.

### MF-09. Late messages, pagination and repeated events

Choose an unassigned test conversation with exactly 51 unread messages, including one beyond the first page of 50. Have A claim it. In B, select **Xem tin cũ hơn** (load older messages). Playwright sets A’s `visibilityState` to `hidden` and loads the last page in A. With all 51 messages loaded, check that `unreadCount` is still 51 and neither session has sent a mark-read PATCH. When A becomes visible again with the same thread open, only A sends the PATCH that sets `unreadCount` to 0. Reload to confirm the result. Also switch tabs manually when verifying the interface.

Two `NEW_MESSAGE` events with the same version but different `messageId` values must retain both messages. An older event may supply a previously unseen message without rolling back the conversation version. Identify event sequences reproduced only in local tests. Changing `sentAtMs` does not simulate late arrival because Normalizer orders simulated messages by their receipt time.

**R1812 · #14.** The screenshot precedes assignment. Playwright verified 50 + 1 unique messages across two pages. B sent no PATCH. A claimed the conversation at version 52, kept 51 unread while hidden and sent the read PATCH only on becoming visible. Session A showed version 53 and zero unread after reload. Playwright simulated tab visibility.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/09-paginated-unread.png" alt="Portal shows 51 unread messages and the option to load older messages on the first page" >}}

### MF-10. An inbound message arrives while a reply is pending

**Portal display.** Check both scenarios in the [MF-10 tests](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/conflicts.spec.js#L75-L145). The [AWS Playwright case](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/e2e-aws/flows.spec.js#L251-L287) holds the POST response in the browser to exercise both scenarios. Record which ordering the test controlled.

1. **WebSocket arrives before the REST response.** Send one reply. Count exactly one bubble while sending, when `OUTBOUND_MESSAGE` arrives and when the POST completes. Portal matches the `messageId` derived from `requestId` within the same conversation to replace the temporary bubble. While the **Đang gửi…** (sending) button is disabled, type a new draft. After the POST completes, the new draft must remain intact and the network log must show only one send request.
2. **A new message arrives before an older REST response.** After the reply is stored, have an inbound `NEW_MESSAGE` arrive while the POST response is pending. Rule out an automatic mark-read PATCH. The older response must preserve the newer version, preview and unread count. Reload and check for exactly one stored outbound message.

**GAP C · separate DynamoDB check, 19 December.** A separate Sydney test with WebSocket emission disabled recorded the inbound write after Outbound read version 2 and while its reply was `SENDING`. Normalizer advanced the conversation to version 3 with two unread messages. DynamoDB rejected Outbound's first conditional transaction; Outbound reread the conversation and succeeded on its second attempt. The final record retained two unread messages and one `SENT` reply. See the [timestamped transaction evidence](../../../evidence/5-4-gap-c-sydney-2026-12-19.csv). This isolated backend check is separate from the browser ordering tests and is not included in R1812's 17 Playwright results. The mock still cannot reproduce the DynamoDB access interval.

**MF-10 readback · 18 December.** At 20:06 (UTC+7), REST returned two inbound messages, one reply, `version=4` and one unread message. The browser blocked an automatic PATCH to preserve the test data. The screenshot shows the same PR #11 ordering issue as MF-03. This browser run did not establish server write order; the separate GAP C DynamoDB result above was recorded on 19 December.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/10-outbound-history.png" alt="MF-10 on PR #11 with one reply and one unread message" >}}

**R1812 · #14, browser ordering.** Playwright delayed the HTTP response in the browser so WebSocket arrived first. Portal displayed one reply, preserved the new draft and kept one unread message. The separate DynamoDB write-order result is described above.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/10-ui-concurrent.png" alt="One sent reply, one unread message and the new draft" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/10-outbound-concurrency.png" alt="Pending screenshot for the isolated GAP C DynamoDB write-order test; see the timestamped CSV evidence above" >}}

### MF-11. Pending sends

**Separate test on #14 · Ownership change.** If the API returns `409 CONVERSATION_ASSIGNED_TO_OTHER` before recording the reply, preserve the draft, refresh the owner and stop sending. In R1812, Portal kept the draft in the locked editor and reloaded history contained no outbound message.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/11-owner-conflict.png" alt="Locked editor retaining the draft after reassignment" >}}

**Check only the two WebChat states.** During the approved window, keep `ALLOW_SIMULATOR=false` and `REQUIRE_SIMULATOR_AUTH=true`. Set `OMNI_AWS_CASE` to `MF-11` and supply `OMNI_SENDING` and `OMNI_UNKNOWN` for two existing QA conversations in the first 50 results. Use this filter to exclude the ownership change test.

```bash
npm run test:e2e:aws -- --grep "MF-11 (SENDING|UNKNOWN)"
```

[Both tests](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/005e715b912940b152e98f67d6fb0e9e7d4e47ce/e2e-aws/flows.spec.js#L289-L330) must run and pass. Before and after refreshing history, verify `channel=webchat`, the expected status, the same outbound `messageId` and a single reply bubble. Portal must hide **Thử lại tin này** (retry this message). Confirm an additional history GET with HTTP 200 and **zero POST requests** to `/prod/messages/reply` from Portal A.

**SENDING on #15.** Reload Portal and reopen the conversation. The channel badge still reads **WebChat · Mô phỏng** and the reply still shows “Đang gửi tới kênh mô phỏng…” (sending to the simulated channel). There is no **Tải lại trạng thái** (reload status) button in this state. Wait for the result without sending another reply.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/11-sending-ccd188e.png" alt="Portal #15 shows one WebChat reply being sent to the simulated channel with no retry button" >}}

**UNKNOWN on #15.** Select **Tải lại trạng thái** (reload status). The warning still reads **WebChat (mô phỏng)**, correcting the Telegram label seen on #14. The original message remains `UNKNOWN`. Portal refreshed history without resending. Delivery remains unconfirmed.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/11-unknown-ccd188e.png" alt="Portal #15 names WebChat (mô phỏng) in the unconfirmed delivery warning and shows the reload status button" >}}

> The two #15 screenshots came from a separate Portal session at 08:40:47 and 08:40:50 (UTC+7) on 19 December. The browser simulated a hidden tab to avoid automatic mark-read. The capture session recorded zero PATCH requests and zero reply POSTs. The results table uses the earlier Playwright network checks.

## 5. Record results and hand off evidence

Use each row for actual AWS observations on the deployed release. Include the time and time zone, frontend and backend revisions, test marker and any deviation. Separate results by channel and subtest. Record blocked and skipped tests with reasons. Mark a case as passed only when the supporting evidence is available.

### Telegram after E03 {#telegram-waf}

On 19 December 2026, after the [two-rule E03 check](../../3-manual-deployment/5-frontend/#e03-query), the team tested both directions on frontend #15 (`ccd188e`) using an existing `IN_PROGRESS` QA bot conversation. The owner stayed the same. This check did not exercise the new assignment step in MF-02.

| Step | Result on AWS Sydney |
| --- | --- |
| Telegram to Portal | Minh received `NEW_MESSAGE` over WebSocket for the expected Telegram conversation. The message ID matched history. |
| Portal reply | A single reply POST returned 200. Portal received `OUTBOUND_MESSAGE` with `SENT` and `deliveredVia=telegram`. Telegram Desktop displayed one reply. |
| Reload | After reopening the conversation, both original IDs remained, with statuses `RECEIVED` and `SENT`. Each message appeared once. |

Record this check separately. The 17/17 result belongs to R1812 on #14.

### MF-11 recheck on frontend #15

On 19 December 2026 from 08:37:44 to 08:38:13 (UTC+7), Playwright `005e715` checked two R3 WebChat cases on release `ccd188e` in Sydney. The run used one worker and zero retries. **2 PASS, 0 FAIL, 0 SKIPPED**. The ownership change test and MF-06 were outside this run.

| Test | Full test duration | Reply POSTs from Portal A | Result after refresh |
| --- | ---: | ---: | --- |
| MF-11 · SENDING | 15 739 ms | 0 | GET 200, same message ID, one pending bubble. |
| MF-11 · UNKNOWN | 11 017 ms | 0 | GET 200, same message ID, one bubble, correct WebChat warning. |

Durations include sign-in and browser actions. See [Section 5.4.4](../4-performance-demo-video/) for separate REST and WebSocket latency measurements.

### R1812 on frontend #14

On 18 December 2026 (UTC+7), **all 11 tests in the first session passed** on CloudFront `7c272ab`. These covered MF-03 on three simulated channels, MF-04, MF-05, MF-07, two MF-08 cases, MF-09, MF-10 and the MF-11 ownership change. Three expected 409 responses occurred during simultaneous claims, a stale read update and a reply after reassignment.

Simulator opened at 20:55:56 with authentication required throughout. It closed at 21:00:04 after all 51 messages arrived. A second check at 21:00:14 confirmed `ALLOW_SIMULATOR=false` and `REQUIRE_SIMULATOR_AUTH=true`. MF-09 finished at 21:00:30 with Simulator disabled.

**Results on #14.** After verifying [E01–E05](../../3-manual-deployment/5-frontend/) at 21:16, the team completed both Telegram tests at 21:29 and MF-08 legacy at 21:55, bringing the total to 14/17. The three WebChat tests below brought R1812 to **17 PASS, 0 FAIL, 0 SKIPPED, 0 BLOCKED**.

| Test | Result recorded (UTC+7) | Playwright duration | Reply POSTs | Result |
| --- | --- | --- | --- | --- |
| MF-11 · SENDING | 23:44:57 | 12 335 ms | 0 | One outbound message after reload. |
| MF-11 · UNKNOWN | 23:46:05 | 11 777 ms | 0 | Status refreshed without resending. MF-11 passed 3/3. |
| MF-06 · FAILED | 23:57:21 | 14 766 ms | 1 | The same message changed to SENT. MF-06 passed 1/1. |

The team captured the three R3 cases on #14 in separate read-only sessions. POST counts come from Playwright assertions. Test durations include login and UI actions. Use R1810 for [latency in Section 5.4.4](../4-performance-demo-video/). At the time of these #14 sessions, the separate GAP C DynamoDB check had not yet been run; it was completed on 19 December as described above.

### Earlier results on frontend #11

**18 December 2026 (UTC+7).** Evidence supports 13 of 17 cases across several runs. Eight of ten Simulator cases passed initially. MF-08 and MF-10 encountered ambiguous unread labels across conversations. After scoping each label to the target row, both passed with fresh test data. The total does not establish the GAP C write order on AWS.

| Case | AWS result | Time (UTC+7) | Observations and limitations |
| --- | --- | --- | --- |
| MF-01 | Passed | 09:25–09:30 | Telegram → Portal, verified `NEW_MESSAGE` and history after reload. |
| MF-02 | Passed | 09:25–09:30 | The device received the reply. One approved follow-up verified `OUTBOUND_MESSAGE` on the second Portal. |
| MF-03 | Passed 3/3 | 11:51–11:52 | WebChat, Shopee and Zalo simulations each delivered through the correct sockets. Each history contained one inbound and one outbound message. |
| MF-04 | Passed | 11:52 | One record for a duplicate. Two customers sharing an external ID retained separate histories. |
| MF-05 | Passed | 11:53 | Concurrent claims returned 200 and 409. The draft survived and both sessions agreed on ownership after reload. |
| MF-06 | Not run on #11 | — | No eligible `FAILED` conversation was available at the time. |
| MF-07 | Passed | 11:53 | After reconnect, the Portal retrieved the missed message and displayed the next live message once. |
| MF-08 | Passed 2/3 | 11:54, 13:02 | Six PATCH requests advanced version 1 to 7. One stale PATCH returned 409 and preserved both unread messages. The legacy case still requires a missing `version` attribute. |
| MF-09 | Passed | 14:57 | R1809, 50 + 1 unique messages. B sent no PATCH. A retained 51 unread while hidden, then cleared them on becoming visible. Both sessions read the same owner and version 53. |
| MF-10 | UI passed | 13:02–13:03 | One reply and one bubble. The new draft survived the delayed response and unread stayed at 1 after reload. At the time, GAP C had passed locally; the separate AWS write-order check followed on 19 December. |
| MF-11 | Passed 1/3 | 11:55 | Reassignment returned 409. Portal kept the draft and history contained no outbound record. The team later tested `SENDING` and `UNKNOWN` on #14. |

**[MF-09 data in R1809](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/e2e-aws/flows.spec.js#L220-L249).** After all 51 events arrived, the team reset both meters and used a separate conversation for the performance run. Claiming the MF-09 conversation advanced `version` from 51 to 52. When A became visible, the mark-read PATCH sent `expectedVersion=52` and the original last-message timestamp. Both sessions showed `version=53`, `unreadCount=0` and 51 distinct message IDs after reload. Playwright simulated tab visibility. Manual tab switching still requires a separate check.

### Telegram evidence collected by Duy

Verify end-to-end two-way messaging on the AWS `manual-demo` environment (Sydney `ap-southeast-2`, CloudFront `dm57eupshw0mv.cloudfront.net`, FE PR #11 `976d013`): real Telegram inbound messages flowing through webhook → SQS → Normalizer → DynamoDB and pushed to the Portal over WebSocket, agent claim/update events (`CONVERSATION_UPDATED`), and real outbound replies delivered back to Telegram (`OUTBOUND`, `deliveredVia: "telegram"`).

| ID/scenario | Preconditions and input | Expected result | Actual result (18 Dec 2026) | Evidence |
| --- | --- | --- | --- | --- |
| **MF-TG-01 – Real Telegram Inbound** | Send `TEST` from the Telegram app to the bot configured with the CloudFront webhook | Stored in `OmniMessages` (`direction: INBOUND`, `status: RECEIVED`) and displayed in real time on the Portal (`Telegram · Thật`) | **Pass:** Portal displayed `TEST` (`06:02`, `Telegram · Thật`) and `OmniMessages` recorded `INBOUND` / `RECEIVED` at `2026-12-17T23:02:51.000Z` | Portal screenshot under MF-01 (`01-telegram-inbound-e2e.png`), `5-4-1/03-telegram-two-way-dynamodb-messages.png` |
| **MF-TG-02 – Real-time conversation update (`CONVERSATION_UPDATED`)** | Authenticated agent connected to WebSocket (`wss://.../prod?ticket=...`) claims or updates the conversation in the Portal | WebSocket pushes `{"event":"CONVERSATION_UPDATED",...}` to connected clients | **Pass:** DevTools Network → WS Messages received `CONVERSATION_UPDATED` with `assignedAgent`, `status`, and `unreadCount` at `06:05:15.460` | `5-4-1/02-websocket-conversation-updated.png` |
| **MF-TG-03 – Real Telegram Outbound** | Reply `Reply` from the Portal to the Telegram conversation | `omni-outbound-sender` delivers via Telegram Bot API and persists `OmniMessages` (`direction: OUTBOUND`, `status: SENT`, `deliveredVia: "telegram"`) | **Pass:** `OmniMessages` recorded `OUTBOUND` / `SENT` / `deliveredVia: "telegram"` / `content: "Reply"` at `2026-12-17T23:04:04.311Z` | `5-4-1/03-telegram-two-way-dynamodb-messages.png` |

Duy recorded these three steps in a separate run from 06:02 to 06:05 on 18 December 2026 (UTC+7). Timestamps ending in `Z` use UTC. The three steps do not add to the 17 MF tests. The WebSocket screenshot shows `CONVERSATION_UPDATED`. The team verified `OUTBOUND_MESSAGE` on the second Portal during MF-02 after 09:25.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-websocket-conversation-updated.png" alt="Browser DevTools WebSocket Messages capturing real-time CONVERSATION_UPDATED event" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-telegram-two-way-dynamodb-messages.png" alt="DynamoDB OmniMessages query confirming both INBOUND and OUTBOUND Telegram records (deliveredVia: telegram, status: SENT)" >}}

No functional issues occurred during the real two-way Telegram and WebSocket verification on 18 December 2026.

### Latency and CSV export for Section 5.4.4 {#measure-latency-and-save-csv-files-for-section-544}

Use the [PR #11 measurement guide](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/PERFORMANCE.md) for a separate run without induced failures, duplicates or delayed responses. Keep the MF-03 roles on the same machine. **A receives in Portal and B sends from Simulator**. The measurement guide labels the tabs in the opposite order. Select each file by the role of the tab.

1. After a warm-up message, go to the inbox in both A and B. Open **Công cụ QA và đo độ trễ** (QA and latency tools) and select **Phiên mới** (new session). Check the `http` label together with the deployed revision. The `mock` and `local-e2e` labels identify local data.
2. Switch B to Simulator in the same tab. For example, send 20 WebChat messages sequentially with unique IDs, a fixed size and a steady interval. Decide beforehand how long to wait after the last message. When the window ends, check **Đang chờ** (pending), select **Dừng đo** (stop) in A, return to B's inbox and stop there too. Avoid reloading during the run.
3. Select **Tải CSV** (download) to save two separate files or **Xuất CSV** (copy) to use the clipboard. Each tab holds up to 1,000 rows. Exports use session-specific aliases. Compare sequential sends by channel and `clientSentAtMs`, allowing for possible millisecond collisions.
4. Use REST webhook rows from **B** and WS `NEW_MESSAGE` rows from **A**. REST timing starts after token retrieval and ends after reading the JSON. WS timing runs from the Simulator's `sentAtMs`, passed through as `clientSentAtMs`, to the Portal callback, once per `messageId`. Exclude events from B's background Portal socket.

Within each file, for each `kind` and `operation` group, sort `latencyMs` for `ok` rows in ascending order. Use one-based rank `ceil(p × n / 100)`. With 20 successful samples, p50 is at position 10 and p95 at 19. Leave p50/p95 blank if no samples succeeded. Report sends, successful webhooks, unique receipts, errors, timeouts and pending requests separately. A difference between sends and receipts alone cannot establish a timeout. Report rendering, Telegram and Lambda timings separately for [Section 5.4.4](../4-performance-demo-video/).

### Close the test session

- **Evidence.** Store sanitized measurements under `docs/report/evidence/` with the prefix `5-4-1-`. Redact JWTs, tickets, URL query strings, secrets, account information and customer content before saving. Keep local, manual AWS and CDK results separate.
- **Close the session.** Clear the test variables from the process. Restore the original `ALLOW_SIMULATOR` value in the Ingest Lambda configuration and verify it after refreshing the console. If the Telegram webhook reports 403, record the time and correlate CloudFront, WAF, API Gateway and Ingest with [Section 5.4.2](../2-auth-access-security/). The HTTP status alone cannot identify the cause.
