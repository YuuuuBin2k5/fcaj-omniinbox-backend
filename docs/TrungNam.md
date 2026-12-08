# GuideMember5 – Hướng Dẫn Chi Tiết Cho Thành Viên 5 (CloudWatch Observability, Kiểm Thử, Clean-up, Video Demo & Biên Tập Báo Cáo Song Ngữ VI/EN) – v3

## Kế hoạch v3 theo 5 bước của team

Cập nhật 07/12/2026. Đọc [GuideTeam](GuideTeam.md) và [triển khai thủ công](TrienKhaiThuCong.md). Mốc “Ngày” bên dưới chỉ là gợi ý thời lượng; không thay thứ tự và điều kiện bàn giao. Tài liệu chưa xác nhận đã chạy test hoặc đã dọn tài nguyên.

| Bước | Việc của Trung Nam | Đầu ra |
| --- | --- | --- |
| 1 | Logs/metrics/alarms/SNS; phối hợp Vi lấy sự kiện CloudTrail | Giám sát dùng được trước test |
| 2 | Mở evidence index, kiểm tra ảnh từng owner và hướng dẫn VI/EN | Bảng tài nguyên/bằng chứng theo kịp thao tác |
| 3 | Chạy test, đo baseline, video; nhận số cost từ Vi | Test report, raw samples, p50/p95, demo thật |
| 4 | Chủ trì runbook theo inventory và dependency, review chéo | Clean-up đầy đủ, chưa xóa demo |
| 5 | CDK observability, chạy lại test, kiểm tra destroy | Bằng chứng riêng của CDK test |

Dùng [bảng tài nguyên](BangTaiNguyen.md), [mẫu bằng chứng/kiểm thử/chi phí](MinhChung_KiemThu_ChiPhi.md), [CleanUp](CleanUp.md) và [CDK môi trường riêng](CDK_MoiTruongRieng.md) làm đầu ra chung, không lập các bộ số mâu thuẫn.

---

> **Vai trò của bạn:** **AWS Observability, QA, Demo Director & Bilingual Documentation Lead**
>
> Các thành viên 1, 2, 3, 4 xây từng khối kỹ thuật; **bạn là người chứng minh hệ thống chạy đúng như sơ đồ Architecture** và gom mọi thứ thành sản phẩm nộp cho Ban Giám Khảo FCAJ. Bạn nắm 4 hạng mục chấm điểm trực tiếp:
> 1. **Operational Excellence (0.5 / 3.5 điểm Architecture) & Cost Optimization:** `CloudWatch Logs` (retention 7 ngày), `CloudWatch Alarms` + `Amazon SNS` cảnh báo khi có tin lỗi rơi vào `DLQ` hoặc normalizer xử lý lỗi, log của API Gateway.
> 2. **Kiểm thử & Đo lường (Testing & Validation):** 5 kịch bản (Happy path, Chống trùng, Lỗi DLQ, Bảo mật âm tính, Đo hiệu năng) kèm ảnh minh chứng.
> 3. **Troubleshooting & Clean-up:** hai mục bắt buộc của chuẩn Workshop FCAJ.
> 4. **Đạo diễn Demo (Live Demo + Video) & Website Báo cáo Song ngữ (VI / EN).**

> [!IMPORTANT]
> **Những điều đã thay đổi so với bản v1 (đọc trước khi làm):**
> * Runtime mọi Lambda là **Node.js 22.x**; số Lambda là **5 lõi + 1 tùy chọn** (`omni-ai-suggester`, pha 2).
> * **Telegram là kênh thật duy nhất.** Shopee / Zalo / WebChat là **kênh mô phỏng** – mọi ảnh, video, báo cáo phải gắn nhãn **"Mô phỏng"**.
> * **AI (Bedrock) là pha 2, tùy chọn.** Kịch bản test chính và video **không được phụ thuộc** vào AI.
> * Alarm thứ hai **không còn là `Lambda Errors`** (vì handler có `try/catch`, metric `Errors` gần như luôn bằng 0) mà là **metric filter** trên log của normalizer.
> * Test DLQ mất **≈ 2–3 phút** và cần bật cờ `ENABLE_FAULT_INJECTION` tạm thời.
> * Phần Troubleshooting **không được viết sẵn lỗi giả**: chỉ ghi lỗi nhóm thực sự gặp.
> * **Không chụp bù:** mọi ảnh phải chụp lúc đang làm. Tuyệt đối không để lộ token/mật khẩu trong ảnh.

---

## 1. Nhiệm Vụ 1: Thiết Lập Giám Sát, Tối Ưu Log & Cảnh Báo Tự Động (Ngày 2 và Ngày 6–8)

Vào AWS Console (Region `ap-southeast-1`), **chụp ảnh từng bước**.

### Bước 0 (NGÀY 2 – làm TRƯỚC khi Member 3/4 deploy Lambda): Tạo sẵn 5 Log Group lõi với retention 7 ngày

> **Vì sao phải tạo trước?** Lambda tự tạo log group ở lần chạy đầu tiên với cấu hình mặc định `Never expire` (giữ log vĩnh viễn, tốn phí lưu trữ). Nếu bạn chỉ chỉnh retention sau khi hàm đã chạy, mọi log group tạo sau đó (hàm mới, deploy lại, xóa/tạo lại) lại quay về `Never expire`. Tạo sẵn log group đặt tên đúng chuẩn `/aws/lambda/<tên-hàm>` thì Lambda dùng luôn log group này.

Cách 1 – Console: **CloudWatch** → **Logs** → **Log groups** → **Create log group**, đặt tên và chọn **Retention setting = `1 week (7 days)`** cho 5 log group lõi (AI chỉ thêm khi bật):
* `/aws/lambda/omni-webhook-ingest`
* `/aws/lambda/omni-message-normalizer`
* `/aws/lambda/omni-api-handler`
* `/aws/lambda/omni-ws-handler`
* `/aws/lambda/omni-outbound-sender`
* `/aws/lambda/omni-ai-suggester` *(tùy chọn: chỉ tạo trước khi nhóm thực sự bật AI)*

Cách 2 – CLI (nhanh hơn, cần quyền `logs:CreateLogGroup`, `logs:PutRetentionPolicy`):

```bash
for fn in omni-webhook-ingest omni-message-normalizer omni-api-handler omni-ws-handler omni-outbound-sender; do
  aws logs create-log-group --log-group-name "/aws/lambda/$fn" --region ap-southeast-1
  aws logs put-retention-policy --log-group-name "/aws/lambda/$fn" --retention-in-days 7 --region ap-southeast-1
done
```

📸 **Ảnh 1:** Danh sách Log groups, cột **Retention** = `1 week` cho 5 nhóm lõi (và AI nếu bật); đây là cấu hình baseline, gửi Vi ghi ledger/cost.
> Ngày 8: kiểm tra lại cột Retention sau khi các hàm đã chạy thật. Nếu có log group nào ngoài danh sách (ví dụ log group API Gateway) đang `Never expire` thì sửa luôn.

### Bước 1: Tạo `Amazon SNS Topic` & Subscription Email

1. **Amazon SNS** → **Topics** → **Create topic** → **Type: `Standard`**, **Name:** `omni-alert-topic`.
2. **Create subscription**: **Protocol:** `Email`, **Endpoint:** email thật của nhóm (email trưởng nhóm).
3. Mở hộp thư, bấm **`Confirm subscription`** trong email từ AWS Notifications. **Kiểm tra cả thư mục Spam/Quảng cáo** – email xác nhận và email cảnh báo rất hay rơi vào đó.
4. 📸 **Ảnh 2:** Subscription trạng thái **`Confirmed`**.

### Bước 2: `CloudWatch Alarm` canh gác hàng đợi lỗi `omni-inbound-dlq` (0.5đ Operational Excellence)

1. **CloudWatch** → **Alarms** → **Create alarm** → **Select metric** → **SQS** → **Queue Metrics** → chọn `omni-inbound-dlq` + metric **`ApproximateNumberOfMessagesVisible`**.
2. **Statistic:** `Maximum`; **Period:** `1 minute`.
3. **Conditions:** `Static`, `Greater/Equal (>=)`, **than** `1`.
4. Mở **Additional configuration**: **Datapoints to alarm** `1 out of 1`; **Missing data treatment = `Treat missing data as good (not breaching)`** (`notBreaching`).
   > Lý do: SQS chỉ gửi metric khi queue có hoạt động. Nếu để mặc định `missing`, alarm sẽ nằm ở trạng thái `INSUFFICIENT_DATA` thay vì `OK` khi DLQ trống, làm ảnh minh chứng khó hiểu.
5. **Notification:** `In alarm` → SNS topic `omni-alert-topic`.
6. Tên alarm: **`OmniInbox-DLQ-Messages-Alarm`** → **Create alarm**.
7. 📸 **Ảnh 3:** Trang chi tiết alarm hiển thị metric, ngưỡng `>= 1`, Missing data = `notBreaching`.

### Bước 3: Alarm thứ hai – Đếm lỗi xử lý của normalizer bằng Metric Filter

> **Vì sao KHÔNG dùng metric `Lambda → Errors`?** Các hàm của nhóm đều bắt lỗi bằng `try/catch` rồi trả về `batchItemFailures` (normalizer) hoặc `statusCode 500` (ingest, api, outbound). Lambda coi invocation đó là **thành công**, nên metric `AWS/Lambda Errors` gần như **luôn bằng 0** dù message đang xử lý hỏng. Vì vậy Member 3 đã cho normalizer log một dòng bắt đầu bằng **`[NORMALIZER_FAILURE]`** mỗi khi một record bị lỗi; ta đếm dòng log này.

**Tạo Metric Filter** (CloudWatch → Logs → Log groups → `/aws/lambda/omni-message-normalizer` → tab **Metric filters** → **Create metric filter**):
* **Filter pattern:** `"[NORMALIZER_FAILURE]"` (có dấu ngoặc kép).
* **Filter name:** `NormalizerFailures`
* **Metric namespace:** `OmniInbox` – **Metric name:** `NormalizerFailures` – **Metric value:** `1` – **Default value:** `0`.

Hoặc bằng CLI:

```bash
aws logs put-metric-filter \
  --log-group-name /aws/lambda/omni-message-normalizer \
  --filter-name NormalizerFailures \
  --filter-pattern '"[NORMALIZER_FAILURE]"' \
  --metric-transformations metricName=NormalizerFailures,metricNamespace=OmniInbox,metricValue=1,defaultValue=0 \
  --region ap-southeast-1
```

**Tạo Alarm** trên metric `OmniInbox / NormalizerFailures`:
* **Statistic:** `Sum`, **Period:** `5 minutes`, **Condition:** `>= 1`, **Missing data:** `notBreaching`, **Notification:** `omni-alert-topic`.
* Tên alarm: **`OmniInbox-Normalizer-Failures-Alarm`**.
* 📸 **Ảnh 4:** Metric filter + Alarm đã tạo.

### Bước 4 (Tùy chọn): Alarm tuổi message cũ nhất của queue chính

* Metric `SQS → omni-inbound-queue → ApproximateAgeOfOldestMessage`, `Maximum`, `>= 300` (giây), 1 phút, missing = `notBreaching`, gửi `omni-alert-topic`. Alarm này báo khi hàng đợi bị "kẹt" (Lambda không xử lý kịp). Tên: `OmniInbox-Queue-Age-Alarm`.

### Bước 5: Bật Logging cho API Gateway (REST và WebSocket)

> Yêu cầu của barem Operational Excellence: có log cho **Lambda và API Gateway**.

1. **Role đẩy log:** nhờ Member 2 tạo role `omni-apigw-cloudwatch-role` (gắn policy `AmazonAPIGatewayPushToCloudWatchLogs`). Nếu môi trường `Lift Off Soon` chặn tạo role, ghi lại đúng thực tế trong báo cáo và dùng role có sẵn nếu được phép.
2. **API Gateway** → **Settings** (cấp tài khoản) → dán ARN vào **CloudWatch log role ARN** → **Save**.
3. Tạo 2 log group (retention **7 ngày**): `/aws/apigateway/omni-rest-prod-access` và `/aws/apigateway/omni-ws-prod-access`.
4. Với **`OmniInbox-REST-API` → Stage `prod` → Logs and tracing → Edit**: bật **CloudWatch Logs = `Errors and info logs`** và **Custom access logging** (chọn log group REST ở trên, định dạng `JSON`). Làm tương tự cho **`OmniInbox-WebSocket-API` → Stage `prod`**.
5. 📸 **Ảnh 5:** Trang Stage `prod` hiển thị logging đã bật + log group có log đầu tiên.

### Lưu ý vận hành quan trọng về Alarm & Email (đọc kỹ trước khi test/demo)

* **SNS chỉ gửi email khi alarm CHUYỂN trạng thái sang `In alarm`.** Nếu alarm vẫn đang ở `In alarm` từ lần test trước, bạn sẽ **không** nhận thêm email nào ở lần test sau.
* Trước mỗi lần demo/test: (1) **Purge** `omni-inbound-dlq` (SQS → queue → **Purge**), (2) **chờ** cả hai alarm về **`OK`**, (3) rồi mới chạy kịch bản lỗi.
* Email SNS có thể mất vài chục giây và hay vào Spam.

---

## 2. Nhiệm Vụ 2: Thực Hiện 5 Kịch Bản Kiểm Thử & Chụp Ảnh Minh Chứng (Ngày 8–10)

Theo chuẩn FCAJ, phần **Testing & Validation** phải có **Log, Metric và kịch bản lỗi**. Bạn thực hiện đủ 5 kịch bản dưới đây. **Điều kiện tiên quyết:** link CloudFront đang chạy bản build `VITE_USE_MOCK=false` (không hiển thị nhãn "Local Mock Mode"); Telegram webhook đã đăng ký; hai tài khoản Cognito đã dùng được.

> **Quy tắc ảnh:** (1) Che token, mật khẩu, `webhook_secret`, ticket trong mọi ảnh/URL. (2) Gắn nhãn **"Mô phỏng"** khi ảnh có Shopee/Zalo/WebChat. (3) Ảnh phải thấy rõ **giờ hệ thống** hoặc `createdAt` khi có thể.

### Kịch Bản 1: Luồng Đa Kênh Thời Gian Thực (End-to-End Happy Path) – *Không phụ thuộc AI*

1. Đăng nhập **OmniInbox Agent Portal** (CloudFront) bằng tài khoản Cognito của nhân viên (Agent Minh).
2. Dùng điện thoại nhắn vào **Telegram Bot thật**: *"Chào shop, mình muốn hỏi mẫu áo khoác size L"*.
3. Mở trang **Omnichannel Simulator** (đăng nhập, **kênh mô phỏng**), gửi một tin từ **Shopee** và một tin từ **Zalo**.
4. 📸 **Ảnh 6:** Agent Portal hiển thị 3 hội thoại với 3 nhãn kênh; kênh Shopee/Zalo có nhãn **"Mô phỏng"**, Telegram là kênh thật.
5. Trên Agent Portal: đổi trạng thái → `Đang tư vấn`, gán cho chính mình (`Agent Minh`), soạn và bấm **Gửi** một câu trả lời cho hội thoại Telegram.
6. 📸 **Ảnh 7:** Điện thoại Telegram nhận được câu trả lời; Web hiển thị trạng thái `SENT` (✓✓).
7. Trả lời cho hội thoại Shopee (mô phỏng) → 📸 **Ảnh 8:** Panel phản hồi trên **trang Simulator** hiển thị câu trả lời (nhận qua WebSocket), tin nhắn trên Web ghi `deliveredVia: simulator` (không giả vờ là đã gửi ra Shopee thật).
8. **Kiểm tra mở lại hội thoại:** chuyển hội thoại Telegram sang `Đã hoàn tất (RESOLVED)`, rồi nhắn thêm một tin từ Telegram → hội thoại phải **tự quay lại `OPEN`** và xuất hiện ở bộ lọc "Chưa xử lý". 📸 **Ảnh 9.**
9. **Kiểm tra xung đột phân công (tùy chọn):** mở 2 trình duyệt đăng nhập 2 tài khoản (Minh, Lan), cùng bấm nhận một hội thoại `unassigned` → một bên phải nhận thông báo **409 "đã có người nhận"**, bên kia thấy cập nhật real-time (`CONVERSATION_UPDATED`). 📸 **Ảnh 10.**
10. 📸 **Ảnh 11:** DynamoDB Console: bản ghi thực tế trong `OmniConversations` (có `gsi1pk`, `assignedAgent`, `status`) và `OmniMessages` (có `direction`, `status`, `deliveredVia`).
11. *(Chỉ nếu nhóm đã làm AI pha 2 và "go")* Bấm nút gợi ý AI, 📸 **Ảnh 12:** thể hiện rõ **nhãn nguồn** (`✨ AI (Amazon Bedrock)` hoặc `Gợi ý mẫu (AI chưa khả dụng)`). Không có AI thì bỏ ảnh này, **không ảnh hưởng điểm kịch bản 1**.

### Kịch Bản 2: Kiểm Thử Chống Trùng Lặp (Idempotency)

1. Trên **Simulator**, chọn một khách (ví dụ `customerId = shopee_user_889`), đặt `externalMessageId = dup_test_999`, bấm **`🔁 Bắn lặp lại cùng Message ID`** (gửi 2 request **cùng `customerId` + cùng `externalMessageId`**).
   > Khóa idempotency là `<channel>#<customerId>#<externalMessageId>`, nên **bắt buộc cùng cả customerId**; đổi customerId thì hệ thống coi là tin khác.
2. 📸 **Ảnh 13:** Web nhân viên chỉ có **đúng 1 tin** `dup_test_999`.
3. 📸 **Ảnh 14:** `CloudWatch Logs` của `omni-message-normalizer` hiển thị dòng:
   `[IDEMPOTENCY] Duplicate message skipped: shopee#<customerId>#dup_test_999`
   (thay `<customerId>` bằng giá trị thật, ví dụ `shopee#shopee_user_889#dup_test_999`).
4. 📸 **Ảnh 15:** Bảng `OmniIdempotency`: item `shopee#<customerId>#dup_test_999` có `state = DONE` và cột `ttl`.
5. *(Chứng minh khóa Telegram không đụng nhau giữa 2 khách)*: dùng 2 tài khoản Telegram khác nhau nhắn tin liên tiếp; cả 2 tin đều phải xuất hiện (khóa gồm `chat.id`).

### Kịch Bản 3: Chịu Lỗi – Dead-Letter Queue & CloudWatch Alarm (Điểm Nhấn Kỹ Thuật)

> **Cờ `forceError` mặc định bị VÔ HIỆU.** Hàm chỉ ném lỗi khi biến môi trường `ENABLE_FAULT_INJECTION="true"`. Bạn phải bật tạm và **tắt lại ngay sau khi test**.

**Chuẩn bị:** (1) Purge `omni-inbound-dlq`; (2) chờ `OmniInbox-DLQ-Messages-Alarm` và `OmniInbox-Normalizer-Failures-Alarm` về **OK**; (3) phối hợp Member 3 đặt `ENABLE_FAULT_INJECTION=true` trên `omni-message-normalizer`, và đảm bảo `ALLOW_SIMULATOR=true`.

**Thực hiện:**
1. Gửi payload lỗi (nút `💥` trên Simulator nếu build có `VITE_ENABLE_FAULT_UI=true`, hoặc bằng curl):
   ```bash
   curl -i -X POST "https://<distribution>.cloudfront.net/prod/webhook/shopee" \
     -H "Content-Type: application/json" \
     -d '{"customerId":"fault_user_01","externalMessageId":"fault_001","text":"boom","forceError":true}'
   ```
   Kỳ vọng: `HTTP 200` (ingest chỉ đẩy vào SQS).
2. Normalizer ném `SIMULATED_DLQ_ERROR`; SQS retry. Với `visibility timeout = 30s` và `Maximum receives = 5`, message chuyển sang `omni-inbound-dlq` sau **≈ 2–3 phút**. Đây là thời gian chờ bình thường; **hãy báo trước khi demo**, và khi quay video thì cắt đoạn chờ.
3. 📸 **Ảnh 16:** Log của normalizer có 5 dòng `[NORMALIZER_FAILURE]` cho record này.
4. 📸 **Ảnh 17:** Hàng đợi `omni-inbound-dlq` có `Messages available: 1`.
5. 📸 **Ảnh 18:** Cả `OmniInbox-DLQ-Messages-Alarm` và `OmniInbox-Normalizer-Failures-Alarm` chuyển sang **`In alarm`**.
6. 📸 **Ảnh 19:** **Email cảnh báo** từ AWS SNS (kiểm tra Spam).
7. **Dọn lại:** đặt `ENABLE_FAULT_INJECTION=false` (📸 **Ảnh 20:** biến môi trường đã tắt), khắc phục nguyên nhân rồi redrive/xác nhận message đã xử lý đúng; chỉ xóa dữ liệu test sau khi lưu bằng chứng, chờ alarm ổn định.

### Kịch Bản 4: Bảo Mật Âm Tính (Negative Security Tests) – *Chứng minh các lớp bảo vệ có thật*

Mục tiêu: chứng minh Security Pillar bằng **thử tấn công và bị chặn**. Mọi lệnh dùng placeholder; **không dán token/ticket thật vào báo cáo**.

| # | Thử nghiệm | Lệnh / thao tác | Kết quả mong đợi |
| :-- | :--- | :--- | :--- |
| 4a | Gọi API nhân viên **không có token** | `curl -i "https://<distribution>.cloudfront.net/prod/conversations"` | `401 Unauthorized` |
| 4b | Gửi trả lời **không có token** | `curl -i -X POST ".../prod/messages/reply" -H "Content-Type: application/json" -d '{"conversationId":"CONV#telegram#1","content":"x"}'` | `401` |
| 4c | Mở WebSocket **không có ticket** | `npx wscat -c "wss://<WS_API_ID>.execute-api.ap-southeast-1.amazonaws.com/prod"` | Kết nối bị từ chối (HTTP 401) |
| 4d | Mở WebSocket với **ticket giả** | `npx wscat -c "wss://<WS_API_ID>.execute-api.ap-southeast-1.amazonaws.com/prod?ticket=fake-ticket"` | Bị từ chối |
| 4e | Webhook Telegram **thiếu secret** | `curl -i -X POST ".../prod/webhook/telegram" -H "Content-Type: application/json" -d '{"message":{"message_id":1,"chat":{"id":1},"text":"x"}}'` | `403` |
| 4f | Webhook Telegram **sai secret** | thêm `-H "X-Telegram-Bot-Api-Secret-Token: wrong"` | `403` |
| 4g | Kênh mô phỏng khi **tắt `ALLOW_SIMULATOR`** | đặt `ALLOW_SIMULATOR=false`, `curl -i -X POST ".../prod/webhook/shopee" -H "Content-Type: application/json" -d '{"customerId":"c1","externalMessageId":"x1","text":"hi"}'` | `403` hoặc `404` (ghi đúng mã thực tế), sau đó **bật lại** `true` |
| 4h | Kênh **không nằm trong whitelist** | `curl -i -X POST ".../prod/webhook/hacker" -d '{}'` | `404` |

* Thêm 4i *(tùy chọn)*: bấm nhanh > 40 request/giây vào webhook để thấy throttling `429` (stage `prod` giới hạn 20 rps / burst 40).
* 📸 **Ảnh 21:** Terminal chụp kết quả 4a–4h (che URL ID nếu cần; **tuyệt đối không có token**).
* 📸 **Ảnh 22:** Log của API Gateway/Lambda ghi nhận các yêu cầu bị chặn.

### Kịch Bản 5: Đo hiệu năng baseline và kiểm tra edge

Thực hiện theo [bộ kiểm thử chung](MinhChung_KiemThu_ChiPhi.md): **bổ sung E01–E05 bắt buộc** cho S3/OAC, routing CF, WAF Block, direct-origin rejection và API không cache. Kịch bản security cũ ở trên chỉ là một phần, chưa đủ nghiệm thu kiến trúc mới.

Đo client API latency, Simulator → Portal cùng đồng hồ và Lambda duration riêng. Ghi số gửi/thành công/lỗi, cấu hình Lambda, workload, code version, thời gian và raw data. Dùng bảng đo chung, không điền số trước khi đo. Chỉ phân loại cold khi CloudWatch REPORT có Init Duration; idle không chứng minh cold.

Ví dụ truy vấn duration trong CloudWatch Logs Insights (chọn từng log group, đúng thời gian test):

```text
filter @type = "REPORT"
| stats count() as invocations,
        pct(@duration, 50) as p50_ms,
        pct(@duration, 95) as p95_ms,
        max(@maxMemoryUsed) as max_memory_used
```

Truy vấn tách invocation có `@initDuration` nếu cần phân tích cold; Lambda duration không phải thời gian đầu-cuối. Giữ log đủ lâu để trích số trước retention 7 ngày. Gửi usage và cấu hình thật cho Vi làm bảng cost, không suy ra hóa đơn chỉ từ số request.

---

## 3. Nhiệm Vụ 3: Troubleshooting & Clean-up (Ngày 10–11)

### A. Mục `Troubleshooting & Reflection` – CHỈ GHI LỖI THẬT

> [!WARNING]
> **Không được viết sẵn "lỗi thực tế" khi nhóm chưa gặp.** Một lỗi bịa ra bị giám khảo hỏi sâu sẽ phản tác dụng (và vi phạm tinh thần "tự làm"). Chỉ ghi những lỗi nhóm **thật sự gặp**, kèm **log hoặc ảnh**. Trong suốt quá trình làm (Ngày 1–10), mỗi thành viên ghi nhanh lỗi vào một sổ chung; Member 5 tổng hợp.

**Mẫu bắt buộc cho MỖI lỗi thật:**

| Mục | Nội dung |
| :--- | :--- |
| **Triệu chứng** | Người dùng/nhóm thấy gì (thông báo lỗi, hành vi sai) |
| **Log / Ảnh** | Dòng log, mã lỗi, ảnh chụp tại thời điểm xảy ra |
| **Nguyên nhân gốc** | Vì sao xảy ra (đã xác minh, không đoán) |
| **Cách sửa** | Thay đổi cấu hình/code cụ thể |
| **Bài học** | Điều nhóm sẽ làm khác đi |

**Danh sách "lỗi thường gặp cần theo dõi"** *(chỉ đưa vào báo cáo nếu nhóm THỰC SỰ gặp; đây là gợi ý để mọi người chú ý khi làm, không phải nội dung để copy)*:
* **CORS**, kể cả khi API Gateway tự trả 401/403/5xx mà thiếu header CORS (cần bật Gateway Responses 4XX/5XX có CORS) hoặc `OPTIONS` bị authorizer chặn.
* **`410 GoneException`** khi bắn WebSocket tới `connectionId` đã đóng.
* **Telegram bắn lặp webhook** khi phản hồi chậm hoặc trả 5xx.
* **`AccessDenied` khi đọc SSM `SecureString`** (kiểm tra IAM role, key KMS).
* **Cognito `FORCE_CHANGE_PASSWORD`** khiến đăng nhập demo bị kẹt.
* **CloudFront 403/404:** kiểm tra OAC/bucket policy, behavior và hash navigation; không sửa bằng global error response che lỗi REST API.
* **Alarm không gửi email** (chưa Confirm subscription, đã ở `In alarm`, vào Spam).
* **Model Bedrock hết hạn (EOL) hoặc `AccessDeniedException`** (chỉ khi làm AI pha 2).

### B. Bước 4: Hoàn thiện clean-up từ tài nguyên đã tạo

Dùng [CleanUp.md](CleanUp.md) làm runbook chính. Thu từ mỗi owner: ID/ARN, dependency, dữ liệu cần lưu, cách xóa, tài nguyên dùng chung và bước kiểm tra còn sót; review cùng [resource ledger](BangTaiNguyen.md).

**Viết hướng dẫn không phải chạy xóa demo.** Manual giữ đến hết nhu cầu nộp/chấm; CDK test chỉ bắt đầu sau khi runbook đã review. Lần destroy CDK test là bằng chứng riêng, không tự nhận đã thử toàn bộ clean-up manual.

Các điểm bắt buộc: ngừng đúng bot/producer; lưu hoặc xử lý queue trước xóa; CloudFront/WAF/OAC theo dependency; CloudTrail/log bucket; 3 SSM parameters; versioned S3 objects/backups; IAM/log roles dùng chung; retained resources và CDK bootstrap. Không yêu cầu tổng phí tháng về 0, kiểm tra phí mới sau dọn khi Billing cập nhật.

---

## 4. Nhiệm Vụ 4: Biên Tập Website Báo Cáo Song Ngữ (VI / EN) & Quay Video Demo (Ngày 11–13)

### A. Cấu Trúc Chuẩn Trên GitHub Template (`FCAJ-workshop-template`)

> [!WARNING]
> **Quy định FCAJ:** *"Có đầy đủ 2 ngôn ngữ (vi / en) cho toàn bộ nội dung chính."* Mỗi mục có 2 file: `_index.vi.md` và `_index.en.md`. Không để sót file `.en.md` nào trống.

**Quy tắc song ngữ (để không dồn việc dịch cho một mình bạn):**
1. **Mỗi thành viên tự viết CẢ VI lẫn EN** cho phần mình phụ trách (EN có thể chưa hoàn hảo). Member 5 **biên tập, thống nhất thuật ngữ và văn phong**, không dịch từ đầu cho cả nhóm.
2. **Mỗi người viết và chụp ảnh NGAY KHI làm**, nếu cần bổ sung ảnh thì làm lại thao tác thật, ghi ngày và phiên bản cấu hình của lần làm lại.
3. Dùng **bảng thuật ngữ** dưới đây và cập nhật khi có từ mới.
4. **Không để lộ bí mật:** dùng placeholder `<TELEGRAM_BOT_TOKEN>`, `<WEBHOOK_SECRET>`, `<DEMO_PASSWORD>`; che token/ticket trong ảnh.

**Bảng thuật ngữ VI ↔ EN (tối thiểu):**

| Tiếng Việt | English |
| :--- | :--- |
| Hộp thư hợp nhất | Unified Inbox |
| Kênh mô phỏng | Simulated channel |
| Hàng đợi lỗi | Dead-Letter Queue (DLQ) |
| Chống trùng lặp | Idempotency |
| Ticket WebSocket (dùng một lần) | One-time WebSocket ticket |
| Quyền tối thiểu | Least Privilege |
| Tối ưu chi phí | Cost Optimization |
| Xuất sắc trong vận hành | Operational Excellence |
| Cảnh báo | Alarm / Alert |
| Thời gian thực | Real-time |
| Nhân viên CSKH | Support agent |
| Phân công | Assignment |
| Dọn dẹp tài nguyên | Resource clean-up |
| Kiểm thử âm tính | Negative testing |

**Các chương trên website (cập nhật theo v3):**
1. `1-Overview`: Bài toán, giải pháp OmniInbox, sơ đồ Architecture tự vẽ bằng `draw.io` (nhớ: **1 kênh thật Telegram + 3 kênh mô phỏng**, AI là tùy chọn), phân tích 5 trụ cột Well-Architected, và bảng **đối chiếu Architecture ↔ Production** (nhận từ Member 2).
2. `2-Prerequisites`: tài khoản AWS, Region `ap-southeast-1`, **Node.js 22**, AWS CLI, `wscat`, tạo Telegram Bot qua `@BotFather` (nhận từ Member 4).
3. `3-Security-and-Storage`: `SSM Parameter Store (SecureString)` cho `telegram_bot_token`, `webhook_secret` và `origin_verify_secret`; `Cognito User Pool` (tạo user bằng CLI, mật khẩu cố định `<DEMO_PASSWORD>`, không FORCE_CHANGE_PASSWORD); **5 `IAM Roles` lõi + role AI chỉ khi bật** (mỗi Lambda một role riêng); 4 bảng DynamoDB (`TTL`, GSI `gsi-all-by-time`); **cơ chế ticket WebSocket một lần** (nhận từ Member 2 & Member 3).
4. `4-Inbound-Pipeline-and-SQS`: `Amazon SQS + DLQ` (visibility 30s, Maximum receives 5), `omni-webhook-ingest` (xác minh `secret_token` Telegram, whitelist kênh, giới hạn kích thước), `omni-message-normalizer` (claim idempotency → transaction → mở lại hội thoại), `API Gateway REST` với **Cognito authorizer bắt buộc**, CORS/Gateway Responses, throttling (nhận từ Member 3).
5. `5-Realtime-WebSocket-and-Outbound`: `API Gateway WebSocket` + `omni-ws-handler` (kiểm ticket tại `$connect`), `omni-outbound-sender` (server tự suy ra người nhận, lấy agent từ JWT, thử lại tin FAILED), đăng ký webhook Telegram kèm `secret_token`; **mục `Phase 2 – AI (Optional)`** chỉ có nếu nhóm "go" (nhận từ Member 4).
6. `6-Frontend-S3-CloudFront`: build web OmniInbox & Simulator (đăng nhập Cognito, ticket + reconnect WebSocket, nhãn "Mô phỏng"), deploy `S3 riêng tư + OAC + CloudFront 2 origins + WAF Global`, API không cache, origin guard; hash navigation, không fallback lỗi API thành HTML (nhận từ Member 1 & Member 4).
7. `7-Observability-and-Testing`: log group retention 7 ngày, `CloudWatch Alarms` (DLQ + Normalizer failures) + `SNS`, API Gateway logging, **bộ test đầy đủ gồm E01–E05** và số đo hiệu năng thật (do bạn viết).
8. `8-Cost-Optimization-and-Cleanup`: baseline theo proposal và estimate `AWS Pricing Calculator` mới, usage/Billing thực tế theo kỳ, tối ưu trước/sau cùng workload (hoặc ghi đề xuất chưa thử), **Troubleshooting & Reflection (chỉ lỗi thật)** và **Clean-up** (kết hợp với Member 2).

Thêm chương `9-CDK-Separate-Environment` sau clean-up khi đã thực hiện bước 5: prerequisite, config/secret riêng, synth/diff/deploy, test tương đương, destroy và retained resources. Nếu chưa làm, ghi trạng thái kế hoạch, không dùng ảnh manual thay cho CDK.

### B. Quay Video Demo Dự Phòng (3–5 Phút, 1080p)

Dùng OBS Studio quay 1 video theo kịch bản. **Che token/mật khẩu; không để lộ URL kèm ticket.**
* **0:00 – 0:45:** Giới thiệu sơ đồ Architecture tự vẽ; nêu rõ **Telegram là kênh thật, Shopee/Zalo/WebChat là kênh mô phỏng**; mở link Production CloudFront, đăng nhập Cognito.
* **0:45 – 2:15:** Chia đôi màn hình (Agent Portal | Telegram + Simulator có nhãn "Mô phỏng"). Nhắn từ 3 kênh → tin nhảy real-time; lọc theo kênh; đổi trạng thái; gán nhân viên (cho thấy xung đột 409 nếu quay được); trả lời và nhận về Telegram; panel phản hồi trên Simulator.
  * *(Tùy chọn – chỉ nếu AI pha 2 "go")*: bấm gợi ý AI, nêu rõ nhãn nguồn (Bedrock hay "Gợi ý mẫu").
* **2:15 – 3:00:** Test chống trùng (Idempotency) → chỉ 1 tin; mở CloudWatch Logs thấy dòng `[IDEMPOTENCY] Duplicate message skipped`.
* **3:00 – 4:00:** Test lỗi DLQ: gửi payload lỗi → **cắt (jump-cut/time-lapse, có chú thích "đã cắt ≈2–3 phút chờ retry")** → `omni-inbound-dlq` có 1 message → alarm `In alarm` → email SNS.
* **4:00 – 4:30:** Cảnh ngắn bảo mật âm tính (curl không token → 401; WebSocket không ticket bị từ chối).
* Upload YouTube (*Public* hoặc *Unlisted*) và nhúng link Video + link CloudFront vào trang **Proposal** và **Workshop**.

---

## 5. Checklist trước bàn giao

- [ ] 5 log groups lõi và API logs có retention; AI log group chỉ khi bật; không log token/secret/ticket/full event.
- [ ] SNS confirmed, alarm/DLQ/normalizer failure và CloudTrail có bằng chứng thật.
- [ ] Ledger/evidence/hướng dẫn VI/EN do từng owner cập nhật; ảnh mock và AWS phân biệt rõ.
- [ ] Test E01–E05, chức năng/auth/retry/WS đầy đủ; ghi actual result và lỗi còn lại, không chỉ tick pass.
- [ ] p50/p95 có raw samples, workload/config/time, số lỗi và cách tính; cold có REPORT xác nhận.
- [ ] Bảng cost từ Vi phân biệt estimate/Billing/credits/thuế và môi trường; tối ưu đã đo tách khỏi đề xuất.
- [ ] Demo/video dùng build AWS thật, có nhãn mô phỏng, không phụ thuộc AI.
- [ ] Clean-up review theo inventory, không bỏ WAF/CloudTrail/SSM/bucket versions/backups; giữ manual-demo đúng thời hạn.
- [ ] Bước 5 có bộ evidence CDK riêng và verification sau destroy; không làm trước baseline và runbook.
