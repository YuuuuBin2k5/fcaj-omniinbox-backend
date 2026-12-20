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

Kết nối [tầng dữ liệu](../2-dynamodb-sqs-dlq/) với REST và SQS trong lab Sydney riêng. Chuẩn bị Node.js, npm, mã nguồn OmniInbox, Cognito user pool, tham số SecureString và role từ [phần IAM](../1-cognito-ssm-iam/). Dùng tên và URL của chính bạn.

**Thứ tự thực hiện.** Dùng `ap-southeast-2`. Kiểm tra quyền tạo Lambda, chuyển đúng role bằng `iam:PassRole`, quản lý REST API và nhóm log. Hoàn tất bước 1–4 trước. Dùng tên miền HTTPS riêng đã biết cho bước 5. Nếu chưa có, tạo origin REST theo [5.3.6](../6-s3-cloudfront-waf/) sau khi có API ID, rồi quay lại cấu hình origin và CORS. Chỉ kiểm tra qua mạng ở bước 6 sau khi stage, WAF và CloudFront đã sẵn sàng. Không dùng origin ký tự đại diện.

## 1. Đóng gói từ thư mục gốc

Dùng Node.js 22 và npm với [mã nguồn đã đối chiếu](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/tree/3e995b1fe3e8763fe6c6108d8e8c98f656b0681b). Tải và giải nén mã vào thư mục mới. Mở terminal tại nơi có `package-lock.json`. Cài cả devDependencies để có SDK. Dừng nếu bất kỳ lệnh nào thất bại.

```sh
npm ci --include=dev --ignore-scripts
npm run check
node --test diagnostics/hn19-reproduction.test.mjs
npm run package:core
```

**Kiểm tra trước khi tải lên.** Chỉ dùng năm tệp `dist/core/<tên-hàm>.zip` vừa tạo. Mở từng ZIP và kiểm tra `index.mjs`, `package.json`, `package-lock.json` ở gốc cùng `node_modules/@aws-sdk/`. Ingest, API và Outbound phải có thêm `origin-guard.mjs` ở gốc. `scripts/verify-lambdas.mjs` lần theo tệp chuyển tiếp trong thư mục hàm đến `shared/security/origin-guard.mjs`. `scripts/package-lambdas.mjs` đóng gói phần triển khai thật. Dừng nếu ZIP chỉ có entry point, còn tham chiếu `../../shared/`, chứa `.env` hoặc thiếu SDK. Không tải thẳng thư mục hàm lên. Cảnh báo `PENDING` cho `omni-ai-suggester` chỉ áp dụng cho chức năng AI tùy chọn. Không triển khai hàm đó trong bài này.

Để đối chiếu với `CodeSha256` của Lambda, chạy lệnh sau cho từng tên ZIP trong bảng. So sánh chuỗi Base64 của đúng tệp đã tải lên. Ảnh minh họa là lần kiểm tra lịch sử của hai hàm.

```sh
node -e "const fs=require('node:fs'),c=require('node:crypto');console.log(c.createHash('sha256').update(fs.readFileSync(process.argv[1])).digest('base64'))" dist/core/omni-webhook-ingest.zip
```

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-01-packages.png" alt="Kiểm tra trước đây xác nhận hai ZIP HTTP có helper và SDK." >}}

*Kiểm tra trước đây xác nhận hai ZIP HTTP có helper và SDK.*

## 2. Tạo hàm và gán quyền

Tạo đủ năm hàm trước bước 4. Phương thức `POST /messages/reply` cần Outbound ngay khi tạo tích hợp. Bước 5.3.4 sẽ cấu hình kết nối WebSocket cho các hàm đã tạo. Trong **Lambda → Create function → Author from scratch**, dùng Node.js 22.x, arm64 và role riêng từng hàm. Chọn **Upload from → .zip file**, đặt handler `index.handler`, bộ nhớ 256 MB, timeout theo bảng. Trong CloudWatch Logs đặt retention 7 ngày cho từng nhóm `/aws/lambda/<function>`.

| Lambda | Cấu hình tích hợp | Giây |
|---|---|---|
| omni-webhook-ingest | 5.3.3 | 5 |
| omni-message-normalizer | 5.3.3 | 5 |
| omni-api-handler | 5.3.3 | 10 |
| omni-outbound-sender | 5.3.4 | 15 |
| omni-ws-handler | 5.3.4 | 10 |

- **omni-webhook-ingest** — `omni-ingest-role` · Xác thực và gửi SQS
- **omni-message-normalizer** — `omni-normalizer-role` · Chuẩn hóa và ghi giao dịch
- **omni-api-handler** — `omni-api-role` · Lịch sử, phân công, vé WS
- **omni-outbound-sender** — `omni-outbound-role` · Gửi phản hồi
- **omni-ws-handler** — `omni-ws-role` · Quản lý kết nối

Chọn **Change default execution role → Use an existing role** và gán role tương ứng cho từng hàm. Nếu hàm đã tồn tại, đối chiếu cấu hình trước khi cập nhật. Tạo các nhóm log còn thiếu theo [5.3.7](../7-monitoring-cloudtrail/). Kiểm tra từng hàm đạt Active và lần cập nhật gần nhất là Successful.

Trong **Configuration → Environment variables**, đặt các biến sau trên từng hàm. Chỉ lưu tên tham số bí mật.

- Ingest dùng `INBOUND_QUEUE_URL`, `WEBHOOK_SECRET_SSM_PATH`, `ALLOW_SIMULATOR=false`, `REQUIRE_SIMULATOR_AUTH=true`. Cấp `sqs:SendMessage` trên hàng đợi chính.
- Normalizer và API dùng `CONVERSATIONS_TABLE`, `MESSAGES_TABLE`, `IDEMPOTENCY_TABLE`, `WS_CONNECTIONS_TABLE`. Normalizer đặt `ENABLE_FAULT_INJECTION=false`. Cấp quyền đọc/ghi đúng bảng theo thao tác GetItem, PutItem, UpdateItem, DeleteItem và Query, kể cả quyền trên GSI cho API. Giao dịch cần quyền trên từng thao tác thành phần.
- Outbound dùng `CONVERSATIONS_TABLE`, `MESSAGES_TABLE`, `WS_CONNECTIONS_TABLE` và `TELEGRAM_TOKEN_SSM_PATH`. WS dùng `IDEMPOTENCY_TABLE` và `WS_CONNECTIONS_TABLE`. Đặt từng biến bảng theo đúng tên tương ứng ở 5.3.2.
- Sau 5.3.4, đặt `WS_ENDPOINT` cho Normalizer, API và Outbound bằng URL quản lý HTTPS có stage. Giới hạn `execute-api:ManageConnections` vào @connections của stage. Không dùng URL wss của trình duyệt ở đây.
- Ingest, API và Outbound dùng `ALLOWED_ORIGIN` là origin HTTPS giao diện không có dấu / cuối, `ORIGIN_VERIFY_PARAM` trỏ tới tham số riêng. Cấp `ssm:GetParameter` theo đúng ARN, quyền giải mã nếu cần và quyền tạo luồng, ghi log theo hàm. Nếu chưa có domain, hoàn tất thiết lập `ALLOWED_ORIGIN` ngay trước bước 5. Giữ Simulator tắt và chưa đăng ký webhook.

**Quyền DynamoDB theo role.** Dùng tiền tố dynamodb và giới hạn resource theo từng dòng. Cho phép Lambda assume role qua lambda.amazonaws.com.

- **Normalizer** — OmniIdempotency (GetItem, PutItem, UpdateItem). OmniConversations (GetItem, UpdateItem). OmniMessages (GetItem, PutItem). OmniWSConnections (DeleteItem, Scan).
- **API** — OmniConversations (GetItem, Query, UpdateItem). gsi-all-by-time (Query). OmniMessages (Query). OmniIdempotency (PutItem). OmniWSConnections (DeleteItem, Scan).
- **Outbound** — OmniConversations (GetItem, UpdateItem). OmniMessages (GetItem, PutItem, UpdateItem). OmniWSConnections (DeleteItem, Scan).
- **WS** — OmniIdempotency (DeleteItem), OmniWSConnections (PutItem, DeleteItem). Bản thủ công dùng tích hợp `$connect` để kiểm tra và tiêu thụ vé. Chỉ dùng cấu hình này với mã đã chỉ định ở bước 1.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-02-normalizer-readback.png" alt="Kết quả GetFunctionConfiguration của Normalizer trong lần thiết lập ban đầu. Đối chiếu runtime, kiến trúc, handler, bộ nhớ, timeout và trạng thái." >}}

*Kết quả GetFunctionConfiguration của Normalizer trong lần thiết lập ban đầu. Đối chiếu runtime, kiến trúc, handler, bộ nhớ, timeout và trạng thái.*

**Trước khi cho phép truy cập.** Ba tham số SecureString có mục đích khác nhau. `ORIGIN_VERIFY_PARAM` dùng cho CloudFront, `WEBHOOK_SECRET_SSM_PATH` cho webhook Telegram và `TELEGRAM_TOKEN_SSM_PATH` cho bot gửi tin. Chỉ cấp quyền đọc từng tham số cho hàm cần dùng. Khi chưa biết miền giao diện, giữ API chưa triển khai và không gửi tin. Đặt `ALLOWED_ORIGIN` trước khi mở stage.

## 3. Kết nối SQS

Cấp Normalizer `sqs:ReceiveMessage`, `sqs:DeleteMessage` và `sqs:GetQueueAttributes` trên queue chính. Tại **Add trigger → SQS**, chọn queue chính, batch **5**, window **0 s**, maximum concurrency **5**, bật **Report batch item failures**. Lưu và kiểm tra đúng ARN nguồn, hàm đích, trạng thái Enabled và `ReportBatchItemFailures`. Giới hạn này áp dụng cho mapping. Lab chia sẻ quota vùng, không đặt reserved concurrency.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-03-batch.png" alt="Cấu hình batch 5, cửa sổ 0 giây, tối đa 5 và báo lỗi từng bản ghi." >}}

*Cấu hình batch 5, cửa sổ 0 giây, tối đa 5 và báo lỗi từng bản ghi.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-04-enabled.png" alt="Bản đọc lại xác nhận mapping đang bật và hỗ trợ báo lỗi từng record." >}}

*Bản đọc lại xác nhận mapping đang bật và hỗ trợ báo lỗi từng record.*

## 4. Tạo REST API Regional

1. Chọn **API Gateway → REST API → Build → Regional**. Trong **Authorizers**, tạo `OmniCognitoAuth` kiểu Cognito, chọn user pool và nguồn token `Authorization`.
2. Trong **Resources**, tạo từng đoạn path từ gốc, giữ nguyên dấu ngoặc nhọn. Tạo method với **Lambda proxy integration**, timeout 29 giây. Cho phép API invoke đúng hàm với source ARN giới hạn theo API, method và path. Dùng ID token cho các dòng Cognito, không thêm OAuth scope hoặc API key.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-05-regional.png" alt="Chọn New API và endpoint Regional khi tạo REST API." >}}

*Chọn New API và endpoint Regional khi tạo REST API.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-06-cognito.png" alt="Chọn Cognito, user pool của lab và nguồn token Authorization." >}}

*Chọn Cognito, user pool của lab và nguồn token Authorization.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-07-proxy.png" alt="Ví dụ cấu hình tích hợp cho GET. Kiểm tra quyền của method riêng ở hình kế tiếp." >}}

*Ví dụ cấu hình tích hợp cho GET. Kiểm tra quyền của method riêng ở hình kế tiếp.*

- **POST** `/webhook/{channel}` → Ingest (NONE)
- **POST** `/simulator/webhook/{channel}` → Ingest (Cognito)
- **GET** `/conversations` → API (Cognito)
- **PATCH** `/conversations/{conversationId}` → API (Cognito)
- **GET** `/conversations/{conversationId}/messages` → API (Cognito)
- **POST** `/messages/reply` → Outbound (Cognito)
- **POST** `/ws-ticket` → API (Cognito)

Webhook bên ngoài vẫn phải qua Origin Guard và Telegram cần thêm `x-telegram-bot-api-secret-token`. Giữ simulator tắt.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-08-auth.png" alt="Sáu phương thức dùng Cognito. Webhook ngoài xác thực ngay trong Ingest." >}}

*Sáu phương thức dùng Cognito. Webhook ngoài xác thực ngay trong Ingest.*

**Kiểm tra cấu trúc.** Hai nhánh webhook dùng chung Ingest. Trên route bên ngoài, NONE chỉ áp dụng tại Gateway. Webchat dùng nhánh simulator có Cognito. `ALLOW_SIMULATOR=false` vẫn chặn Webchat dù token hợp lệ. Chỉ cấu hình client thật theo luồng xác thực này.

## 5. Cấu hình CORS và triển khai

**1.** Trên sáu path Cognito, thêm **OPTIONS → Mock**, Authorization NONE, passthrough Never và mapping template `application/json` với `{"statusCode":200}`. Trong **Method response → 200**, khai báo ba header bên dưới. Trong **Integration response → 200**, ánh xạ các giá trị tĩnh trong dấu nháy đơn.

- **Access-Control-Allow-Origin**  — Origin HTTPS của giao diện
- **Access-Control-Allow-Headers**  — `Content-Type,Authorization`
- **Access-Control-Allow-Methods**  — `GET,OPTIONS` / `OPTIONS,PATCH` / `OPTIONS,POST`

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-09-mock.png" alt="OPTIONS dùng Mock, passthrough Never và mẫu phản hồi 200." >}}

*OPTIONS dùng Mock, passthrough Never và mẫu phản hồi 200.*

**2.** Chọn đúng một cặp theo method nghiệp vụ ở bước 4. Ví dụ, với `PATCH /conversations/{conversationId}`, nhập giá trị tĩnh `'OPTIONS,PATCH'`. Trong **Gateway responses**, thêm cùng origin và headers cho `DEFAULT_4XX` và `DEFAULT_5XX`, với methods `GET,POST,PATCH,OPTIONS`. Giữ status và template mặc định. Proxy phải tự trả header CORS.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-10-default4xx.png" alt="Thiết lập ba header CORS cho phản hồi 4XX do Gateway tạo." >}}

*Thiết lập ba header CORS cho phản hồi 4XX do Gateway tạo.*

**3.** Chọn **Deploy API → New stage** và đặt tên `prod`. Đặt rate 20 yêu cầu/giây, burst 40, tắt cache và detailed metrics. Lưu hostname của Invoke URL, bỏ giao thức và phần `/prod` khi nhập Origin domain. Không trỏ Portal trực tiếp tới hostname này.

**4.** Nếu Region chưa có role ghi log, vào **API Gateway → Settings** để cấu hình ARN của `omni-apigw-cloudwatch-role` từ 5.3.1. Không ghi đè role dùng chung. Tạo hoặc dùng lại nhóm log `/aws/apigateway/omniinbox-rest-api-prod` và sao chép ARN. Tại **Stages → prod → Logs and tracing**, chọn **Errors and info logs**, tắt Data tracing và bật Access logging. Dùng ARN vừa sao chép và JSON bên dưới. Mục 5.3.7 kiểm tra lại cùng nhóm log. Giữ log 7 ngày. Mẫu lab không ghi body, token hoặc đường dẫn có ID thật.

```json
{"requestId":"$context.requestId","extendedRequestId":"$context.extendedRequestId","requestTime":"$context.requestTime","httpMethod":"$context.httpMethod","resourcePath":"$context.resourcePath","status":"$context.status","responseLatency":"$context.responseLatency","integrationLatency":"$context.integrationLatency","responseLength":"$context.responseLength"}
```

Xem [biến access log của API Gateway](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-variables-for-access-logging.html) và đối chiếu với [phần giám sát](../7-monitoring-cloudtrail/).

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-12-logging.png" alt="Tách access log khỏi execution log và tắt Data tracing." >}}

*Tách access log khỏi execution log và tắt Data tracing.*

## 6. Xác minh đường đi

Trong [CloudFront](../6-s3-cloudfront-waf/), dùng domain REST làm origin HTTPS, origin path trống, behavior `/prod/*` cho phép mọi method, tắt cache, chuyển query, Authorization và header preflight, loại Host của viewer. Chỉ origin thêm `x-omni-origin-verify` khớp SecureString. Không đưa giá trị vào trình duyệt hoặc log. Sau khi có domain, đồng bộ origin ở Lambda và CORS rồi triển khai lại API lab nếu thay đổi.

1. Dùng `CachingDisabled` và `AllViewerExceptHostHeader`. Kiểm tra `ALLOWED_ORIGIN` và các giá trị CORS chỉ chứa origin HTTPS. Cả hai yêu cầu qua CloudFront và trực tiếp tới REST đều giữ `/prod` trong đường dẫn. Không đổi lỗi API thành trang HTML. Guard có thể giữ bản băm trong 60 giây. Nếu thấy 503, kiểm tra đường dẫn tham số, quyền đọc và giải mã.
2. Sau khi CloudFront báo Deployed, dùng công cụ HTTP riêng trong lab. Với mỗi path Cognito, thay tham số bằng ID giả đã mã hóa URL, gửi OPTIONS không có token với `Origin`, `Access-Control-Request-Method` đúng phương thức và `Access-Control-Request-Headers` bằng `Content-Type,Authorization`. Đối chiếu đủ ba header trả về. GET danh sách không có token phải trả 401.
3. Đăng nhập Cognito trong lab. Dùng cùng ID token còn hạn ở trường Authorization riêng của công cụ cho hai yêu cầu GET lịch sử với `limit=1` theo đường dẫn bên dưới. Chỉ đổi host từ CloudFront sang REST. Không tự thêm header xác minh origin. Không lưu phiên, lịch sử chứa token hay chụp tab có thông tin xác thực.

**Kết quả mong đợi.** Sáu preflight trả 200. GET lịch sử qua CloudFront trả 200 và GET trực tiếp trả 403. Với lab trống, dùng ID giả trong ví dụ dưới. API truy vấn bảng tin nhắn theo khóa nên `messages: []` là kết quả hợp lệ. Nếu dùng ID có ký tự `#`, mã hóa từng dấu `#` thành `%23` đúng một lần.

```text
/prod/conversations/lab-01/messages?limit=1
```

Tìm đúng một dòng cho từng request ID trong access log của stage, kiểm tra route, status và độ trễ tích hợp. Nếu chưa có log, chờ rồi kiểm tra lại cùng ID. Đọc nhánh trả lỗi của Guard trong mã đã đóng gói. Chỉ 403 hoặc trường tích hợp trống chưa đủ kết luận.

**Kiểm tra bản đã triển khai.** Ghi deployment ID của stage `prod` trước và sau khi xuất Swagger với `extensions=apigateway`. Khi ID trùng nhau, kiểm tra 7 method nghiệp vụ, 6 OPTIONS và ba header CORS trên từng phản hồi `DEFAULT_4XX` và `DEFAULT_5XX`. Nếu bản xuất chỉ chứa integrations, xuất lại với đúng tùy chọn. Thiếu trường trong bản xuất chưa đủ để kết luận cấu hình sai.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-13-gateway-deployed.png" alt="38f xác nhận cả ba header ở DEFAULT_4XX và DEFAULT_5XX. Runtime vẫn chờ kiểm tra tại thời điểm này." >}}

*38f xác nhận cả ba header ở DEFAULT_4XX và DEFAULT_5XX. Runtime vẫn chờ kiểm tra tại thời điểm này.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-14-runtime.png" alt="38g ghi nhận sáu OPTIONS trả 200 và GET danh sách thiếu token trả 401." >}}

*38g ghi nhận sáu OPTIONS trả 200 và GET danh sách thiếu token trả 401.*

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-15-guard.png" alt="40a ghi nhận một log tích hợp cho mỗi yêu cầu. Kết luận dựa trên cặp log và kiểm tra mã Origin Guard." >}}

*40a ghi nhận một log tích hợp cho mỗi yêu cầu. Kết luận dựa trên cặp log và kiểm tra mã Origin Guard.*

**Phân biệt hai nguyên nhân trả 403.** Ở ví dụ sau, Lambda đã thực thi thành công. Handler trả 403 và log ghi nhận Telegram secret không hợp lệ. Phép thử trực tiếp này không đi qua CloudFront, nên chưa xác minh nhánh Telegram trên đường dẫn công khai. Header CORS trong ảnh thuộc cấu hình cũ. Dùng origin cụ thể đã thiết lập ở bước 5.

{{< workshop-screenshot src="images/5-Workshop/5-3-3/annotated/vi/533-11-ingest-negative.png" alt="Ingest từ chối webhook trong phép thử trực tiếp Lambda. Đọc cả statusCode và dòng cảnh báo trong log." >}}

*Ingest từ chối webhook trong phép thử trực tiếp Lambda. Đọc cả statusCode và dòng cảnh báo trong log.*

Đợt 39d chỉ thay ZIP của Normalizer, API và Outbound. Ingest và WS giữ bản trước đó. Theo dõi phí log, API và Lambda. Tiếp tục với [Telegram và WebSocket](../4-telegram-websocket/).

*Mốc đối chiếu ngày 17/12/2026 tại Sydney, bản 39d dùng mã 057b8cf cho ba hàm ghi.*
