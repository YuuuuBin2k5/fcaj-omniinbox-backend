# GuideMember1 (v3) – Hướng Dẫn Chi Tiết Cho Thành Viên 1 (Frontend UI, Simulator & Mock Backend – Code Local, kết nối AWS bằng URL do đội AWS bàn giao)

## Kế hoạch v3 theo 5 bước của team

Cập nhật 07/12/2026. Đọc [GuideTeam](GuideTeam.md), [triển khai thủ công](TrienKhaiThuCong.md) và [hợp đồng tích hợp](HopDongTichHop.md) trước các ví dụ bên dưới. Mốc “Ngày” trong hướng dẫn chi tiết chỉ gợi ý thời lượng; điều kiện bàn giao quyết định thứ tự thực hiện. Code mẫu cần được đóng gói, triển khai và kiểm thử, chưa phải bằng chứng đã chạy AWS.

| Bước | Việc của Nhật Anh | Đầu ra |
| --- | --- | --- |
| 1 | Mock local, Portal/Simulator, auth, nối REST qua CF và WS trực tiếp | Build AWS thật, cấu hình đúng môi trường |
| 2 | Ảnh UI/Network đã che token, code version và build config public | Evidence mock và AWS phân biệt rõ |
| 3 | Test UI/happy path, đo API/E2E, video cùng Trung Nam | Raw samples, số lỗi, p50/p95 theo cấu hình |
| 4 | Cách ngừng simulator, lưu build và gỡ cấu hình demo | Phần frontend của runbook |
| 5 | Build CDK test từ outputs riêng | Không ghi đè bucket hoặc dùng endpoint manual |

Mỗi lần tạo/sửa cấu hình, cập nhật [bảng tài nguyên](BangTaiNguyen.md) và [bằng chứng](MinhChung_KiemThu_ChiPhi.md) ngay trong buổi làm. Architecture/proposal giữ bản đã chốt; demo manual và CDK test có dữ liệu, endpoints và secrets riêng.

---

> **Vai trò của bạn:** **Frontend Developer (Agent Portal + Customer Simulator)**
>
> Bạn quyết định **phần nhìn (Visual & UX)** khi nhóm Demo trước hội đồng FCAJ. Bạn **không cần thao tác trên AWS Console**: mọi việc chạy trên máy local (Node.js/React) với **Mock Mode** để code ngay từ Ngày 1. Khi đội AWS bàn giao URL (Cognito Ngày 3, REST/WS Ngày 4), bạn đổi sang chế độ thật **sớm** để có lát cắt dọc đầu tiên vào Ngày 4–5 (không đợi Ngày 7).

> [!IMPORTANT]
> **Thay đổi so với bản v1 (đọc trước khi làm):**
> 1. **Bỏ `normalizer.js` khỏi phần việc của bạn.** Chuẩn hóa payload là việc của backend (Member 3). Bạn giao **fixtures + `mockBackend.js`** mô phỏng đúng 7 endpoint và 3 sự kiện WebSocket để mock không bao giờ lệch backend thật.
> 2. **Đăng nhập Cognito là bắt buộc** (cả Agent Portal lẫn Simulator). WebSocket dùng **ticket một lần** (xin qua `POST /ws-ticket`), không kết nối ẩn danh.
> 3. **Telegram là kênh THẬT duy nhất.** Shopee / Zalo / WebChat là **MÔ PHỎNG** – UI phải gắn nhãn **"Mô phỏng"**.
> 4. **AI (Bedrock) là pha 2, tùy chọn.** Nút AI bị vô hiệu cho tới khi bật `VITE_ENABLE_AI=true`; nhãn AI hiển thị theo trường `source` backend trả về.
> 5. Tailwind bản mới (v4) **không còn** lệnh `npx tailwindcss init -p`.

---

## 1. Tổng Quan 3 Sản Phẩm Bạn Cần Bàn Giao

1. **Module 1 – Fixtures & `mockBackend.js`:** Bộ payload mẫu (Telegram + Simulator) và backend giả lập chạy trong trình duyệt (`localStorage` + `BroadcastChannel`) khớp **đúng** hợp đồng ở Mục 2. *(Bàn giao cuối Ngày 2 cho Member 3 & 5 để dùng làm dữ liệu test.)*
2. **Module 2 – `OmniInbox Agent Portal`:** Trang nhân viên CSKH: đăng nhập, xem hội thoại mọi kênh, lọc kênh/trạng thái, nhận/gán hội thoại (chống giành nhau), nhận tin real-time, trả lời, thử lại tin lỗi, (pha 2) gợi ý AI.
3. **Module 3 – `Omnichannel Customer Simulator`:** Công cụ nội bộ giả lập khách Shopee/Zalo/WebChat, bắn HTTP POST vào Webhook như kênh ngoài và hiển thị phản hồi của nhân viên qua WebSocket. Có nút test **chống trùng (Idempotency)** và (khi bật cờ) nút test **DLQ**.
   * *Vì sao Simulator ăn điểm khi Demo?* Giám khảo thấy tin nhắn từ **Telegram thật** (điện thoại) cùng tin **mô phỏng** Shopee/Zalo đổ về một hộp thư với nhãn kênh khác nhau theo thời gian thực. Nhóm nói rõ đâu là kênh thật, đâu là mô phỏng.

---

## 2. Hợp Đồng Mà Frontend Phải Tuân Thủ (Nguồn chân lý: [hợp đồng tích hợp](HopDongTichHop.md))

### 2.1. Sáu REST endpoint lõi + một AI tùy chọn (Cognito bắt buộc trừ webhook)

| # | Endpoint | Ghi chú cho Frontend |
| :-- | :-- | :-- |
| 1 | `POST /webhook/{channel}` | Public (Simulator gọi). Không gửi `Authorization`. |
| 2 | `GET /conversations?channel=&status=&limit=&nextToken=` | Trả `{conversations, nextToken}`. **Lọc kênh/trạng thái ở client** (server dùng FilterExpression nên phân trang theo bộ lọc không đáng tin). |
| 3 | `GET /conversations/{conversationId}/messages?limit=&nextToken=` | Trả `{messages, nextToken}`; `nextToken` dùng để tải tin **cũ hơn**. |
| 4 | `PATCH /conversations/{conversationId}` | Body `{status?, assignedAgent?, expectedAssignedAgent?, unreadCount?}`. **409** nếu có người nhận trước. |
| 5 | `POST /messages/reply` | Body `{conversationId, content, retryOfMessageId?}`. Server tự suy ra kênh/người nhận/tên nhân viên. |
| 6 | `POST /ws-ticket` | Trả `{ticket, expiresAt}` (sống 60 giây, dùng 1 lần). |
| 7 | `POST /ai/suggest` *(pha 2)* | Body `{conversationId}`; trả `{suggestions, source: "bedrock"\|"fallback"}`. |

* Header: `Authorization: <ID token>` (không tiền tố; nếu API Gateway trả 401 dù token đúng, thử thêm `Bearer `).
* `conversationId` chứa ký tự `#` (ví dụ `CONV#telegram#678901234`) → **luôn** `encodeURIComponent(conversationId)` khi đưa vào URL.

### 2.2. Ba sự kiện WebSocket (cùng dạng `{ event, conversation, message? }`)

| Event | Do ai phát | Frontend làm gì |
| :-- | :-- | :-- |
| `NEW_MESSAGE` | normalizer (tin khách tới) | Cập nhật hội thoại + thêm tin (chống trùng theo `messageId`). |
| `OUTBOUND_MESSAGE` | outbound-sender (nhân viên trả lời / gửi lại) | Thêm hoặc cập nhật tin theo `messageId` (đổi `status` SENT/FAILED). |
| `CONVERSATION_UPDATED` | api-handler (sau `PATCH`) | Cập nhật trạng thái / người phụ trách trên **mọi** màn hình nhân viên. |

### 2.3. Schema rút gọn

```json
{
  "message": {
    "conversationId": "CONV#telegram#678901234",
    "messageId": "MSG#1732200000000#998877",
    "channel": "telegram",
    "channelMessageId": "998877",
    "direction": "INBOUND",
    "senderId": "678901234",
    "senderName": "Nguyễn Văn A",
    "content": "Shop ơi mẫu áo khoác này còn size L không ạ?",
    "status": "RECEIVED",
    "createdAt": "2026-11-22T08:30:00.000Z",
    "deliveredVia": "telegram",
    "errorDetail": null,
    "agentId": "agent.minh"
  },
  "conversation": {
    "conversationId": "CONV#telegram#678901234",
    "channel": "telegram",
    "customerId": "678901234",
    "customerName": "Nguyễn Văn A",
    "lastMessage": "Shop ơi mẫu áo khoác này còn size L không ạ?",
    "lastMessageAt": "2026-11-22T08:30:00.000Z",
    "status": "OPEN",
    "assignedAgent": "unassigned",
    "unreadCount": 1
  }
}
```

* `status` tin INBOUND = `RECEIVED`; tin OUTBOUND = `SENT` | `FAILED`. Trạng thái "đang gửi" chỉ là trạng thái **tạm ở client**.
* `deliveredVia`: `telegram` (thật) hoặc `simulator` (mô phỏng, không gửi ra ngoài).

---

## 3. Hướng Dẫn Thực Hiện Chi Tiết Từng Bước

### Bước 1: Fixtures & Mock Backend – Hoàn thành trong Ngày 1–2

Tạo thư mục `frontend/src/fixtures/` với 2 file dùng chung cho cả nhóm (Member 3 dùng test normalizer, Member 5 dùng test curl):

`src/fixtures/telegramUpdate.json`
```json
{
  "update_id": 100000001,
  "message": {
    "message_id": 998877,
    "date": 1732264200,
    "chat": { "id": 678901234, "type": "private" },
    "from": { "id": 678901234, "first_name": "Văn A", "last_name": "Nguyễn" },
    "text": "Shop ơi mẫu áo khoác này còn size L không ạ?"
  }
}
```

`src/fixtures/simulatorPayload.json`
```json
{
  "externalMessageId": "sim_0001",
  "customerId": "shopee_user_889",
  "customerName": "Trần Thị Bích - Khách Shopee (Mô phỏng)",
  "text": "Áo này còn size M không shop?",
  "sentAtMs": 1732264200000
}
```

Thử nhanh khi đã có backend thật (kênh mô phỏng chỉ nhận khi backend bật `ALLOW_SIMULATOR=true`):
```bash
curl -X POST "$PUBLIC_API_BASE_URL/webhook/shopee" \
  -H "Content-Type: application/json" \
  -d @src/fixtures/simulatorPayload.json
```

#### 1a. `src/services/errors.js`
```javascript
// FILE: src/services/errors.js
export class ApiError extends Error {
  constructor(status, body = {}) {
    super(body.error || body.message || `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body; // với 409: body.conversation là trạng thái hiện tại của hội thoại
  }
}
```

#### 1b. `src/services/mockBackend.js` – giả lập đúng 7 endpoint + 3 event
Hai tab trên cùng máy (Tab 1: Simulator, Tab 2: Inbox) chia sẻ dữ liệu qua `localStorage` và nhận sự kiện qua `BroadcastChannel`.

```javascript
// FILE: src/services/mockBackend.js
import { ApiError } from "./errors.js";
import { getAgentName } from "./auth.js";

const KEY = "omni_mock_db";
const CHANNELS = ["telegram", "shopee", "zalo", "webchat"];
const STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"];
const bus = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("omni_mock_bus") : null;
const listeners = new Set();

const fresh = () => ({ conversations: {}, messages: {}, idem: {} });

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || fresh();
  } catch {
    return fresh();
  }
}
function save(db) {
  localStorage.setItem(KEY, JSON.stringify(db));
}
export function resetMock() {
  localStorage.removeItem(KEY);
}

const mid = (ms, channelMessageId) => `MSG#${String(ms).padStart(13, "0")}#${channelMessageId}`;

function emit(evt) {
  listeners.forEach((fn) => fn(evt));
  if (bus) bus.postMessage(evt); // BroadcastChannel không gửi lại cho chính tab gửi
}

export function subscribe(onEvent, onStatus = () => {}) {
  listeners.add(onEvent);
  const handler = (e) => onEvent(e.data);
  if (bus) bus.addEventListener("message", handler);
  onStatus("mock");
  return {
    close() {
      listeners.delete(onEvent);
      if (bus) bus.removeEventListener("message", handler);
    },
  };
}

// ---- 1. POST /webhook/{channel} (mô phỏng ingest + normalizer) ----
function ingest(channel, payload = {}) {
  if (!CHANNELS.includes(channel)) throw new ApiError(404, { error: "Unknown channel" });
  const db = load();
  const now = Date.now();
  let senderId, msgId, name, text;
  let createdAtMs = now;
  let clientSentAtMs;

  if (channel === "telegram") {
    const m = payload.message;
    if (!m || !m.text) return { ok: true, status: "IGNORED" };
    senderId = String(m.chat.id);
    msgId = String(m.message_id);
    name = [m.from && m.from.first_name, m.from && m.from.last_name].filter(Boolean).join(" ") || `Telegram ${senderId}`;
    text = m.text;
    createdAtMs = (m.date || Math.floor(now / 1000)) * 1000;
  } else {
    if (payload.forceError === true) {
      // Backend thật mới có SQS/DLQ; mock chỉ báo để bạn thấy nút hoạt động.
      return { ok: true, status: "QUEUED", note: "Mock không có DLQ – chỉ backend thật mới đẩy vào DLQ" };
    }
    senderId = String(payload.customerId || "guest_001");
    msgId = String(payload.externalMessageId || now);
    name = payload.customerName || `Khách ${channel.toUpperCase()}`;
    text = payload.text || payload.content || "";
    clientSentAtMs = payload.sentAtMs;
  }
  if (!String(text).trim()) return { ok: true, status: "IGNORED" };
  text = String(text).slice(0, 4000);

  // Khóa idempotency PHẢI kèm senderId (message_id Telegram chỉ duy nhất trong từng chat)
  const key = `${channel}#${senderId}#${msgId}`;
  if (db.idem[key]) {
    console.log(`[IDEMPOTENCY] Duplicate message skipped: ${key}`);
    return { ok: true, status: "QUEUED", channel };
  }
  db.idem[key] = { state: "DONE", at: now };

  const conversationId = `CONV#${channel}#${senderId}`;
  const prev = db.conversations[conversationId];
  const createdAt = new Date(createdAtMs).toISOString();
  // Khách nhắn lại vào hội thoại RESOLVED → mở lại OPEN
  const status = !prev || prev.status === "RESOLVED" ? "OPEN" : prev.status;

  const message = {
    conversationId,
    messageId: mid(createdAtMs, msgId),
    channel,
    channelMessageId: msgId,
    direction: "INBOUND",
    senderId,
    senderName: name,
    content: text,
    status: "RECEIVED",
    createdAt,
    ...(clientSentAtMs ? { clientSentAtMs } : {}),
  };
  const conv = {
    conversationId,
    gsi1pk: "CONV",
    channel,
    customerId: senderId,
    customerName: name,
    lastMessage: text,
    lastMessageAt: createdAt,
    status,
    assignedAgent: prev ? prev.assignedAgent : "unassigned",
    unreadCount: (prev ? prev.unreadCount : 0) + 1,
  };
  (db.messages[conversationId] = db.messages[conversationId] || []).push(message);
  db.conversations[conversationId] = conv;
  save(db);
  emit({ event: "NEW_MESSAGE", conversation: { ...conv }, message: { ...message } });
  return { ok: true, status: "QUEUED", channel };
}

// ---- 2. GET /conversations ----
function listConversations(q) {
  const db = load();
  const limit = Math.min(Number(q.limit) || 50, 100);
  let list = Object.values(db.conversations).sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  if (q.channel) list = list.filter((c) => c.channel === q.channel);
  if (q.status) list = list.filter((c) => c.status === q.status);
  const offset = q.nextToken ? Number(atob(q.nextToken)) : 0;
  const page = list.slice(offset, offset + limit);
  const next = offset + limit < list.length ? btoa(String(offset + limit)) : undefined;
  return { conversations: page, nextToken: next };
}

// ---- 3. GET /conversations/{id}/messages (mới nhất trước, trả theo thứ tự cũ→mới) ----
function listMessages(id, q) {
  const db = load();
  if (!db.conversations[id]) throw new ApiError(404, { error: "Conversation not found" });
  const all = (db.messages[id] || []).slice().sort((a, b) => a.messageId.localeCompare(b.messageId));
  const limit = Math.min(Number(q.limit) || 50, 100);
  const end = q.nextToken ? Number(atob(q.nextToken)) : all.length;
  const start = Math.max(0, end - limit);
  return { conversationId: id, messages: all.slice(start, end), nextToken: start > 0 ? btoa(String(start)) : undefined };
}

// ---- 4. PATCH /conversations/{id} ----
function patchConversation(id, body = {}) {
  const db = load();
  const conv = db.conversations[id];
  if (!conv) throw new ApiError(404, { error: "Conversation not found" });
  const { status, assignedAgent, expectedAssignedAgent, unreadCount } = body;
  if (status === undefined && assignedAgent === undefined && unreadCount === undefined) {
    throw new ApiError(400, { error: "Nothing to update" });
  }
  if (status !== undefined && !STATUSES.includes(status)) throw new ApiError(400, { error: "Invalid status" });
  if (assignedAgent !== undefined && (typeof assignedAgent !== "string" || assignedAgent.length > 50)) {
    throw new ApiError(400, { error: "Invalid assignedAgent" });
  }
  if (expectedAssignedAgent !== undefined && conv.assignedAgent !== expectedAssignedAgent) {
    throw new ApiError(409, { error: "ASSIGNMENT_CONFLICT", conversation: { ...conv } });
  }
  if (status !== undefined) conv.status = status;
  if (assignedAgent !== undefined) conv.assignedAgent = assignedAgent;
  if (unreadCount !== undefined) conv.unreadCount = Number(unreadCount);
  save(db);
  emit({ event: "CONVERSATION_UPDATED", conversation: { ...conv } });
  return { conversation: { ...conv } };
}

// ---- 5. POST /messages/reply ----
// Mẹo test nút "Thử lại": chạy localStorage.setItem("omni_mock_fail_next","1") rồi gửi 1 tin.
function reply(body = {}) {
  const db = load();
  const { conversationId, content, retryOfMessageId } = body;
  const conv = db.conversations[conversationId];
  if (!conv) throw new ApiError(404, { error: "Conversation not found" });
  if (!content || content.length > 4000) throw new ApiError(400, { error: "Invalid content" });

  const agent = getAgentName();
  const fail = localStorage.getItem("omni_mock_fail_next") === "1";
  if (fail) localStorage.removeItem("omni_mock_fail_next");
  const status = fail ? "FAILED" : "SENT";
  const errorDetail = fail ? "Mock: lỗi gửi giả lập" : undefined;
  const list = db.messages[conversationId] || (db.messages[conversationId] = []);

  let msg;
  if (retryOfMessageId) {
    msg = list.find((m) => m.messageId === retryOfMessageId && m.direction === "OUTBOUND" && m.status === "FAILED");
    if (!msg) throw new ApiError(400, { error: "Only FAILED outbound messages can be retried" });
    msg.status = status;
    msg.errorDetail = errorDetail;
  } else {
    const ms = Date.now();
    msg = {
      conversationId,
      messageId: mid(ms, `OUT-${ms}`),
      channel: conv.channel,
      channelMessageId: `OUT-${ms}`,
      direction: "OUTBOUND",
      senderId: agent,
      senderName: agent,
      agentId: agent,
      content,
      status,
      deliveredVia: conv.channel === "telegram" ? "telegram" : "simulator",
      errorDetail,
      createdAt: new Date(ms).toISOString(),
    };
    list.push(msg);
    conv.lastMessage = content;
    conv.lastMessageAt = msg.createdAt;
  }
  // Không ghi đè phân công; chỉ nhận hội thoại nếu đang "unassigned"
  if (conv.status === "OPEN") conv.status = "IN_PROGRESS";
  if (!conv.assignedAgent || conv.assignedAgent === "unassigned") conv.assignedAgent = agent;
  save(db);
  emit({ event: "OUTBOUND_MESSAGE", conversation: { ...conv }, message: { ...msg } });
  return { ok: status === "SENT", message: { ...msg } };
}

// ---- 6. POST /ws-ticket ----
function wsTicket() {
  return { ticket: `mock-${crypto.randomUUID()}`, expiresAt: Date.now() + 60000 };
}

// ---- 7. POST /ai/suggest (pha 2). Test nhãn: localStorage.setItem("omni_mock_ai","bedrock") ----
function suggest(body = {}) {
  const db = load();
  if (!db.conversations[body.conversationId]) throw new ApiError(404, { error: "Conversation not found" });
  const source = localStorage.getItem("omni_mock_ai") === "bedrock" ? "bedrock" : "fallback";
  return {
    source,
    suggestions: [
      "Dạ chào anh/chị, mẫu này bên em còn size, anh/chị cho em xin chiều cao cân nặng để tư vấn size nhé ạ!",
      "Dạ bên em hỗ trợ đổi size trong 7 ngày ạ.",
      "Dạ anh/chị cho em xin SĐT và địa chỉ để em lên đơn nhé ạ!",
    ],
  };
}

// ---- Router: nhận đúng đường dẫn như REST thật ----
export async function handle(method, pathWithQuery, body = {}) {
  await new Promise((r) => setTimeout(r, 60)); // giả lập độ trễ mạng
  const url = new URL(pathWithQuery, "http://mock.local");
  const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const q = Object.fromEntries(url.searchParams);

  if (method === "POST" && parts[0] === "webhook" && parts.length === 2) return ingest(parts[1], body);
  if (method === "GET" && parts[0] === "conversations" && parts.length === 1) return listConversations(q);
  if (method === "GET" && parts[0] === "conversations" && parts[2] === "messages") return listMessages(parts[1], q);
  if (method === "PATCH" && parts[0] === "conversations" && parts.length === 2) return patchConversation(parts[1], body);
  if (method === "POST" && parts[0] === "messages" && parts[1] === "reply") return reply(body);
  if (method === "POST" && parts[0] === "ws-ticket") return wsTicket();
  if (method === "POST" && parts[0] === "ai" && parts[1] === "suggest") return suggest(body);
  throw new ApiError(404, { error: "Route not found" });
}
```

---

### Bước 2: Khởi Tạo Dự Án Frontend (React + Vite + Tailwind v4) – Ngày 2–3

```bash
npm create vite@latest frontend -- --template react
cd frontend
npm install
npm install amazon-cognito-identity-js lucide-react
npm install tailwindcss @tailwindcss/vite
```

> [!WARNING]
> Tailwind **v4** không có `npx tailwindcss init -p` và không cần `tailwind.config.js`. Nếu gặp tài liệu cũ dùng lệnh đó, hoặc cần giữ cách cũ, hãy cài bản 3 (`npm i -D tailwindcss@3 postcss autoprefixer`). Kiểm tra phiên bản bằng `npm ls tailwindcss` trước khi làm theo bất kỳ hướng dẫn nào.

`vite.config.js`:
```javascript
// FILE: vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Một số bản amazon-cognito-identity-js báo "global is not defined" khi chạy trên Vite:
  define: { global: "globalThis" },
});
```

`src/index.css` (thay toàn bộ nội dung bằng 1 dòng):
```css
@import "tailwindcss";
```

#### Biến môi trường

Tạo `.env.example` (đưa vào Git) và `.env.local` (KHÔNG đưa vào Git – dùng khi dev). Giá trị cloud thật đặt trong `.env.production.local` (cũng không đưa vào Git).

```env
# true = chạy local bằng mockBackend (không cần AWS); false = kết nối AWS thật
VITE_USE_MOCK=true

# Do Member 2/3/4 bàn giao (Cognito: Ngày 3; REST: Ngày 4; WS: Ngày 4)
VITE_REST_API_URL=https://xxxxxx.cloudfront.net/prod
VITE_WS_URL=wss://yyyyyy.execute-api.ap-southeast-1.amazonaws.com/prod
VITE_COGNITO_USER_POOL_ID=ap-southeast-1_xxxxxxxx
VITE_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx

# Pha 2 (tùy chọn): bật nút AI khi Member 4 đã deploy omni-ai-suggester
VITE_ENABLE_AI=false

# Chỉ bật khi quay/chụp bài test DLQ (backend cũng phải bật ENABLE_FAULT_INJECTION)
VITE_ENABLE_FAULT_UI=false

# Danh sách nhân viên cho dropdown phân công (username Cognito, phân cách bằng dấu phẩy)
VITE_AGENT_LIST=agent.minh,agent.lan,agent.tuan
```

> Các giá trị `VITE_*` bị **nhúng vào bundle** (công khai) – chỉ đặt ID/URL, **không bao giờ** đặt mật khẩu hay token ở đây.

---

### Bước 3: Đăng Nhập Cognito (`auth.js`) – Ngày 3

Đăng nhập dùng `amazon-cognito-identity-js` (SRP). `getSession()` tự dùng refresh token khi ID token hết hạn nên mọi lệnh gọi API chỉ cần `getIdToken()`.

```javascript
// FILE: src/services/auth.js
import { CognitoUserPool, CognitoUser, AuthenticationDetails } from "amazon-cognito-identity-js";

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

const pool = USE_MOCK
  ? null
  : new CognitoUserPool({
      UserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
      ClientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
    });

const MOCK_KEY = "omni_mock_agent";
let currentAgent = null;

function usernameFromSession(session) {
  const p = session.getIdToken().decodePayload();
  return p["cognito:username"] || p.email || "agent";
}

export function getAgentName() {
  return currentAgent || localStorage.getItem(MOCK_KEY) || "agent";
}

// Trả về { session, username } hoặc null nếu chưa đăng nhập / hết hạn hẳn.
export function getCurrentSession() {
  if (USE_MOCK) {
    const name = localStorage.getItem(MOCK_KEY);
    if (name) currentAgent = name;
    return Promise.resolve(name ? { mock: true, username: name } : null);
  }
  return new Promise((resolve) => {
    const user = pool.getCurrentUser();
    if (!user) return resolve(null);
    // getSession tự refresh bằng refresh token khi ID token hết hạn
    user.getSession((err, session) => {
      if (err || !session || !session.isValid()) return resolve(null);
      currentAgent = usernameFromSession(session);
      resolve({ session, username: currentAgent });
    });
  });
}

export async function getIdToken() {
  if (USE_MOCK) return "mock-token";
  const s = await getCurrentSession();
  if (!s) throw new Error("NOT_AUTHENTICATED");
  return s.session.getIdToken().getJwtToken();
}

// Kết quả: { status: "OK" } hoặc { status: "NEW_PASSWORD_REQUIRED", completeNewPassword(newPwd) }
export function login(username, password) {
  if (USE_MOCK) {
    localStorage.setItem(MOCK_KEY, username);
    currentAgent = username;
    return Promise.resolve({ status: "OK" });
  }
  return new Promise((resolve, reject) => {
    const user = new CognitoUser({ Username: username, Pool: pool });
    user.authenticateUser(new AuthenticationDetails({ Username: username, Password: password }), {
      onSuccess: (session) => {
        currentAgent = usernameFromSession(session);
        resolve({ status: "OK" });
      },
      onFailure: (err) => reject(err),
      // Xảy ra nếu tài khoản còn ở trạng thái FORCE_CHANGE_PASSWORD
      newPasswordRequired: (userAttributes) => {
        delete userAttributes.email_verified; // thuộc tính chỉ-đọc, không được gửi lại
        delete userAttributes.phone_number_verified;
        resolve({
          status: "NEW_PASSWORD_REQUIRED",
          completeNewPassword: (newPassword) =>
            new Promise((res, rej) =>
              user.completeNewPasswordChallenge(newPassword, {}, {
                onSuccess: (session) => {
                  currentAgent = usernameFromSession(session);
                  res({ status: "OK" });
                },
                onFailure: rej,
              })
            ),
        });
      },
    });
  });
}

export function logout() {
  currentAgent = null;
  if (USE_MOCK) {
    localStorage.removeItem(MOCK_KEY);
    return;
  }
  const user = pool.getCurrentUser();
  if (user) user.signOut();
}
```

> Member 2 tạo user bằng CLI (`admin-create-user` + `admin-set-user-password --permanent`) nên thường **không** gặp bước đổi mật khẩu; đoạn `newPasswordRequired` ở trên là lưới an toàn. Mật khẩu demo do nhóm giữ riêng (`<DEMO_PASSWORD>`), **không** ghi trong tài liệu hay mã nguồn.

---

### Bước 4: Lớp Kết Nối `apiClient.js` (REST + WebSocket) – Ngày 3–5

Một file duy nhất để chuyển Mock ↔ AWS thật mà không sửa giao diện. Điểm quan trọng: `encodeURIComponent`, `Authorization` là ID token, xử lý 401/409, phân trang `nextToken`, WebSocket dùng **ticket**, ping mỗi 5 phút (WebSocket API idle 10 phút, tối đa 2 giờ/kết nối), reconnect có backoff, đồng bộ lại sau khi nối lại, chống trùng sự kiện.

```javascript
// FILE: src/services/apiClient.js
import { getIdToken, USE_MOCK } from "./auth.js";
import { ApiError } from "./errors.js";
import * as mock from "./mockBackend.js";

const REST = (import.meta.env.VITE_REST_API_URL || "").replace(/\/$/, "");
const WS_URL = import.meta.env.VITE_WS_URL || "";
const PING_MS = 5 * 60 * 1000;

export const AI_ENABLED = import.meta.env.VITE_ENABLE_AI === "true";
export const EVENTS = new Set(["NEW_MESSAGE", "OUTBOUND_MESSAGE", "CONVERSATION_UPDATED"]);

let unauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn; // App gọi: khi 401 → quay về màn hình đăng nhập
}

function qs(params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, v);
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

// conversationId có ký tự '#': BẮT BUỘC encode
export const convPath = (id) => `/conversations/${encodeURIComponent(id)}`;

async function request(method, path, body) {
  if (USE_MOCK) return mock.handle(method, path, body);

  let token;
  try {
    token = await getIdToken();
  } catch {
    if (unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(401, { error: "Not authenticated" });
  }
  const res = await fetch(`${REST}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: token },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    if (unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(401, data);
  }
  if (!res.ok) throw new ApiError(res.status, data); // 409: data.conversation = trạng thái hiện tại
  return data;
}

// ---------- REST ----------
export const listConversations = (params) => request("GET", `/conversations${qs(params)}`);
export const listMessages = (conversationId, params) =>
  request("GET", `${convPath(conversationId)}/messages${qs(params)}`);
export const patchConversation = (conversationId, patch) =>
  request("PATCH", convPath(conversationId), patch);
export const sendReply = ({ conversationId, content, retryOfMessageId }) =>
  request("POST", "/messages/reply", { conversationId, content, retryOfMessageId });
export const requestWsTicket = () => request("POST", "/ws-ticket");
export const suggestReplies = (conversationId) => request("POST", "/ai/suggest", { conversationId });

// Webhook là PUBLIC (như kênh ngoài gọi vào): KHÔNG gửi Authorization
export async function sendWebhook(channel, payload) {
  if (USE_MOCK) return mock.handle("POST", `/webhook/${channel}`, payload);
  const res = await fetch(`${REST}/webhook/${encodeURIComponent(channel)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

// ---------- WebSocket (ticket một lần) ----------
// onStatus: "connecting" | "connected" | "reconnecting" | "mock"
// onResync: gọi sau mỗi lần nối lại để tải lại dữ liệu (tin có thể đã đến lúc mất kết nối)
export function connectRealtime({ onEvent, onStatus = () => {}, onResync = () => {} }) {
  if (USE_MOCK) return mock.subscribe(onEvent, onStatus);

  let ws = null;
  let closed = false;
  let attempt = 0;
  let everOpened = false;
  let pingTimer = null;
  let retryTimer = null;
  const seen = new Set(); // chống trùng sự kiện tin nhắn

  function scheduleReconnect() {
    if (closed) return;
    onStatus("reconnecting");
    const delay = Math.min(30000, 1000 * 2 ** attempt) + Math.floor(Math.random() * 500);
    attempt += 1;
    retryTimer = setTimeout(open, delay);
  }

  async function open() {
    if (closed) return;
    onStatus("connecting");
    let ticket;
    try {
      // Mỗi lần (kể cả reconnect) phải xin ticket MỚI vì ticket dùng 1 lần, sống 60 giây
      ({ ticket } = await requestWsTicket());
    } catch {
      return scheduleReconnect();
    }
    if (closed) return;

    ws = new WebSocket(`${WS_URL}?ticket=${encodeURIComponent(ticket)}`);

    ws.onopen = () => {
      attempt = 0;
      onStatus("connected");
      if (everOpened) onResync();
      everOpened = true;
      pingTimer = setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ action: "ping" }));
      }, PING_MS);
    };

    ws.onmessage = (ev) => {
      let evt;
      try {
        evt = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (!evt || !EVENTS.has(evt.event)) return; // bỏ qua PONG và gói lạ
      if (evt.message) {
        const k = `${evt.event}#${evt.message.messageId}#${evt.message.status}`;
        if (seen.has(k)) return;
        if (seen.size > 500) seen.clear();
        seen.add(k);
      }
      onEvent(evt);
    };

    ws.onclose = () => {
      clearInterval(pingTimer);
      scheduleReconnect();
    };
    ws.onerror = () => ws.close();
  }

  open();
  return {
    close() {
      closed = true;
      clearTimeout(retryTimer);
      clearInterval(pingTimer);
      if (ws) ws.close();
    },
  };
}
```

#### Bộ hàm thuần xử lý sự kiện – `src/services/inboxReducer.js`
Tách riêng để dễ test và để tin trùng/tin cập nhật trạng thái (SENT/FAILED) không bao giờ tạo bản sao.

```javascript
// FILE: src/services/inboxReducer.js
export function sortConversations(list) {
  return [...list].sort((a, b) => (b.lastMessageAt || "").localeCompare(a.lastMessageAt || ""));
}

export function upsertConversation(list, conv) {
  if (!conv) return list;
  const i = list.findIndex((c) => c.conversationId === conv.conversationId);
  const next = i >= 0 ? list.map((c, k) => (k === i ? { ...c, ...conv } : c)) : [conv, ...list];
  return sortConversations(next);
}

// Chống trùng theo messageId; nếu đã có thì CẬP NHẬT (ví dụ FAILED → SENT khi gửi lại)
export function mergeMessage(list, msg) {
  if (!msg) return list;
  const i = list.findIndex((m) => m.messageId === msg.messageId);
  if (i >= 0) {
    const next = [...list];
    next[i] = { ...next[i], ...msg };
    return next;
  }
  return [...list, msg].sort((a, b) => a.messageId.localeCompare(b.messageId));
}

// state = { conversations: [], messages: { [conversationId]: [] } }
export function applyEvent(state, evt) {
  const convId = evt.conversation && evt.conversation.conversationId;
  let next = { ...state, conversations: upsertConversation(state.conversations, evt.conversation) };
  if ((evt.event === "NEW_MESSAGE" || evt.event === "OUTBOUND_MESSAGE") && evt.message && convId) {
    const cur = state.messages[convId];
    // Chỉ gộp khi lịch sử hội thoại đã được tải; nếu chưa, sẽ tải khi mở hội thoại
    if (cur) next = { ...next, messages: { ...state.messages, [convId]: mergeMessage(cur, evt.message) } };
  }
  return next;
}

export function reducer(state, action) {
  switch (action.type) {
    case "conversations":
      return { ...state, conversations: sortConversations(action.list) };
    case "moreConversations":
      return { ...state, conversations: sortConversations([...state.conversations, ...action.list]) };
    case "messages":
      return { ...state, messages: { ...state.messages, [action.id]: action.list } };
    case "olderMessages":
      return {
        ...state,
        messages: { ...state.messages, [action.id]: [...action.list, ...(state.messages[action.id] || [])] },
      };
    case "conversation":
      return { ...state, conversations: upsertConversation(state.conversations, action.conversation) };
    case "event":
      return applyEvent(state, action.evt);
    default:
      return state;
  }
}
```

#### Hook trung tâm – `src/services/useInbox.js`

```javascript
// FILE: src/services/useInbox.js
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import * as api from "./apiClient.js";
import { reducer } from "./inboxReducer.js";
import { ApiError } from "./errors.js";

const initial = { conversations: [], messages: {} };

export function useInbox() {
  const [state, dispatch] = useReducer(reducer, initial);
  const [nextToken, setNextToken] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [realtime, setRealtime] = useState("connecting");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [msgToken, setMsgToken] = useState({});
  const selectedRef = useRef(null);
  selectedRef.current = selectedId;

  const clearUnread = useCallback((conv) => {
    if (conv && conv.unreadCount > 0) {
      api.patchConversation(conv.conversationId, { unreadCount: 0 }).catch(() => {});
    }
  }, []);

  // Tải danh sách (không lọc ở server – lọc kênh/trạng thái ở client bằng useMemo)
  const refresh = useCallback(async () => {
    const r = await api.listConversations({ limit: 50 });
    dispatch({ type: "conversations", list: r.conversations });
    setNextToken(r.nextToken || null);
    const sid = selectedRef.current;
    if (sid) {
      const m = await api.listMessages(sid, { limit: 50 });
      dispatch({ type: "messages", id: sid, list: m.messages });
      setMsgToken((p) => ({ ...p, [sid]: m.nextToken || null }));
    }
  }, []);

  useEffect(() => {
    refresh().catch((e) => setNotice(e.message));
    const rt = api.connectRealtime({
      onEvent: (evt) => {
        dispatch({ type: "event", evt });
        const c = evt.conversation;
        // Đang mở đúng hội thoại này → đánh dấu đã đọc ngay (chỉ PATCH khi unreadCount > 0 nên không lặp vô hạn)
        if (evt.event === "NEW_MESSAGE" && c && c.conversationId === selectedRef.current) clearUnread(c);
      },
      onStatus: setRealtime,
      onResync: () => refresh().catch(() => {}),
    });
    return () => rt.close();
  }, [refresh, clearUnread]);

  const loadMore = useCallback(async () => {
    if (!nextToken) return;
    const r = await api.listConversations({ limit: 50, nextToken });
    dispatch({ type: "moreConversations", list: r.conversations });
    setNextToken(r.nextToken || null);
  }, [nextToken]);

  const select = useCallback(
    async (conv) => {
      setSelectedId(conv.conversationId);
      const m = await api.listMessages(conv.conversationId, { limit: 50 });
      dispatch({ type: "messages", id: conv.conversationId, list: m.messages });
      setMsgToken((p) => ({ ...p, [conv.conversationId]: m.nextToken || null }));
      clearUnread(conv);
    },
    [clearUnread]
  );

  const loadOlder = useCallback(async () => {
    const id = selectedRef.current;
    const tok = id && msgToken[id];
    if (!tok) return;
    const m = await api.listMessages(id, { limit: 50, nextToken: tok });
    dispatch({ type: "olderMessages", id, list: m.messages });
    setMsgToken((p) => ({ ...p, [id]: m.nextToken || null }));
  }, [msgToken]);

  const setStatus = useCallback(async (conv, status) => {
    try {
      const r = await api.patchConversation(conv.conversationId, { status });
      dispatch({ type: "conversation", conversation: r.conversation });
    } catch (e) {
      setNotice(e.message);
    }
  }, []);

  // Phân công có kiểm tra tranh chấp: gửi expectedAssignedAgent = giá trị đang thấy
  const assign = useCallback(async (conv, agent) => {
    try {
      const r = await api.patchConversation(conv.conversationId, {
        assignedAgent: agent,
        expectedAssignedAgent: conv.assignedAgent,
      });
      dispatch({ type: "conversation", conversation: r.conversation });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        const cur = e.body.conversation;
        if (cur) dispatch({ type: "conversation", conversation: cur });
        setNotice(`Hội thoại đã được ${cur ? cur.assignedAgent : "người khác"} nhận trước. Danh sách đã cập nhật.`);
      } else {
        setNotice(e.message);
      }
    }
  }, []);

  const send = useCallback(async (conv, content, retryOfMessageId) => {
    setSending(true); // "đang gửi" chỉ là trạng thái tạm ở client
    try {
      const r = await api.sendReply({ conversationId: conv.conversationId, content, retryOfMessageId });
      dispatch({ type: "event", evt: { event: "OUTBOUND_MESSAGE", conversation: undefined, message: r.message } });
      return r;
    } catch (e) {
      setNotice(e.message);
      return null;
    } finally {
      setSending(false);
    }
  }, []);

  return {
    conversations: state.conversations,
    messages: state.messages,
    selectedId,
    nextToken,
    hasOlder: Boolean(selectedId && msgToken[selectedId]),
    realtime,
    sending,
    notice,
    clearNotice: () => setNotice(""),
    select,
    loadMore,
    loadOlder,
    setStatus,
    assign,
    send,
    refresh,
  };
}
```

> Lưu ý: ở `send`, sự kiện giả `OUTBOUND_MESSAGE` không có `conversation` nên `applyEvent` chỉ gộp tin; hội thoại được cập nhật bởi sự kiện WebSocket thật. Vì gộp theo `messageId`, tin không bao giờ bị nhân đôi dù vừa nhận phản hồi HTTP vừa nhận sự kiện WebSocket.

---

### Bước 5: Thiết Kế Giao Diện `OmniInbox Agent Portal` – Ngày 3–5

Điều hướng **bằng state + hash** (`#inbox`, `#simulator`), không dùng router nhiều tầng: tránh lỗi 403/404 khi tải thẳng đường dẫn con trên CloudFront. **Không cấu hình custom error toàn distribution đổi 403/404 thành index.html/200**, vì CloudFront cũng phục vụ API và phải giữ mã lỗi.

#### 5.1. Khung `App.jsx` (đăng nhập + điều hướng)

```jsx
// FILE: src/App.jsx
import { useEffect, useState } from "react";
import { getCurrentSession, login, logout, getAgentName } from "./services/auth.js";
import { setUnauthorizedHandler } from "./services/apiClient.js";
import InboxView from "./views/InboxView.jsx";
import SimulatorView from "./views/SimulatorView.jsx";

const MOCK = import.meta.env.VITE_USE_MOCK === "true";

function LoginForm({ onDone }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(null); // { completeNewPassword }
  const [newPwd, setNewPwd] = useState("");
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      if (pending) {
        await pending.completeNewPassword(newPwd);
        return onDone();
      }
      const r = await login(username.trim(), password);
      if (r.status === "NEW_PASSWORD_REQUIRED") setPending(r);
      else onDone();
    } catch (err) {
      setError(err.message || "Đăng nhập thất bại");
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-24 w-96 space-y-3 rounded-xl border bg-white p-6 shadow">
      <h1 className="text-xl font-bold">OmniInbox – Đăng nhập nhân viên</h1>
      {!pending ? (
        <>
          <input className="w-full rounded border p-2" placeholder="Tên đăng nhập (email)" value={username}
                 onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
          <input className="w-full rounded border p-2" type="password" placeholder="Mật khẩu" value={password}
                 onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
                 disabled={MOCK} />
          {MOCK && <p className="text-xs text-amber-600">🟡 Local Mock Mode – chỉ cần nhập tên bất kỳ (vd: agent.minh)</p>}
        </>
      ) : (
        <input className="w-full rounded border p-2" type="password" placeholder="Đặt mật khẩu mới"
               value={newPwd} onChange={(e) => setNewPwd(e.target.value)} />
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="w-full rounded bg-blue-600 p-2 text-white">{pending ? "Đổi mật khẩu" : "Đăng nhập"}</button>
    </form>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [view, setView] = useState(window.location.hash === "#simulator" ? "simulator" : "inbox");

  useEffect(() => {
    getCurrentSession().then((s) => {
      setAuthed(Boolean(s));
      setReady(true);
    });
    setUnauthorizedHandler(() => setAuthed(false)); // 401 từ API → về màn hình đăng nhập
  }, []);

  useEffect(() => {
    window.location.hash = view === "simulator" ? "#simulator" : "#inbox";
  }, [view]);

  if (!ready) return null;
  if (!authed) return <LoginForm onDone={() => setAuthed(true)} />;

  return (
    <div className="flex h-screen flex-col">
      <nav className="flex items-center gap-3 border-b bg-slate-900 px-4 py-2 text-white">
        <b>OmniInbox – Unified Customer Support Platform</b>
        <button className={view === "inbox" ? "font-bold underline" : ""} onClick={() => setView("inbox")}>📥 Hộp thư CSKH</button>
        <button className={view === "simulator" ? "font-bold underline" : ""} onClick={() => setView("simulator")}>🧪 Giả lập khách (Mô phỏng)</button>
        <span className="ml-auto text-sm">{getAgentName()}</span>
        <button onClick={() => { logout(); setAuthed(false); }}>Đăng xuất</button>
      </nav>
      {view === "inbox" ? <InboxView /> : <SimulatorView />}
    </div>
  );
}
```

#### 5.2. Bố cục `InboxView` – 3 cột

**Thanh trên cùng (Top Navbar)** – nằm trong `App.jsx` ở trên, kèm **chỉ báo kết nối** (lấy từ `realtime` của `useInbox`):
* `🟢 Real-time Connected` (`connected`), `🟠 Đang kết nối lại…` (`connecting`/`reconnecting`), `🟡 Local Mock Mode` (`mock`).

**Cột trái (320px) – Danh sách & bộ lọc**
* Tab lọc kênh: `Tất cả` | `Telegram` (xanh dương, **Thật**) | `Shopee` (cam, **Mô phỏng**) | `Zalo` (xanh đậm, **Mô phỏng**) | `WebChat` (tím, **Mô phỏng**).
* Lọc trạng thái: `Tất cả` | `OPEN` | `IN_PROGRESS` | `RESOLVED`. Lọc **ở client** bằng `useMemo` trên `conversations`.
* Thẻ hội thoại: tên khách + **badge kênh** (kèm chữ "Mô phỏng" với kênh giả), `lastMessage`, thời gian, nhãn trạng thái, `assignedAgent`, `unreadCount`. Cuối danh sách có nút **"Tải thêm"** gọi `loadMore()` khi `nextToken` còn.

**Cột giữa – Khung chat**
* Header: tên khách, `customerId`, kênh; dropdown **trạng thái** (gọi `setStatus`) và dropdown **phân công** (gọi `assign`, xem 5.3).
* Danh sách tin: INBOUND bên trái; OUTBOUND bên phải với trạng thái `✓✓ Đã gửi` (`SENT`) hoặc `⚠️ Gửi lỗi – Thử lại` (`FAILED`); nút **"Xem tin cũ hơn"** khi `hasOlder`.
* Dải thông báo `notice` (ví dụ lỗi 409 "Hội thoại đã được … nhận trước").

**Cột phải (280px) – Thông tin khách & ghi chú nội bộ**
* `customerId`, kênh, thời điểm bắt đầu hội thoại, lịch sử trạng thái; ô ghi chú nhanh cho ca trực sau (lưu `localStorage` – phần mở rộng, không bắt buộc backend).

#### 5.3. Các thành phần quan trọng (JSX)

**Dropdown phân công (chống giành nhau)** – danh sách lấy từ `VITE_AGENT_LIST` + người đang đăng nhập, luôn gửi `expectedAssignedAgent` (đã nằm trong `assign()`):
```jsx
// FILE: src/components/AssignSelect.jsx
import { getAgentName } from "../services/auth.js";

const CONFIGURED = (import.meta.env.VITE_AGENT_LIST || "").split(",").map((s) => s.trim()).filter(Boolean);

export default function AssignSelect({ conv, onAssign }) {
  const agents = Array.from(new Set([getAgentName(), ...CONFIGURED]));
  return (
    <select
      className="rounded border p-1"
      value={conv.assignedAgent || "unassigned"}
      onChange={(e) => onAssign(conv, e.target.value)}
    >
      <option value="unassigned">Chưa phân công</option>
      {agents.map((a) => (
        <option key={a} value={a}>{a}</option>
      ))}
    </select>
  );
}
```

**Tin nhắn + nút "Thử lại"** – gửi lại bằng `retryOfMessageId`, server cập nhật **cùng** tin (không tạo tin mới):
```jsx
// FILE: src/components/MessageBubble.jsx
export default function MessageBubble({ msg, onRetry }) {
  const out = msg.direction === "OUTBOUND";
  return (
    <div className={`my-1 flex ${out ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[70%] rounded-lg px-3 py-2 ${out ? "bg-blue-600 text-white" : "bg-slate-100"}`}>
        <div>{msg.content}</div>
        {out && (
          <div className="mt-1 text-right text-xs">
            {msg.status === "SENT" && "✓✓ Đã gửi"}
            {msg.status === "FAILED" && (
              <button className="underline" onClick={() => onRetry(msg)} title={msg.errorDetail || ""}>
                ⚠️ Gửi lỗi – Bấm để thử lại
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
```

**Ô soạn tin + thanh AI (pha 2, có điều kiện)** – nhãn AI phụ thuộc `source` backend trả về; nếu chưa bật `VITE_ENABLE_AI` nút bị vô hiệu:
```jsx
// FILE: src/components/Composer.jsx
import { useState } from "react";
import { AI_ENABLED, suggestReplies } from "../services/apiClient.js";

export default function Composer({ conv, sending, onSend }) {
  const [text, setText] = useState("");
  const [ai, setAi] = useState(null); // { suggestions, source }
  const [aiError, setAiError] = useState("");

  async function askAi() {
    setAiError("");
    try {
      setAi(await suggestReplies(conv.conversationId));
    } catch (e) {
      setAiError(e.message);
    }
  }

  async function submit() {
    const content = text.trim();
    if (!content || sending) return;
    const r = await onSend(conv, content);
    if (r) setText("");
  }

  const label =
    ai && ai.source === "bedrock" ? "✨ AI (Amazon Bedrock)" : ai ? "Gợi ý mẫu (AI chưa khả dụng)" : "";

  return (
    <div className="border-t p-3">
      <div className="mb-2 flex items-center gap-2">
        <button
          className="rounded border px-2 py-1 text-sm disabled:opacity-40"
          disabled={!AI_ENABLED}
          title={AI_ENABLED ? "" : "AI là pha 2 – chưa bật (VITE_ENABLE_AI)"}
          onClick={askAi}
        >
          ✨ Gợi ý trả lời
        </button>
        {label && <span className="text-xs text-slate-500">{label}</span>}
        {aiError && <span className="text-xs text-red-600">{aiError}</span>}
      </div>
      {ai && (
        <div className="mb-2 flex flex-col gap-1">
          {ai.suggestions.map((s, i) => (
            <button key={i} className="rounded border p-2 text-left text-sm hover:bg-slate-50" onClick={() => setText(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <textarea className="flex-1 rounded border p-2" rows={2} value={text} maxLength={4000}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} />
        <button className="rounded bg-blue-600 px-4 text-white disabled:opacity-50" disabled={sending} onClick={submit}>
          {sending ? "Đang gửi…" : "Gửi (Enter)"}
        </button>
      </div>
    </div>
  );
}
```
> Gợi ý AI chỉ **điền vào ô soạn** để nhân viên xem lại – không bao giờ tự động gửi.

**Ghép `InboxView.jsx`** (rút gọn phần trang trí; bạn tự thêm Tailwind theo bố cục 5.2):
```jsx
// FILE: src/views/InboxView.jsx
import { useMemo, useState } from "react";
import { useInbox } from "../services/useInbox.js";
import AssignSelect from "../components/AssignSelect.jsx";
import MessageBubble from "../components/MessageBubble.jsx";
import Composer from "../components/Composer.jsx";

const SIMULATED = new Set(["shopee", "zalo", "webchat"]);
const REALTIME_LABEL = {
  connected: "🟢 Real-time Connected",
  connecting: "🟠 Đang kết nối…",
  reconnecting: "🟠 Đang kết nối lại…",
  mock: "🟡 Local Mock Mode",
};

export default function InboxView() {
  const inbox = useInbox();
  const [channel, setChannel] = useState("all");
  const [status, setStatus] = useState("all");

  const list = useMemo(
    () => inbox.conversations.filter((c) => (channel === "all" || c.channel === channel) && (status === "all" || c.status === status)),
    [inbox.conversations, channel, status]
  );
  const conv = inbox.conversations.find((c) => c.conversationId === inbox.selectedId);
  const msgs = (conv && inbox.messages[conv.conversationId]) || [];

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="w-80 overflow-y-auto border-r">
        <div className="p-2 text-xs">{REALTIME_LABEL[inbox.realtime]}</div>
        <div className="flex flex-wrap gap-1 p-2">
          {["all", "telegram", "shopee", "zalo", "webchat"].map((c) => (
            <button key={c} className={channel === c ? "font-bold underline" : ""} onClick={() => setChannel(c)}>{c}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1 p-2">
          {["all", "OPEN", "IN_PROGRESS", "RESOLVED"].map((s) => (
            <button key={s} className={status === s ? "font-bold underline" : ""} onClick={() => setStatus(s)}>{s}</button>
          ))}
        </div>
        {list.map((c) => (
          <div key={c.conversationId} onClick={() => inbox.select(c)}
               className={`cursor-pointer border-b p-3 ${c.conversationId === inbox.selectedId ? "bg-blue-50" : ""}`}>
            <div className="flex items-center gap-2">
              <b>{c.customerName}</b>
              <span className="rounded bg-slate-200 px-1 text-xs">
                [{c.channel}]{SIMULATED.has(c.channel) ? " Mô phỏng" : ""}
              </span>
              {c.unreadCount > 0 && <span className="ml-auto rounded-full bg-red-500 px-2 text-xs text-white">{c.unreadCount}</span>}
            </div>
            <div className="truncate text-sm text-slate-600">{c.lastMessage}</div>
            <div className="text-xs">{c.status} · {c.assignedAgent}</div>
          </div>
        ))}
        {inbox.nextToken && <button className="w-full p-2 text-sm" onClick={inbox.loadMore}>Tải thêm</button>}
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        {!conv ? (
          <div className="m-auto text-slate-400">Chọn một hội thoại</div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b p-3">
              <b>{conv.customerName}</b>
              <span className="text-xs">{conv.customerId} · {conv.channel}{SIMULATED.has(conv.channel) ? " (Mô phỏng)" : ""}</span>
              <select className="ml-auto rounded border p-1" value={conv.status} onChange={(e) => inbox.setStatus(conv, e.target.value)}>
                <option value="OPEN">Chưa xử lý</option>
                <option value="IN_PROGRESS">Đang tư vấn</option>
                <option value="RESOLVED">Đã hoàn tất</option>
              </select>
              <AssignSelect conv={conv} onAssign={inbox.assign} />
            </header>
            {inbox.notice && (
              <div className="bg-amber-100 p-2 text-sm" onClick={inbox.clearNotice}>{inbox.notice}</div>
            )}
            <div className="flex-1 overflow-y-auto p-3">
              {inbox.hasOlder && <button className="mb-2 text-sm underline" onClick={inbox.loadOlder}>Xem tin cũ hơn</button>}
              {msgs.map((m) => (
                <MessageBubble key={m.messageId} msg={m} onRetry={(msg) => inbox.send(conv, msg.content, msg.messageId)} />
              ))}
            </div>
            <Composer conv={conv} sending={inbox.sending} onSend={inbox.send} />
          </>
        )}
      </main>
    </div>
  );
}
```

---

### Bước 6: Trang `Omnichannel Customer Simulator` – Ngày 5–6

Simulator là **công cụ nội bộ của nhóm** nên **bắt buộc đăng nhập** (dùng chung `App.jsx`). Nó gọi Webhook **công khai** như một kênh ngoài (không gửi `Authorization`) và mở WebSocket (bằng ticket) để hiển thị phản hồi của nhân viên.

Giao diện gồm:
1. **Chọn kênh mô phỏng:** 🧡 Shopee (`shopee`), 💙 Zalo (`zalo`), 💜 Website LiveChat (`webchat`) – tiêu đề trang ghi rõ **"MÔ PHỎNG"**.
2. **Thông tin khách:** tên, `customerId` (vd `shopee_user_889`), `externalMessageId` (tự sinh nhưng cho phép sửa tay), nội dung.
3. **Tự động gắn `sentAtMs: Date.now()`** vào mỗi payload (dùng đo độ trễ đầu-cuối ở bài test hiệu năng của Member 5).
4. **Nút `🔁 Bắn lặp lại cùng Message ID`:** gửi **2 request liên tiếp cùng `customerId` + cùng `externalMessageId`**. Khóa idempotency ở backend là `kênh#customerId#externalMessageId`, nên nếu 2 request khác `customerId` thì sẽ KHÔNG bị coi là trùng. Kết quả đúng: trên màn hình nhân viên chỉ có **1 tin**.
5. **Nút `💥 Gửi Payload Lỗi (Test DLQ)`:** chỉ hiển thị khi `VITE_ENABLE_FAULT_UI=true`. Gửi `{..., forceError: true}`. Backend chỉ xử lý cờ này khi `ENABLE_FAULT_INJECTION=true` (Member 5 bật tạm thời khi test rồi tắt); nếu không, tin được xử lý như tin thường. Test DLQ mất khoảng 2–3 phút mới thấy tin ở `omni-inbound-dlq`.
6. **Khung "Phản hồi của nhân viên":** nhận `OUTBOUND_MESSAGE` qua WebSocket, chỉ hiện tin có `conversationId === CONV#<kênh>#<customerId>` đang giả lập.

```jsx
// FILE: src/views/SimulatorView.jsx
import { useEffect, useRef, useState } from "react";
import { connectRealtime, sendWebhook } from "../services/apiClient.js";

const CHANNELS = [
  { id: "shopee", label: "🧡 Shopee Chat (Mô phỏng)" },
  { id: "zalo", label: "💙 Zalo OA (Mô phỏng)" },
  { id: "webchat", label: "💜 Website LiveChat (Mô phỏng)" },
];
const FAULT_UI = import.meta.env.VITE_ENABLE_FAULT_UI === "true";
const rid = () => `sim_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

export default function SimulatorView() {
  const [channel, setChannel] = useState("shopee");
  const [customerId, setCustomerId] = useState("shopee_user_889");
  const [customerName, setCustomerName] = useState("Trần Thị Bích - Khách Shopee (Mô phỏng)");
  const [externalMessageId, setExternalMessageId] = useState(rid());
  const [text, setText] = useState("Áo này còn size M không shop?");
  const [log, setLog] = useState([]);
  const [replies, setReplies] = useState([]);
  const convRef = useRef("");
  convRef.current = `CONV#${channel}#${customerId}`;

  useEffect(() => {
    const rt = connectRealtime({
      onEvent: (evt) => {
        if (evt.event !== "OUTBOUND_MESSAGE" || !evt.message) return;
        if (evt.message.conversationId !== convRef.current) return;
        setReplies((prev) =>
          prev.some((m) => m.messageId === evt.message.messageId)
            ? prev.map((m) => (m.messageId === evt.message.messageId ? evt.message : m))
            : [...prev, evt.message]
        );
      },
    });
    return () => rt.close();
  }, []);

  const note = (s) => setLog((l) => [`${new Date().toLocaleTimeString()} ${s}`, ...l].slice(0, 20));
  const payload = (extra = {}) => ({ externalMessageId, customerId, customerName, text, sentAtMs: Date.now(), ...extra });

  async function send(extra, label) {
    try {
      const r = await sendWebhook(channel, payload(extra));
      note(`${label}: ${r.status}`);
    } catch (e) {
      note(`${label} LỖI ${e.status || ""}: ${e.message}`);
    }
  }

  async function sendNormal() {
    await send({}, "Gửi");
    setExternalMessageId(rid()); // lần sau tự sinh ID mới
  }

  async function sendDuplicate() {
    // 2 request liên tiếp CÙNG customerId + CÙNG externalMessageId
    await send({}, "Gửi #1");
    await send({}, "Gửi #2 (trùng)");
  }

  return (
    <div className="grid flex-1 grid-cols-2 gap-4 overflow-y-auto p-4">
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Giả lập khách hàng – MÔ PHỎNG (không phải kênh thật)</h2>
        <div className="flex gap-2">
          {CHANNELS.map((c) => (
            <button key={c.id} className={`rounded border p-2 ${channel === c.id ? "bg-blue-100 font-bold" : ""}`}
                    onClick={() => setChannel(c.id)}>{c.label}</button>
          ))}
        </div>
        <input className="w-full rounded border p-2" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Tên khách" />
        <input className="w-full rounded border p-2" value={customerId} onChange={(e) => setCustomerId(e.target.value)} placeholder="customerId" />
        <input className="w-full rounded border p-2" value={externalMessageId} onChange={(e) => setExternalMessageId(e.target.value)} placeholder="externalMessageId (sửa tay được)" />
        <textarea className="w-full rounded border p-2" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <button className="rounded bg-blue-600 px-3 py-2 text-white" onClick={sendNormal}>Gửi</button>
          <button className="rounded border px-3 py-2" onClick={sendDuplicate}>🔁 Bắn lặp lại cùng Message ID (Test chống trùng)</button>
          {FAULT_UI && (
            <button className="rounded border border-red-500 px-3 py-2 text-red-600" onClick={() => send({ forceError: true }, "Payload lỗi")}>
              💥 Gửi Payload Lỗi (Test DLQ)
            </button>
          )}
        </div>
        <ul className="text-xs text-slate-600">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">Phản hồi của nhân viên (qua WebSocket)</h2>
        {replies.length === 0 && <p className="text-sm text-slate-400">Chưa có phản hồi cho {convRef.current}</p>}
        {replies.map((m) => (
          <div key={m.messageId} className="my-1 rounded bg-green-50 p-2 text-sm">
            <b>{m.senderName}:</b> {m.content}
          </div>
        ))}
      </section>
    </div>
  );
}
```

---

### Bước 7: Chặn Build Nhầm Mock Lên Production – Ngày 7

Nếu bản build đưa lên CloudFront vẫn chạy Mock thì "Production không khớp Architecture" (bị cắt 50% điểm Architecture). Thêm kiểm tra tự động trước mỗi lần `npm run build`:

`package.json` (phần `scripts`):
```json
{
  "scripts": {
    "dev": "vite",
    "prebuild": "node scripts/check-env.mjs",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

```javascript
// FILE: scripts/check-env.mjs
// Dừng build nếu cấu hình production sai (đang để mock hoặc thiếu URL/Cognito).
import fs from "node:fs";
import path from "node:path";

function parseEnvFile(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith("#")) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

// Thứ tự ưu tiên giống Vite ở mode production (sau ghi đè trước)
const root = process.cwd();
const files = [".env", ".env.local", ".env.production", ".env.production.local"];
const env = Object.assign({}, ...files.map((f) => parseEnvFile(path.join(root, f))));
for (const [k, v] of Object.entries(process.env)) if (k.startsWith("VITE_")) env[k] = v;

const errors = [];
if (env.VITE_USE_MOCK !== "false") errors.push('VITE_USE_MOCK phải là "false" khi build production');
for (const k of ["VITE_REST_API_URL", "VITE_WS_URL", "VITE_COGNITO_USER_POOL_ID", "VITE_COGNITO_CLIENT_ID"]) {
  if (!env[k] || /xxxx|yyyy/i.test(env[k])) errors.push(`Thiếu hoặc còn là placeholder: ${k}`);
}
try {
  const api = new URL(env.VITE_REST_API_URL);
  if (api.protocol !== "https:" || !api.hostname.endsWith(".cloudfront.net") || api.pathname.replace(/\/$/, "") !== "/prod") {
    errors.push("REST URL baseline phải là HTTPS CloudFront /prod của đúng môi trường");
  }
} catch { errors.push("VITE_REST_API_URL không hợp lệ"); }
if (env.VITE_WS_URL && !env.VITE_WS_URL.startsWith("wss://")) errors.push("VITE_WS_URL phải bắt đầu bằng wss://");
if (env.VITE_ENABLE_FAULT_UI === "true") console.warn("⚠️  VITE_ENABLE_FAULT_UI=true: nút test DLQ sẽ hiện trên bản build này.");

if (errors.length) {
  console.error("❌ check-env thất bại:\n - " + errors.join("\n - "));
  process.exit(1);
}
console.log("✅ check-env OK – cấu hình build hợp lệ; cần kiểm tra endpoint thực tế sau deploy.");
```

Quy trình build gửi Member 4:
1. Điền giá trị thật vào `.env.production.local`.
2. `npm run build` (tự chạy `check-env`). Nén thư mục `dist/` gửi Member 4 upload lên `S3 + CloudFront`.
3. Mở link CloudFront: góc trên **không** được hiện `🟡 Local Mock Mode`. Nếu hiện → build sai.

> Khi Member 4 đã có domain CloudFront, hãy báo Member 3/4 đặt `ALLOWED_ORIGIN` của các Lambda về đúng domain đó (thay cho `*`).

---

## 4. Checklist bàn giao bước 1–3

- [ ] Fixtures/mockBackend/hợp đồng chia sẻ với Hoài Nam và Trung Nam; có nhãn Local Mock khi dùng mock.
- [ ] Nhận Cognito IDs từ Vi và đăng nhập thật; nhận REST public qua CloudFront và WS URL từ Duy, chọn đúng môi trường.
- [ ] Portal/Simulator đủ lọc/phân trang/phân công/409/trạng thái/retry/nhãn mô phỏng; WS reconnect và tải bù lịch sử.
- [ ] Build VITE_USE_MOCK=false qua check-env, gửi dist/source version cho Duy; kiểm tra trên URL CloudFront thật và CORS.
- [ ] Bật VITE_ENABLE_AI chỉ khi endpoint AI thực sự được triển khai; nguồn Bedrock/fallback hiển thị đúng. Nếu chưa làm thì tắt tùy chọn, không ghi AI đã chạy.
- [ ] Ảnh cấu hình/UI/Network và hướng dẫn VI/EN ghi khi làm; gửi raw performance samples và phần demo cho Trung Nam.

## Bàn giao v3 bổ sung

- [ ] `VITE_REST_API_URL` = `PUBLIC_API_BASE_URL` qua CloudFront `/prod`; Network không gọi REST origin trực tiếp. WS và Cognito vẫn trực tiếp như kiến trúc.
- [ ] Không có origin secret/webhook secret/bot token trong `VITE_*`, build, ảnh hoặc logs. Code guard chỉ ở backend; client không tự thêm origin header.
- [ ] Hash navigation, lỗi 401/403/409/5xx hiển thị đúng; đổi login không nhận response cache cũ.
- [ ] `clientSentAtMs` dùng cùng đồng hồ cho đo E2E; ghi cả timeout/lỗi, không suy luận cold chỉ vì để idle.
- [ ] Bản manual và CDK test có build/config riêng; giữ đúng phiên bản source để so sánh.
