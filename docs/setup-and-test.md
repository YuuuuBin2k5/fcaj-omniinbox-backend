# Cài đặt Local, Kiểm thử & Đóng gói ZIP (`setup-and-test.md`)

Hướng dẫn chạy test mã repo ở máy cá nhân (5 hàm lõi + AI tùy chọn, không cần tài khoản AWS), lưu ý đóng gói theo [HoaiNam.md](./HoaiNam.md)/[Duy.md](./Duy.md) và kiểm tra sau triển khai thủ công. Quy trình manual → CDK môi trường riêng theo [GuideTeam.md](./GuideTeam.md).

---

## 1. Chạy ở Local (Node.js >= 22.0.0)

Trên Windows PowerShell, dùng `npm.cmd`:

```powershell
npm.cmd ci               # Cài AWS SDK và các dependency theo package-lock.json
npm.cmd run verify       # Kiểm tra cú pháp, import được đóng gói và mẫu secret/model EOL
npm.cmd test             # Chạy unit test bằng node:test
npm.cmd run check        # Chạy liên hoàn cả verify và test (luôn chạy trước khi push PR)
npm.cmd run package:core # Gói mã repo hiện có -> dist/core/*.zip; đọc lưu ý bên dưới
npm.cmd run package      # Gói cả AI -> dist/all/*.zip; chưa xác nhận khớp guide mới
```

> Script [package-lambdas.mjs](../scripts/package-lambdas.mjs) đóng gói `omni-outbound-sender.zip` với `index.mjs`, `origin-guard.mjs` và các dependency AWS SDK ở gốc ZIP. Các hàm khác hiện vẫn dùng gói một file `index.mjs` với quyền POSIX `0644`.

Với outbound, upload `dist/core/omni-outbound-sender.zip`, giữ handler `index.handler`, đặt `ORIGIN_VERIFY_PARAM=/omniinbox/prod/origin_verify_secret` và cấp quyền đọc parameter cho role Lambda theo [Vi.md](./Vi.md). CloudFront đặt `X-Omni-Origin-Verify` làm custom header của REST origin với cùng giá trị trong SSM. Không đưa header bí mật vào frontend. Lambda cache giá trị băm trong 60 giây, nên tính đến thời gian này khi đổi secret.

Trong **Lambda → Test**, gọi outbound bằng sự kiện `{"httpMethod":"POST"}`. Mong đợi `statusCode: 403` và không gửi tin. Sau đó kiểm thử từ portal đã đăng nhập qua CloudFront để xác nhận header, quyền SSM/Cognito và luồng gửi Telegram cùng hoạt động. Ingest, core API và AI nếu bật cần tích hợp guard riêng theo guide. Normalizer và WebSocket handler không cần guard.

---

## 2. Danh sách 8 bộ Unit Test & Fixtures

Các bài test dùng `createHandler(deps)` để mock DynamoDB, SQS, SSM, WebSocket và `fetch` (riêng 2 bộ cuối kiểm tra script đóng gói ZIP và mẫu SAM). Bảng này mô tả test của mã repo hiện có, gồm một số mở rộng ngoài baseline guide; không kiểm thử trực tiếp code mẫu trong guide, CloudFront/WAF hoặc AWS thật. SAM chỉ là tham chiếu hiện có, không phải bước triển khai v3.

| File test | Hàm / thành phần kiểm thử | Số lượng test |
| :--- | :--- | :---: |
| [tests/webhook-ingest.test.mjs](../tests/webhook-ingest.test.mjs) | `omni-webhook-ingest` (CORS, secret rotation, 64KB, base64, auth simulator) | 9 |
| [tests/message-normalizer.test.mjs](../tests/message-normalizer.test.mjs) | `omni-message-normalizer` (media Telegram, idempotency 2 pha, reopen `OPEN`, CAS, DLQ fault) | 11 |
| [tests/api-handler.test.mjs](../tests/api-handler.test.mjs) | `omni-api-handler` (chặn `401` khi thiếu JWT claims, HTTP v2 `routeKey`, UUID-safe agent, query GSI, filter paging, `PATCH` `409`, `ws-ticket`) | 11 |
| [tests/ws-handler.test.mjs](../tests/ws-handler.test.mjs) | `omni-ws-handler` (`$connect` ticket 1 lần, epoch s/ms, `clientType`, `$disconnect`, `PONG`) | 4 |
| [tests/outbound-sender.test.mjs](../tests/outbound-sender.test.mjs) | `omni-outbound-sender` (origin guard, khóa phân công `409`, `requestId` replay, retry `FAILED`, lọc kết nối WS hết hạn TTL, giữ `lastMessageAt` khi đang gửi, token refresh `401`, giữ `unreadCount`) | 13 |
| [tests/ai-suggester.test.mjs](../tests/ai-suggester.test.mjs) | `omni-ai-suggester` (chặn XML injection `<>`, đọc 5 tin từ DB, giải mã `isBase64Encoded`, fallback trung thực) | 4 |
| [tests/package-lambdas.test.mjs](../tests/package-lambdas.test.mjs) | `scripts/package-lambdas.mjs` (file ở gốc ZIP, quyền POSIX `0644`, helper và SDK trong gói outbound) | 2 |
| [tests/infra-template.test.mjs](../tests/infra-template.test.mjs) | `infra/template.yaml` (kiểm tra cấu trúc SAM: 4 bảng DynamoDB, SQS/DLQ, 6 IAM Role, 5+1 Lambda, 2 Alarm, không lộ secret) | 1 |

Dữ liệu mẫu đầu vào đặt tại [fixtures/telegramUpdate.json](../fixtures/telegramUpdate.json) và [fixtures/simulatorPayload.json](../fixtures/simulatorPayload.json).

---

## 3. Lệnh kiểm thử nhanh sau khi deploy lên AWS

Trong các lệnh bên dưới, `<REST_URL>` là **`PUBLIC_API_BASE_URL=https://<CLOUDFRONT_DOMAIN>/prod`**. Thay `<WS_URL>` (`wss://<WS_API_ID>.execute-api.ap-southeast-1.amazonaws.com/prod`) và `<ID_TOKEN>` theo môi trường nhóm. REST Invoke URL chỉ dùng riêng cho test origin bypass E04; không gửi origin secret từ client. Không dán token hay secret thật vào báo cáo. Các ví dụ nhiều dòng dùng cú pháp Bash/CloudShell.

### 3.1. Kiểm tra chặn truy cập chưa đăng nhập & webhook sai secret
```bash
# Kỳ vọng 401 (thiếu Cognito JWT)
curl -i "<REST_URL>/conversations"

# Kỳ vọng 403 (Telegram thiếu header secret)
curl -i -X POST "<REST_URL>/webhook/telegram" \
  -H "Content-Type: application/json" \
  -d '{"message":{"message_id":1,"chat":{"id":1},"text":"hi"}}'

# Kỳ vọng từ chối (WebSocket thiếu ticket)
npx wscat -c "<WS_URL>"
```

### 3.2. Kiểm tra gửi tin Simulator & chống trùng lặp
```bash
# Gửi 2 lần liên tiếp cùng customerId và externalMessageId -> DB chỉ lưu 1 tin
curl -s -X POST "<REST_URL>/webhook/shopee" \
  -H "Content-Type: application/json" \
  -d '{"customerId":"shopee_user_889","customerName":"Trần Thị Bích","externalMessageId":"dup_test_01","text":"Shop còn size M không?","sentAtMs":1732264200000}'
```

### 3.3. Kiểm tra luồng lỗi DLQ & Alarm
1. Đảm bảo `omni-inbound-dlq` đang rỗng và 2 CloudWatch Alarm đều ở trạng thái `OK`.
2. Đặt tạm `ENABLE_FAULT_INJECTION="true"` trên `omni-message-normalizer`.
3. Gửi payload lỗi:
   ```bash
   curl -i -X POST "<REST_URL>/webhook/shopee" \
     -H "Content-Type: application/json" \
     -d '{"customerId":"fault_user_01","externalMessageId":"fault_01","text":"boom","forceError":true}'
   ```
4. Đợi tin rơi sang `omni-inbound-dlq` (khoảng 2–3 phút với baseline visibility `30s`, `maxReceiveCount=5`) và lưu log `[NORMALIZER_FAILURE]` + email SNS.
5. **Tắt `ENABLE_FAULT_INJECTION="false"`**, xác nhận nguyên nhân lỗi đã được xử lý rồi redrive tin về inbound queue. Kiểm tra tin được xử lý đúng một lần, DLQ hết tin và Alarm về `OK`; không purge trước khi lưu bằng chứng và chứng minh khôi phục. Ghi kết quả thực tế theo [TrungNam.md](./TrungNam.md).

### 3.4. Kiểm thử kiến trúc mới E01–E05

Chạy thêm bộ bắt buộc theo [TrungNam.md](./TrungNam.md), cùng Vi/Hoài Nam/Duy/Nhật Anh; ghi cấu hình, request ID, kết quả và ảnh đã che bí mật:

| Mã | Kiểm tra | Kết quả cần xác nhận |
| --- | --- | --- |
| E01 | S3 riêng tư + OAC | Truy cập S3 trực tiếp bị chặn; web qua CloudFront tải được |
| E02 | Behavior `/prod/*` tới REST | Đúng stage, không `/prod/prod`; lỗi API giữ status/JSON, không trả HTML |
| E03 | WAF Global gắn distribution | Request hợp lệ đi qua; request thử khớp rule bị Block, có metric/sampled request |
| E04 | Gọi thẳng REST origin | Có JWT hoặc Telegram secret hợp lệ nhưng thiếu/sai origin header vẫn bị từ chối, không xử lý nghiệp vụ; cùng đầu vào qua CloudFront hoạt động |
| E05 | API không cache | Đổi user, cập nhật rồi đọc lại không nhận response cũ; API Gateway nhận request, webhook không cache |

Chỉ thử E03 trong môi trường nhóm với payload kiểm tra nhỏ; không cần tạo tải lớn. Sau baseline chức năng/bảo mật, lưu mẫu thô và cấu hình để đo p50/p95, so tối ưu cùng workload. Ở bước CDK riêng, dùng outputs/bot/data riêng và lặp lại bộ test; không dùng bằng chứng manual thay cho kết quả CDK.
