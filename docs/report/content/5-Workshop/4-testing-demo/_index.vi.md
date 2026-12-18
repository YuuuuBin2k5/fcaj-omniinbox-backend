---
title: "Kiểm thử & Demo"
date: 2026-12-18
weight: 4
chapter: false
pre: " <b> 5.4. </b> "
draft: true
params:
  owner: "Trung Nam"
  contributors: []
  report_section: "5.4"
---

Trong phần này, bạn sẽ theo dõi một tin nhắn từ lúc gửi đến khi Portal nhận được sự kiện WebSocket, kiểm tra lịch sử sau khi tải lại và đối chiếu kết quả với CloudWatch. Nhóm dùng môi trường `manual-demo` tại **Asia Pacific (Sydney)** (`ap-southeast-2`), stage `prod`. Telegram là kênh thật. WebChat, Shopee và Zalo là các kênh **mô phỏng**.

## 1. Kết quả kiểm thử trên AWS

Ngày 18/12/2026, nhóm chạy bộ kiểm thử luồng tin nhắn R1812 trên frontend #14 (`7c272ab`) qua CloudFront. Trong 17 bài Playwright, **13 PASS, 0 FAIL và 4 BLOCKED**. Bốn bài còn lại cần hội thoại QA phù hợp trên AWS. Các phép đo hiệu năng và kiểm tra bảo mật có kết quả riêng.

| Mục | Kết quả mong đợi | Kết quả ghi nhận |
| --- | --- | --- |
| [5.4.1. Luồng tin nhắn](1-message-flow/) | Nhận và trả lời đúng hội thoại, đồng bộ lịch sử khi kết nối lại, giữ nháp khi đổi chủ. | Portal tải bù tin bị lỡ qua REST và nhận tin mới qua WebSocket. Khi ca đổi chủ, API trả `409` và Portal giữ nháp. Trên #14, cả ba kênh mô phỏng hiển thị câu hỏi trước phản hồi. |
| [5.4.2. Bảo mật và phân quyền](2-auth-access-security/) | Giới hạn truy cập qua CloudFront, xác thực REST và kiểm tra vé WebSocket. | E01–E05 đạt. REST thiếu token trả `401`. Vé WebSocket hợp lệ nhận `PONG`, vé dùng lại hoặc hết hạn bị từ chối. Webhook Telegram thiếu hoặc sai secret trả `403`. |
| [5.4.3. Chống trùng, retry và DLQ](3-deduplication-retry-dlq/) | Gửi trùng chỉ lưu một tin. Tin lỗi vào DLQ sau các lần thử lại và có thể phục hồi. | HN-19 ghi nhận Reply và Replay cùng `messageId`, lịch sử vẫn có ba tin. Trong hai lượt ngày 14/12, mỗi tin lỗi được nhận năm lần trước khi vào DLQ. Cả hai tác vụ redrive đều `COMPLETED`. |
| [5.4.4. Hiệu năng và video demo](4-performance-demo-video/) | Ghép từng yêu cầu WebChat với sự kiện nhận tại Portal và đối chiếu thời lượng Lambda. | R1810 trên frontend #11 (`976d013`) ghép đủ 20/20 tin gửi tuần tự. p95 REST là 641,8 ms. p95 từ lúc gửi đến Portal là 1.505 ms, so với 700 ms ở lượt R1809. |

## 2. Cách đối chiếu minh chứng

1. **Kiểm tra tin đã lưu.** Mở hai phiên Cognito độc lập. Đối chiếu sự kiện trên Portal với lịch sử đọc lại qua REST. Phản hồi `QUEUED` xác nhận yêu cầu đã vào hàng đợi. Dùng `messageId` để kiểm tra tin xuất hiện đúng một lần.
2. **Kiểm tra cảnh báo.** So sánh **History** trong CloudWatch với **Timestamp** trong email SNS. Ngày 14/12, Normalizer Alarm chuyển sang `ALARM` lúc 21:21:47 và 22:29:47 (UTC+7). Hộp thư nhận đủ hai thông báo. Nhóm tạo DLQ Alarm ngày 17/12 nên cần xác minh riêng cảnh báo này.
3. **Đọc số đo.** Dùng CSV của tab gửi cho REST và CSV của Portal nhận cho WebSocket. Tính p50 và p95 riêng cho từng lượt. Trong 40 dòng Lambda `REPORT` của R1810, có 37 mẫu warm và 3 mẫu cold. Hai phép đo phía trình duyệt có thể chồng lấp.

## 3. Các trường hợp cần xác minh thêm

- **Dữ liệu QA cho R1812.** MF-06 cần một tin `FAILED` đủ điều kiện retry. MF-08 cần hội thoại cũ thiếu thuộc tính `version`. MF-11 cần hai hội thoại riêng có tin `SENDING` và `UNKNOWN`.
- **MF-10 (GAP C).** Giao diện đã đạt. Cần đối chiếu log AWS để xác nhận tin đến được lưu sau khi Outbound đọc phiên bản hội thoại và trước khi ghi xong kết quả gửi. Kiểm tra lại số tin chưa đọc sau lần ghi này.
- **Bàn giao.** Bổ sung minh chứng Cognito, phân công và rà soát dữ liệu nhạy cảm ở mục 5.4.2, email của DLQ Alarm ở mục 5.4.3 và liên kết video demo hoàn chỉnh ở mục 5.4.4.
