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
| 5.4.1 | `static/images/5-Workshop/5-4-1/01..03` (Telegram 2 chiều thật `INBOUND`/`OUTBOUND`, `CONVERSATION_UPDATED` WS, DynamoDB `OmniMessages`) | `manual-demo` (`ap-southeast-2`) | 2026-12-18 | FE PR #11 (`976d013`) + backend PR #7 (`3e995b1`) | Duy |
| 5.4.2 | `static/images/5-Workshop/5-4-2/03..06` (E01, E02, E04, E05; WS ticket missing/valid+PONG/reuse/expired; WH-01 webhook invalid secret 403) | `manual-demo` (`ap-southeast-2` + Global CF/WAF) | 2026-12-17 – 2026-12-18 | CloudFront `E39MR637G1IOL4`, WebSocket `zfvwpb2tz1`, backend PR #7 (`3e995b1`) | Duy |
| 5.4.4 | R1809 · [Gửi](5-4-4-manual-2026-12-18-R1809-sender.csv) · [Nhận](5-4-4-manual-2026-12-18-R1809-receiver.csv) · [Lambda](5-4-4-manual-2026-12-18-R1809-lambda.csv) | `manual-demo` (Sydney, `prod`) | 18/12/2026, gửi 14:56:13–14:56:33 UTC+7 | Mốc đối chiếu sau MF-09. FE #11 (`976d013`), 20 tin WebChat mô phỏng, 40 lần gọi warm theo CloudWatch. | Nhật Anh |
| 5.4.4 | R1810 · [Gửi](5-4-4-manual-2026-12-18-R1810-sender.csv) · [Nhận](5-4-4-manual-2026-12-18-R1810-receiver.csv) · [Lambda](5-4-4-manual-2026-12-18-R1810-lambda.csv) · [Ghép từng tin](5-4-4-manual-2026-12-18-R1810-matched.csv) · [Ảnh 01–06](../static/images/5-Workshop/5-4-4/) | `manual-demo` (Sydney, `prod`) | 18/12/2026, gửi 18:44:43–18:45:04 UTC+7, log 11:44:47–11:45:11 UTC | FE #11 (`976d013`), công cụ thử `d81e307`. 20 tin WebChat mô phỏng, không làm nóng. Ghép 40 REPORT theo thời gian. Dùng WS ở tệp nhận. | Nhật Anh |
