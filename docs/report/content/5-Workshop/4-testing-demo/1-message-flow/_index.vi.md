---
title: "Luồng tin nhắn"
date: 2026-12-08
weight: 1
chapter: false
pre: " <b> 5.4.1 </b> "
draft: true
params:
  owner: "Nhật Anh"
  contributors: ["Duy","Trung Nam"]
  report_section: "5.4.1"
---

<!-- TRẠNG THÁI MỤC 5.4.1: Đã chuẩn hóa hợp đồng kiểm thử và 34/34 unit test trên Local Mock; CHƯA chạy kiểm thử đầu-cuối (end-to-end) trên môi trường AWS thật (ap-southeast-2).
Chủ trì: Nhật Anh. Phối hợp: Duy, Trung Nam.
Ảnh minh chứng thật lưu tại: static/images/5-Workshop/5-4-1/ (tính từ docs/report). Giữ draft: true cho tới khi chạy đầy đủ và điền kết quả thật. -->

## Mục tiêu

Kiểm chứng toàn bộ vòng đời xử lý tin nhắn đầu-cuối (end-to-end) của **OmniInbox** trên môi trường **AWS Sydney (`ap-southeast-2`)** qua URL CloudFront thật (`VITE_USE_MOCK=false`), phân biệt rõ:

- **Đã kiểm tra ở Local Mock:** các quy tắc nghiệp vụ client-side (phân tách theo `conversationId`, thứ tự sự kiện `NEW_MESSAGE`/`OUTBOUND_MESSAGE`, khóa gửi khi khác người phụ trách `409`, thử lại tin `FAILED`, khử trùng theo `messageId`, `sentAtMs`, `cache: "no-store"`) đã vượt qua `34/34` unit test ở repo frontend.
- **Chưa kiểm thử trên AWS thật:** luồng Telegram hai chiều ngoài Internet, 3 kênh mô phỏng Shopee/Zalo/WebChat đi qua CloudFront + WAF -> API Gateway -> SQS -> DynamoDB -> WebSocket, và hành vi reconnect khi rớt mạng thật.

## Điều kiện tiên quyết trước khi chạy test

- **Từ Vi:** Cognito `omniinbox-agent-pool` và 2 tài khoản `agent.minh@omniinbox.local`, `agent.lan@omniinbox.local` ở trạng thái `Confirmed`.
- **Từ Hoài Nam & Duy:** hoàn tất REST API (`5.3.3`), Telegram Bot + WebSocket (`5.3.4`), S3 + CloudFront + WAF + Origin Guard (`5.3.6`, đã qua E01–E05), `ALLOW_SIMULATOR=true` trên `omni-webhook-ingest`, và `ALLOWED_ORIGIN` đặt theo domain CloudFront thật.
- **Từ Nhật Anh & Duy:** bản build frontend `VITE_USE_MOCK=false` đã deploy lên CloudFront.
- **Từ Trung Nam:** bật CloudWatch Logs (`retention 7 ngày`) để đối chiếu log cùng thời điểm thực hiện từng kịch bản.

## Kế hoạch và bảng kết quả kiểm thử

| Mã/kịch bản | Điều kiện và đầu vào | Kết quả mong đợi | Kết quả thực tế | Minh chứng |
| --- | --- | --- | --- | --- |
| **MF-01** Telegram nhận tin thật (Inbound) | Tài khoản Telegram cá nhân nhắn tới Bot thật của nhóm; Portal đang đăng nhập `agent.minh` trên URL CloudFront. | Tin xuất hiện real-time trên Portal với nhãn `telegram` (không gắn Mô phỏng), trạng thái hội thoại `OPEN`, `unreadCount` tăng, log `omni-webhook-ingest` & `omni-message-normalizer` sạch. | Chưa thực hiện trên AWS | Dự kiến: `01-telegram-inbound-e2e.png` |
| **MF-02** Telegram trả lời 2 chiều (Outbound) | Từ Portal trên CloudFront, `agent.minh` mở hội thoại `MF-01` và gửi câu trả lời; kèm test tin nhắn dài/có dấu tiếng Việt. | Điện thoại nhận được tin nhắn thật từ Bot; bản ghi trong `OmniMessages` có `deliveredVia: "telegram"`, `status: "SENT"`, hội thoại chuyển `IN_PROGRESS` và gán `agent.minh`. | Chưa thực hiện trên AWS | Dự kiến: `02-telegram-outbound-phone.png` |
| **MF-03** 3 kênh mô phỏng Shopee / Zalo / WebChat | Mở tab `#simulator` trên CloudFront, lần lượt gửi 1 tin cho mỗi kênh `shopee`, `zalo`, `webchat` (có kèm `sentAtMs`); nhân viên trả lời từ Portal. | Cả Portal và khung "Phản hồi của nhân viên" trong Simulator cập nhật real-time; mọi hội thoại gắn nhãn **`Mô phỏng`**, DB ghi `deliveredVia: "simulator"` và **không** gọi ra Telegram API. | Chưa thực hiện trên AWS | Dự kiến: `03-simulator-channels-badge.png` |
| **MF-04** Chống trùng tin nhắn (Idempotency) | Trong `#simulator`, bấm nút **Bắn lặp lại cùng Message ID** (2 `POST` liên tiếp cùng `channel`, `customerId`, `externalMessageId`); lặp lại thêm 1 lần với `customerId` khác. | Cặp request trùng chỉ tạo **1 tin nhắn duy nhất** trên Portal (`OmniIdempotency` chặn lần 2); cặp khác `customerId` tạo bình thường thành **2 tin**. | Chưa thực hiện trên AWS *(logic khóa `kênh#customerId#msgId` đã pass unit test local)* | Dự kiến: `04-idempotency-dedup.png` + log CloudWatch `[IDEMPOTENCY]` |
| **MF-05** Chống giành việc (Optimistic Locking `409`) | Mở 2 trình duyệt: Tab 1 (`agent.minh`) và Tab 2 (`agent.lan`) cùng nhìn thấy hội thoại `unassigned`. Tab 1 bấm nhận trước, sau đó Tab 2 bấm nhận khi chưa tải lại. | Tab 1 nhận `200 OK`; Tab 2 nhận `409 ASSIGNMENT_CONFLICT`, giao diện báo rõ tên người đã nhận (`agent.minh`) và đồng bộ lại trạng thái mới nhất. | Chưa thực hiện trên AWS *(hành vi reducer đã pass unit test local)* | Dự kiến: `05-assignment-conflict-409.png` |
| **MF-06** Thử lại tin gửi lỗi (`FAILED` -> `SENT`) | Tạo tình huống gửi Telegram thất bại tạm thời (hoặc lỗi cấu hình tạm theo kịch bản kiểm soát) rồi khắc phục và bấm **Thử lại** (`retryOfMessageId`). | Lần đầu UI hiện `FAILED` (hội thoại giữ mở, không xóa `unreadCount`); sau khi bấm **Thử lại**, cập nhật **cùng `messageId`** thành `SENT` không sinh tin nhắn trùng. | Chưa thực hiện trên AWS *(state update đã pass unit test local)* | Dự kiến: `06-retry-failed-message.png` |
| **MF-07** WebSocket reconnect & đồng bộ bù | Đang mở Portal trên CloudFront, ngắt mạng tạm (Offline trong DevTools) 10 giây và gửi thêm 1 tin từ Simulator/Telegram, sau đó bật lại mạng. | UI chuyển trạng thái nối lại, tự xin vé mới qua `POST /ws-ticket`, nối lại `wss://...` thành công và `onResync()` kéo đủ tin bị lỡ về khung chat. | Chưa thực hiện trên AWS | Dự kiến: `07-ws-reconnect-resync.png` |

## Minh chứng và kết luận

- **Trạng thái hiện tại:** Bộ unit test xử lý state, khử trùng `messageId`, `409`, `cache: "no-store"` và `mockBackend` đã đạt `34/34` tại local; **chưa thực hiện kiểm thử end-to-end trên AWS Sydney (`ap-southeast-2`)**, nên chưa có dữ liệu đo độ trễ hoặc ảnh/video thực tế để kết luận đạt cho mục `5.4.1`.
- **Quy tắc bàn giao cho bước 5.4.4 (với Trung Nam):** Khi chạy các kịch bản `MF-01`..`MF-07` trên AWS thật, mở Simulator và Portal trên **cùng một máy (cùng đồng hồ)** để `clientSentAtMs` đo đúng độ trễ tới lúc nhận `NEW_MESSAGE` qua WebSocket, xuất CSV từ `LatencyTracker` vào `docs/report/evidence/`, ghi nhận đầy đủ cả timeout/lỗi (không suy luận cold start chỉ vì để idle). Mọi ảnh chụp màn hình và Network log phải che `ID token`, `ticket`, `chat_id` nhạy cảm trước khi đưa vào `static/images/5-Workshop/5-4-1/`.

## Lỗi thực tế và cách xử lý

Chưa ghi nhận lỗi trên môi trường AWS thật (chưa thực hiện kiểm thử E2E trực tuyến).
