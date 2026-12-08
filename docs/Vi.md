# GuideMember2 – Hướng Dẫn Chi Tiết Cho Thành Viên 2 (Team Lead: Architecture Diagram, Cost Optimization & Security) – v3

## Kế hoạch v3 theo 5 bước của team

Cập nhật 07/12/2026. Đọc [GuideTeam](GuideTeam.md), [triển khai thủ công](TrienKhaiThuCong.md) và [hợp đồng tích hợp](HopDongTichHop.md) trước các ví dụ bên dưới. Mốc “Ngày” trong hướng dẫn chi tiết chỉ gợi ý thời lượng; điều kiện bàn giao quyết định thứ tự thực hiện. Code mẫu cần được đóng gói, triển khai và kiểm thử, chưa phải bằng chứng đã chạy AWS.

| Bước | Việc của Vi | Đầu ra |
| --- | --- | --- |
| 1 | Security/WAF/CloudTrail/Budget, kiểm tra architecture parity | IDs/quyền/cấu hình và E03/E04 |
| 2 | Kiểm tra inventory từng owner, ghi phần mình | Ledger + ảnh không có secret |
| 3 | Calculator/Billing và tối ưu sau baseline | Bảng dự toán/thực tế/trước-sau |
| 4 | Review phạm vi xóa/giữ, tài nguyên dùng chung | Runbook đầy đủ |
| 5 | Ghép module CDK, review synth/diff và môi trường | Bản test riêng, deploy/test/destroy evidence |

Mỗi lần tạo/sửa cấu hình, cập nhật [bảng tài nguyên](BangTaiNguyen.md) và [bằng chứng](MinhChung_KiemThu_ChiPhi.md) ngay trong buổi làm. Architecture/proposal giữ bản đã chốt; demo manual và CDK test có dữ liệu, endpoints và secrets riêng.

---

> **Vai trò:** Vi phụ trách đối chiếu kiến trúc, security, WAF, CloudTrail, Budget và chi phí; tích hợp CDK ở bước 5. Runtime baseline Node.js 22.x/arm64, 5 Lambda lõi; AI là tùy chọn. Bí mật không ghi vào tài liệu/GitHub.

## 0. Quy Tắc Tài Khoản AWS Cho Cả Nhóm (Bạn Là Người Thiết Lập)

* Mỗi thành viên dùng **IAM user / IAM Identity Center riêng** nếu môi trường cho phép (để CloudTrail biết ai làm gì và không phải chia sẻ mật khẩu).
* Nếu môi trường `Lift Off Soon` bắt buộc dùng **chung một tài khoản**: mỗi người ghi vào Worklog "ngày – tài nguyên – ai tạo", và **không** gửi mật khẩu / token qua chat nhóm.
* Telegram Bot Token **do Member 4 tự nhập thẳng vào SSM** (không gửi cho bạn qua chat).

---

## 1. Đối chiếu architecture với triển khai thủ công

Sơ đồ và proposal đã chốt. Dùng [OmniInbox_AWS](../OmniInbox_AWS.md) và [hướng dẫn triển khai](TrienKhaiThuCong.md) để kiểm tra tài nguyên thật, không vẽ lại kiến trúc từ guide cũ.

1. Kiểm tra CloudFront + WAF Global ngoài khung Singapore; Web ACL scope CLOUDFRONT quản lý us-east-1, gắn đúng distribution. Web/REST/webhook cùng qua edge; API không cache; Cognito và WS trực tiếp.
2. Cùng Duy thiết lập 2 WAF rule baseline, chụp association/rule actions và chạy E03. Ghi ngưỡng rate và ngoại lệ thực sự áp dụng, không chỉ chụp sơ đồ.
3. Cùng Hoài Nam/Duy triển khai origin guard và IAM tương ứng; chạy E04 với JWT/webhook secret hợp lệ để chứng minh gọi thẳng origin không xử lý nghiệp vụ. Ghi rõ đây là kiểm tra tại Lambda, không phải private API.
4. Kiểm tra S3/OAC, 5 Lambda lõi, DynamoDB/SQS/DLQ, Cognito, SSM, log/alarms/SNS và CloudTrail. Bedrock chưa bật thì ghi optional chưa triển khai, không xóa khỏi bản sơ đồ đã chốt.
5. Tài nguyên nào có thêm/bớt hoặc dùng chung đều ghi vào ledger với lý do, owner, chi phí và clean-up; giải thích chênh lệch trước nghiệm thu.

| Thành phần sơ đồ | ID/ARN thực tế (ledger) | Bằng chứng/test | Trạng thái/chênh lệch |
| --- | --- | --- | --- |
| CloudFront + WAF + S3/OAC | Chưa ghi nhận | E01–E05 | Chưa kiểm tra |
| API/Lambda/queue/data/auth/WS | Chưa ghi nhận | Bộ test lõi | Chưa kiểm tra |
| CloudWatch/SNS/CloudTrail/SSM/IAM | Chưa ghi nhận | O01/O02 | Chưa kiểm tra |
| AI tùy chọn | Chưa ghi nhận | Chỉ khi bật | Chưa triển khai |

## 2. Chi phí: baseline trước, tối ưu sau khi đo

Theo [proposal](../OmniInbox_Proposal.md): **2 nhân viên, 6.000 tin/tháng**, 12.000 REST/webhook và 10.000 static requests, cùng đi qua CloudFront/WAF. Tổng lõi **8.50 USD/tháng**, chưa AI/thuế; Bedrock tùy chọn 0.06 USD/tháng riêng. Budget **10 USD/tháng**, cảnh báo 80% và 100%, không tự chặn chi tiêu.

- Đầu bước 1 tạo Budget và ghi phạm vi account/project. Lambda baseline 256 MB/arm64, log retention 7 ngày, SSM Standard, DynamoDB on-demand/TTL là cấu hình xuất phát.
- Bước 3 tạo estimate Calculator đúng quy mô hiện hành; lưu link/export/ngày giá, bổ sung phép tính có nguồn nếu Calculator thiếu thành phần. Link estimate cũ chưa chứng minh số mới.
- Lấy usage và số Billing đúng kỳ; phân biệt dự toán tháng, phí kỳ demo, credits/free allowances/thuế. Không ép hóa đơn thực tế khớp 8.50 USD khi thời gian/workload khác.
- Đo baseline rồi mới chọn từng thử nghiệm: CloudFront Free/flat-rate, Lambda memory, SQS polling, log volume/retention. So cùng workload và kiểm tra độ trễ/lỗi; chưa thử ghi đề xuất, không tự điền % tiết kiệm.
- Dùng các bảng trong [MinhChung_KiemThu_ChiPhi](MinhChung_KiemThu_ChiPhi.md) để tránh duy trì nhiều bộ số khác nhau. Không bắt buộc dựng EC2/ALB/RDS để so cost; nếu bổ sung so sánh thì là estimate riêng, không thay baseline đã chốt.
- Bước 5 theo dõi thêm phí CDK test/bootstrapping; không gộp hai môi trường thành chi phí của một bản demo.

## 3. Nhiệm Vụ 3: Triển Khai Hạ Tầng Bảo Mật – Security Pillar (Ngày 2–3)

Vào AWS Console (Region `ap-southeast-1`), thiết lập 3 thành phần và chụp ảnh từng bước.

### Bước 1: `SSM Parameter Store` – Không Hard-code Credentials
1. **AWS Systems Manager → Parameter Store → Create parameter**.
2. Tham số 1 – **Telegram Bot Token** (do **Member 4 tự nhập giá trị**, bạn chỉ tạo khung hoặc để Member 4 tạo):
   * **Name:** `/omniinbox/prod/telegram_bot_token`, **Tier:** `Standard`, **Type:** `SecureString` (KMS key mặc định `alias/aws/ssm`), **Value:** `<TELEGRAM_BOT_TOKEN>` (Member 4 thay bằng token thật; **không ai gửi token qua chat nhóm**).
3. Tham số 2 – **Webhook Secret** (dùng cho header `X-Telegram-Bot-Api-Secret-Token` và kiểm tra ở `omni-webhook-ingest`):
   * Sinh giá trị ngẫu nhiên trên máy bạn: `openssl rand -hex 24`
   * **Name:** `/omniinbox/prod/webhook_secret`, **Type:** `SecureString`, **Value:** chuỗi vừa sinh (`<WEBHOOK_SECRET>`).
   * **Không** ghi giá trị này vào tài liệu/GitHub. Chỉ bạn và Member 4 (khi chạy `setWebhook`) cần biết; Member 4 đọc từ SSM hoặc nhận trực tiếp qua kênh an toàn.
4. Tham số 3: `/omniinbox/prod/origin_verify_secret`, Standard SecureString, giá trị ngẫu nhiên riêng. Cấp quyền đọc cho ingest/api/outbound và AI nếu bật; Duy dùng giá trị cấu hình custom header tại CloudFront theo [hướng dẫn chung](TrienKhaiThuCong.md). Không gửi cho frontend.
5. 📸 Chụp danh sách Parameter hiển thị `Type = SecureString`, `Tier = Standard` (không bật hiển thị giá trị).

### Bước 2: `Amazon Cognito User Pool` Cho Nhân Viên
1. **Amazon Cognito → Create user pool**:
   * **Sign-in options:** `Email` (và/hoặc `User name`).
   * **Self-registration:** **TẮT** (*Enable self-registration* bỏ tích; chỉ quản lý mới tạo tài khoản).
   * **MFA:** `No MFA` hoặc `Optional MFA` (để dễ demo); giữ password policy mặc định.
   * **App client:** `Public client`, tên `omniinbox-web-client`, **không** tạo client secret; bật luồng `ALLOW_USER_SRP_AUTH` và `ALLOW_REFRESH_TOKEN_AUTH`.
   * Tên user pool: **`omniinbox-agent-pool`**.
   * Ghi chú tier: chọn rõ **Lite** theo baseline; ghi tier thực tế để đối chiếu dự toán.
2. **Tạo user bằng CLI** (tránh trạng thái `FORCE_CHANGE_PASSWORD`, nếu không giao diện đăng nhập demo sẽ kẹt):
   ```bash
   POOL_ID=<USER_POOL_ID>

   aws cognito-idp admin-create-user \
     --user-pool-id "$POOL_ID" \
     --username agent.minh@omniinbox.local \
     --message-action SUPPRESS \
     --region ap-southeast-1

   read -s -p "DEMO password: " DEMO_PASSWORD; echo
   aws cognito-idp admin-set-user-password \
     --user-pool-id "$POOL_ID" \
     --username agent.minh@omniinbox.local \
     --password "$DEMO_PASSWORD" \
     --permanent \
     --region ap-southeast-1
   ```
   Lặp lại cho `agent.lan@omniinbox.local`. Mật khẩu (`<DEMO_PASSWORD>`) **lưu trong trình quản lý mật khẩu của nhóm**, không ghi vào guide/báo cáo.
3. Kiểm tra trong Console: *Users* → trạng thái **Confirmed** (không phải *Force change password*).
4. Gửi **`User Pool ID`** và **`App Client ID`** cho **Member 1** (frontend) và **Member 3** (Cognito authorizer).
5. Sau demo: **đổi/xóa mật khẩu demo** (hoặc xóa user pool khi clean-up) vì link production có thể được công khai.

### Bước 3: `IAM Roles` – Tạo trên Console bằng policy JSON (5 role lõi + 1 tùy chọn + role logging)

Cập nhật phần IAM ngày **08/12/2026**. Vi tạo role trên **AWS Console**, sau đó mở **Create inline policy → JSON** và dán policy tương ứng bên dưới. Đây vẫn là triển khai thủ công trên Console; JSON mô tả quyền, không phải script CLI. Phần CDK tái tạo role nằm ở bước 5 của kế hoạch nhóm.

#### 3.1. Chuẩn bị trước khi tạo role

- Mở **AWS Settings → Projects → Lift Off Soon → AWS Console**, đối chiếu **Account ID** với nhóm. Role phải nằm trong cùng account với Lambda của project.
- IAM là dịch vụ toàn cục; ARN của SQS, DynamoDB, SSM và WebSocket bên dưới dùng Region baseline **`ap-southeast-1`**. Đối chiếu Region thật trong [bảng tài nguyên](BangTaiNguyen.md) trước khi điền; nếu khác thì ghi nhận và thống nhất với nhóm.
- Lấy ARN queue và bảng từ Hoài Nam; tên parameter từ bước SSM; **WebSocket API ID** và stage `prod` từ Duy. Thay các placeholder trong JSON bằng giá trị thật theo mục 3.4; không để nguyên dấu `< >` khi lưu policy.
- Nếu chưa có WebSocket API ID, có thể tạo role và lưu các quyền đã đủ thông tin trước. Bổ sung quyền WebSocket khi Duy bàn giao ID, trước khi kiểm thử broadcast; không chọn toàn bộ API để thay ID còn thiếu.

#### 3.2. Tạo từng role Lambda

1. Tìm **IAM** → **Roles** → **Create role**.
2. **Trusted entity type:** chọn **AWS service**.
3. **Service or use case / Use case:** chọn **Lambda** → **Next**. AWS tạo cấu hình tin cậy cho Lambda từ lựa chọn này.
4. Ở **Permissions policies**, tìm và tích **`AWSLambdaBasicExecutionRole`** → **Next**. Policy này cấp quyền ghi CloudWatch Logs; các quyền xử lý nghiệp vụ sẽ thêm riêng ở mục 3.3–3.5.
5. Điền **Role name** theo bảng dưới; kiểm tra lại dịch vụ tin cậy và policy → **Create role**.
6. Lặp lại cho 5 role lõi. Chỉ tạo role AI khi nhóm quyết định triển khai AI. Nếu role đã tồn tại, mở role đó để kiểm tra và sửa quyền.

| Role name | Lambda sử dụng | Tên inline policy sẽ tạo |
| --- | --- | --- |
| `omni-ingest-role` | `omni-webhook-ingest` | `omni-ingest-permissions` |
| `omni-normalizer-role` | `omni-message-normalizer` | `omni-normalizer-permissions` |
| `omni-api-role` | `omni-api-handler` | `omni-api-permissions` |
| `omni-ws-role` | `omni-ws-handler` | `omni-ws-permissions` |
| `omni-outbound-role` | `omni-outbound-sender` | `omni-outbound-permissions` |
| `omni-ai-role` *(tùy chọn)* | `omni-ai-suggester` | `omni-ai-permissions` |

Mỗi Lambda dùng một role riêng. Không gắn `AdministratorAccess`, `AmazonDynamoDBFullAccess`, `AmazonSQSFullAccess` hoặc `AmazonSSMFullAccess` để thay các quyền trong policy JSON bên dưới. Phạm vi log của managed policy `AWSLambdaBasicExecutionRole` cần được phân biệt với phạm vi tài nguyên nghiệp vụ bên dưới. [AWS: tạo service role](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html), [execution role cho Lambda](https://docs.aws.amazon.com/lambda/latest/dg/lambda-intro-execution-role.html).

#### 3.3. Thêm inline policy bằng JSON editor

1. Mở **IAM → Roles → tên role → Permissions → Add permissions → Create inline policy**.
2. Trong **Policy editor**, chọn **JSON**. Xóa nội dung mẫu đang có, dán **toàn bộ JSON của đúng role** ở mục 3.5, từ dấu `{` đầu đến dấu `}` cuối; không dán dấu bao khối mã Markdown.
3. Thay `<ACCOUNT_ID>`, `<WS_API_ID>` và các placeholder áp dụng theo mục 3.4. Giữ nguyên tên bảng/queue/parameter nếu nhóm dùng đúng baseline; nếu tên thực tế khác thì thay đúng ARN tương ứng.
4. Kiểm tra cú pháp và các thông báo policy validation, xử lý lỗi/cảnh báo theo phạm vi quyền thực tế → **Next**.
5. Đặt **Policy name** theo bảng ở mục 3.2, đối chiếu actions/resources → **Create policy**. Inline policy được thêm trực tiếp vào role vừa mở.

Nếu policy đã tồn tại, mở policy đó trong role → **Edit → JSON**, sửa và lưu; không tạo thêm bản trùng tên/mục đích. Các JSON ở đây là **permissions policy**, không dán vào **Trust relationships**. Trust cho Lambda đã được tạo ở mục 3.2 khi chọn AWS service → Lambda. [AWS: thêm inline policy](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_manage-attach-detach.html), [AWS: JSON editor](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_create-console.html#access_policies_create-json-editor).

#### 3.4. Thay placeholder và đối chiếu ARN

ARN là định danh tài nguyên. Giữ dấu ngoặc kép của chuỗi JSON, chỉ thay phần placeholder; ưu tiên đối chiếu với ARN sao chép từ trang tài nguyên thật.

| Placeholder/thành phần | Giá trị cần thay hoặc kiểm tra |
| --- | --- |
| `<ACCOUNT_ID>` | Account ID 12 chữ số của project chứa Lambda và các tài nguyên |
| Region `ap-southeast-1` | Baseline Singapore; nếu môi trường đã thống nhất Region khác thì đổi nhất quán các ARN liên quan |
| `<WS_API_ID>` | WebSocket API ID do Duy gửi, không phải REST API ID; stage trong ARN là `prod` |
| Tên bảng/queue/parameter | Đối chiếu `OmniConversations`, `OmniMessages`, `OmniIdempotency`, `OmniWSConnections`, `omni-inbound-queue` và ba parameter SSM đã tạo |
| `<MODEL_REGION>`, `<MODEL_ID>` | Chỉ khi bật AI: Region và model thực dùng trong ARN do Duy cung cấp |
| `<INFERENCE_PROFILE_ID>` | Chỉ khi dùng inference profile; thay bằng ID thật, kiểm tra Region/account của ARN profile |
| `<KMS_KEY_ID>` | Chỉ ở mục 3.6 nếu dùng customer managed KMS key; thay bằng key ID và đối chiếu ARN đầy đủ |

- ARN SSM dùng `parameter/omniinbox/prod/...`, không thêm dấu `/` thứ hai sau `parameter/`.
- Quyền WebSocket là `execute-api:ManageConnections`, không phải action quản trị thuộc prefix `apigateway`. Dấu `*` cuối `prod/POST/@connections/*` chỉ mở cho connection IDs của đúng API/stage.
- Nếu chưa có WebSocket API ID, tạm bỏ **toàn bộ statement** có `Sid: "PushToWebSocketClients"` khỏi JSON của normalizer/API/outbound và sửa dấu phẩy để JSON hợp lệ. Khi Duy bàn giao ID, thêm lại statement với ARN thật trước khi test broadcast; không thay API ID bằng `*`.
- Không mở rộng thành `"Action": "*"`, `"Resource": "*"` hoặc tất cả index/model để bỏ qua việc thiếu ARN. [AWS: quyền WebSocket](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-websocket-control-access-iam.html).

#### 3.5. Policy JSON cho từng role

Mỗi khối dưới là **một policy hoàn chỉnh**. Dán riêng vào đúng role; `AWSLambdaBasicExecutionRole` vẫn được gắn như mục 3.2.

**Role 1 – `omni-ingest-role`**

Inline policy name: `omni-ingest-permissions`.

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

Chỉ gửi vào inbound queue và đọc webhook/origin secret; không đọc bot token.

**Role 2 – `omni-normalizer-role`**

Inline policy name: `omni-normalizer-permissions`.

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

Quyền Scan/DeleteItem chỉ cấp cho bảng kết nối; normalizer không đọc SSM. Thay WebSocket API ID trước khi kiểm thử broadcast.

**Role 3 – `omni-api-role`**

Inline policy name: `omni-api-permissions`.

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

Chỉ Query đúng GSI `gsi-all-by-time`; không cấp Scan bảng hội thoại/tin nhắn. Quyền đọc origin secret đã có trong JSON.

**Role 4 – `omni-ws-role`**

Inline policy name: `omni-ws-permissions`.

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

Chỉ quản lý bản ghi kết nối và tiêu thụ ticket một lần. WS handler không đọc origin secret hoặc dùng ManageConnections.

**Role 5 – `omni-outbound-role`**

Inline policy name: `omni-outbound-permissions`.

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

Đọc bot token/origin secret, cập nhật dữ liệu và gửi sự kiện qua đúng WebSocket API/stage.

**Role 6 – `omni-ai-role` (chỉ tạo khi triển khai AI)**

Inline policy name: `omni-ai-permissions`.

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

Chỉ tạo khi nhóm bật AI. Nhờ Duy cung cấp ARN model/profile thực dùng: nếu gọi model trực tiếp thì bỏ ARN inference profile; nếu dùng profile thì giữ ARN profile và liệt kê đủ ARN foundation model ở từng Region profile định tuyến tới. Không để placeholder còn sót, không dùng wildcard Region/model; không tạo profile mới chỉ để điền policy. [AWS: quyền inference profile](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-profiles-prereq.html).

#### 3.6. Quyền giải mã SecureString khi cần

Với ingest, API, outbound và AI nếu bật, kiểm tra KMS key thực dùng trong **Systems Manager → Parameter Store**; không bật hiển thị hoặc chụp giá trị secret.

- Nếu dùng key mặc định `alias/aws/ssm` như baseline, kiểm tra quyền đọc đúng parameter và chạy kiểm thử đọc có giải mã cùng owner Lambda.
- Nếu dùng **customer managed KMS key**, tạo **inline policy bổ sung** tên `omni-ssm-kms-decrypt` trên role thực sự cần đọc parameter đó, bằng **Create inline policy → JSON**, dùng mẫu dưới. Không thay thế policy nghiệp vụ ở mục 3.5 bằng policy KMS này.
- Sao chép ARN key thật từ KMS Console để đối chiếu; dùng ARN key, không dùng ARN alias. Chủ key cần kiểm tra key policy cho phép role hoặc cho phép cấp quyền qua IAM; inline policy một mình có thể chưa đủ.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DecryptParameterKey",
      "Effect": "Allow",
      "Action": ["kms:Decrypt"],
      "Resource": "arn:aws:kms:ap-southeast-1:<ACCOUNT_ID>:key/<KMS_KEY_ID>"
    }
  ]
}
```

Chỉ cấp cho key mã hóa parameter mà role đó cần đọc. Nếu gặp `AccessDenied`, đối chiếu parameter ARN, key ARN và key policy. [AWS: quyền KMS cho Parameter Store](https://docs.aws.amazon.com/systems-manager/latest/userguide/secure-string-parameter-kms-encryption.html).

#### 3.7. Role ghi log cho API Gateway

Role này dành cho API Gateway, không gắn vào Lambda:

1. **IAM → Roles → Create role → AWS service**.
2. Chọn dịch vụ/use case **API Gateway** → **Next**.
3. Kiểm tra managed policy **`AmazonAPIGatewayPushToCloudWatchLogs`** đã được chọn. Nếu màn hình cho chọn policy, tìm và tích đúng tên này.
4. Đặt tên **`omni-apigw-cloudwatch-role`** → **Create role**. Mở role kiểm tra policy trên đã có trong **Permissions** và dịch vụ tin cậy là `apigateway.amazonaws.com`.
5. Sao chép **Role ARN**, gửi Trung Nam (Member 5) để cấu hình **API Gateway → Settings → CloudWatch log role ARN** tại Region đang triển khai. Nếu đã có role dùng chung, đối chiếu với Trung Nam trước khi thay giá trị; ghi rõ dùng chung trong ledger.

[AWS: role ghi CloudWatch Logs cho API Gateway](https://docs.aws.amazon.com/apigateway/latest/developerguide/set-up-logging.html).

#### 3.8. Gắn role vào Lambda và kiểm tra bàn giao

1. Với mỗi Lambda đã tạo, mở **Lambda → tên hàm → Configuration → Permissions → Execution role → Edit**.
2. Chọn role tương ứng trong danh sách **Existing role** → **Save**. Nếu đang tạo hàm mới, chọn dùng role có sẵn trong phần **Permissions/Execution role**. [AWS: cập nhật execution role](https://docs.aws.amazon.com/lambda/latest/dg/permissions-executionrole-update.html).
3. Mở lại từng role và kiểm tra **Permissions**: có `AWSLambdaBasicExecutionRole` cùng inline policy đúng tên, actions và tài nguyên. Xem **Trust relationships** để xác nhận Lambda là dịch vụ tin cậy (`lambda.amazonaws.com`); không cần nhập hoặc sửa mã tại đây.
4. Chụp bằng chứng tên role, danh sách policy và JSON hoặc phần tóm tắt actions/resources; cập nhật ARN trong [bảng tài nguyên](BangTaiNguyen.md). Gửi role ingest/normalizer/API cho Hoài Nam; WS/outbound/AI cho Duy; role logging cho Trung Nam.
5. Cùng owner chạy luồng thật theo [bộ kiểm thử](MinhChung_KiemThu_ChiPhi.md): ingest gửi SQS, normalizer ghi bảng/broadcast, API đọc hội thoại/tin nhắn và cấp ticket, WS kết nối/ngắt kết nối, outbound gửi Telegram, origin guard E04. Kiểm tra lỗi quyền và log; AI chỉ thử khi bật. Không đánh dấu đạt chỉ vì tạo role thành công.

CloudFront custom header chứa secret: giới hạn người được đọc/sửa distribution và parameter; đối chiếu CloudTrail theo [triển khai thủ công](TrienKhaiThuCong.md), ghi tài nguyên riêng/dùng chung để clean-up đúng phạm vi.

Nếu môi trường `Lift Off Soon` không có chức năng tạo role tùy chỉnh hoặc báo thiếu quyền, ghi lại lỗi và nhờ chủ project kiểm tra khả năng/quyền của môi trường. Chỉ dùng role sẵn có khi xác nhận phù hợp; ghi tên role và quyền thực tế, các quyền dự kiến trong policy JSON trên, cùng chênh lệch vào ledger. Không tuyên bố đã áp dụng least privilege khi chưa cấu hình và kiểm thử thật.

---

## 4. Bàn giao báo cáo, clean-up và CDK

- Viết VI/EN cho security/WAF/architecture parity và chi phí; dùng baseline proposal, không tự sửa lại bản đã chốt.
- Bàn giao ID/ARN/config và ảnh đã che bí mật; review test E03/E04, kết quả Calculator/Billing và chênh lệch thực tế.
- Review [CleanUp](CleanUp.md): WAF/global, CloudTrail/log bucket, SSM/Cognito/IAM và tài nguyên dùng chung. Ghi ngày giữ demo, không xóa khi chỉ đang viết runbook.
- Sau bước 1–4, chủ trì [CDK môi trường riêng](CDK_MoiTruongRieng.md): config/stack/security, cross-region dependencies, synth/diff, bot/data/secrets riêng và verification sau destroy.

## 5. Checklist bàn giao

- [ ] Tài khoản/quyền/Budget 10 USD và thông tin môi trường được ghi.
- [ ] Security, WAF và origin guard có cấu hình thực tế + test; CloudTrail ghi sự kiện quản trị.
- [ ] Ledger khớp sơ đồ; AI optional ghi đúng trạng thái.
- [ ] Calculator/bảng cost và Billing có nguồn/kỳ rõ ràng; tối ưu đã đo tách khỏi đề xuất.
- [ ] Hướng dẫn VI/EN và clean-up được review; demo giữ ổn định.
- [ ] CDK chỉ bắt đầu khi đủ đầu vào, thử riêng và ghi kết quả deploy/test/destroy thực tế.
