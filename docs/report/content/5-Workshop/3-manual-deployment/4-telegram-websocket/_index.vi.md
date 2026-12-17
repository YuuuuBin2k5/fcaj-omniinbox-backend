---
title: "Telegram & WebSocket"
date: 2026-12-09
weight: 4
chapter: false
pre: " <b> 5.3.4 </b> "
draft: true
params:
  owner: "Duy"
  contributors: ["Hoài Nam","Nhật Anh"]
  report_section: "5.3.4"
---

## Mục tiêu

Kết nối Telegram với OmniInbox theo hai chiều và cập nhật hội thoại trên giao diện qua WebSocket. Nhóm chọn Sydney (`ap-southeast-2`) cho bản demo thủ công. Các ảnh ghi nhận phần đã triển khai tại Sydney. Trước khi tích hợp, đối chiếu Cognito, SSM, bốn bảng DynamoDB, SQS và năm Lambda lõi tại cùng Region, rồi đồng bộ ARN IAM và nội dung Region ở mục 5.1–5.2 với Vi và Hoài Nam.

## Các bước đã thực hiện

1. **Chuẩn bị bot.** Tạo bot qua BotFather và kiểm tra nhận, gửi bằng Telegram Bot API trước khi tích hợp AWS. Trên tài khoản nhóm, lưu token trong Parameter Store tại `/omniinbox/prod/telegram_bot_token` dưới dạng `SecureString` bậc Standard. Ảnh bàn giao cho mục 5.3.1 ghi nhận phiên bản 3 với giá trị được ẩn.

   ![Tạo bot qua BotFather](/images/5-Workshop/5-3-4/01-telegram-botfather-bot-created.png)
2. **Tạo Lambda WebSocket.** Tạo `omni-ws-handler` với Node.js 22.x, arm64, bộ nhớ 256 MB, timeout 10 giây, handler `index.handler` và role `omni-ws-role`. Đặt `IDEMPOTENCY_TABLE=OmniIdempotency` để dùng vé và `WS_CONNECTIONS_TABLE=OmniWSConnections` để lưu kết nối. Sau khi deploy code, gọi Lambda với sự kiện `$connect` không có ticket và nhận `401 Missing ticket`.

   ![Màn hình tạo Lambda WebSocket](/images/5-Workshop/5-3-4/04-lambda-ws-handler-create-form.png)
3. **Tạo WebSocket API.** Trong API Gateway, tạo `OmniInbox-WebSocket-API` với biểu thức `$request.body.action`. Gắn `$connect`, `$disconnect` và `$default` vào cùng Lambda. Bật two-way communication trên `$default` để client có thể nhận phản hồi từ Lambda, rồi deploy lại stage `prod`. Ở **Stages → prod → Default route settings**, đặt rate **20 request/giây** và burst **40**. Cấu hình throttling này còn chờ xác nhận trên Console.

   ![Cấu hình biểu thức chọn route](/images/5-Workshop/5-3-4/20-websocket-create-api-route-selection-expression.png)

   ![Thêm ba route mặc định](/images/5-Workshop/5-3-4/21-websocket-create-predefined-routes.png)

   ![Đặt tên stage prod](/images/5-Workshop/5-3-4/24-websocket-create-prod-stage.png)
4. **Kiểm thử và bàn giao.** Dùng `wscat` kết nối tới URL `wss://…/prod` không kèm ticket và nhận HTTP `401` như mong đợi. Bàn giao URL WebSocket cho frontend, endpoint quản lý `https://…/prod` cho backend và API ID cho người cấu hình IAM. Ảnh kiểm thử qua API Gateway đã được chuẩn bị để ghép vào mục 5.4.2.
5. **Chuẩn bị Lambda outbound.** Tạo `omni-outbound-sender` với bộ nhớ 256 MB và timeout 15 giây, rồi lưu sáu biến môi trường cho DynamoDB, SSM và WebSocket. Ảnh cấu hình nằm bên dưới. Gói code có origin guard, cấu hình origin của frontend và kiểm thử gửi thật vẫn đang chờ tích hợp.

   ![Màn hình tạo Lambda outbound](/images/5-Workshop/5-3-4/06-lambda-outbound-sender-create-form.png)

   ![Chọn cập nhật code từ gói ZIP](/images/5-Workshop/5-3-4/18-lambda-code-update-zip-menu.png)

   ![Hộp thoại chọn gói ZIP](/images/5-Workshop/5-3-4/19-lambda-code-update-zip-dialog.png)

![Runtime Node.js 22.x và kiến trúc arm64 của Lambda outbound](/images/5-Workshop/5-3-4/14-lambda-outbound-sender-runtime-node22-arm64.png)

## Kiểm thử sau khi tích hợp

- **WebSocket.** Khi hai bảng DynamoDB và `POST /ws-ticket` sẵn sàng, đăng nhập và lấy vé mới. Kết nối với vé đó, gửi `{"action":"ping"}` và kiểm tra `{"event":"PONG"}`. Thử kết nối lần nữa bằng vé đã dùng, rồi thử riêng một vé mới chưa dùng đã quá hạn 60 giây. Cả hai trường hợp phải bị từ chối. Kiểm tra thêm rằng frontend dùng vé mới khi kết nối lại.
- **Telegram và outbound.** Khi CloudFront/WAF ở mục 5.3.6 và luồng nhận tin đã sẵn sàng, đăng ký webhook tại `https://<cloudfront-domain>/prod/webhook/telegram` với `secret_token` khớp Parameter Store. Kiểm tra URL bằng `getWebhookInfo`, rồi gửi một tin thử từ Telegram và trả lời từ portal. Ghi nhận cả tin đến giao diện và phản hồi nhận được trên Telegram.

## Minh chứng và kết luận

Ảnh ngày 09/12/2026 ghi nhận cấu hình Lambda và API WebSocket. Kết quả đã xác nhận trên endpoint AWS là từ chối kết nối thiếu vé. Ca kết nối bằng vé hợp lệ, PONG, reconnect và luồng Telegram hai chiều qua AWS cần được ghi sau khi chạy thực tế.

![Cấu hình Lambda WebSocket](/images/5-Workshop/5-3-4/01-omni-ws-handler-config.png)

![Biến môi trường Lambda WebSocket](/images/5-Workshop/5-3-4/02-omni-ws-handler-env.png)

![Execution role của Lambda WebSocket](/images/5-Workshop/5-3-4/03-omni-ws-handler-role.png)

![Ba route WebSocket](/images/5-Workshop/5-3-4/01-websocket-routes.png)

![Phản hồi hai chiều trên route mặc định](/images/5-Workshop/5-3-4/02-websocket-default-two-way.png)

### Cấu hình và phiên bản cần xác minh trên AWS

Ảnh hiện có xác nhận role `omni-ws-role` đã được gắn và hiển thị quyền CloudWatch Logs. Bổ sung ảnh **IAM → Roles → omni-ws-role → Permissions → omni-ws-permissions** hoặc phần DynamoDB trong Lambda. Kiểm tra quyền `PutItem` và `DeleteItem` trên `OmniWSConnections`, cùng `DeleteItem` trên `OmniIdempotency`. Đối chiếu ARN theo Sydney.

Chụp **Code → Runtime settings** của hai hàm để xác nhận Node.js 22.x, arm64 và `index.handler`, cùng **Configuration → Permissions** để xác nhận role outbound. Ghi commit hoặc checksum ZIP thực tế của `omni-ws-handler` sau khi đối chiếu gói đã triển khai. Với `omni-outbound-sender`, ghi phiên bản sau khi tải gói có origin guard lên. Hiện chưa xác minh được phiên bản mã đã triển khai của hai hàm.

![Cấu hình Lambda outbound](/images/5-Workshop/5-3-4/04-omni-outbound-sender-config.png)

![Biến môi trường Lambda outbound](/images/5-Workshop/5-3-4/05-omni-outbound-sender-env.png)

## Lỗi thực tế và cách xử lý

Chưa ghi nhận lỗi phát sinh ở bước dựng ban đầu. HTTP 401 khi thiếu ticket là kết quả mong đợi.
