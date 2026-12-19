# R1812 · Telegram hai chiều trên frontend #14

**MF-01 và MF-02 đạt trên AWS Sydney ngày 18/12/2026.** Bản CloudFront `7c272ab`, REST stage `prod`, WebSocket Sydney và Telegram Desktop. [Kết quả các bài khác](5-4-1-manual-2026-12-18-R1812.md) · [E01–E05](5-3-5-manual-2026-12-18-edge-7c272ab.md) · [Sáu frame WebSocket](5-4-1-manual-2026-12-18-telegram-7c272ab.csv).

Giờ bên dưới là UTC+7. CSV ghi giờ UTC khi Chromium nhận frame. `messageHash14` là 14 ký tự đầu SHA-256 của `messageId`. Dùng mã đầy đủ trong bộ nhớ để kiểm tra tính duy nhất. Không dùng thời gian máy khách và thời gian AWS để tính độ trễ.

## Phương pháp

- Dùng bản sao tạm của [bộ Playwright AWS](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/tree/7c272abbc822b615d032222dd658bf69f4382d75/e2e-aws) với một worker, không retry, không trace, không video. Giữ kiểm tra manifest, giới hạn ghi và tiêu chí hai bài. Bổ sung quan sát frame Chromium, kiểm tra lịch sử ở cả hai phiên và chụp riêng vùng QA.
- A và B đăng nhập bằng hai tài khoản Cognito trên hai ngữ cảnh Chromium. Tại B, mở thêm một socket chỉ nghe với vé `clientType=simulator` để kiểm tra cách ly kênh. Không mở giao diện Simulator hoặc gửi webhook mô phỏng. Phân biệt từng socket theo loại vé. Kiểm tra kết nối trước lúc gửi và trước khi tải lại.
- Dùng lại chat riêng của bot đã xác nhận bằng các mã QA cũ. Lúc 21:27:37, A trả ca về hàng chờ qua một PATCH có điều kiện theo phiên bản, chủ ca và mốc tin cuối. Ca chuyển từ `IN_PROGRESS` phiên bản 6 sang `OPEN` phiên bản 7, chưa có chủ, 0 chưa đọc. Phép thử không bao phủ việc tạo một hội thoại hoàn toàn mới.

## Quan sát

| Bài | Giờ nhận tại A | Giờ nhận tại B | Sự kiện | Phiên bản | Chưa đọc |
| --- | --- | --- | --- | ---: | ---: |
| MF-01 | 21:28:06.123 | 21:28:06.119 | `NEW_MESSAGE`, `INBOUND`, `RECEIVED` | 8 | 1 |
| MF-02 | 21:29:25.736 | 21:29:25.750 | `NEW_MESSAGE`, `INBOUND`, `RECEIVED` | 9 | 2 |
| MF-02 | 21:29:30.093 | 21:29:30.094 | `OUTBOUND_MESSAGE`, `OUTBOUND`, `SENT` | 11 | 0 |

Mỗi sự kiện có đúng một frame khớp trên mỗi Portal. Socket chỉ nghe tại B nhận 0 sự kiện của ca này trong cửa sổ quan sát. Lần đối chiếu cuối diễn ra lúc 21:28:09.531 cho MF-01 và 21:29:33.241 cho MF-02, trước khi tải lại. Các kết nối bắt tay HTTP 101.

1. **MF-01 đạt, Playwright 31.437 ms.** Gửi mã QA mới thứ nhất từ Telegram. Hai Portal tải lại độc lập, mỗi bên thấy đúng một tin khớp mã ở phiên bản 8.
2. **MF-02 đạt, Playwright 41.913 ms.** Gửi mã thứ hai vào cùng chat. A trả lời một lần. Một POST `/prod/messages/reply` trả 200, `SENT`, `deliveredVia=telegram`. [Telegram Desktop](../static/images/5-Workshop/5-4-1/02-telegram-desktop-14.png) hiển thị đúng một phản hồi. Sau tải lại, hai Portal đều có đủ ba tin mới, mỗi tin một bong bóng. Ca thuộc A, `IN_PROGRESS`, phiên bản 11 và 0 chưa đọc. Đọc lại lúc 21:29:50 xác nhận cùng chủ ca, phiên bản và dấu đọc.

Ảnh [Portal](../static/images/5-Workshop/5-4-1/02-telegram-portal-14.png) được chụp bổ sung khi A đọc lại lúc 21:31:37. Kiểm tra cả ba mã tin khớp với frame. Hai phản hồi cũ ở đầu ảnh đã làm mờ. Hai thời lượng Playwright gồm đăng nhập, thao tác và chờ người gửi.

## Đối chiếu AWS

Trong khoảng 14:27:57–14:29:52 UTC, access log của API Gateway ghi 2 POST webhook thành công và 1 POST trả lời thành công. CloudWatch Logs có 2 dòng REPORT của Ingest, 2 của Normalizer và 1 của Outbound. Ánh xạ SQS đến Normalizer đang bật. Trong mỗi phút 14:28 và 14:29 UTC, hàng đợi có Sum bằng 1 cho từng metric `NumberOfMessagesSent`, `NumberOfMessagesReceived` và `NumberOfMessagesDeleted`.

Số liệu hạ tầng được đối chiếu theo thời gian. Không đọc trực tiếp hàng đợi hay truy vấn bảng DynamoDB trong lượt này. Kiểm tra lịch sử qua REST. Lúc 21:25:51 và 21:31:06, Ingest đều có `ALLOW_SIMULATOR=false`, `REQUIRE_SIMULATOR_AUTH=true`. Không thay đổi cấu hình hoặc phát hành lại.

Sau khi ghép hai kết quả với 11 bài trên cùng phiên bản, R1812 ghi **13 PASS, 0 FAIL, 4 BLOCKED**. Còn MF-06 `FAILED`, MF-08 thiếu `version` và hai ca MF-11 `SENDING`, `UNKNOWN`.
