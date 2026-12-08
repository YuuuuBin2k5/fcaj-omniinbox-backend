# Kiến trúc Hệ thống Serverless (`architecture.md`)

Backend **OmniInbox** được xây dựng theo hướng **Event-Driven Serverless** trên AWS Region `ap-southeast-1` (Singapore), chạy hoàn toàn trên `AWS Lambda (Node.js 22.x / arm64)` kết hợp `API Gateway`, `SQS`, `DynamoDB` và `SSM Parameter Store`.

Kiến trúc triển khai theo [GuideTeam.md](./GuideTeam.md): CloudFront + WAF Global bảo vệ web/REST/webhook; WAF scope `CLOUDFRONT` quản lý tại `us-east-1`. Làm thủ công trước, giữ bản demo và thử CDK ở môi trường riêng sau khi đã có baseline cùng hướng dẫn clean-up.

---

## 1. Phạm vi hệ thống

- **Kênh thật:** `telegram` (nhận webhook từ Telegram Bot API và phản hồi 2 chiều).
- **Kênh mô phỏng:** `shopee`, `zalo`, `webchat` (do trang Simulator gửi vào endpoint webhook, lưu lịch sử để kiểm thử luồng đa kênh và gắn `deliveredVia: "simulator"`).
- **AI Pha 2 (tùy chọn):** `omni-ai-suggester` gọi Amazon Bedrock Converse API, tách riêng để không ảnh hưởng luồng chính.

---

## 2. Sơ đồ kiến trúc tổng quan

```mermaid
flowchart TB
    subgraph External["Bên ngoài"]
        TG["Telegram Bot (Kênh thật)"]
        Browser["Trình duyệt (Agent Portal & Simulator)"]
    end

    subgraph Edge["Phân phối Web & Đăng nhập"]
        CF["Amazon CloudFront"]
        WAF["AWS WAF Global Web ACL"]
        S3["Amazon S3 (Private + OAC)"]
        COG["Amazon Cognito User Pool"]
    end

    subgraph RestAndQueue["REST API & Hàng đợi"]
        REST["API Gateway REST Regional (prod)"]
        INGEST["Lambda: omni-webhook-ingest"]
        SQS["SQS: omni-inbound-queue"]
        DLQ["SQS: omni-inbound-dlq"]
    end

    subgraph Core["Xử lý lõi & Dữ liệu"]
        NORM["Lambda: omni-message-normalizer"]
        API["Lambda: omni-api-handler"]
        OUT["Lambda: omni-outbound-sender"]
        DDB[("DynamoDB: Conversations / Messages / Idempotency")]
    end

    subgraph Realtime["Thời gian thực"]
        WSAPI["API Gateway WebSocket (prod)"]
        WSH["Lambda: omni-ws-handler"]
        CONN[("DynamoDB: OmniWSConnections")]
    end

    subgraph OptionalAI["Pha 2 tùy chọn"]
        AI["Lambda: omni-ai-suggester"]
        BR["Amazon Bedrock"]
    end

    subgraph Ops["Bí mật & Giám sát"]
        SSM["SSM Parameter Store (SecureString)"]
        CW["CloudWatch Logs & Alarms -> SNS"]
        CT["CloudTrail: sự kiện quản trị"]
    end

    Browser --> CF --> S3
    WAF -.->|"Gắn Web ACL"| CF
    CF -->|"/prod/* - không cache"| REST
    Browser --> COG
    Browser <--> WSAPI
    TG --> CF

    REST -.-> COG
    REST --> INGEST --> SQS --> NORM
    SQS -.->|"Lỗi sau 5 lần nhận"| DLQ
    INGEST -.-> SSM

    NORM --> DDB
    NORM --> WSAPI

    REST --> API --> DDB
    API -.-> SSM
    API --> WSAPI

    REST --> OUT --> DDB
    OUT -.-> SSM
    OUT --> TG
    OUT --> WSAPI

    WSAPI <--> WSH --> CONN
    WSH -.-> DDB

    REST -.-> AI -.-> BR
    AI -.-> DDB
    AI -.-> SSM

    DLQ --> CW
    NORM -.-> CW
    CF -.->|"Sự kiện cấu hình"| CT
    REST -.->|"Sự kiện cấu hình"| CT
```

> CloudFront có hai origin: S3 riêng tư qua OAC và REST API Regional. `/prod/*` dùng `CachingDisabled` + `AllViewerExceptHostHeader`, Origin path trống; không chuyển lỗi API `403/404` sang HTML/`200`. Cognito login và kết nối WebSocket đi trực tiếp, ngoài Web ACL này. REST origin vẫn là endpoint công khai nhưng Lambda kiểm tra header `X-Omni-Origin-Verify` trước nghiệp vụ; đây không phải private API. Xem [Duy.md](./Duy.md) và [Vi.md](./Vi.md).

---

## 3. Ba luồng hoạt động chính

### Luồng 1 — Nhận tin nhắn Inbound và chống trùng
1. Telegram hoặc Simulator gọi `POST /webhook/{channel}` qua `PUBLIC_API_BASE_URL=https://<distribution>.cloudfront.net/prod`.
2. `omni-webhook-ingest` kiểm tra origin header, tên kênh hợp lệ, xác thực Telegram `X-Telegram-Bot-Api-Secret-Token` (đối chiếu với SSM) hoặc kiểm tra cờ `ALLOW_SIMULATOR`, giới hạn kích thước 64KB, đóng dấu `receivedAt` rồi đẩy vào `omni-inbound-queue` và trả `200 QUEUED` ngay.
3. `omni-message-normalizer` nhận batch từ SQS (tối đa 5 tin/lần), chuẩn hóa nội dung văn bản theo [HoaiNam.md](./HoaiNam.md), khóa chống trùng trên `OmniIdempotency` (`PROCESSING -> DONE`), dùng `TransactWriteItems` để vừa lưu tin nhắn vừa cập nhật hội thoại, rồi đẩy sự kiện `NEW_MESSAGE` qua WebSocket. Nếu lỗi bất kỳ record nào, hàm log dòng bắt đầu bằng `[NORMALIZER_FAILURE]` và trả về `batchItemFailures` để SQS thử lại riêng tin đó.

### Luồng 2 — Nhân viên đăng nhập, tải hội thoại và mở WebSocket
1. Nhân viên đăng nhập qua Amazon Cognito để lấy `ID Token`, gửi kèm trong header `Authorization` cho `GET /conversations`, `GET /conversations/{conversationId}/messages`, `PATCH /conversations/{conversationId}` qua CloudFront; các HTTP Lambda kiểm tra origin header trước nghiệp vụ.
2. Để kết nối WebSocket, frontend gọi `POST /ws-ticket` qua CloudFront xin một mã vé sống 60 giây (lưu trên `OmniIdempotency` kèm `agent`), rồi mở trực tiếp `wss://.../prod?ticket=<uuid>`.
3. `omni-ws-handler` ở route `$connect` xóa ngay bản ghi vé đó (đảm bảo mỗi vé chỉ dùng 1 lần) và lưu `connectionId` vào `OmniWSConnections`.

### Luồng 3 — Nhân viên phân công hội thoại và gửi phản hồi
1. Khi nhận hội thoại, frontend gửi `PATCH /conversations/{conversationId}` kèm `expectedAssignedAgent`; nếu phân công đã thay đổi thì API trả `409` và hội thoại hiện tại.
2. Frontend gửi `POST /messages/reply` qua CloudFront tới `omni-outbound-sender`. Hàm kiểm tra origin header, tự lấy `agentId` từ JWT và kênh/người nhận từ hội thoại.
3. Với `telegram`, hàm đọc bot token từ SSM và gọi Telegram API (timeout 8 giây). Với kênh mô phỏng, không gọi HTTP ra ngoài.
4. Lưu kết quả `SENT` / `FAILED`, cập nhật hội thoại mà không ghi đè phân công có sẵn, rồi đẩy `OUTBOUND_MESSAGE` qua WebSocket. `retryOfMessageId` chỉ dùng cho tin `OUTBOUND` đã `FAILED`, cập nhật chính tin đó. Trạng thái đang gửi trong baseline là tạm thời ở frontend.

---

## 4. Một số lựa chọn kỹ thuật chính

- **Tách 5 Lambda lõi + 1 Lambda AI thay vì gộp chung 1 hàm:** Để bám sát nguyên tắc phân quyền tối thiểu của từng IAM Role trên từng dịch vụ (ingest chỉ được đẩy SQS, ws-handler chỉ động vào bảng connection/ticket) và khớp đúng sơ đồ chấm điểm.
- **Chạy Node.js 22.x trên `arm64`, 256 MB:** Theo baseline chung; đóng gói SDK và helper dùng trong từng hàm theo guide, ghi cấu hình trước khi thử tối ưu.
- **Khóa idempotency 2 pha (`PROCESSING` -> `DONE`):** Không đánh dấu `DONE` trước khi lưu DynamoDB. Guide Hoài Nam dùng `STALE_LOCK_MS = 40_000`, normalizer timeout `5s`, SQS visibility `30s`; kiểm thử retry/DLQ và ghi đúng code version, không trộn thông số với bản repo trước đó.
- **WebSocket dùng ticket một lần:** Broadcast best-effort, xóa connection khi gặp `410`; frontend reconnect phải tải lịch sử REST để bù sự kiện bị lỡ. Các mở rộng `clientType`, media và trạng thái outbound của mã repo được ghi riêng trong [api-spec.md](./api-spec.md) và [database-schema.md](./database-schema.md).
- **Cache tham số SSM:** Code mẫu guide giữ webhook secret/bot token trong biến toàn cục của Lambda; helper origin guard có cache 60 giây. Cơ chế cache 5 phút và tự refresh khi gặp `403`/`401` là mở rộng của mã repo hiện có; khi xoay secret/token phải kiểm tra cách làm mới cache của đúng bản mã đang deploy.
