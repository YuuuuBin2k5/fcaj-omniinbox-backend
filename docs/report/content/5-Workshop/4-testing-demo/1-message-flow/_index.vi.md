---
title: "Luồng tin nhắn"
date: 2026-12-18
weight: 1
chapter: false
pre: " <b> 5.4.1 </b> "
draft: true
params:
  owner: "Nhật Anh"
  contributors: ["Duy","Trung Nam"]
  report_section: "5.4.1"
---

<!-- Chủ trì: Nhật Anh. Phối hợp: Duy, Trung Nam.
Đã cập nhật kết quả kiểm thử Telegram thật hai chiều và WebSocket thời gian thực ngày 18/12/2026 của Duy trên bản FE PR #11 (976d013).
Phần kiểm thử các kênh mô phỏng (WebChat, Shopee, Zalo) và E2E tổng hợp do Nhật Anh và Trung Nam bổ sung.
Ảnh: static/images/5-Workshop/5-4-1/ (tính từ docs/report).
-->

## Mục tiêu

Xác minh luồng tin nhắn hai chiều từ đầu đến cuối trên môi trường AWS `manual-demo` (Sydney `ap-southeast-2`, CloudFront `dm57eupshw0mv.cloudfront.net`, FE PR #11 `976d013`): nhận tin Telegram thật qua webhook → SQS → Normalizer → DynamoDB & đẩy thời gian thực qua WebSocket lên Portal, nhân viên nhận ca/cập nhật hội thoại (`CONVERSATION_UPDATED`) và gửi phản hồi ngược lại cho khách trên Telegram (`OUTBOUND`, `deliveredVia: "telegram"`).

## Kết quả kiểm thử

| Mã/kịch bản | Điều kiện và đầu vào | Kết quả mong đợi | Kết quả thực tế (18/12/2026) | Minh chứng |
| --- | --- | --- | --- | --- |
| **MF-TG-01 – Telegram thật chiều đến (Inbound)** | Nhắn tin `TEST` từ ứng dụng Telegram tới bot đã đăng ký webhook qua CloudFront | Tin lưu `OmniMessages` (`direction: INBOUND`, `status: RECEIVED`) và hiển thị tức thì trên Portal (`Telegram · Thật`) | **Đạt:** Portal hiển thị tin `TEST` (`06:02`, `Telegram · Thật`) và `OmniMessages` ghi nhận `INBOUND` / `RECEIVED` lúc `2026-12-17T23:02:51.000Z` | `5-4-1/01-telegram-inbound-portal-realtime.png`, `5-4-1/03-telegram-two-way-dynamodb-messages.png` |
| **MF-TG-02 – Cập nhật hội thoại thời gian thực (`CONVERSATION_UPDATED`)** | Nhân viên đăng nhập Cognito, mở kết nối WebSocket (`wss://.../prod?ticket=...`) và thao tác nhận ca / cập nhật hội thoại trên Portal | WebSocket đẩy frame JSON `{"event":"CONVERSATION_UPDATED",...}` tới client đang mở | **Đạt:** DevTools Network → WS Messages nhận frame `CONVERSATION_UPDATED` chứa `assignedAgent`, `status`, `unreadCount` lúc `06:05:15.460` | `5-4-1/02-websocket-conversation-updated.png` |
| **MF-TG-03 – Telegram thật chiều đi (Outbound)** | Trả lời `Reply` từ Portal cho hội thoại Telegram thật | `omni-outbound-sender` gửi qua Telegram Bot API và ghi `OmniMessages` (`direction: OUTBOUND`, `status: SENT`, `deliveredVia: "telegram"`) | **Đạt:** `OmniMessages` ghi nhận `OUTBOUND` / `SENT` / `deliveredVia: "telegram"` / `content: "Reply"` lúc `2026-12-17T23:04:04.311Z` | `5-4-1/03-telegram-two-way-dynamodb-messages.png` |
| **MF-SIM – Kênh mô phỏng (WebChat / Shopee / Zalo) & E2E** | TODO (Nhật Anh & Trung Nam bổ sung trong cửa sổ bật `ALLOW_SIMULATOR`) | TODO | Chưa bổ sung | TODO |

## Minh chứng và kết luận

Các ảnh chụp ngày 18/12/2026 xác nhận luồng **Telegram thật hai chiều** (inbound từ app Telegram lên Portal và outbound từ Portal về Telegram) cùng cơ chế đẩy sự kiện **WebSocket `CONVERSATION_UPDATED`** hoạt động ổn định trên môi trường AWS Sydney với bản FE PR #11 (`976d013`). Phần kiểm thử các kênh mô phỏng (`WebChat`, `Shopee`, `Zalo`) và kịch bản E2E tổng hợp sẽ được Nhật Anh bổ sung khi mở cửa sổ bật `ALLOW_SIMULATOR`.

![Portal OmniInbox hiển thị tin nhắn Telegram thật chiều đến (TEST) trên bản FE PR #11](/images/5-Workshop/5-4-1/01-telegram-inbound-portal-realtime.png)

![DevTools WebSocket Messages ghi nhận sự kiện CONVERSATION_UPDATED thời gian thực](/images/5-Workshop/5-4-1/02-websocket-conversation-updated.png)

![Truy vấn DynamoDB OmniMessages xác nhận cả hai chiều INBOUND và OUTBOUND (deliveredVia: telegram, status: SENT)](/images/5-Workshop/5-4-1/03-telegram-two-way-dynamodb-messages.png)

## Lỗi thực tế và cách xử lý

Chưa ghi nhận lỗi chức năng trong đợt kiểm thử Telegram thật hai chiều và WebSocket ngày 18/12/2026.
