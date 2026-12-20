---
title: "Kiểm thử & Demo"
date: 2026-12-18
weight: 4
chapter: false
pre: " <b> 5.4. </b> "
draft: false
params:
  owner: "Trung Nam"
  contributors: []
  report_section: "5.4"
---

Trong phần này, bạn sẽ theo dõi một tin nhắn từ lúc gửi đến khi Portal nhận được sự kiện WebSocket, kiểm tra lịch sử sau khi tải lại và đối chiếu kết quả với CloudWatch. Nhóm dùng môi trường `manual-demo` tại **Asia Pacific (Sydney)** (`ap-southeast-2`), stage `prod`. Telegram là kênh thật. WebChat, Shopee và Zalo là các kênh **mô phỏng**.

**[Xem video demo OmniInbox trên YouTube](https://www.youtube.com/watch?v=oyU8aZz6aiY)** · 16:32

**[Mở OmniInbox trên CloudFront](https://dm57eupshw0mv.cloudfront.net/)**. Để vào hộp thư nhân viên, bạn cần tài khoản do nhóm cấp. Bạn có thể xem [ảnh Portal và kết quả kiểm thử hai chiều](1-message-flow/) mà không cần đăng nhập.

## 1. Kết quả kiểm thử trên AWS

Ngày 18/12/2026, bộ kiểm thử R1812 trên frontend #14 (`7c272ab`) qua CloudFront đạt [**17/17 bài Playwright**](../../../evidence/5-4-1-manual-2026-12-18-R1812-final.csv). Kết quả này bao gồm 11 kịch bản luồng tin nhắn từ MF-01 đến MF-11. Các phép đo hiệu năng và kiểm tra bảo mật được đánh giá riêng.

| Mục | Kết quả mong đợi | Kết quả ghi nhận |
| --- | --- | --- |
| [5.4.1. Luồng tin nhắn](1-message-flow/) | Nhận và trả lời đúng hội thoại, đồng bộ lịch sử khi kết nối lại, giữ nháp khi đổi chủ. | Portal tải bù tin bị lỡ qua REST và nhận tin mới qua WebSocket. Khi ca đổi chủ, API trả `409` và Portal giữ nháp. Trên #14, cả ba kênh mô phỏng hiển thị câu hỏi trước phản hồi. |
| [5.4.2. Bảo mật và phân quyền](2-auth-access-security/) | Giới hạn truy cập qua CloudFront, xác thực REST và kiểm tra vé WebSocket. | E01–E05 đạt. REST thiếu token trả `401`. Vé WebSocket hợp lệ nhận `PONG`, vé dùng lại hoặc hết hạn bị từ chối. Webhook Telegram thiếu hoặc sai secret trả `403`. |
| [5.4.3. Chống trùng, retry và DLQ](3-deduplication-retry-dlq/) | Gửi trùng chỉ lưu một tin. Tin lỗi vào DLQ sau các lần thử lại và có thể phục hồi. | HN-19 ghi nhận Reply và Replay cùng `messageId`, lịch sử vẫn có ba tin. Trong hai lượt ngày 14/12, mỗi tin lỗi được nhận năm lần trước khi vào DLQ. Cả hai tác vụ redrive đều `COMPLETED`. |
| [5.4.4. Đo hiệu năng WebChat](4-performance-demo-video/) | Ghép từng yêu cầu WebChat với sự kiện nhận tại Portal và đối chiếu thời lượng Lambda. | R1810 trên frontend #11 (`976d013`) ghép đủ 20/20 tin gửi tuần tự. p95 REST là 641,8 ms. p95 từ lúc gửi đến Portal là 1.505 ms, so với 700 ms ở lượt R1809. |

**MF-08 đạt 3/3.** Lúc 21:55 ngày 18/12 (UTC+7), nhóm kiểm tra hội thoại WebChat mô phỏng tạo ngày 15/12. Bản ghi DynamoDB ban đầu thiếu thuộc tính `version`, còn REST trả về `0`. Portal A gửi đúng một PATCH nhận ca với `expectedVersion=0`. API trả HTTP 200 và `version=1`. Portal B nhận `CONVERSATION_UPDATED` qua WebSocket. Sau khi tải lại, hai phiên cùng hiển thị đúng người phụ trách, trạng thái `OPEN`, một tin chưa đọc và một bong bóng. Lịch sử không thay đổi.

**MF-06 đạt 1/1.** Trên WebChat mô phỏng, Portal gửi đúng một POST reply với `retryOfMessageId` trỏ đến tin `FAILED`. Sự kiện WebSocket `OUTBOUND_MESSAGE` và lịch sử sau khi tải lại cùng ghi nhận `SENT` với mã tin gốc. Portal chỉ hiển thị một bong bóng cho tin đi. Hội thoại chuyển từ `OPEN` sang `IN_PROGRESS`, phiên bản tăng từ 1 lên 3 và số tin chưa đọc giảm từ 1 xuống 0.

**MF-11 trên #14 · 3/3 đạt.** Ngoài ca đổi người phụ trách, nhóm kiểm tra hai hội thoại WebChat có tin ở trạng thái `SENDING` và `UNKNOWN`. Trong mỗi bài, Portal tải lại lịch sử bằng GET, giữ nguyên mã tin và trạng thái, chỉ hiển thị một bong bóng cho tin đi và không gửi POST reply.

**[Kiểm tra lại MF-11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/49b9341f83b828a36ffd2dec39b110954646d7e8/docs/report/evidence/5-4-1-manual-2026-12-19-MF11-ccd188e.json) · 19/12/2026.** Sau khi sửa tên kênh trên frontend #15 (`ccd188e`), nhóm dùng bộ kiểm thử #16 (`005e715`) chạy lại hai ca WebChat `SENDING` và `UNKNOWN`. Cả hai đều đạt. Sau khi làm mới, GET lịch sử trả `200`, mỗi tin giữ nguyên `messageId` và trạng thái, chỉ có một bong bóng và không có nút thử lại. Ca `UNKNOWN` hiển thị đúng WebChat. Portal không gửi POST reply trong cả hai ca. Lượt này không chạy lại ca đổi người phụ trách và không cộng vào 17 bài R1812.

**[E03 qua CloudFront](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/49b9341f83b828a36ffd2dec39b110954646d7e8/docs/report/evidence/5-3-5-manual-2026-12-19-E03-Telegram.md) · 19/12/2026.** Hai GET tới `/index.html` dùng cùng `User-Agent`. Query 12 byte nhận `200`, query 2.049 byte nhận `403`. CloudWatch ghi nhận một lượt chặn của `SizeRestrictions_QUERYSTRING` trong mỗi lần thử. Ảnh lúc 09:26 (UTC+7) ghi lại cấu hình ba rule. Lúc 09:30, nhóm xác minh lại với hai rule sau khi bỏ rule tùy chỉnh, giữ `NoUserAgent_HEADER` ở `Count`. Lượt sau không có ảnh riêng.

## 2. Cách đối chiếu minh chứng

1. **Kiểm tra tin đã lưu.** Mở hai phiên Cognito độc lập. Đối chiếu sự kiện trên Portal với lịch sử đọc lại qua REST. Phản hồi `QUEUED` xác nhận yêu cầu đã vào hàng đợi. Dùng `messageId` để kiểm tra tin xuất hiện đúng một lần.
2. **Kiểm tra cảnh báo.** So sánh **History** trong CloudWatch với **Timestamp** trong email SNS. Ngày 14/12, Normalizer Alarm chuyển sang `ALARM` lúc 21:21:47 và 22:29:47 (UTC+7). Hộp thư nhận đủ hai thông báo.
3. **Đọc số đo.** Dùng CSV của tab gửi cho REST và CSV của Portal nhận cho WebSocket. Tính p50 và p95 riêng cho từng lượt. Trong 40 dòng Lambda `REPORT` của R1810, có 37 mẫu warm và 3 mẫu cold. Hai phép đo phía trình duyệt có thể chồng lấp.

## 3. Khắc phục sự cố và bài học kinh nghiệm

### Portal hiển thị phản hồi trước câu hỏi

**Triệu chứng.** Trên bản frontend #11, nhân viên mở lại hội thoại WebChat và thấy câu trả lời nằm trên câu hỏi của khách. Shopee và Zalo cũng gặp lỗi này. Cùng một hội thoại, Simulator hiển thị đúng thứ tự.

**Ảnh và dữ liệu đối chiếu.** Trong ảnh WebChat dưới đây, hãy đọc hai tin từ trên xuống. Khi đối chiếu lịch sử qua REST, nhóm thấy `createdAt` của phản hồi muộn hơn câu hỏi 4.194 ms, trong khi thời gian trong khóa của phản hồi lại sớm hơn 713 ms.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-portal.png" alt="Portal #11 hiển thị phản hồi WebChat phía trên câu hỏi của khách" >}}

**Nguyên nhân gốc.** Portal dùng thời gian trong khóa tin nhắn để sắp xếp. Với tin gửi đi, mốc này lấy từ đồng hồ máy gửi. Simulator dùng `createdAt`, nên hai giao diện xếp cùng một cặp tin theo hai thứ tự khác nhau.

**Cách sửa và kiểm tra lại.** Nhóm sửa Portal để sắp xếp theo `createdAt` trong [frontend PR #14](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/14). Lúc 20:46 ngày 18/12/2026 (UTC+7), nhóm mở lại cả ba hội thoại qua CloudFront trên bản `7c272ab`. Cả ba đều hiển thị câu hỏi trước phản hồi. Mỗi hội thoại có hai `messageId` khác nhau và một phản hồi ở trạng thái `SENT`.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-14.png" alt="Portal #14 hiển thị câu hỏi WebChat trước phản hồi sau khi tải lại" >}}

**Bài học.** Khi kiểm thử luồng hai chiều, hãy tải lại hội thoại rồi kiểm tra riêng số tin, thứ tự và trạng thái gửi. Nếu chỉ đếm đủ hai tin và kiểm tra `SENT`, bạn sẽ bỏ sót lỗi này.

## 4. Phạm vi của kết quả kiểm thử {#gap-c}

- **MF-10 trên Portal, ngày 18/12.** Sau khi đồng bộ, lịch sử có hai tin đến và một tin đi. Hội thoại có `version=4` và `unreadCount=1`. Lượt này xác nhận giao diện hiển thị đúng lịch sử. Hai mốc xử lý cách nhau 627 ms chưa đủ để xác định thứ tự ghi trên backend.
- **GAP C trên DynamoDB, ngày 19/12 — Đạt.** Trong một hội thoại WebChat riêng tại Sydney, chương trình kiểm thử tắt phát WebSocket và chèn tin đến thứ hai sau khi Outbound đọc phiên bản 1, nhận ca và nhận lại phiên bản 2 từ `UpdateCommand`, rồi lưu phản hồi ở trạng thái `SENDING`. Normalizer ghi tin mới, đưa hội thoại lên phiên bản 3 với hai tin chưa đọc. DynamoDB từ chối giao dịch đầu tiên của Outbound vì điều kiện phiên bản không còn đúng. Outbound đọc lại hội thoại và ghi thành công ở lần thứ hai.

  Hội thoại chuyển sang `IN_PROGRESS` với `version=4`, giữ `unreadCount=2` và nội dung xem trước của tin đến thứ hai. Lịch sử có hai tin đến và đúng một tin đi ở trạng thái `SENT`. Cả hai bản ghi chống trùng đều ở trạng thái `DONE`. [Xem thứ tự giao dịch theo giờ UTC](../../../evidence/5-4-gap-c-sydney-2026-12-19.csv). Phép thử cô lập này được tính riêng, ngoài 17 bài Playwright của R1812.
- **Phạm vi cảnh báo.** Hai email ngày 14/12 xác nhận việc gửi cảnh báo lỗi Normalizer. Ngày 19/12, hộp thư nhận thêm cảnh báo từ DLQ Alarm trong một lượt kiểm thử riêng. Xem [kết quả đối chiếu email và lịch sử Alarm](3-deduplication-retry-dlq/#sns-history).
- **Bảo mật và phân quyền.** [Mục 5.4.2](2-auth-access-security/) trình bày kết quả của từng phép thử. Kết quả 17/17 của luồng tin nhắn chưa đủ để kết luận về toàn bộ cấu hình Cognito, quyền nhận ca hay dữ liệu nhạy cảm trong log.
