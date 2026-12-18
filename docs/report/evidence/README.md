# Dữ liệu nguồn cho phần 5

Lưu tại đây các số đo, export Calculator/Billing và log đã làm sạch phục vụ báo cáo. Đây là dữ liệu làm việc nội bộ; không tự copy cả thư mục lên website.

- Tên gợi ý: `<ma-muc>-<manual-hoac-cdk>-<YYYY-MM-DD>-<noi-dung>.csv` (hoặc `.json`, `.txt`, `.pdf`).
- Ghi nguồn, thời điểm/kỳ đo, môi trường, code version/cấu hình và người thu thập trong bảng dưới hoặc file ghi chú kèm dữ liệu.
- Phân biệt số dự toán, số đo thực và kết quả tối ưu; không tạo dữ liệu mẫu rồi dùng như kết quả đã đo.
- Chỉ lưu log/export đã che secret, JWT/ticket và dữ liệu cá nhân. Với video hoặc file lớn, ghi link truy cập thay vì đưa file vào repo.

| Mục báo cáo | Tệp/link | Môi trường | Thời điểm/kỳ dữ liệu | Cấu hình/code version | Người cung cấp |
| --- | --- | --- | --- | --- | --- |
| 5.3.4 | `static/images/5-Workshop/5-3-4/` (Bot, `omni-ws-handler`, `OmniInbox-WebSocket-API` throttling 20/40 + access log `/aws/apigateway/omniinbox-ws-api-prod`, `omni-outbound-sender` 7 env + `origin-guard.mjs`, `setWebhook`/`getWebhookInfo`) | `manual-demo` (`ap-southeast-2`) | 2026-12-09 – 2026-12-17 | Node.js 22.x arm64; `omni-ws-handler` SHA256 `ebeITun61E1LFtRLkAf9itkgcqRE0S6Fm/qdmVH6588=`; outbound PR #7 (`3e995b1`) | Duy |
| 5.3.6 | `static/images/5-Workshop/5-3-6/` (S3 riêng tư `omniinbox-frontend-sydney-k7m2`, OAC, CloudFront `E39MR637G1IOL4` 2 origins, custom header `x-omni-origin-verify`, HN-19 FE cutover & invalidation) | `manual-demo` (`ap-southeast-2` + Global CF) | 2026-12-14 – 2026-12-18 | Distribution `E39MR637G1IOL4` (`dm57eupshw0mv.cloudfront.net`); FE PR #11 (`976d013`) | Duy |
| 5.3.7 | [Báo cáo VI](../content/5-Workshop/3-manual-deployment/7-monitoring-cloudtrail/_index.vi.md), [báo cáo EN](../content/5-Workshop/3-manual-deployment/7-monitoring-cloudtrail/_index.md), [ảnh hướng dẫn và đối chiếu cấu hình](../static/images/5-Workshop/5-3-7/) | `manual-demo` (Sydney, `ap-southeast-2`) | Đối chiếu giám sát ngày 2026-12-18; thời điểm sự kiện CloudTrail ghi trong báo cáo | 5 Lambda Log Groups và 2 API access Log Groups retention 7 ngày; SNS `omni-alert-topic` có Email Subscription `Confirmed`; `OmniInbox-DLQ-Messages-Alarm` và `OmniInbox-Normalizer-Failures-Alarm` ở trạng thái `OK`, `Actions enabled`; Metric Filter `OmniInbox/NormalizerFailures`; REST/WebSocket access logging `Active`, có log REST `200` và WebSocket `CONNECT` `200` | Trung Nam (giám sát); Vi (CloudTrail) |
| 5.4.1 | `static/images/5-Workshop/5-4-1/01..03` (Telegram 2 chiều thật `INBOUND`/`OUTBOUND`, `CONVERSATION_UPDATED` WS, DynamoDB `OmniMessages`) | `manual-demo` (`ap-southeast-2`) | 2026-12-18 | FE PR #11 (`976d013`) + backend PR #7 (`3e995b1`) | Duy |
| 5.4.2 | `static/images/5-Workshop/5-4-2/03..06` (E01, E02, E04, E05; WS ticket missing/valid+PONG/reuse/expired; WH-01 webhook invalid secret 403) | `manual-demo` (`ap-southeast-2` + Global CF/WAF) | 2026-12-17 – 2026-12-18 | CloudFront `E39MR637G1IOL4`, WebSocket `zfvwpb2tz1`, backend PR #7 (`3e995b1`) | Duy |
| 5.4.3 | [Hai email SNS của Normalizer](../static/images/5-Workshop/5-4-3/543-07-normalizer-sns-email-received.png) | `manual-demo` (Sydney) | 14/12/2026, 21:21 và 22:29 UTC+7 | Đối chiếu Gmail với 03-Alarm.json và 03-Metrics.csv của Hoài Nam. Hai lần chuyển ALARM, nhận thư và trở về OK. | Trung Nam, Hoài Nam |

DLQ Alarm được tạo ngày 17/12/2026. Chờ minh chứng kích hoạt và nhận email riêng.
