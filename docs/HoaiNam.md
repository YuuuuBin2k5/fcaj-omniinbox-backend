# GuideMember3 – Hướng Dẫn Chi Tiết Cho Thành Viên 3 (AWS Backend: DynamoDB, SQS/DLQ, Webhook Ingestion, Normalizer & Core REST API) — v3

## Kế hoạch v3 theo 5 bước của team

Cập nhật 07/12/2026. Đọc [GuideTeam](GuideTeam.md), [triển khai thủ công](TrienKhaiThuCong.md) và [hợp đồng tích hợp](HopDongTichHop.md) trước các ví dụ bên dưới. Mốc “Ngày” trong hướng dẫn chi tiết chỉ gợi ý thời lượng; điều kiện bàn giao quyết định thứ tự thực hiện. Code mẫu cần được đóng gói, triển khai và kiểm thử, chưa phải bằng chứng đã chạy AWS.

| Bước | Việc của Hoài Nam | Đầu ra |
| --- | --- | --- |
| 1 | Data/queue, 3 Lambda, REST/auth; thêm guard, nối CF cùng Duy | Endpoint public + luồng lưu/đọc hoạt động |
| 2 | Ghi schema/GSI/TTL/queue/mapping/config/roles và ảnh | Ledger đủ thông số để tái tạo |
| 3 | API/dedupe/retry/DLQ và origin bypass tests; usage thật | Kết quả + dữ liệu thô cho Trung Nam/Vi |
| 4 | Viết dọn API/Lambda/queue/data/backups theo dependency | Các bước C2, C5–C8 đã review |
| 5 | Chuyển backend/data/queue thành CDK theo config thực | Module dùng tên và dữ liệu CDK test riêng |

Mỗi lần tạo/sửa cấu hình, cập nhật [bảng tài nguyên](BangTaiNguyen.md) và [bằng chứng](MinhChung_KiemThu_ChiPhi.md) ngay trong buổi làm. Architecture/proposal giữ bản đã chốt; demo manual và CDK test có dữ liệu, endpoints và secrets riêng.

---

> **Vai trò của bạn:** **AWS Backend & Data Pipeline Engineer (Inbound & Storage)**
>
> Bạn xây **"xương sống dữ liệu và độ tin cậy"** của OmniInbox và là người **sở hữu toàn bộ logic chuẩn hóa tin nhắn** (normalizer), **REST API** và **lớp xác thực Cognito trên API Gateway**. Bạn phụ trách các tiêu chí:
> 1. **Reliability (0.5đ):** `Amazon SQS` + `Dead-Letter Queue`, và **Idempotency không làm mất tin** (claim `PROCESSING → DONE` bằng `DynamoDB Conditional Write`).
> 2. **Security (một phần của 0.5đ):** webhook có xác thực nguồn gọi, **mọi API của nhân viên bắt buộc có Cognito authorizer**, không có route nào "tùy chọn bảo mật".
> 3. **Performance & Cost:** `DynamoDB On-Demand` (+ GSI thay cho `Scan`), `TTL`, Lambda `arm64`.

> [!WARNING]
> **Ba lỗi kinh điển của pipeline này – đã được xử lý sẵn trong code bên dưới, bạn phải hiểu để giải thích khi bảo vệ:**
> 1. **Khóa idempotency của Telegram phải kèm `chat.id`.** `message_id` của Telegram chỉ duy nhất *trong từng chat*; nếu chỉ dùng `telegram#<message_id>` thì tin của khách B có thể bị coi là "trùng" với khách A và bị bỏ.
> 2. **Không được ghi dấu "đã xử lý" trước khi lưu tin.** Nếu ghi dấu trước rồi bước lưu lỗi, SQS retry sẽ thấy dấu và bỏ qua → **mất tin âm thầm**. Code dùng 2 trạng thái `PROCESSING` → `DONE`.
> 3. **Hội thoại `RESOLVED` mà khách nhắn lại phải tự mở lại `OPEN`**, nếu không tin mới bị chìm (đúng nỗi đau "sót tin" của đề bài).

---

## 0. Quy Tắc Chung Cho Mọi Hàm Lambda Của Bạn

| Hàm | Runtime / Arch | Memory | Timeout | IAM Role (do Member 2 tạo) |
| :--- | :--- | :---: | :---: | :--- |
| `omni-webhook-ingest` | Node.js **22.x** / `arm64` | 256 MB | 5 s | `omni-ingest-role` |
| `omni-message-normalizer` | Node.js **22.x** / `arm64` | 256 MB | **5 s** | `omni-normalizer-role` |
| `omni-api-handler` | Node.js **22.x** / `arm64` | 256 MB | 10 s | `omni-api-role` |

* **Ingest và API handler:** tạo thêm `origin-guard.mjs` theo [hướng dẫn chung](TrienKhaiThuCong.md), đặt `ORIGIN_VERIFY_PARAM=/omniinbox/prod/origin_verify_secret`, đóng gói SDK và helper cùng `index.mjs`; Vi cấp quyền SSM. Code dưới đã gọi guard ở đầu handler. Normalizer không dùng guard này.
* **Mỗi hàm một Role riêng** (Execution role → *Use an existing role*). Không dùng chung role, không gắn `AdministratorAccess`.
* **Chọn Node.js 22.x** theo baseline đã chốt. Handler dạng `export const handler = async (event) => ...` (ESM, file `index.mjs`).
* **Không dùng `Scan` cho API đọc hội thoại** (dùng GSI). `Scan` chỉ còn ở hàm broadcast để liệt kê kết nối WebSocket (bảng rất nhỏ).
* **Dùng tài khoản AWS cá nhân của bạn** (IAM user / Identity Center) nếu môi trường cho phép; ghi việc đã làm vào worklog.
* **Chụp ảnh ngay khi làm từng bước** (nếu làm lại để bổ sung ảnh, ghi đúng ngày và cấu hình) và che mọi giá trị bí mật.
* Log group `/aws/lambda/omni-*` đã được **Member 5 tạo sẵn ở Ngày 2 với retention 7 ngày**; Lambda sẽ ghi vào đúng log group đó. Hãy kiểm tra tên hàm trùng khớp.

---

## 1. Nhiệm Vụ 1: Khởi Tạo 4 Bảng `Amazon DynamoDB` (Ngày 1–2)

Vào **DynamoDB** (Region **`ap-southeast-1`**) → **Create table**. **Cả 4 bảng:** *Capacity mode* = **On-demand**.

### Bảng 1: `OmniConversations` (+ GSI)
* **Partition key:** `conversationId` (String) – ví dụ `CONV#telegram#678901234`. Không có Sort key.
* Sau khi bảng `Active` → tab **Indexes** → **Create index**:
  * **Index name:** `gsi-all-by-time`
  * **Partition key:** `gsi1pk` (String) — *mọi hội thoại đều có `gsi1pk = "CONV"`*
  * **Sort key:** `lastMessageAt` (String)
  * **Attribute projections:** `All`
* **Vì sao có GSI?** API `GET /conversations` cần "danh sách hội thoại mới nhất trước, có phân trang". `Scan` đọc toàn bộ bảng và bị giới hạn 1 MB/lần; GSI cho phép `Query` có thứ tự và `Limit`. *Đây là thiết kế cho quy mô demo/SME; ở quy mô rất lớn, một partition `"CONV"` duy nhất sẽ thành điểm nóng và cần chia nhỏ (ví dụ theo `channel` hoặc theo ngày).*

### Bảng 2: `OmniMessages`
* **Partition key:** `conversationId` (String) · **Sort key:** `messageId` (String).
* `messageId` có dạng `MSG#<epoch-ms 13 số>#<channelMessageId>` nên DynamoDB tự sắp xếp theo thời gian. **`messageId` là xác định** (cùng một tin luôn ra cùng `messageId`) để retry không tạo bản ghi trùng.

### Bảng 3: `OmniIdempotency` (khóa tạm – có `TTL`)
* **Partition key:** `messageKey` (String).
* Bảng này dùng cho **2 việc**: (a) khóa chống trùng `telegram#<chat.id>#<message_id>`, `shopee#<customerId>#<externalMessageId>`…; (b) **vé WebSocket một lần** `WSTICKET#<uuid>` (do `omni-api-handler` tạo, `omni-ws-handler` của Member 4 tiêu thụ).
* **Bật TTL:** tab **Additional settings** → **Time to Live (TTL)** → **Turn on** → attribute name **`ttl`** (chữ thường).
* 📸 Chụp mục TTL ở trạng thái `Active (attribute: ttl)` gửi **Member 2 & 5** (minh chứng Cost Optimization).
* *Lưu ý:* TTL xóa **trễ** (có thể đến ~48 giờ sau hạn) — vì vậy code luôn tự kiểm tra `expiresAt`/`lockedAt` chứ không dựa vào TTL.

### Bảng 4: `OmniWSConnections`
* **Partition key:** `connectionId` (String). **Bật TTL** thuộc tính `ttl`.
* Mỗi kết nối được ghi `ttl = bây giờ + 3 giờ` (kết nối WebSocket của API Gateway tối đa 2 giờ).

> [!TIP]
> **Nên bật (khuyến nghị cho Reliability):** *Point-in-time recovery (PITR)* cho `OmniMessages` và `OmniConversations` (tab **Backups**). Chi phí rất nhỏ ở quy mô demo; ghi vào báo cáo như một biện pháp phục hồi dữ liệu.

---

## 2. Nhiệm Vụ 2: `Amazon SQS` & `Dead-Letter Queue` (Ngày 2)

Tạo **DLQ trước**, rồi queue chính.

### Bước 1: `omni-inbound-dlq`
* **Type:** `Standard` · **Visibility timeout:** `30 seconds` · **Message retention period:** `14 days`.
* Copy **ARN** của DLQ.

### Bước 2: `omni-inbound-queue`
* **Type:** `Standard` · **Visibility timeout: `30 seconds`** · **Message retention period:** `4 days`.
* **Dead-letter queue:** `Enabled` → chọn `omni-inbound-dlq` → **Maximum receives = `5`**.
* 📸 Chụp cấu hình *Dead-letter queue (Maximum receives: 5)* và *Visibility timeout*.

> [!IMPORTANT]
> **Vì sao 30 giây và 5 lần?**
> * Visibility timeout **phải ≥ 6 × timeout của hàm Lambda** (AWS khuyến nghị). Normalizer timeout **5 s** → `6 × 5 = 30 s`.
> * Với Lambda làm consumer, **bị throttle cũng tính là một lượt nhận**; AWS khuyến nghị `maxReceiveCount ≥ 5` để tin tốt không bị đẩy nhầm sang DLQ chỉ vì hàm bị giới hạn đồng thời.
> * Hệ quả khi test: một tin lỗi cần **5 lượt × ~30 s ≈ 2–3 phút** mới sang DLQ (Member 5 sẽ ghi rõ thời gian chờ này).

### Xử lý tin trong DLQ (để chứng minh "không mất tin")
Khi tin nằm trong `omni-inbound-dlq`: vào queue → **Start DLQ redrive** để đẩy lại về `omni-inbound-queue` sau khi đã sửa nguyên nhân. 📸 Chụp màn hình nút/tiến trình redrive đưa vào báo cáo.

---

## 3. Nhiệm Vụ 3: Triển Khai 3 Hàm `AWS Lambda` Cốt Lõi (Ngày 3–5)

**Lambda → Create function → Author from scratch:** *Runtime* `Node.js 22.x`, *Architecture* `arm64`, *Permissions* → **Use an existing role** (role ở bảng mục 0). Sau khi tạo: **Configuration → General configuration** đặt Memory/Timeout theo bảng; dán code vào `index.mjs` → **Deploy**.

### Hàm 1: `omni-webhook-ingest` – nhận webhook, xác thực nguồn gọi, đẩy vào SQS

**Biến môi trường:**

| Key | Giá trị |
| :--- | :--- |
| `INBOUND_QUEUE_URL` | URL của `omni-inbound-queue` |
| `WEBHOOK_SECRET_SSM_PATH` | `/omniinbox/prod/webhook_secret` |
| `ALLOW_SIMULATOR` | `true` khi demo/test với Simulator; **`false` khi không cần** (kênh mô phỏng bị từ chối) |
| `ALLOWED_ORIGIN` | domain CloudFront; local dev chỉ cho origin cụ thể đang dùng |

**Hàm này làm gì (4 lớp phòng thủ cho một endpoint công khai):**
1. **Whitelist kênh** `telegram | shopee | zalo | webchat` – khác → `404`.
2. **Xác thực nguồn gọi:** `telegram` phải có header `X-Telegram-Bot-Api-Secret-Token` khớp `webhook_secret` trong SSM (so sánh `timingSafeEqual`) – sai → `403`. Kênh mô phỏng chỉ nhận khi `ALLOW_SIMULATOR=true`.
3. **Giới hạn đầu vào:** body > 64 KB → `413`; JSON hỏng → `400`.
4. **Gán `receivedAt` một lần** rồi đẩy SQS và trả `200` ngay (xử lý nặng để normalizer lo).

```js
import { verifyOrigin } from "./origin-guard.mjs";
// Lambda: omni-webhook-ingest (Node.js 22.x - arm64 - 256MB - timeout 5s)
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";
import { SSMClient, GetParameterCommand } from "@aws-sdk/client-ssm";
import { timingSafeEqual } from "node:crypto";

const sqs = new SQSClient({});
const ssm = new SSMClient({});

const QUEUE_URL = process.env.INBOUND_QUEUE_URL;
const SECRET_PATH = process.env.WEBHOOK_SECRET_SSM_PATH || "/omniinbox/prod/webhook_secret";
const ALLOW_SIMULATOR = process.env.ALLOW_SIMULATOR === "true";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";

const ALLOWED_CHANNELS = ["telegram", "shopee", "zalo", "webchat"];
const MAX_BODY_BYTES = 64 * 1024;

const corsHeaders = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "POST,OPTIONS"
};

const reply = (statusCode, body) => ({
  statusCode,
  headers: corsHeaders,
  body: JSON.stringify(body)
});

// Cache secret trong biến toàn cục (giảm số lần gọi SSM)
let cachedSecret = null;
async function getWebhookSecret() {
  if (cachedSecret) return cachedSecret;
  const res = await ssm.send(
    new GetParameterCommand({ Name: SECRET_PATH, WithDecryption: true })
  );
  cachedSecret = res.Parameter?.Value || "";
  return cachedSecret;
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export const handler = async (event) => {
  const originStatus = await verifyOrigin(event);
  if (originStatus) return {
    statusCode: originStatus,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify({ error: originStatus === 403 ? "Forbidden" : "Service unavailable" })
  };

  if ((event.httpMethod || "").toUpperCase() === "OPTIONS") {
    return reply(200, {});
  }

  // 1. Whitelist kênh
  const channel = (event.pathParameters?.channel || "").toLowerCase();
  if (!ALLOWED_CHANNELS.includes(channel)) {
    return reply(404, { ok: false, error: "Unknown channel" });
  }

  // 2. Xác thực nguồn gọi
  if (channel === "telegram") {
    const headers = Object.fromEntries(
      Object.entries(event.headers || {}).map(([k, v]) => [k.toLowerCase(), v])
    );
    const provided = headers["x-telegram-bot-api-secret-token"] || "";
    let secret;
    try {
      secret = await getWebhookSecret();
    } catch (err) {
      console.error("Cannot read webhook secret from SSM:", err);
      return reply(500, { ok: false, error: "Server misconfiguration" });
    }
    if (!secret || !safeEqual(provided, secret)) {
      console.warn("Rejected Telegram webhook: invalid secret token");
      return reply(403, { ok: false, error: "Forbidden" });
    }
  } else if (!ALLOW_SIMULATOR) {
    return reply(403, { ok: false, error: "Simulator channels are disabled" });
  }

  // 3. Kiểm tra body (kích thước + JSON hợp lệ)
  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64").toString("utf8")
    : event.body || "";
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return reply(413, { ok: false, error: "Payload too large" });
  }
  let payload;
  try {
    payload = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return reply(400, { ok: false, error: "Invalid JSON" });
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return reply(400, { ok: false, error: "Body must be a JSON object" });
  }

  // 4. Đẩy vào SQS và trả 200 ngay (xử lý nặng để normalizer lo)
  const envelope = {
    channel,
    receivedAt: new Date().toISOString(), // gán 1 lần, giữ nguyên khi SQS retry
    payload
  };

  try {
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: QUEUE_URL,
        MessageBody: JSON.stringify(envelope)
      })
    );
    return reply(200, { ok: true, status: "QUEUED", channel });
  } catch (err) {
    console.error("Webhook Ingest Error:", err);
    return reply(500, { ok: false, error: "Failed to enqueue message" });
  }
};
```

> **Thành thật về mức bảo vệ:** kênh mô phỏng (Shopee/Zalo/WebChat) là công cụ demo nên **không có bí mật thật** (code chạy trong trình duyệt). Lớp bảo vệ ở đây là: bật/tắt bằng `ALLOW_SIMULATOR`, giới hạn kích thước, và **throttling của API Gateway** (Nhiệm vụ 4). Chỉ **Telegram** có xác thực nguồn bằng secret.

---

### Hàm 2: `omni-message-normalizer` – SQS → chống trùng → lưu DynamoDB → đẩy WebSocket

**Trigger:** *Add trigger* → **SQS** → `omni-inbound-queue` → **Batch size `5`** → bật **Report batch item failures** → **Maximum concurrency `5`** (bảo vệ DynamoDB và chi phí).

**Biến môi trường:**

| Key | Giá trị |
| :--- | :--- |
| `CONVERSATIONS_TABLE` / `MESSAGES_TABLE` / `IDEMPOTENCY_TABLE` / `WS_CONNECTIONS_TABLE` | `OmniConversations` / `OmniMessages` / `OmniIdempotency` / `OmniWSConnections` |
| `WS_ENDPOINT` | **Connection URL** (`https://<ws-api-id>.execute-api.ap-southeast-1.amazonaws.com/prod`) do Member 4 cung cấp – dùng `https://`, **không** dùng `wss://`. Chưa có thì để trống (hàm vẫn lưu DB) |
| `ENABLE_FAULT_INJECTION` | **`false`** (mặc định). Chỉ bật `true` **tạm thời** khi Member 5 chạy kịch bản test DLQ, xong phải tắt lại |

**Thuật toán xử lý mỗi tin (đọc kỹ để giải thích được):**
1. Chuẩn hóa payload; nếu `ENABLE_FAULT_INJECTION="true"` **và** `forceError===true` → ném lỗi (để test DLQ). Nếu cờ tắt, `forceError` bị bỏ qua → **người ngoài không thể bơm lỗi vào DLQ**.
2. **Claim** khóa idempotency bằng một `PutItem` có điều kiện: tạo mới `PROCESSING`, hoặc **chiếm lại** nếu khóa `PROCESSING` đã quá 40 s (worker trước đã chết). Nếu khóa đã `DONE` → ghi log `[IDEMPOTENCY] Duplicate message skipped: <key>` và bỏ qua; nếu đang `PROCESSING` mới → ném lỗi để SQS **retry** (không bỏ tin).
3. Đọc hội thoại hiện có để quyết định trạng thái: **chưa có hoặc `RESOLVED` → `OPEN`**, còn lại giữ nguyên.
4. `TransactWriteItems`: lưu tin (điều kiện `attribute_not_exists(messageId)`) **và** cập nhật hội thoại **trong một giao dịch** → retry không làm `unreadCount` tăng hai lần.
5. Đánh dấu khóa `DONE`.
6. Broadcast `NEW_MESSAGE` qua WebSocket ở chế độ **best-effort** (lỗi broadcast không làm hỏng việc lưu tin).
7. Mọi lỗi ghi log với tiền tố cố định `[NORMALIZER_FAILURE]` (Member 5 dùng nó cho `Metric Filter` + Alarm, vì hàm này có `try/catch` nên metric `Errors` của Lambda **không** phản ánh lỗi xử lý tin).

```javascript
// Lambda: omni-message-normalizer (Node.js 22.x - arm64 - 256MB - timeout 5s)
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  ScanCommand,
  DeleteCommand,
  TransactWriteCommand
} from "@aws-sdk/lib-dynamodb";
import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand
} from "@aws-sdk/client-apigatewaymanagementapi";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true }
});

const CONV_TABLE = process.env.CONVERSATIONS_TABLE || "OmniConversations";
const MSG_TABLE = process.env.MESSAGES_TABLE || "OmniMessages";
const IDEM_TABLE = process.env.IDEMPOTENCY_TABLE || "OmniIdempotency";
const CONN_TABLE = process.env.WS_CONNECTIONS_TABLE || "OmniWSConnections";
const WS_ENDPOINT = process.env.WS_ENDPOINT || ""; // https://<ws-api-id>.execute-api.ap-southeast-1.amazonaws.com/prod

const STALE_LOCK_MS = 40_000; // > visibility timeout (30s) của hàng đợi
const MAX_CONTENT = 4000;

// ---------------------------------------------------------------------------
// 1. Chuẩn hóa payload mọi kênh về 1 định dạng
// ---------------------------------------------------------------------------
function normalizeInboundPayload(channel, payload, receivedAt) {
  // Fault injection: CHỈ hoạt động khi bật biến môi trường (dùng cho kịch bản test DLQ)
  if (process.env.ENABLE_FAULT_INJECTION === "true" && payload?.forceError === true) {
    throw new Error("SIMULATED_DLQ_ERROR: Malformed or corrupted channel payload!");
  }

  const receivedMs = Date.parse(receivedAt) || Date.now();

  if (channel === "telegram") {
    const msg = payload?.message;
    if (!msg || typeof msg.text !== "string" || !msg.text.trim()) return { ignored: true };
    if (msg.chat?.id === undefined || msg.message_id === undefined) return { ignored: true };

    const chatId = String(msg.chat.id);
    const msgId = String(msg.message_id);
    const senderName =
      `${msg.from?.first_name || ""} ${msg.from?.last_name || ""}`.trim() ||
      msg.from?.username ||
      `Telegram #${chatId}`;
    const createdAtMs = msg.date ? msg.date * 1000 : receivedMs;

    return {
      ignored: false,
      // message_id chỉ duy nhất TRONG TỪNG CHAT => bắt buộc kèm chat.id
      idempotencyKey: `telegram#${chatId}#${msgId}`,
      conversationId: `CONV#telegram#${chatId}`,
      createdAtMs,
      channel: "telegram",
      channelMessageId: msgId,
      senderId: chatId,
      senderName,
      content: msg.text.slice(0, MAX_CONTENT)
    };
  }

  // Kênh mô phỏng (shopee / zalo / webchat)
  const customerId = String(payload?.customerId || "guest_001");
  const extMsgId = String(payload?.externalMessageId || receivedMs);
  const customerName = payload?.customerName || `Khách ${channel.toUpperCase()}`;
  const content = String(payload?.text ?? payload?.content ?? "");
  if (!content.trim()) return { ignored: true };

  const sentAt = Number(payload?.sentAtMs);

  return {
    ignored: false,
    idempotencyKey: `${channel}#${customerId}#${extMsgId}`,
    conversationId: `CONV#${channel}#${customerId}`,
    createdAtMs: receivedMs, // receivedAt do ingest gán 1 lần => retry cho cùng messageId
    channel,
    channelMessageId: extMsgId,
    senderId: customerId,
    senderName: customerName,
    content: content.slice(0, MAX_CONTENT),
    clientSentAtMs: Number.isFinite(sentAt) ? sentAt : undefined
  };
}

// ---------------------------------------------------------------------------
// 2. Claim idempotency: PROCESSING -> DONE (không bao giờ mất tin khi retry)
// ---------------------------------------------------------------------------
async function claim(key, nowMs) {
  try {
    await ddb.send(
      new PutCommand({
        TableName: IDEM_TABLE,
        Item: {
          messageKey: key,
          state: "PROCESSING",
          lockedAt: nowMs,
          ttl: Math.floor(nowMs / 1000) + 86400
        },
        ConditionExpression:
          "attribute_not_exists(messageKey) OR (#s = :processing AND lockedAt < :staleBefore)",
        ExpressionAttributeNames: { "#s": "state" },
        ExpressionAttributeValues: {
          ":processing": "PROCESSING",
          ":staleBefore": nowMs - STALE_LOCK_MS
        }
      })
    );
    return "CLAIMED";
  } catch (err) {
    if (err.name !== "ConditionalCheckFailedException") throw err;
    const { Item } = await ddb.send(
      new GetCommand({ TableName: IDEM_TABLE, Key: { messageKey: key }, ConsistentRead: true })
    );
    if (Item?.state === "DONE") return "DUPLICATE";
    // Đang được worker khác xử lý (chưa quá hạn khóa): ném lỗi để SQS retry, KHÔNG bỏ tin
    throw new Error(`Message ${key} is being processed by another worker; retry later`);
  }
}

// ---------------------------------------------------------------------------
// 3. Broadcast real-time (best-effort: lỗi ở đây KHÔNG làm hỏng record)
// ---------------------------------------------------------------------------
let wsClient;
async function broadcastToAgents(payload) {
  if (!WS_ENDPOINT) return;
  wsClient ??= new ApiGatewayManagementApiClient({ endpoint: WS_ENDPOINT });
  const data = Buffer.from(JSON.stringify(payload));

  const connections = [];
  let lastKey;
  do {
    const res = await ddb.send(
      new ScanCommand({ TableName: CONN_TABLE, ExclusiveStartKey: lastKey })
    );
    connections.push(...(res.Items || []));
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);

  await Promise.allSettled(
    connections.map(async ({ connectionId }) => {
      try {
        await wsClient.send(new PostToConnectionCommand({ ConnectionId: connectionId, Data: data }));
      } catch (err) {
        if (err.name === "GoneException" || err.$metadata?.httpStatusCode === 410) {
          await ddb.send(new DeleteCommand({ TableName: CONN_TABLE, Key: { connectionId } }));
        } else {
          console.warn(`Broadcast to ${connectionId} failed:`, err.message);
        }
      }
    })
  );
}

// ---------------------------------------------------------------------------
// 4. Xử lý 1 record SQS
// ---------------------------------------------------------------------------
async function processRecord(record) {
  const envelope = JSON.parse(record.body);
  const norm = normalizeInboundPayload(envelope.channel, envelope.payload, envelope.receivedAt);
  if (norm.ignored) return;

  const nowMs = Date.now();

  // Bước 3: claim
  const claimResult = await claim(norm.idempotencyKey, nowMs);
  if (claimResult === "DUPLICATE") {
    console.log(`[IDEMPOTENCY] Duplicate message skipped: ${norm.idempotencyKey}`);
    return;
  }

  // Bước 4: pre-read hội thoại để quyết định trạng thái (RESOLVED + khách nhắn lại => OPEN)
  const { Item: existing } = await ddb.send(
    new GetCommand({
      TableName: CONV_TABLE,
      Key: { conversationId: norm.conversationId },
      ConsistentRead: true
    })
  );
  const newStatus = !existing || existing.status === "RESOLVED" ? "OPEN" : existing.status;

  const createdAt = new Date(norm.createdAtMs).toISOString();
  const messageItem = {
    conversationId: norm.conversationId,
    // messageId xác định => retry không tạo bản ghi trùng
    messageId: `MSG#${String(norm.createdAtMs).padStart(13, "0")}#${norm.channelMessageId}`,
    channel: norm.channel,
    channelMessageId: norm.channelMessageId,
    direction: "INBOUND",
    senderId: norm.senderId,
    senderName: norm.senderName,
    content: norm.content,
    status: "RECEIVED",
    createdAt,
    clientSentAtMs: norm.clientSentAtMs
  };

  // Bước 5: Put message + Update conversation trong 1 transaction (không đếm unreadCount 2 lần)
  try {
    await ddb.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: MSG_TABLE,
              Item: messageItem,
              ConditionExpression: "attribute_not_exists(messageId)"
            }
          },
          {
            Update: {
              TableName: CONV_TABLE,
              Key: { conversationId: norm.conversationId },
              UpdateExpression:
                "SET gsi1pk = :pk, channel = :c, customerId = :cid, customerName = :cname, " +
                "lastMessage = :lm, lastMessageAt = :lma, #st = :st, " +
                "assignedAgent = if_not_exists(assignedAgent, :unassigned) ADD unreadCount :one",
              ExpressionAttributeNames: { "#st": "status" },
              ExpressionAttributeValues: {
                ":pk": "CONV",
                ":c": norm.channel,
                ":cid": norm.senderId,
                ":cname": norm.senderName,
                ":lm": norm.content,
                ":lma": createdAt,
                ":st": newStatus,
                ":unassigned": "unassigned",
                ":one": 1
              }
            }
          }
        ]
      })
    );
  } catch (err) {
    const alreadyStored =
      err.name === "TransactionCanceledException" &&
      (err.CancellationReasons || []).some((r) => r.Code === "ConditionalCheckFailed");
    if (!alreadyStored) throw err;
    console.log(`[IDEMPOTENCY] Message already stored by a previous attempt: ${messageItem.messageId}`);
  }

  // Bước 6: đánh dấu DONE
  await ddb.send(
    new UpdateCommand({
      TableName: IDEM_TABLE,
      Key: { messageKey: norm.idempotencyKey },
      UpdateExpression: "SET #s = :done, doneAt = :now",
      ExpressionAttributeNames: { "#s": "state" },
      ExpressionAttributeValues: { ":done": "DONE", ":now": new Date().toISOString() }
    })
  );

  // Bước 7: đọc lại hội thoại và broadcast (best-effort)
  try {
    const { Item: conv } = await ddb.send(
      new GetCommand({
        TableName: CONV_TABLE,
        Key: { conversationId: norm.conversationId },
        ConsistentRead: true
      })
    );
    if (conv) {
      const { gsi1pk, ...conversation } = conv;
      await broadcastToAgents({ event: "NEW_MESSAGE", conversation, message: messageItem });
    }
  } catch (err) {
    console.warn("Broadcast NEW_MESSAGE failed (ignored):", err.message);
  }
}

export const handler = async (event) => {
  const batchItemFailures = [];

  for (const record of event.Records) {
    try {
      await processRecord(record);
    } catch (err) {
      // Tiền tố cố định để CloudWatch Metric Filter bắt được (Member 5)
      console.error(`[NORMALIZER_FAILURE] record=${record.messageId} reason=${err.message}`);
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures };
};
```

---

### Hàm 3: `omni-api-handler` – hội thoại, tin nhắn, phân công và vé WebSocket

**Biến môi trường:** 4 biến tên bảng như trên, `WS_ENDPOINT` (Connection URL), `ALLOWED_ORIGIN`.

**Các route hàm này phục vụ (dựa vào `event.resource` của API Gateway):**

| Route | Hành vi chính |
| :--- | :--- |
| `GET /conversations?channel=&status=&limit=&nextToken=` | `Query` GSI, mới nhất trước, `Limit` ≤ 100, lọc `channel`/`status`, trả `nextToken` để phân trang |
| `GET /conversations/{conversationId}/messages` | `Query` 50 tin mới nhất (đảo lại cũ → mới), có `nextToken` |
| `PATCH /conversations/{conversationId}` | Validate `status` ∈ {OPEN, IN_PROGRESS, RESOLVED}, `assignedAgent` ≤ 50 ký tự; **`expectedAssignedAgent` sai → `409`** kèm hội thoại hiện tại; thành công → broadcast `CONVERSATION_UPDATED` |
| `POST /ws-ticket` | Tạo vé một lần sống **60 giây** `WSTICKET#<uuid>` (ghi `agent` lấy từ JWT) |

> **Chống hai nhân viên cùng nhận một khách:** frontend gửi `expectedAssignedAgent` (giá trị người dùng đang thấy). Nếu trong lúc đó người khác đã nhận → `409` → UI cập nhật lại thay vì ghi đè. Đây là câu trả lời kỹ thuật cho nỗi đau "khó phân công" trong `problem-and-solution.md`.

```js
import { verifyOrigin } from "./origin-guard.mjs";
// Lambda: omni-api-handler (Node.js 22.x - arm64 - 256MB - timeout 10s)
import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  ScanCommand,
  DeleteCommand
} from "@aws-sdk/lib-dynamodb";
import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand
} from "@aws-sdk/client-apigatewaymanagementapi";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true }
});

const CONV_TABLE = process.env.CONVERSATIONS_TABLE || "OmniConversations";
const MSG_TABLE = process.env.MESSAGES_TABLE || "OmniMessages";
const IDEM_TABLE = process.env.IDEMPOTENCY_TABLE || "OmniIdempotency";
const CONN_TABLE = process.env.WS_CONNECTIONS_TABLE || "OmniWSConnections";
const WS_ENDPOINT = process.env.WS_ENDPOINT || "";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";
const CONV_INDEX = "gsi-all-by-time";

const STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"];

const corsHeaders = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS"
};

const json = (statusCode, body) => ({
  statusCode,
  headers: corsHeaders,
  body: JSON.stringify(body)
});

class HttpError extends Error {
  constructor(statusCode, message, extra = {}) {
    super(message);
    this.statusCode = statusCode;
    this.extra = extra;
  }
}

const encodeToken = (key) =>
  key ? Buffer.from(JSON.stringify(key)).toString("base64url") : null;

function decodeToken(token) {
  if (!token) return undefined;
  try {
    return JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
  } catch {
    throw new HttpError(400, "Invalid nextToken");
  }
}

const parseLimit = (v) => Math.min(Math.max(parseInt(v, 10) || 50, 1), 100);

function parseBody(event) {
  try {
    const body = event.body ? JSON.parse(event.body) : {};
    if (typeof body !== "object" || body === null || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
}

// Ẩn thuộc tính nội bộ gsi1pk khỏi client
const publicConversation = (item) => {
  if (!item) return item;
  const { gsi1pk, ...rest } = item;
  return rest;
};

const getAgent = (event) => {
  const claims = event.requestContext?.authorizer?.claims || {};
  return claims["cognito:username"] || claims.email || "unknown";
};

// ---------------------------------------------------------------------------
// Broadcast real-time (best-effort)
// ---------------------------------------------------------------------------
let wsClient;
async function broadcastToAgents(payload) {
  if (!WS_ENDPOINT) return;
  wsClient ??= new ApiGatewayManagementApiClient({ endpoint: WS_ENDPOINT });
  const data = Buffer.from(JSON.stringify(payload));

  const connections = [];
  let lastKey;
  do {
    const res = await ddb.send(
      new ScanCommand({ TableName: CONN_TABLE, ExclusiveStartKey: lastKey })
    );
    connections.push(...(res.Items || []));
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);

  await Promise.allSettled(
    connections.map(async ({ connectionId }) => {
      try {
        await wsClient.send(new PostToConnectionCommand({ ConnectionId: connectionId, Data: data }));
      } catch (err) {
        if (err.name === "GoneException" || err.$metadata?.httpStatusCode === 410) {
          await ddb.send(new DeleteCommand({ TableName: CONN_TABLE, Key: { connectionId } }));
        }
      }
    })
  );
}

// ---------------------------------------------------------------------------
// GET /conversations?channel=&status=&limit=&nextToken=   (Query GSI, KHÔNG Scan)
// ---------------------------------------------------------------------------
async function listConversations(event) {
  const q = event.queryStringParameters || {};
  const names = {};
  const values = { ":pk": "CONV" };
  const filters = [];

  if (q.channel) {
    filters.push("#ch = :ch");
    names["#ch"] = "channel";
    values[":ch"] = q.channel.toLowerCase();
  }
  if (q.status) {
    if (!STATUSES.includes(q.status)) throw new HttpError(400, "Invalid status filter");
    filters.push("#st = :st");
    names["#st"] = "status";
    values[":st"] = q.status;
  }

  const res = await ddb.send(
    new QueryCommand({
      TableName: CONV_TABLE,
      IndexName: CONV_INDEX,
      KeyConditionExpression: "gsi1pk = :pk",
      FilterExpression: filters.length ? filters.join(" AND ") : undefined,
      ExpressionAttributeNames: Object.keys(names).length ? names : undefined,
      ExpressionAttributeValues: values,
      ScanIndexForward: false, // mới nhất trước
      Limit: parseLimit(q.limit),
      ExclusiveStartKey: decodeToken(q.nextToken)
    })
  );

  return json(200, {
    conversations: (res.Items || []).map(publicConversation),
    nextToken: encodeToken(res.LastEvaluatedKey)
  });
}

// ---------------------------------------------------------------------------
// GET /conversations/{conversationId}/messages?limit=&nextToken=
// ---------------------------------------------------------------------------
async function listMessages(event) {
  const q = event.queryStringParameters || {};
  const convId = decodeURIComponent(event.pathParameters?.conversationId || "");
  if (!convId) throw new HttpError(400, "Missing conversationId");

  const res = await ddb.send(
    new QueryCommand({
      TableName: MSG_TABLE,
      KeyConditionExpression: "conversationId = :cid",
      ExpressionAttributeValues: { ":cid": convId },
      ScanIndexForward: false, // lấy tin mới nhất trước
      Limit: parseLimit(q.limit),
      ExclusiveStartKey: decodeToken(q.nextToken)
    })
  );

  return json(200, {
    conversationId: convId,
    messages: (res.Items || []).reverse(), // trả theo thứ tự cũ -> mới
    nextToken: encodeToken(res.LastEvaluatedKey)
  });
}

// ---------------------------------------------------------------------------
// PATCH /conversations/{conversationId}
// ---------------------------------------------------------------------------
async function patchConversation(event) {
  const convId = decodeURIComponent(event.pathParameters?.conversationId || "");
  if (!convId) throw new HttpError(400, "Missing conversationId");
  const body = parseBody(event);

  const updates = [];
  const names = {};
  const values = {};

  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) throw new HttpError(400, "Invalid status");
    updates.push("#st = :st");
    names["#st"] = "status";
    values[":st"] = body.status;
  }
  if (body.assignedAgent !== undefined) {
    const agent = typeof body.assignedAgent === "string" ? body.assignedAgent.trim() : "";
    if (!agent || agent.length > 50) throw new HttpError(400, "Invalid assignedAgent");
    updates.push("assignedAgent = :ag");
    values[":ag"] = agent;
  }
  if (body.unreadCount !== undefined) {
    const n = Number(body.unreadCount);
    if (!Number.isInteger(n) || n < 0) throw new HttpError(400, "Invalid unreadCount");
    updates.push("unreadCount = :uc");
    values[":uc"] = n;
  }
  if (!updates.length) throw new HttpError(400, "Nothing to update");

  let condition = "attribute_exists(conversationId)";
  if (body.expectedAssignedAgent !== undefined) {
    condition += " AND assignedAgent = :expected";
    values[":expected"] = String(body.expectedAssignedAgent);
  }

  let updated;
  try {
    const res = await ddb.send(
      new UpdateCommand({
        TableName: CONV_TABLE,
        Key: { conversationId: convId },
        UpdateExpression: `SET ${updates.join(", ")}`,
        ConditionExpression: condition,
        ExpressionAttributeNames: Object.keys(names).length ? names : undefined,
        ExpressionAttributeValues: values,
        ReturnValues: "ALL_NEW"
      })
    );
    updated = res.Attributes;
  } catch (err) {
    if (err.name !== "ConditionalCheckFailedException") throw err;
    const { Item } = await ddb.send(
      new GetCommand({ TableName: CONV_TABLE, Key: { conversationId: convId }, ConsistentRead: true })
    );
    if (!Item) throw new HttpError(404, "Conversation not found");
    // Người khác đã nhận/đổi phân công trước => trả 409 kèm trạng thái hiện tại
    throw new HttpError(409, "Conversation was changed by someone else", {
      conversation: publicConversation(Item)
    });
  }

  const conversation = publicConversation(updated);
  try {
    await broadcastToAgents({ event: "CONVERSATION_UPDATED", conversation });
  } catch (err) {
    console.warn("Broadcast CONVERSATION_UPDATED failed (ignored):", err.message);
  }
  return json(200, { conversation });
}

// ---------------------------------------------------------------------------
// POST /ws-ticket  -> vé một lần (60 giây) để mở WebSocket
// ---------------------------------------------------------------------------
async function createWsTicket(event) {
  const ticket = randomUUID();
  const now = Date.now();
  const expiresAt = now + 60_000;

  await ddb.send(
    new PutCommand({
      TableName: IDEM_TABLE,
      Item: {
        messageKey: `WSTICKET#${ticket}`,
        agent: getAgent(event),
        expiresAt,
        ttl: Math.floor(now / 1000) + 300 // TTL xóa trễ => ws-handler vẫn kiểm expiresAt
      }
    })
  );

  return json(200, { ticket, expiresAt });
}

export const handler = async (event) => {
  const originStatus = await verifyOrigin(event);
  if (originStatus) return {
    statusCode: originStatus,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify({ error: originStatus === 403 ? "Forbidden" : "Service unavailable" })
  };

  const method = (event.httpMethod || "").toUpperCase();
  const resource = event.resource || "";

  if (method === "OPTIONS") return json(200, {});

  try {
    if (method === "GET" && resource === "/conversations") return await listConversations(event);
    if (method === "GET" && resource === "/conversations/{conversationId}/messages")
      return await listMessages(event);
    if (method === "PATCH" && resource === "/conversations/{conversationId}")
      return await patchConversation(event);
    if (method === "POST" && resource === "/ws-ticket") return await createWsTicket(event);

    return json(404, { error: "Route not found" });
  } catch (err) {
    if (err instanceof HttpError) {
      return json(err.statusCode, { error: err.message, ...err.extra });
    }
    if (err.name === "ValidationException") {
      return json(400, { error: "Invalid request" });
    }
    console.error("API Handler Error:", err);
    return json(500, { error: "Internal server error" });
  }
};
```

---

## 4. Nhiệm Vụ 4: `Amazon API Gateway (REST API)` + Cognito Authorizer BẮT BUỘC (Ngày 4–6)

1. **API Gateway → REST API → Build** · tên **`OmniInbox-REST-API`** · *Endpoint type* `Regional`.
2. **Tạo 6 route lõi và route AI chỉ khi bật** (tất cả dùng **Lambda proxy integration**):

| Route | Lambda | Xác thực |
| :--- | :--- | :--- |
| `POST /webhook/{channel}` | `omni-webhook-ingest` | **Public** (xác thực trong code) |
| `GET /conversations` | `omni-api-handler` | **Cognito** |
| `GET /conversations/{conversationId}/messages` | `omni-api-handler` | **Cognito** |
| `PATCH /conversations/{conversationId}` | `omni-api-handler` | **Cognito** |
| `POST /ws-ticket` | `omni-api-handler` | **Cognito** |
| `POST /messages/reply` | `omni-outbound-sender` *(Member 4)* | **Cognito** |
| `POST /ai/suggest` | `omni-ai-suggester` *(Member 4 – **pha 2, tùy chọn**)* | **Cognito** |

   * Hai route cuối có thể tạo sau khi Member 4 deploy hàm tương ứng (route AI chỉ tạo khi quyết định **go** ở Ngày 9).
3. **Cognito Authorizer – BẮT BUỘC, không phải tùy chọn:** *Authorizers → Create authorizer* → tên `OmniCognitoAuth`, *Type* `Cognito`, *User pool* `omniinbox-agent-pool` (Member 2), *Token source* `Authorization`. Gắn vào **mọi method ở bảng trên trừ `POST /webhook/{channel}`** (Method request → *Authorization* → `OmniCognitoAuth`).
   * Frontend gửi **ID token** trong header `Authorization` (không tiền tố). Nếu bị `401` dù token hợp lệ, thử thêm tiền tố `Bearer `.
   * ⚠️ Nếu bỏ bước này, `/messages/reply`, `/conversations`… sẽ **công khai** và sơ đồ Architecture (có Cognito) sẽ **không khớp** với Production → mất điểm.
4. **CORS:** với mỗi resource → *Enable CORS* (Console tạo method `OPTIONS` dạng mock, **không** qua authorizer). Thêm: *Gateway responses* → chọn **Default 4XX** và **Default 5XX** → thêm header `Access-Control-Allow-Origin` (cùng giá trị `ALLOWED_ORIGIN`) và `Access-Control-Allow-Headers: Content-Type,Authorization`. *Nếu không làm bước này, khi API trả `401/403/429` trình duyệt sẽ báo "lỗi CORS" che mất mã lỗi thật.*
5. **Deploy API** → stage **`prod`**. Sau đó vào **Stages → prod → Default method throttling** (bật) → *Rate* `20` requests/giây, *Burst* `40`. Lý do: webhook là endpoint công khai nên cần chặn "denial of wallet" (tốn tiền do bị spam); AWS Budgets chỉ **cảnh báo**, không chặn.
6. Gửi **Invoke URL** dưới tên `REST_ORIGIN_URL` cho Duy cấu hình API origin của CloudFront và Vi ghi ledger. Sau khi edge sẵn sàng, bàn giao cho Nhật Anh và Telegram `PUBLIC_API_BASE_URL=https://<distribution>.cloudfront.net/prod`; không dùng invoke URL làm endpoint public của demo.
7. *(Khuyến nghị)* Bật **Access logging** và **Execution logging** cho stage `prod` — Member 5 sẽ cấu hình log role và retention 7 ngày; hãy phối hợp.

---

## 5. Nhiệm Vụ 5: Tự Kiểm Thử Phần Của Bạn (Ngày 5–6)

> Dùng placeholder `<PUBLIC_API_BASE_URL>`, `<WEBHOOK_SECRET>`, `<ID_TOKEN>`. **Che mọi bí mật khi chụp ảnh.**

**1) Chưa đăng nhập phải bị chặn (Security):**
```bash
curl -s -o /dev/null -w "%{http_code}\n" "<PUBLIC_API_BASE_URL>/conversations"
# Kỳ vọng: 401
```
**2) Webhook Telegram sai/thiếu secret phải bị từ chối:**
```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST "<PUBLIC_API_BASE_URL>/webhook/telegram" \
  -H "Content-Type: application/json" -d '{"message":{"message_id":1,"chat":{"id":1},"text":"hi"}}'
# Kỳ vọng: 403
```
**3) Tin mô phỏng (cần `ALLOW_SIMULATOR=true`) → vào DynamoDB:**
```bash
curl -s -X POST "<PUBLIC_API_BASE_URL>/webhook/shopee" -H "Content-Type: application/json" \
  -d '{"customerId":"shopee_user_889","customerName":"Trần Thị Bích","externalMessageId":"t1","text":"Shop ơi còn size L không?","sentAtMs":'$(date +%s000)'}'
# Kỳ vọng: {"ok":true,"status":"QUEUED",...} rồi 1 bản ghi ở OmniMessages + OmniConversations
```
**4) Chống trùng:** gửi **hai lần** đúng lệnh trên (cùng `customerId` + `externalMessageId`) → chỉ có **một** bản ghi trong `OmniMessages`; log normalizer có dòng `[IDEMPOTENCY] Duplicate message skipped: shopee#shopee_user_889#t1`.

**5) Lấy `<ID_TOKEN>` để thử API có xác thực:** cách đơn giản nhất là đăng nhập vào frontend của Member 1 rồi lấy token từ tab *Network* của trình duyệt. Hoặc nhờ **Member 2 bật tạm** luồng `ALLOW_USER_PASSWORD_AUTH` trên app client để chạy `aws cognito-idp initiate-auth --auth-flow USER_PASSWORD_AUTH ...` (**tắt lại ngay sau khi thử**; mật khẩu dùng `<DEMO_PASSWORD>`, không ghi vào tài liệu).
```bash
curl -s "<PUBLIC_API_BASE_URL>/conversations?limit=10" -H "Authorization: <ID_TOKEN>"
curl -s -X PATCH "<PUBLIC_API_BASE_URL>/conversations/CONV%23shopee%23shopee_user_889" \
  -H "Authorization: <ID_TOKEN>" -H "Content-Type: application/json" \
  -d '{"assignedAgent":"agent.minh","expectedAssignedAgent":"unassigned"}'
# Gửi lại lần 2 với expectedAssignedAgent "unassigned" -> 409
```
> `conversationId` chứa ký tự `#` nên khi đưa vào URL phải mã hóa thành `%23` (frontend dùng `encodeURIComponent`).

**6) Khôi phục khi khách nhắn lại vào hội thoại đã xong:** `PATCH` đổi `status` thành `RESOLVED`, rồi gửi một tin mới của cùng khách → hội thoại phải trở lại **`OPEN`**.

📸 Chụp các kết quả 1, 2, 4, 6 (có chữ `401`, `403`, log idempotency, trạng thái `OPEN`) cho **Member 5**.

---

## 6. Checklist bàn giao bước 1–2

- [ ] DDB key/GSI/TTL và SQS/DLQ/redrive/mapping có thông số và ảnh; gửi ARN cho Vi thu hẹp IAM.
- [ ] Ingest/normalizer/API handler được đóng gói đủ helper/SDK và deploy đúng runtime/memory; xử lý được luồng nhận/lưu/đọc.
- [ ] REST Regional/authorizer, CORS, throttling và Gateway Responses hoàn tất; mọi REST Lambda có origin guard, URL public qua CloudFront đã test.
- [ ] Nhận WS_ENDPOINT từ Duy, điền vào normalizer/API handler; cập nhật ARN ManageConnections, kiểm tra event tới Portal.
- [ ] Tự kiểm thử Mục 5, lưu bằng chứng; fault injection tắt sau test. Route AI chỉ tạo khi nhóm bật tùy chọn này.
- [ ] Ledger và phần workshop VI/EN được viết ngay khi làm; người nhận xác nhận thông tin bàn giao.

## Bàn giao qua bước 3–5

- [ ] Các test E02/E04/E05, F03, R01/R02, S01/S02 có kết quả thật; origin guard có trong package, IAM đúng parameter ARN.
- [ ] Thông số Lambda/queue/DB và usage được ghi trước khi tối ưu; không mặc định số đo trong guide là thực tế.
- [ ] Clean-up liệt kê event mapping, queue/DLQ, bảng/GSI/backups và API/Lambda cụ thể; không purge trước khi lưu dữ liệu cần giữ.
- [ ] Sau baseline + runbook, bàn giao CDK module và cấu hình môi trường riêng, không hard-code ID manual.
