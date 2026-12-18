# Manual backend · Sydney · 17/12/2026

Hoài Nam tổng hợp từ kiểm tra management và kết quả 38g, 39d, 40a–g, 41. Sydney (ap-southeast-2) là vùng đo. Singapore thuộc kế hoạch cũ. Các tên sau là tên logic để tái tạo lab. Giữ môi trường demo đến khi có quyết định dọn riêng.

| Workshop | Phạm vi | Đối chiếu | Owner → nhận |
|---|---|---|---|
| 5.3.2 | OmniConversations, OmniMessages | On-demand, PITR, khóa conversationId, SK messageId chỉ ở Messages. GSI gsi-all-by-time tại Conversations, gsi1pk và lastMessageAt, ALL | Hoài Nam → Vi, Nhật Anh |
| 5.3.2 | OmniIdempotency, OmniWSConnections | On-demand, messageKey và connectionId, TTL ttl, PITR tắt | Hoài Nam → Vi, Duy |
| 5.3.2 | Inbound, DLQ | Standard, 30 giây, 4/14 ngày, maxReceiveCount 5 | Hoài Nam → Trung Nam |
| 5.3.3 | Normalizer | Mapping Enabled, 5/0 s/max 5, ReportBatchItemFailures | Hoài Nam → Vi |
| 5.3.3 | Lambda | Node.js 22.x arm64 256 MB. Ingest 5 s, Normalizer 5 s, API 10 s. Outbound 15 s, WS 10 s do Duy phụ trách | Hoài Nam, Duy → Vi |
| 5.3.3 | REST Regional prod | 7 proxy, 6 OPTIONS, Cognito trên 6 proxy, CORS trên lỗi gateway. 20/s, burst 40, CloudFront tắt cache, Origin Guard, log 7 ngày | Hoài Nam → Duy, Nhật Anh |
| 5.4.3 | Retry và lưu | HN-13/14, 17/18, 20 có phạm vi lịch sử riêng | Hoài Nam → Trung Nam |

39d dùng 057b8cf cho Normalizer, API và Outbound. Ba ZIP khớp build tích hợp. Ingest và WS giữ baseline trước đó. Các kiểm tra phân quyền, tên biến, khóa và cách xác minh nằm trong 5.3.2–5.3.3. 41 nghiệm thu phạm vi HN-19 của Nam. Chi tiết định danh, IAM và hash triển khai lưu nội bộ.

## Số liệu đã lọc · Hoài Nam

- [Hợp đồng REST](5-3-3-manual-2026-12-17-api.md) đối chiếu mã đã hợp nhất. [Kết quả theo tên kịch bản](5-4-3-manual-2026-12-17-results.json) ghi rõ phạm vi và nguồn. Mã ảnh tra trong thư mục annotated tương ứng của Workshop.
- [10 lần GET qua CloudFront](5-3-3-manual-2026-12-17-rest.csv) đo tuần tự 11:52:58–11:53:05 UTC ngày 17/12. HTTP 200 đúng cấu trúc 10/10, p50 266,68 ms và p95 891,95 ms. Nearest rank lấy hạng 5 và 10. request_id là bí danh SHA-256 rút gọn. Không suy SLA từ mẫu nhỏ.
- [5 lần gọi Normalizer trực tiếp](5-4-3-manual-2026-12-14-lambda.csv) ngày 14/12 trước 39d. Mốc đầu/cuối của log lô, DurationMs từ REPORT và ClientElapsedMs từ phía gọi là ba phép đo khác nhau. 25/25 tin lưu thành công. Không đại diện thời gian chờ SQS.
- [Usage theo phút](5-3-2-manual-2026-12-17-usage.csv) ngày 17/12 theo UTC, đầu kỳ tính cả mốc, cuối kỳ loại mốc. prior từ 09:55 đến 10:05. REST-40g từ 11:52 đến 11:54. 13 invocation của API Handler trong cửa sổ thứ hai có thể bao gồm lưu lượng khác ngoài 10 GET. UNKNOWN nghĩa là thiếu điểm đo. Không ngoại suy chi phí tháng hay ghép hai cửa sổ thành một.
- E2E từ Simulator đến Portal cần hai đầu cùng mẫu và cùng đồng hồ. Chưa có bộ dữ liệu đó trong các tệp trên.
