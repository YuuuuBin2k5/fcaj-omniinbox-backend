---
title: "Telegram & WebSocket"
date: 2026-12-18
weight: 4
chapter: false
pre: " <b> 5.3.4 </b> "
draft: false
params:
  owner: "Duy"
  contributors: ["Hoài Nam","Nhật Anh"]
  report_section: "5.3.4"
---

## Mục tiêu

Kết nối Telegram với OmniInbox theo hai chiều và cập nhật hội thoại trên giao diện qua WebSocket. Bản demo thủ công của nhóm dùng Sydney (`ap-southeast-2`); ảnh và giá trị cố định bên dưới là minh chứng triển khai. Trước khi tích hợp, xác nhận Cognito, SSM, bốn bảng DynamoDB, SQS và các Lambda lõi của bạn cùng Region. Dùng ARN role và tên tài nguyên đã tạo ở mục 5.1–5.3.2.

## Các bước đã thực hiện

1. **Chuẩn bị bot.** Tạo bot qua BotFather và kiểm tra nhận, gửi bằng Telegram Bot API trước khi tích hợp AWS. Trong tài khoản của bạn, lưu token vào Parameter Store dưới dạng `SecureString` bậc Standard; dùng đường dẫn tham số được tham chiếu bởi `TELEGRAM_TOKEN_SSM_PATH`. Ảnh chuẩn bị cho mục 5.3.1 ghi lại phiên bản tham số của nhóm với giá trị được ẩn.

   ![Tạo bot qua BotFather](/images/5-Workshop/5-3-4/01-telegram-botfather-bot-created.png)
2. **Tạo Lambda WebSocket.** Tạo `omni-ws-handler` với Node.js 22.x, arm64, bộ nhớ 256 MB, timeout 10 giây, handler `index.handler` và role `omni-ws-role`. Đặt `IDEMPOTENCY_TABLE=OmniIdempotency` để dùng vé và `WS_CONNECTIONS_TABLE=OmniWSConnections` để lưu kết nối. Sau khi deploy code, gọi Lambda với sự kiện `$connect` không có ticket và nhận `401 Missing ticket`.

   ![Màn hình tạo Lambda WebSocket](/images/5-Workshop/5-3-4/04-lambda-ws-handler-create-form.png)
3. **Tạo WebSocket API.** Trong API Gateway, tạo `OmniInbox-WebSocket-API` với biểu thức `$request.body.action`. Gắn `$connect`, `$disconnect` và `$default` vào cùng Lambda. Bật two-way communication trên `$default` để client có thể nhận phản hồi từ Lambda, rồi deploy lại stage `prod`. Ở **Stages → prod**, đã cấu hình throttling **Rate 20 request/giây** và **Burst 40**, đồng thời bật **CloudWatch logs** (`Errors and info logs`), tắt **Data tracing** (tránh ghi ticket trong query string), và bật **Custom access logging** định dạng JSON trỏ tới log group `/aws/apigateway/omniinbox-ws-api-prod` (retention 7 ngày).

   ![Cấu hình biểu thức chọn route](/images/5-Workshop/5-3-4/20-websocket-create-api-route-selection-expression.png)

   ![Thêm ba route mặc định](/images/5-Workshop/5-3-4/21-websocket-create-predefined-routes.png)

   ![Đặt tên stage prod](/images/5-Workshop/5-3-4/24-websocket-create-prod-stage.png)

   ![Cấu hình CloudWatch logs và Custom access logging cho stage prod](/images/5-Workshop/5-3-4/27-websocket-prod-logs-and-tracing-edit.png)

   ![Stage prod sau khi bật throttling Rate 20 Burst 40 và access logging](/images/5-Workshop/5-3-4/28-websocket-prod-stage-throttling-and-logging.png)
4. **Xác minh API.** Dùng URL WebSocket của bạn (`wss://<api-id>.execute-api.<region>.amazonaws.com/<stage>`) và endpoint quản lý (`https://<api-id>.execute-api.<region>.amazonaws.com/<stage>`) trong cấu hình frontend và biến môi trường Lambda tương ứng. Tìm API ID và stage trong API Gateway. Trong lần thử của nhóm, kết nối thiếu ticket trả HTTP `401`; hãy kiểm tra lại trên môi trường của bạn và ghi kết quả.
5. **Chuẩn bị Lambda outbound.** Nếu chưa tạo ở mục 5.3.3, tạo `omni-outbound-sender` với bộ nhớ 256 MB và timeout 15 giây. Đặt biến môi trường theo tên bảng DynamoDB, đường dẫn tham số SecureString, endpoint quản lý WebSocket và CloudFront origin của bạn. Dùng tên biến và policy role ở mục 5.3.3, thay API ID, stage, Region và ARN riêng của tài khoản. Ảnh bên dưới ghi nhận lần triển khai của nhóm; domain CloudFront và API ID chỉ là ví dụ.

   ![Màn hình tạo Lambda outbound](/images/5-Workshop/5-3-4/06-lambda-outbound-sender-create-form.png)

   ![Chọn cập nhật code từ gói ZIP](/images/5-Workshop/5-3-4/18-lambda-code-update-zip-menu.png)

   ![Hộp thoại chọn gói ZIP](/images/5-Workshop/5-3-4/19-lambda-code-update-zip-dialog.png)

![Runtime Node.js 22.x và kiến trúc arm64 của Lambda outbound](/images/5-Workshop/5-3-4/14-lambda-outbound-sender-runtime-node22-arm64.png)
6. **Đăng ký Telegram webhook qua CloudFront.** Trong AWS CloudShell cùng Region, đặt `TELEGRAM_TOKEN_SSM_PATH` và `WEBHOOK_SECRET_SSM_PATH` thành đường dẫn SecureString đã cấu hình ở 5.3.1. Dùng `aws ssm get-parameter --with-decryption` để đọc từng giá trị vào biến shell, không in giá trị ra màn hình. Gọi Telegram `setWebhook` tới `https://<cloudfront-domain-cua-ban>/prod/webhook/telegram`, truyền `secret_token` bằng webhook secret và `allowed_updates` bằng `["message"]`. Telegram gửi giá trị này trong header `X-Telegram-Bot-Api-Secret-Token`; Ingest từ chối request nếu header không khớp. Gọi `getWebhookInfo` để xác minh URL và kiểm tra lỗi giao tin, sau đó xóa các biến shell. Ảnh ghi URL và kết quả của nhóm; hãy dùng domain và đường dẫn tham số của bạn.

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
