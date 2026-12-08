# Đặc tả REST API, WebSocket & Sự kiện (`api-spec.md`)

Tài liệu này mô tả hợp đồng baseline giữa Backend với Frontend (`Agent Portal` và `Simulator`) theo [NhatAnh.md](./NhatAnh.md), [HoaiNam.md](./HoaiNam.md) và [Duy.md](./Duy.md). Các mở rộng đang có trong mã repo nhưng chưa thuộc baseline guide được ghi riêng ở cuối tài liệu.

---

## 1. Quy ước chung

- **REST Base URL công khai (`PUBLIC_API_BASE_URL`):** `https://<CLOUDFRONT_DOMAIN>/prod`; dùng cho frontend, Simulator và Telegram webhook.
- **REST origin (`REST_ORIGIN_URL`):** `https://<REST_API_ID>.execute-api.ap-southeast-1.amazonaws.com/prod`; chỉ bàn giao để cấu hình CloudFront và kiểm thử gọi thẳng origin bị chặn.
- **WebSocket URL:** `wss://<WS_API_ID>.execute-api.ap-southeast-1.amazonaws.com/prod?ticket=<uuid>`
- **Header xác thực (5 route nhân viên + AI nếu bật):** `Authorization: <ID_TOKEN>` theo guide frontend; nếu thử tiền tố `Bearer ` phải kiểm tra với authorizer thực tế.
- **Origin guard:** CloudFront thêm `X-Omni-Origin-Verify`; HTTP Lambda kiểm tra trước nghiệp vụ, thiếu/sai trả `403`, lỗi cấu hình/đọc origin secret trả `503`. Client không tự gửi header này hoặc giữ origin secret. API không cache; Cognito login và kết nối WebSocket vẫn trực tiếp.
- **Mã hóa `conversationId`:** Vì `conversationId` có dấu `#` (ví dụ `CONV#telegram#678901234`), khi đưa vào path URL phải gọi `encodeURIComponent` thành `CONV%23telegram%23678901234`.
- **CORS:** Cho phép các header `Content-Type,Authorization`, đặt `ALLOWED_ORIGIN` theo domain CloudFront; local dev chỉ thêm origin cụ thể đang dùng. `OPTIONS` không gắn Cognito authorizer; cấu hình CORS cả Gateway Responses 4XX/5XX theo guide Hoài Nam.

---

## 2. Danh sách 6 REST API lõi + 1 AI tùy chọn

### 2.1. `POST /webhook/{channel}` — Nhận tin từ Telegram hoặc Simulator *(Public)*
- **Lambda:** `omni-webhook-ingest`.
- **Kênh hợp lệ:** `telegram`, `shopee`, `zalo`, `webchat` (kênh khác → `404`).
- **Kiểm tra nguồn gọi:**
  - `telegram`: phải có header `X-Telegram-Bot-Api-Secret-Token` khớp secret trong SSM (sai → `403`).
  - `shopee` / `zalo` / `webchat`: chỉ nhận khi `ALLOW_SIMULATOR === "true"` (tắt → `403`); baseline webhook là public qua CloudFront, Simulator không gửi `Authorization` cho route này.
- **Giới hạn body:** Tối đa `64 KB` (`413`), bắt buộc JSON object (`400`), hỗ trợ `isBase64Encoded`.
- **Response `200`:**
  ```json
  { "ok": true, "status": "QUEUED", "channel": "shopee" }
  ```

### 2.2. `GET /conversations` — Lấy danh sách hội thoại *(Cognito)*
- **Lambda:** `omni-api-handler`
- **Query params:** `channel`, `status` (`OPEN` | `IN_PROGRESS` | `RESOLVED`), `limit` (`1..100`, mặc định `50`), `nextToken` (`base64url`).
- **Ghi chú kỹ thuật:** Query qua GSI `gsi-all-by-time` mới nhất trước. DynamoDB áp `FilterExpression` sau `Limit`, nên một trang có thể ít tin hoặc rỗng mà vẫn còn `nextToken`. Theo guide Nhật Anh, frontend lọc kênh/trạng thái ở client và tiếp tục phân trang; baseline không cam kết backend tự gom 5 trang.
- **Response `200`:**
  ```json
  {
    "conversations": [
      {
        "conversationId": "CONV#telegram#678901234",
        "channel": "telegram",
        "customerId": "678901234",
        "customerName": "Nguyễn Văn A",
        "lastMessage": "Shop ơi còn size L không?",
        "lastMessageAt": "2026-11-22T08:30:00.123Z",
        "status": "OPEN",
        "assignedAgent": "unassigned",
        "unreadCount": 1
      }
    ],
    "nextToken": null
  }
  ```

### 2.3. `GET /conversations/{conversationId}/messages` — Lấy lịch sử tin nhắn *(Cognito)*
- **Lambda:** `omni-api-handler`
- **Query params:** `limit` (`1..100`, mặc định `50`), `nextToken`.
- **Response `200`:** `{ "conversationId": "CONV#...", "messages": [ ... ], "nextToken": null }` *(query tin mới nhất trước, đảo từng trang sang cũ → mới để render; `nextToken` tải tin cũ hơn)*.

### 2.4. `PATCH /conversations/{conversationId}` — Cập nhật trạng thái / phân công / đã đọc *(Cognito)*
- **Lambda:** `omni-api-handler`
- **Body (cần ít nhất 1 trường cập nhật):**
  ```json
  {
    "status": "IN_PROGRESS",
    "assignedAgent": "agent.minh@omniinbox.local",
    "unreadCount": 0,
    "expectedAssignedAgent": "unassigned"
  }
  ```
- **Lưu ý:** Nếu truyền `expectedAssignedAgent` mà phân công trên DB đã thay đổi, trả `409` kèm `{ "error": "...", "conversation": { ... } }` để UI đồng bộ lại trạng thái mới nhất. Khi thành công sẽ phát sự kiện `CONVERSATION_UPDATED`.

### 2.5. `POST /messages/reply` — Nhân viên gửi phản hồi *(Cognito)*
- **Lambda:** `omni-outbound-sender`
- **Body:**
  ```json
  {
    "conversationId": "CONV#telegram#678901234",
    "content": "Dạ shop còn size L ạ!",
    "retryOfMessageId": "MSG#1732264250000#OUT-..."
  }
  ```
- **Quy tắc quan trọng:**
  - Kênh gửi và `recipientId` do backend tự tách từ `conversationId`, `agentId` lấy từ Cognito JWT.
  - Không ghi đè phân công có sẵn; kiểm tra tranh nhận bằng `PATCH` và `expectedAssignedAgent` ở mục 2.4.
  - `retryOfMessageId` là tùy chọn, chỉ gửi khi thử lại tin `OUTBOUND` đang `FAILED`; cập nhật chính tin đó thay vì tạo tin mới. Khi gửi mới thì bỏ trường này.
  - Trạng thái backend baseline là `SENT` / `FAILED`; frontend tự hiển thị đang gửi trong lúc chờ.
- **Response `200`:** `{ "ok": true, "message": { ... } }` (`ok = false` nếu gửi `FAILED`); hội thoại được đồng bộ qua sự kiện `OUTBOUND_MESSAGE` hoặc tải lại REST.

### 2.6. `POST /ws-ticket` — Xin vé kết nối WebSocket *(Cognito)*
- **Lambda:** `omni-api-handler`
- **Body:** Không có trường bắt buộc.
- **Response `200`:** `{ "ticket": "<uuid>", "expiresAt": 1732264265000 }` *(vé có hạn 60 giây, dùng một lần)*.

### 2.7. `POST /ai/suggest` — Gợi ý 3 câu trả lời *(Pha 2 tùy chọn, Cognito)*
- **Lambda:** `omni-ai-suggester`
- **Body:** `{ "conversationId": "CONV#..." }` *(backend tự query 5 tin nhắn gần nhất trong DynamoDB, không nhận text tự do từ client)*.
- **Response `200`:**
  ```json
  {
    "suggestions": ["Câu 1", "Câu 2", "Câu 3"],
    "source": "bedrock"
  }
  ```
  *(Khi `BEDROCK_MODEL_ID` rỗng hoặc Bedrock lỗi sẽ trả `source: "fallback"` kèm `reason` và 3 câu mẫu cố định để UI hiện nhãn trung thực.)*

---

## 3. WebSocket & 3 Sự kiện Realtime

- **`$connect` (`omni-ws-handler`):** Kiểm tra `?ticket=<uuid>`, xóa có điều kiện khỏi `OmniIdempotency` (chỉ dùng được 1 lần), kiểm tra `expiresAt`, lưu `connectionId`, `agent`, `connectedAt` và `ttl` vào `OmniWSConnections`.
- **`$disconnect`:** Xóa bản ghi `connectionId`.
- **`$default`:** Frontend gửi `{"action":"ping"}` mỗi 5 phút → trả `{"event":"PONG"}`.

| Tên sự kiện | Khi nào phát | Nội dung payload |
| :--- | :--- | :--- |
| `NEW_MESSAGE` | Normalizer lưu xong tin khách | `{ event, conversation, message }` |
| `OUTBOUND_MESSAGE` | Outbound gửi xong (`SENT`/`FAILED`) | `{ event, conversation, message }` |
| `CONVERSATION_UPDATED` | Sau `PATCH /conversations/{id}` | `{ event, conversation }` |

Broadcast best-effort tới các kết nối đã xác thực bằng ticket; code mẫu baseline chưa chia người nhận theo `clientType`. Khi reconnect, frontend tải lịch sử REST để bù sự kiện bị lỡ; không dùng bộ lọc hiển thị phía client làm cơ chế phân quyền.

---

## 4. Tóm tắt mã lỗi HTTP

| Mã | Nguyên nhân thường gặp |
| :---: | :--- |
| `400` | Sai định dạng JSON, thiếu/sai `conversationId`, `status`, `unreadCount`, hoặc retry tin không ở trạng thái `FAILED` |
| `401` | Thiếu JWT Cognito, thiếu ticket WebSocket, hoặc ticket sai/hết hạn/đã dùng |
| `403` | Thiếu/sai origin header, webhook Telegram thiếu/sai secret, simulator bị tắt hoặc request bị WAF chặn |
| `404` | Kênh hoặc route không tồn tại, không tìm thấy hội thoại, hoặc gọi AI cho hội thoại chưa có tin nào |
| `409` | Phân công đã thay đổi so với `expectedAssignedAgent` khi `PATCH` |
| `413` | Payload webhook vượt quá `64 KB` |
| `429` | Vượt ngưỡng throttling `20 rps / burst 40` trên stage `prod` |
| `500` | Thiếu biến môi trường (`INBOUND_QUEUE_URL`), lỗi đọc SSM hoặc lỗi hệ thống |
| `503` | Thiếu cấu hình hoặc lỗi đọc secret của origin guard; không tiếp tục xử lý nghiệp vụ |

## 5. Ghi chú tương thích với mã hiện có trong repo

Mã `functions/` và unit test hiện có còn hỗ trợ `requestId` chống gửi lặp, `expectedLastMessageAt`, khóa phân công khi reply, trạng thái `SENDING`/`UNKNOWN`, phân luồng WS bằng `clientType`, media Telegram và simulator có authorizer riêng. Đây là phần mở rộng so với hợp đồng baseline của sáu guide mới; tài liệu cập nhật không xóa các chức năng đó khỏi mã nguồn. Khi chọn bản mã để deploy, Hoài Nam/Duy/Nhật Anh ghi version và thống nhất payload, schema, UI cùng test tương ứng; không mặc định code mẫu trong guide và ZIP hiện tại có hành vi giống nhau.
