# Hướng dẫn Triển khai AWS, IAM Policies & Vận hành (`aws-deploy.md`)

Tài liệu tham chiếu thông số chuẩn khi tạo tài nguyên và gắn code backend lên AWS (`ap-southeast-1`), theo [GuideTeam.md](./GuideTeam.md) và các guide cá nhân. Làm thủ công trên Console trước; ghi tài nguyên/ảnh trong lúc làm, kiểm thử và đo baseline, hoàn thiện hướng dẫn clean-up rồi mới thử CDK ở môi trường riêng. [infra/template.yaml](../infra/template.yaml) là mẫu SAM hiện có để tham khảo mã repo, không phải cấu hình chuẩn hay bước triển khai của quy trình v3.

---

## 1. Thông số 5 Hàm AWS Lambda lõi + 1 AI tùy chọn

| Tên hàm | Runtime / Arch | Memory | Timeout | IAM Role | Người deploy |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `omni-webhook-ingest` | `nodejs22.x` · `arm64` | `256 MB` | `5 s` | `omni-ingest-role` | Hoài Nam |
| `omni-message-normalizer` | `nodejs22.x` · `arm64` | `256 MB` | `5 s` | `omni-normalizer-role` | Hoài Nam |
| `omni-api-handler` | `nodejs22.x` · `arm64` | `256 MB` | `10 s` | `omni-api-role` | Hoài Nam |
| `omni-ws-handler` | `nodejs22.x` · `arm64` | `256 MB` | `10 s` | `omni-ws-role` | Duy |
| `omni-outbound-sender` | `nodejs22.x` · `arm64` | `256 MB` | `15 s` | `omni-outbound-role` | Duy |
| `omni-ai-suggester` *(Pha 2)* | `nodejs22.x` · `arm64` | `256 MB` | `15 s` | `omni-ai-role` | Duy *(nếu bật sau baseline lõi)* |

> **Đồng bộ `omni-message-normalizer` & SQS:** Theo [HoaiNam.md](./HoaiNam.md), normalizer timeout `5s`, SQS visibility `30s`, `Maximum receives = 5`, batch size `5` và bật partial batch response. Code mẫu guide dùng `STALE_LOCK_MS = 40_000`; ghi code version và kiểm thử retry/DLQ, không trộn với mốc `20_000` của mã repo hiện có.

Baseline chi phí theo [Vi.md](./Vi.md): dự toán lõi **8.50 USD/tháng**, Budget **10 USD/tháng**, 2 nhân viên/6.000 tin. Đo cấu hình xuất phát trước khi thử tối ưu; chi phí CDK test ghi riêng.

---

## 2. Bảng Biến môi trường theo từng Lambda

Mẫu repo lưu tại [.env.example](../.env.example); khi triển khai theo guide mới phải bổ sung cấu hình origin guard trong bảng dưới. **Lưu ý quan trọng:** `WS_ENDPOINT` dùng `https://` (API Management endpoint để Lambda đẩy tin xuống WebSocket), **không** nhập `wss://`.

| Biến môi trường | `ingest` | `normalizer` | `api` | `ws` | `outbound` | `ai` | Giá trị chuẩn |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `CONVERSATIONS_TABLE` | | ✓ | ✓ | | ✓ | | `OmniConversations` |
| `MESSAGES_TABLE` | | ✓ | ✓ | | ✓ | ✓ | `OmniMessages` |
| `IDEMPOTENCY_TABLE` | | ✓ | ✓ | ✓ | | | `OmniIdempotency` |
| `WS_CONNECTIONS_TABLE` | | ✓ | ✓ | ✓ | ✓ | | `OmniWSConnections` |
| `INBOUND_QUEUE_URL` | ✓ | | | | | | `https://sqs.ap-southeast-1.amazonaws.com/<ACCOUNT_ID>/omni-inbound-queue` |
| `WEBHOOK_SECRET_SSM_PATH` | ✓ | | | | | | `/omniinbox/prod/webhook_secret` |
| `TELEGRAM_TOKEN_SSM_PATH` | | | | | ✓ | | `/omniinbox/prod/telegram_bot_token` |
| `ORIGIN_VERIFY_PARAM` | ✓ | | ✓ | | ✓ | ✓ | `/omniinbox/prod/origin_verify_secret`; AI chỉ khi bật |
| `WS_ENDPOINT` | | ✓ | ✓ | | ✓ | | `https://<WS_API_ID>.execute-api.ap-southeast-1.amazonaws.com/prod` |
| `ALLOWED_ORIGIN` | ✓ | | ✓ | | ✓ | ✓ | `https://<CLOUDFRONT_DOMAIN>`; local dev chỉ thêm origin cụ thể đang dùng *(không có dấu `/` ở cuối)* |
| `ALLOW_SIMULATOR` | ✓ | | | | | | `"true"` khi demo Simulator; `"false"` khi tắt mô phỏng |
| `ENABLE_FAULT_INJECTION` | | ✓ | | | | | `"false"` mặc định; chỉ bật `"true"` lúc test DLQ rồi tắt lại ngay |
| `BEDROCK_MODEL_ID` | | | | | | ✓ | Model hoặc Inference Profile đang `ACTIVE` trên `ap-southeast-1` |
| `BEDROCK_REGION` | | | | | | ✓ | `ap-southeast-1` *(hoặc region của inference profile)* |

Ingest, API, outbound và AI nếu bật phải có `origin-guard.mjs`, SDK và quyền đọc origin secret; không gắn guard vào normalizer/WS handler. CloudFront thêm `X-Omni-Origin-Verify`; Lambda kiểm tra trước nghiệp vụ, thiếu/sai header trả `403`, lỗi cấu hình/đọc secret trả `503`. Không gửi origin secret cho frontend. `REQUIRE_SIMULATOR_AUTH` và route simulator riêng là mở rộng của mã repo, không thuộc baseline public webhook trong guide mới. Kiểm tra cách đóng gói tại [setup-and-test.md](./setup-and-test.md).

---

## 3. Thứ tự phối hợp triển khai trên AWS

1. **Vi (Member 2):** Tạo 3 tham số SSM (`Standard`, `SecureString`), gồm `telegram_bot_token`, `webhook_secret`, `origin_verify_secret`; Duy tự nhập bot token và được cấp quyền cần thiết để đọc secret khi cấu hình webhook/CloudFront. Tạo AWS Budgets **10 USD/tháng** (cảnh báo 80%/100%), Cognito Lite `omniinbox-agent-pool` (tắt self-registration, public app client không secret, 2 tài khoản `--permanent`), 5 role Lambda lõi + role AI nếu bật + role logging theo [Vi.md](./Vi.md). Kiểm tra CloudTrail dùng chung hay tạo riêng, ghi đích S3/lifecycle; lấy sự kiện quản trị làm bằng chứng, chưa bật data events trả phí.
2. **Trung Nam (Member 5):** Tạo sẵn 5 CloudWatch Log Group lõi `/aws/lambda/omni-*` với **retention `7 days` trước khi deploy Lambda**; nhóm AI chỉ thêm khi bật. Mở bảng tài nguyên/minh chứng, tạo SNS và phối hợp Vi ghi bằng chứng CloudTrail.
3. **Hoài Nam (Member 3):** Tạo 4 bảng DynamoDB (GSI `gsi-all-by-time`, TTL `ttl` cho idempotency/WS connections), SQS + DLQ, deploy 3 Lambda (`ingest`, `normalizer`, `api`), dựng `OmniInbox-REST-API` loại **Regional**, stage `prod`; gắn **Cognito Authorizer cho 5 route nhân viên và AI nếu bật**, chỉ để public `POST /webhook/{channel}`. Bật Gateway Responses `Default 4XX / 5XX` kèm CORS và throttling `20 rps / burst 40`. Bàn giao Invoke URL dưới tên `REST_ORIGIN_URL` cho Duy; ingest/API có origin guard.
   - *Kiểm tra bảo mật:* Cognito Authorizer bắt buộc trên các route nhân viên; origin guard chỉ kiểm tra đường qua CloudFront, không thay xác thực Cognito. Test thiếu/sai JWT phải bị chặn tại API Gateway; không dựa vào code mẫu để bù cho route cấu hình thiếu Authorizer.
4. **Duy (Member 4):** Chuẩn bị bot/WS song song phần data; deploy `omni-ws-handler` + `OmniInbox-WebSocket-API` (bật Route Response `$default` để nhận `PONG`), deploy outbound có origin guard. Khi REST origin sẵn sàng, dựng S3 Private + OAC và CloudFront **2 origins**: default tới S3, `/prod/*` tới REST, Origin path trống, HTTPS, `CachingDisabled` + `AllViewerExceptHostHeader`, cho phép POST/PATCH/OPTIONS. **Không** cấu hình global error response `403/404 -> index.html/200`; frontend dùng hash navigation. Vi gắn WAF Global scope `CLOUDFRONT` tại `us-east-1` (Common Rule Set + rate-based rule). Cập nhật `<WS_API_ID>` cho Vi sửa 3 role và khóa `ALLOWED_ORIGIN` theo domain web; chạy E01–E05 trước bàn giao `PUBLIC_API_BASE_URL=https://<distribution>.cloudfront.net/prod`. Nhật Anh build thật, Duy upload và đăng ký `setWebhook` qua URL CloudFront kèm `secret_token`.
5. **Trung Nam & Cả nhóm:** Bật access/execution log API Gateway, tạo Metric Filter `"[NORMALIZER_FAILURE]"` trên `/aws/lambda/omni-message-normalizer`, tạo 2 CloudWatch Alarm (`OmniInbox-DLQ-Messages-Alarm` và `OmniInbox-Normalizer-Failures-Alarm`) trỏ về SNS `omni-alert-topic` (`Missing data = notBreaching`). Hoàn tất test chức năng, bảo mật, retry, baseline hiệu năng/chi phí rồi mới thử tối ưu. AI chỉ Go khi luồng lõi và bảo mật đã đạt, không cố định ngày. Mỗi owner ghi cấu hình/ảnh khi thao tác; hoàn thiện clean-up trước bước CDK riêng theo GuideTeam.

---

## 4. Tham chiếu IAM Policies cho 5 Lambda lõi + AI tùy chọn

**Vi tạo role trên Console rồi chọn Create inline policy → JSON theo [Vi.md](./Vi.md).** Dán policy tương ứng bên dưới sau khi thay placeholder; các quyền giống mục 3.5 của guide Vi. Mỗi role Lambda dùng Trusted Entity `Lambda` + `AWSLambdaBasicExecutionRole`; thay ARN theo tài nguyên thật, chỉ tạo role AI khi bật. Với SecureString, kiểm tra key thực dùng; nếu dùng customer managed KMS key thì bổ sung `kms:Decrypt` trên đúng key ARN và kiểm tra key policy theo guide Vi.

### `omni-ingest-role`
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SendToInboundQueueOnly",
      "Effect": "Allow",
      "Action": ["sqs:SendMessage"],
      "Resource": "arn:aws:sqs:ap-southeast-1:<ACCOUNT_ID>:omni-inbound-queue"
    },
    {
      "Sid": "ReadWebhookAndOriginSecrets",
      "Effect": "Allow",
      "Action": ["ssm:GetParameter"],
      "Resource": [
        "arn:aws:ssm:ap-southeast-1:<ACCOUNT_ID>:parameter/omniinbox/prod/webhook_secret",
        "arn:aws:ssm:ap-southeast-1:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
      ]
    }
  ]
}
```

### `omni-normalizer-role`
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ConsumeInboundQueue",
      "Effect": "Allow",
      "Action": ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"],
      "Resource": "arn:aws:sqs:ap-southeast-1:<ACCOUNT_ID>:omni-inbound-queue"
    },
    {
      "Sid": "ReadWriteCoreTables",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem"],
      "Resource": [
        "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniIdempotency",
        "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniMessages",
        "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniConversations"
      ]
    },
    {
      "Sid": "BroadcastConnectionsOnly",
      "Effect": "Allow",
      "Action": ["dynamodb:Scan", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniWSConnections"
    },
    {
      "Sid": "PushToWebSocketClients",
      "Effect": "Allow",
      "Action": ["execute-api:ManageConnections"],
      "Resource": "arn:aws:execute-api:ap-southeast-1:<ACCOUNT_ID>:<WS_API_ID>/prod/POST/@connections/*"
    }
  ]
}
```

### `omni-api-role`
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ConversationsReadUpdateQuery",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:UpdateItem", "dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniConversations"
    },
    {
      "Sid": "QueryConversationIndex",
      "Effect": "Allow",
      "Action": ["dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniConversations/index/gsi-all-by-time"
    },
    {
      "Sid": "ReadOriginSecret",
      "Effect": "Allow",
      "Action": ["ssm:GetParameter"],
      "Resource": "arn:aws:ssm:ap-southeast-1:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
    },
    {
      "Sid": "ReadMessageHistory",
      "Effect": "Allow",
      "Action": ["dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniMessages"
    },
    {
      "Sid": "IssueWebSocketTicket",
      "Effect": "Allow",
      "Action": ["dynamodb:PutItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniIdempotency"
    },
    {
      "Sid": "BroadcastConnectionsOnly",
      "Effect": "Allow",
      "Action": ["dynamodb:Scan", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniWSConnections"
    },
    {
      "Sid": "PushToWebSocketClients",
      "Effect": "Allow",
      "Action": ["execute-api:ManageConnections"],
      "Resource": "arn:aws:execute-api:ap-southeast-1:<ACCOUNT_ID>:<WS_API_ID>/prod/POST/@connections/*"
    }
  ]
}
```

### `omni-ws-role`
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ManageConnectionRecords",
      "Effect": "Allow",
      "Action": ["dynamodb:PutItem", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniWSConnections"
    },
    {
      "Sid": "ConsumeWebSocketTicket",
      "Effect": "Allow",
      "Action": ["dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniIdempotency"
    }
  ]
}
```

### `omni-outbound-role`
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadTelegramAndOriginSecrets",
      "Effect": "Allow",
      "Action": ["ssm:GetParameter"],
      "Resource": [
        "arn:aws:ssm:ap-southeast-1:<ACCOUNT_ID>:parameter/omniinbox/prod/telegram_bot_token",
        "arn:aws:ssm:ap-southeast-1:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
      ]
    },
    {
      "Sid": "ConversationsReadUpdate",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:UpdateItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniConversations"
    },
    {
      "Sid": "MessagesReadWrite",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniMessages"
    },
    {
      "Sid": "BroadcastConnectionsOnly",
      "Effect": "Allow",
      "Action": ["dynamodb:Scan", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniWSConnections"
    },
    {
      "Sid": "PushToWebSocketClients",
      "Effect": "Allow",
      "Action": ["execute-api:ManageConnections"],
      "Resource": "arn:aws:execute-api:ap-southeast-1:<ACCOUNT_ID>:<WS_API_ID>/prod/POST/@connections/*"
    }
  ]
}
```

### `omni-ai-role` *(chỉ tạo nếu Go Pha 2)*
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadRecentMessages",
      "Effect": "Allow",
      "Action": ["dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-1:<ACCOUNT_ID>:table/OmniMessages"
    },
    {
      "Sid": "ReadOriginSecret",
      "Effect": "Allow",
      "Action": ["ssm:GetParameter"],
      "Resource": "arn:aws:ssm:ap-southeast-1:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
    },
    {
      "Sid": "InvokeSelectedModelOnly",
      "Effect": "Allow",
      "Action": ["bedrock:InvokeModel"],
      "Resource": [
        "arn:aws:bedrock:<MODEL_REGION>::foundation-model/<MODEL_ID>",
        "arn:aws:bedrock:ap-southeast-1:<ACCOUNT_ID>:inference-profile/<INFERENCE_PROFILE_ID>"
      ]
    }
  ]
}
```

> Với AI, Duy bàn giao ARN model/profile thực dùng; chỉ giữ ARN áp dụng và bổ sung đúng các Region mà profile định tuyến tới theo guide Vi. Ngoài ra cần `omni-apigw-cloudwatch-role` (`AmazonAPIGatewayPushToCloudWatchLogs`) để API Gateway đẩy log; kiểm tra role đang dùng chung trước khi sửa. Nếu tài khoản lab không cho tạo Role tùy chỉnh, ghi trung thực tên role thực tế đang dùng vào báo cáo cuối kỳ.

---

## 5. Hướng dẫn Clean-up và thời điểm thực hiện

> Viết và review hướng dẫn clean-up ở bước 4 theo [TrungNam.md](./TrungNam.md), trước khi thử CDK. Giữ manual-demo đến hết nhu cầu nộp/chấm và lưu đủ minh chứng rồi mới xóa. CDK test có bot, dữ liệu, secrets, endpoints riêng; destroy môi trường đó không được tác động manual hoặc tài nguyên dùng chung.

1. Đối chiếu bảng tài nguyên: owner, môi trường, dependency, dữ liệu/bằng chứng cần lưu, quyết định xóa/giữ và tài nguyên dùng chung. Ngừng Simulator/producer, `deleteWebhook` đúng bot; chỉ revoke token nếu bot không còn dùng.
2. Lưu hoặc xử lý queue/DLQ trước xóa; tắt event source mapping khi phù hợp. Lưu dữ liệu, cấu hình và log cần giữ.
3. Gỡ association WAF của distribution cần dọn; disable/delete CloudFront, rồi xóa OAC và Web ACL riêng khi không còn dependency. Empty/delete S3 frontend, gồm versions/delete markers; không xóa bucket hoặc Web ACL dùng chung.
4. Xóa REST/WebSocket API, 5 Lambda lõi (+ AI nếu có), mapping, 2 queue, 4 bảng; kiểm tra backups/exports/PITR theo quyết định lưu dữ liệu. Chỉ gỡ CloudWatch log role trong API Gateway Settings khi xác nhận không còn API khác sử dụng.
5. Xử lý CloudTrail riêng và log bucket theo quyết định lưu bằng chứng; kiểm tra versions/lifecycle. Xóa alarms, metric filters, log groups và SNS thuộc đúng môi trường; giữ tài nguyên dùng chung.
6. Xóa Cognito, 3 SSM parameters, các role riêng và Budget nếu thuộc phạm vi dọn; không xóa shared IAM/log role. Với CDK test, kiểm tra retained resources và bootstrap riêng, không mặc định destroy đã xóa hết.
7. Kiểm tra tài nguyên còn lại ở `ap-southeast-1` và `us-east-1`; sau khi Billing cập nhật (thường kiểm tra lại sau 24–48 giờ), đối chiếu phí mới và tài nguyên đã giữ. Không yêu cầu tổng phí tháng về 0.
