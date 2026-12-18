---
title: "Telegram & WebSocket"
date: 2026-12-18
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
3. **Tạo WebSocket API.** Trong API Gateway, tạo `OmniInbox-WebSocket-API` với biểu thức `$request.body.action`. Gắn `$connect`, `$disconnect` và `$default` vào cùng Lambda. Bật two-way communication trên `$default` để client có thể nhận phản hồi từ Lambda, rồi deploy lại stage `prod`. Ở **Stages → prod**, đã cấu hình throttling **Rate 20 request/giây** và **Burst 40**, đồng thời bật **CloudWatch logs** (`Errors and info logs`), tắt **Data tracing** (tránh ghi ticket trong query string), và bật **Custom access logging** định dạng JSON trỏ tới log group `/aws/apigateway/omniinbox-ws-api-prod` (retention 7 ngày).

   ![Cấu hình biểu thức chọn route](/images/5-Workshop/5-3-4/20-websocket-create-api-route-selection-expression.png)

   ![Thêm ba route mặc định](/images/5-Workshop/5-3-4/21-websocket-create-predefined-routes.png)

   ![Đặt tên stage prod](/images/5-Workshop/5-3-4/24-websocket-create-prod-stage.png)

   ![Cấu hình CloudWatch logs và Custom access logging cho stage prod](/images/5-Workshop/5-3-4/27-websocket-prod-logs-and-tracing-edit.png)

   ![Stage prod sau khi bật throttling Rate 20 Burst 40 và access logging](/images/5-Workshop/5-3-4/28-websocket-prod-stage-throttling-and-logging.png)
4. **Kiểm thử và bàn giao.** Dùng `wscat` kết nối tới URL `wss://…/prod` không kèm ticket và nhận HTTP `401` như mong đợi. Bàn giao URL WebSocket cho frontend, endpoint quản lý `https://…/prod` cho backend và API ID cho người cấu hình IAM. Ảnh kiểm thử qua API Gateway đã được chuẩn bị để ghép vào mục 5.4.2.
5. **Chuẩn bị Lambda outbound.** Tạo `omni-outbound-sender` với bộ nhớ 256 MB và timeout 15 giây, rồi lưu đủ bảy biến môi trường cho DynamoDB, SSM (`TELEGRAM_TOKEN_SSM_PATH`, `ORIGIN_VERIFY_PARAM`), WebSocket và `ALLOWED_ORIGIN` theo domain CloudFront (`https://dm57eupshw0mv.cloudfront.net`). Hàm đã triển khai gói code kèm `origin-guard.mjs` (đồng bộ về repo ở PR #7 `3e995b1`) và gắn role `omni-outbound-role` với quyền `execute-api:ManageConnections` cho `zfvwpb2tz1/prod/POST/@connections/*`. Ảnh cấu hình nằm bên dưới.

   ![Màn hình tạo Lambda outbound](/images/5-Workshop/5-3-4/06-lambda-outbound-sender-create-form.png)

   ![Chọn cập nhật code từ gói ZIP](/images/5-Workshop/5-3-4/18-lambda-code-update-zip-menu.png)

   ![Hộp thoại chọn gói ZIP](/images/5-Workshop/5-3-4/19-lambda-code-update-zip-dialog.png)

![Runtime Node.js 22.x và kiến trúc arm64 của Lambda outbound](/images/5-Workshop/5-3-4/14-lambda-outbound-sender-runtime-node22-arm64.png)
6. **Đăng ký Telegram webhook qua CloudFront.** Trên AWS CloudShell tại `ap-southeast-2`, đọc trực tiếp `/omniinbox/prod/telegram_bot_token` và `/omniinbox/prod/webhook_secret` từ Parameter Store vào biến phiên (không in ra màn hình) để gọi `setWebhook` tới `https://dm57eupshw0mv.cloudfront.net/prod/webhook/telegram` với `allowed_updates: ["message"]`. Kết quả `getWebhookInfo` xác nhận đúng URL CloudFront, `pending_update_count: 0` và không có `last_error_message`, sau đó `unset` toàn bộ biến nhạy cảm.

   ![Đăng ký webhook Telegram qua CloudFront và xác minh bằng getWebhookInfo trên CloudShell](/images/5-Workshop/5-3-4/07-telegram-setwebhook-and-info.png)

## Kiểm thử sau khi tích hợp

- **WebSocket.** Các ca kiểm thử kết nối thiếu vé (`401`), lấy vé từ `POST /prod/ws-ticket` và gửi `{"action":"ping"}` nhận `{"event":"PONG"}`, dùng lại vé đã tiêu thụ (`401`), và dùng vé quá hạn 60 giây (`401`) đã đạt và được lưu bằng chứng tại mục 5.4.2; luồng đẩy `CONVERSATION_UPDATED` thời gian thực lên Portal được ghi nhận tại mục 5.4.1.
- **Telegram và outbound.** Webhook qua CloudFront (`https://dm57eupshw0mv.cloudfront.net/prod/webhook/telegram`) đã được đăng ký, xác minh bằng `getWebhookInfo` ở trên, kiểm thử từ chối thiếu/sai secret (`403`) tại mục 5.4.2, và kiểm thử luồng nhắn tin hai chiều thật (`INBOUND` / `OUTBOUND`, `deliveredVia: "telegram"`, `status: "SENT"`) tại mục 5.4.1.

## Minh chứng và kết luận

Ảnh ngày 09/12/2026, 17/12/2026 và 18/12/2026 xác nhận đầy đủ cấu hình Lambda, IAM role theo Sydney, API WebSocket (throttling 20/40, access logging), `ALLOWED_ORIGIN` + `origin-guard.mjs` trên outbound và đăng ký webhook Telegram qua CloudFront. Toàn bộ kiểm thử WebSocket ticket, bảo mật biên E01–E05 + WH-01 (mục 5.4.2) và luồng Telegram hai chiều thật (mục 5.4.1) đều đã đạt.

![Cấu hình Lambda WebSocket](/images/5-Workshop/5-3-4/01-omni-ws-handler-config.png)

![Biến môi trường Lambda WebSocket](/images/5-Workshop/5-3-4/02-omni-ws-handler-env.png)

![Execution role của Lambda WebSocket](/images/5-Workshop/5-3-4/03-omni-ws-handler-role.png)

![Ba route WebSocket](/images/5-Workshop/5-3-4/01-websocket-routes.png)

![Phản hồi hai chiều trên route mặc định](/images/5-Workshop/5-3-4/02-websocket-default-two-way.png)

### Xác minh IAM, Runtime và mã nguồn đã triển khai trên AWS

Các ảnh bổ sung bên dưới (đã che AWS Account ID) xác nhận:
- `omni-ws-handler` chạy **Node.js 22.x**, **arm64**, handler `index.handler`, SHA256 gói triển khai `ebeITun61E1LFtRLkAf9itkgcqRE0S6Fm/qdmVH6588=`; role `omni-ws-role` có đúng quyền `PutItem`/`DeleteItem` trên `OmniWSConnections` và `DeleteItem` trên `OmniIdempotency` tại Sydney (`ap-southeast-2`).
- `omni-outbound-sender` chạy **Node.js 22.x**, **arm64**, gắn role `omni-outbound-role` với quyền `execute-api:ManageConnections` giới hạn đúng ARN `zfvwpb2tz1/prod/POST/@connections/*`, và có tệp `origin-guard.mjs` cạnh `index.mjs` (đồng bộ repo ở PR #7 `3e995b1`).

![Code properties, SHA256 và Runtime Node.js 22.x arm64 của omni-ws-handler](/images/5-Workshop/5-3-4/09-lambda-ws-handler-code-properties-node22-arm64.png)

![Quyền DynamoDB của omni-ws-role trên OmniWSConnections và OmniIdempotency tại Sydney](/images/5-Workshop/5-3-4/10-lambda-ws-handler-role-dynamodb-permissions.png)

![Cấu hình Lambda outbound](/images/5-Workshop/5-3-4/04-omni-outbound-sender-config.png)

![Biến môi trường Lambda outbound](/images/5-Workshop/5-3-4/05-omni-outbound-sender-env.png)

![Quyền execute-api:ManageConnections của omni-outbound-role trên WebSocket API Sydney](/images/5-Workshop/5-3-4/15-lambda-outbound-sender-role-manage-connections.png)

![Mã nguồn omni-outbound-sender trên AWS Lambda kèm tệp origin-guard.mjs](/images/5-Workshop/5-3-4/17-lambda-outbound-sender-source-with-origin-guard-file.png)

## Lỗi thực tế và cách xử lý

Chưa ghi nhận lỗi phát sinh ở bước dựng ban đầu. HTTP 401 khi thiếu ticket là kết quả mong đợi.
