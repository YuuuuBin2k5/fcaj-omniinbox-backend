---
title: "Bảo mật & phân quyền"
date: 2026-12-18
weight: 2
chapter: false
pre: " <b> 5.4.2 </b> "
draft: false
params:
  owner: "Vi"
  contributors: ["Trung Nam","Hoài Nam","Duy"]
  report_section: "5.4.2"
---

<!-- Chủ trì: Vi. Phối hợp: Trung Nam, Hoài Nam, Duy.
Đã cập nhật kết quả kiểm thử thực tế ngày 17/12/2026 của Duy (E01, E02, E04, E05 và WebSocket ticket) cùng E03 từ mục 5.3.6.
Ảnh: static/images/5-Workshop/5-4-2/ (tính từ docs/report).
-->

## Mục tiêu

Xác minh các lớp bảo mật biên và xác thực của OmniInbox trên môi trường `manual-demo` (Sydney `ap-southeast-2`, CloudFront `E39MR637G1IOL4` / `dm57eupshw0mv.cloudfront.net`): bảo vệ S3 riêng tư qua OAC, định tuyến API không cache qua CloudFront + WAF, chặn truy cập trực tiếp vào API Gateway origin bằng `X-Omni-Origin-Verify`, xác thực WebSocket bằng vé dùng một lần (TTL 60 giây), và phân quyền Cognito.

## Kết quả kiểm thử

| Mã/kịch bản | Điều kiện và đầu vào | Kết quả mong đợi | Kết quả thực tế | Minh chứng |
| --- | --- | --- | --- | --- |
| **E01 – S3 riêng tư & OAC** | `GET` trực tiếp URL S3 `omniinbox-frontend-sydney-k7m2.../index.html` vs `GET https://dm57eupshw0mv.cloudfront.net/index.html` | S3 trực tiếp `403 Forbidden`; CloudFront OAC `200 OK` | **Đạt:** Direct S3 trả `HTTP/1.1 403 Forbidden`; CloudFront OAC trả `HTTP/1.1 200 OK` (`X-Cache: RefreshHit from cloudfront`) | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **E02 – Routing `/prod/*` qua CloudFront** | `GET https://dm57eupshw0mv.cloudfront.net/prod/conversations` kèm Cognito ID Token hợp lệ | `200 OK`, `Content-Type: application/json` | **Đạt:** Trả `HTTP/1.1 200 OK`, `Content-Type: application/json` | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **E03 – AWS WAF Block** | GET `/index.html` · cùng `User-Agent` · `SizeRestrictions_QUERYSTRING` | 12 B → 200 · 2049 B → 403 · CloudWatch `BlockedRequests` | **Đạt** (19/12/2026) | [Biên bản E03 và Telegram](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/49b9341f83b828a36ffd2dec39b110954646d7e8/docs/report/evidence/5-3-5-manual-2026-12-19-E03-Telegram.md) |
| **E04 – Chặn truy cập trực tiếp API origin** | `GET https://38524anc63.execute-api.ap-southeast-2.amazonaws.com/prod/conversations` có Cognito ID Token hợp lệ nhưng thiếu header `X-Omni-Origin-Verify` | `403 Forbidden`, `Cache-Control: no-store` | **Đạt:** Trả `HTTP/1.1 403 Forbidden`, `Content-Type: application/json`, `Cache-Control: no-store` | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **E05 – API không cache & giữ nguyên mã lỗi JSON** | Gọi `GET /prod/conversations` có token và thiếu token qua CloudFront | Có token không bị cache (`Miss from cloudfront`, `no-store`); thiếu token trả `401 Unauthorized` JSON, không rewrite thành `200` HTML | **Đạt:** Có token trả `Cache-Control: no-store`, `X-Cache: Miss from cloudfront`; thiếu token trả `HTTP/1.1 401 Unauthorized`, `Content-Type: application/json`, `X-Cache: Error from cloudfront` | `5-4-2/04-edge-e01-e02-e04-e05.png` |
| **WS-01 – Kết nối thiếu ticket** | `wscat -c wss://zfvwpb2tz1.execute-api.ap-southeast-2.amazonaws.com/prod` (không có `?ticket=`) | Bị từ chối `401` | **Đạt:** Trả `Unexpected server response: 401` | `5-4-2/03-websocket-missing-ticket-401.png` |
| **WS-02 – Ticket hợp lệ & `ping`/`PONG`** | Lấy ticket từ `POST /prod/ws-ticket` (có Cognito ID Token) → kết nối `wss://.../prod?ticket=<t1>` → gửi `{"action":"ping"}` | Kết nối thành công (`Connected`) và nhận `{"event":"PONG"}` | **Đạt:** `Connected`, nhận `< {"event":"PONG"}` | `5-4-2/05-websocket-ticket-valid-reuse-expired.png` |
| **WS-03 – Dùng lại ticket đã tiêu thụ** | Kết nối lần 2 bằng chính `<t1>` | Bị từ chối `401` (vé chỉ dùng 1 lần) | **Đạt:** `error: Unexpected server response: 401` | `5-4-2/05-websocket-ticket-valid-reuse-expired.png` |
| **WS-04 – Ticket quá hạn 60 giây** | Lấy ticket mới `<t2>`, chờ 65 giây rồi kết nối `wss://.../prod?ticket=<t2>` | Bị từ chối `401` (kiểm tra hạn trong Lambda) | **Đạt:** `error: Unexpected server response: 401` | `5-4-2/05-websocket-ticket-valid-reuse-expired.png` |
| **WH-01 – Telegram Webhook thiếu / sai secret** | `POST https://dm57eupshw0mv.cloudfront.net/prod/webhook/telegram` thiếu header và sai giá trị `X-Telegram-Bot-Api-Secret-Token` | Bị `omni-webhook-ingest` từ chối `403 Forbidden`, `application/json`, `Cache-Control: no-store` | **Đạt (18/12/2026):** Cả hai trường hợp trả `HTTP/2 403`, `content-type: application/json`, `cache-control: no-store`, body `{"ok":false,"error":"Forbidden"}` | `5-4-2/06-telegram-webhook-invalid-secret-403.png` |
| **CloudWatch Logs** | Rà soát 5 Log Group Lambda, 2 Access Log và 2 Execution Log của API Gateway tại Sydney. | Log không chứa giá trị xác thực hoặc toàn bộ event. | Không có sự kiện nào trong 32.294 sự kiện khớp với các mẫu đã kiểm tra. | [Thống kê theo Log Group](../../../../evidence/5-4-2-cloudwatch-2026-12-19.csv) |

**Quyền nhận ca và gửi phản hồi.** Sau khi đăng nhập, hai nhân viên có thể cùng thao tác trên một hội thoại. Xem [MF-05](../1-message-flow/#mf-05-hai-nhân-viên-cùng-nhận-ca) ở mục 5.4.1 để đối chiếu hai yêu cầu nhận ca đồng thời và [MF-11](../1-message-flow/#mf-11-kết-quả-gửi-chưa-xác-định) để kiểm tra cách Portal xử lý bản nháp khi hội thoại đổi người phụ trách.

**Phạm vi rà soát log.** Từ 16:10:39 ngày 12/12 đến trước 16:10:39 ngày 19/12/2026 (UTC+7), 9 Log Group ghi nhận 9.236 sự kiện Lambda, 2.623 sự kiện Access Log và 20.435 sự kiện Execution Log. Các mẫu tìm kiếm bao gồm JWT, token, secret, ticket, khóa truy cập, cấu trúc event đầy đủ và nội dung yêu cầu hoặc phản hồi.

Tại thời điểm kiểm tra, cả hai API ở stage `prod` đều tắt Data tracing. API Handler, WebSocket Handler và Outbound Sender chỉ có log do Lambda tự sinh trong khoảng đo. Kết quả chỉ áp dụng cho các sự kiện còn lưu và các mẫu đã dùng.

**Thời hạn lưu.** Tám Log Group lưu log trong 7 ngày, bao gồm Access Log của WebSocket. Riêng Execution Log của WebSocket chưa đặt thời hạn xóa tự động.

## Minh chứng và kết luận

**E03.** Ngày 19/12/2026 (UTC+7), ảnh lúc 09:26 ghi nhận Web ACL có ba rule. Lúc 09:30, sau khi bỏ rule tùy chỉnh, nhóm kiểm tra lại với hai rule và vẫn nhận 200/403 cùng một lượt chặn trong CloudWatch. Lượt sau không có ảnh riêng.

Các ảnh chụp ngày 17/12/2026 xác nhận bốn phép thử biên **E01, E02, E04, E05** và toàn bộ nhóm kiểm thử xác thực **WebSocket ticket** (thiếu vé, vé hợp lệ + `PONG`, dùng lại vé, vé quá hạn 60 giây) đều đạt kỳ vọng trên môi trường AWS Sydney. Token Cognito được nhập ẩn và không lộ trong ảnh chụp.

![Kết quả kiểm thử E01, E02, E04 và E05 trên CloudShell ngày 17/12/2026](/images/5-Workshop/5-4-2/04-edge-e01-e02-e04-e05.png)

![Từ chối kết nối WebSocket khi thiếu ticket (HTTP 401)](/images/5-Workshop/5-4-2/03-websocket-missing-ticket-401.png)

![Kiểm thử WebSocket với ticket hợp lệ (PONG), dùng lại ticket (401) và ticket quá hạn 60 giây (401)](/images/5-Workshop/5-4-2/05-websocket-ticket-valid-reuse-expired.png)

![Từ chối Telegram Webhook khi thiếu hoặc sai header X-Telegram-Bot-Api-Secret-Token (HTTP 403)](/images/5-Workshop/5-4-2/06-telegram-webhook-invalid-secret-403.png)

## Lỗi thực tế và cách xử lý

Ngày 17/12/2026, nhóm kiểm tra E01, E02, E04, E05 và WebSocket ticket. Nhóm kiểm tra lại E03 ngày 19/12/2026. Các kết quả `401`/`403` trong kịch bản âm tính đều là hành vi chặn đúng thiết kế.
