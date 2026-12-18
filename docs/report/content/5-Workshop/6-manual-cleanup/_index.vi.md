---
title: "Dọn dẹp"
date: 2026-12-08
weight: 6
chapter: false
pre: " <b> 5.6. </b> "
draft: true
params:
  owner: "Trung Nam"
  contributors: ["Vi","Hoài Nam","Duy","Nhật Anh"]
  report_section: "5.6"
---

**Trạng thái ngày 18/12/2026 · Bản nháp chờ owner rà soát.** Giữ môi trường `manual-demo` tại Sydney (`ap-southeast-2`) đến hết thời gian demo và chấm bài. Vi và các owner sẽ chốt ngày dọn. Các bước dưới đây chưa thực hiện trên AWS.

## 1. Chốt dữ liệu và thứ tự dọn

1. Trung Nam và từng owner đối chiếu tên, ARN, tài khoản, Region và phạm vi dùng chung. Ghi quyết định **giữ** hoặc **xóa** cho từng tài nguyên. Nếu còn người dùng, giữ tài nguyên và ghi người phụ trách cùng ngày xem lại.
2. Lưu minh chứng ngay trong kỳ retention **7 ngày** của bảy Log Group ở [mục 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/). Lưu bản trích đã che định danh và bí mật, khoảng thời gian kèm múi giờ, cấu hình và nơi lưu. Kiểm tra mở lại được dữ liệu cần cho báo cáo, video và đối chiếu chi phí.
3. Sau khi nhóm chốt dừng demo, Nhật Anh và Duy ngừng Simulator, webhook và lưu lượng thử. Hoài Nam đối chiếu queue, DLQ, tác vụ đang xử lý và dữ liệu cần giữ trước khi dừng consumer. Duy và Vi phối hợp xử lý các liên kết CloudFront, WAF, OAC. Owner của từng API và Lambda xác nhận nguồn đã ngừng ghi. Giữ monitoring trong suốt bước này.
4. Khi các owner xác nhận đã thu xong dữ liệu, xử lý lần lượt **hai Alarm → Metric Filter → bảy Log Group → SNS Topic**. Owner của CloudTrail và log bucket chốt thời hạn lưu audit riêng.

### Bàn giao frontend trước khi dừng hosting

Nhật Anh giữ bản build và minh chứng của môi trường Sydney. Duy chỉ dọn hosting khi nhóm đã kết thúc thời gian chấm, xác nhận không còn cần demo hoặc khôi phục và đối chiếu xong dữ liệu đang xử lý.

1. **Kết thúc lượt thử.** Ngừng gửi từ Simulator và dừng các tiến trình kiểm thử. Chờ các yêu cầu đang xử lý có kết quả. Nếu chưa biết tin đã gửi hay chưa, đối chiếu lịch sử với người nhận trước khi quyết định gửi lại. Dừng đo và xuất CSV ở cả hai tab trước khi đăng xuất.
2. **Đóng phiên.** Đăng xuất từng phiên Portal, đóng tất cả tab Portal và Simulator, dừng `npm run dev:aws` nếu đang chạy. Kiểm tra trình duyệt thử không còn gửi webhook, xin vé hoặc kết nối lại WebSocket. Nhờ người quản lý Ingest xác nhận `ALLOW_SIMULATOR=false` và `REQUIRE_SIMULATOR_AUTH=true` sau khi tải lại cấu hình. Việc đóng trình duyệt chỉ ngừng lưu lượng từ máy đó.
3. **Lưu bản phát hành.** Giữ riêng gói PR #11 (`976d013`) và gói khôi phục #7 (`6a1d087`), hai manifest, cấu hình công khai trong manifest, thông tin cache, CSV đã làm sạch và minh chứng đã duyệt. Đối chiếu SHA-256 của mỗi ZIP và từng tệp bên trong. Không lưu hồ sơ trình duyệt, thông tin phiên hay tệp `.env` cùng gói bàn giao.
4. **Gỡ cấu hình thử.** Sau khi lưu đủ dữ liệu, gỡ biến thử của tiến trình và cấu hình Sydney khỏi bản sao dùng riêng cho demo. Kiểm tra `npm run dev` với `VITE_USE_MOCK=true` không gọi API, Cognito hoặc WebSocket của Sydney. Nếu chạy CDK, tạo bản build riêng từ đầu ra của stack đó.

Ghi giờ ngừng thử, người giữ bản lưu và quyết định giữ hoặc dọn vào `docs/CleanUp.md`. Trước khi dọn bản lưu trên S3, Duy kiểm tra cả các phiên bản object dùng để khôi phục.

### Dừng backend sau khi ngừng nguồn gửi

Hoài Nam đối chiếu tài khoản, Region, stage `prod` và từng ARN với Vi. Trước khi thao tác, lưu cấu hình stage, mã băm gói Lambda, log đã lọc và trạng thái queue. Duy xác nhận trạng thái webhook, WebSocket và outbound. Tách riêng các tin `SENDING` hoặc `UNKNOWN` để kiểm tra lịch sử và tránh gửi trùng.

1. **Kiểm tra hàng đợi.** Trong SQS, kiểm tra nhiều lần số tin visible, delayed, in-flight và tuổi tin. Đối chiếu log từng lô và từng lỗi. Nếu còn tin chưa xử lý, dừng để thống nhất phương án trước khi hết retention 4 ngày ở queue chính hoặc 14 ngày ở DLQ. Giữ consumer cần thiết cho đến khi xử lý xong. Không tự purge hoặc redrive.
2. **Gỡ Event Source Mapping.** Khi đã chốt dữ liệu, dừng polling và chờ mapping chuyển sang `Disabled`. Chờ các lần gọi đang chạy kết thúc rồi gỡ mapping. Kiểm tra lại cả nguồn SQS và đích `omni-message-normalizer`.
3. **Gỡ REST API và Lambda.** Sau khi Duy xác nhận CloudFront đã ngừng dùng origin, kiểm tra domain mapping và các stage khác. Chỉ gỡ phần dành riêng cho demo. Khi đã hết trigger và caller, lần lượt kiểm tra và gỡ `omni-api-handler`, `omni-message-normalizer` và `omni-webhook-ingest`. Rà lại alias, version và quyền invoke còn sót. Giữ các role đang dùng.
4. **Dọn SQS.** Xác nhận các tác vụ chuyển tin và retry đã kết thúc. Gỡ `omni-inbound-queue` trước. Chỉ gỡ `omni-inbound-dlq` khi từng lỗi đã được xử lý hoặc lưu lại và mọi queue nguồn đã ngừng tham chiếu. Kiểm tra lại cả hai tên trong SQS.
5. **Dọn DynamoDB và kiểm tra backup.** Chờ mọi nguồn ghi dừng, kể cả WebSocket và outbound. Cùng Vi kiểm tra PITR, AWS Backup, export, bản sao khác Region và khả năng khôi phục trước khi xóa. Giữ bảng nếu còn nghi vấn. Với các bảng đã duyệt, xử lý theo thứ tự `OmniWSConnections` → `OmniIdempotency` → `OmniMessages` → `OmniConversations`. Đối chiếu GSI `gsi-all-by-time` cùng bảng mẹ. Ghi hạn giữ và chi phí từng bản sao còn lại.

Sau khi xác nhận các nguồn đã ngừng ghi và dữ liệu đã được bảo lưu, chuyển sang phần 2.

## 2. Hai Alarm, Metric Filter và SNS Topic

| Tài nguyên và mục đích | Phụ thuộc | Dữ liệu cần lưu | Cách dọn sau khi chốt | Cách xác minh |
| --- | --- | --- | --- | --- |
| `OmniInbox-DLQ-Messages-Alarm` cảnh báo tin vào DLQ | `omni-inbound-dlq` → `AWS/SQS/ApproximateNumberOfMessagesVisible` → Alarm → `omni-alert-topic` | Details, History, action và kết quả xử lý DLQ. Maximum ≥ 1, 1/1 kỳ 1 phút. | Khi Hoài Nam đã ghi nhận tình trạng queue, mở **CloudWatch → Alarms**, chọn đúng tên rồi **Actions → Delete**. | Tìm theo tên đầy đủ trong **All alarms**. Ghi thời điểm và kết quả. |
| `OmniInbox-Normalizer-Failures-Alarm` cảnh báo lỗi chuẩn hóa | Metric Filter → `OmniInbox/NormalizerFailures` → Alarm → cùng SNS Topic | Details, History, action và bằng chứng email nếu đã kiểm thử. Sum ≥ 1, 1/1 kỳ 5 phút. | Sau lần đối chiếu cuối, xóa đúng Alarm này trong **All alarms**, trước khi gỡ filter. | Tìm lại đúng tên Alarm và lưu kết quả. |
| Metric Filter `NormalizerFailures` đếm log lỗi | Log Group `/aws/lambda/omni-message-normalizer` → filter → metric dùng bởi Alarm trên | Pattern `"[NORMALIZER_FAILURE]"`, namespace, metric name, value 1 và default 0. | Mở Log Group → **Metric filters**. Sau khi gỡ Alarm, chọn đúng filter rồi **Delete**. | Kiểm tra danh sách filter ngay trên Log Group trước khi xóa Log Group. |
| SNS Topic `omni-alert-topic` gửi cảnh báo qua email | Hai Alarm, email subscription và mọi publisher khác dùng cùng ARN | ARN, protocol, trạng thái subscription, thời gian và bằng chứng email thực nhận nếu có. Che địa chỉ nhận. | Sau khi gỡ hai Alarm, kiểm tra publisher khác, chủ subscription và thông báo còn chờ. Nếu Topic dành riêng cho demo, vào **SNS → Topics**, chọn đúng ARN rồi **Delete**. | Tìm lại Topic và kiểm tra **Subscriptions** theo ARN cũ. Ghi các subscription hay tài nguyên dùng chung cần theo dõi. |

Ở lần kiểm tra 5.3.7, cả hai Alarm hiển thị **OK**, action bật và SNS có subscription **Confirmed**. Minh chứng email thực nhận khi Alarm kích hoạt vẫn chờ kiểm thử. Với cả hai Alarm, dữ liệu thiếu được xử lý là **not breaching**.

## 3. Bảy Log Group

Mỗi dòng dưới đây áp dụng cùng hai thao tác tại Sydney.

- **Dọn Log Group:** Khi owner xác nhận nguồn đã dừng và bản trích log đã lưu đọc được, mở **CloudWatch → Logs → Log Management**, chọn đúng tên trong bảng rồi **Delete log group**. Với Normalizer, đối chiếu kết quả gỡ Metric Filter ở phần 2 trước.
- **Xác minh Log Group:** Tìm lại tên đầy đủ trong **Log Management**. Sau khi owner hoàn tất dọn nguồn, kiểm tra lần nữa xem Log Group có được tạo lại. Nếu xuất hiện lại, ghi nhận và cùng owner tìm nguồn còn ghi.

| Log Group | Mục đích | Phụ thuộc cần xử lý trước | Dữ liệu cần lưu |
| --- | --- | --- | --- |
| `/aws/lambda/omni-webhook-ingest` | Tiếp nhận webhook | Hoài Nam, Duy · `omni-webhook-ingest` · Webhook, Simulator | HTTP QUEUED và REPORT Ingest của R1809 |
| `/aws/lambda/omni-message-normalizer` | Chuẩn hóa từng lô tin | Hoài Nam · `omni-message-normalizer` · SQS event source mapping, Metric Filter | REPORT R1809, kết quả lô và log retry/lỗi nếu có |
| `/aws/lambda/omni-api-handler` | Xử lý yêu cầu REST | Hoài Nam · `omni-api-handler` · REST API prod | Một yêu cầu QA với thời điểm, mã kết quả và thời lượng |
| `/aws/lambda/omni-ws-handler` | Xử lý kết nối WebSocket | Duy · `omni-ws-handler` · WebSocket API prod | Kết quả kết nối/ngắt kết nối, mã trạng thái và thời điểm |
| `/aws/lambda/omni-outbound-sender` | Gửi phản hồi ra kênh | Duy · `omni-outbound-sender` · Outbound integration | Kết quả gửi QA và lỗi gửi lại nếu có |
| `/aws/apigateway/omniinbox-rest-api-prod` | Access log REST | Hoài Nam · Stage `prod` của OmniInbox-REST-API đã gỡ hoặc đổi access log destination | Mẫu GET, resourcePath, status, responseLatency và integrationLatency |
| `/aws/apigateway/omniinbox-ws-api-prod` | Access log WebSocket | Duy · Stage `prod` của OmniInbox-WebSocket-API đã gỡ hoặc đổi access log destination | Mẫu routeKey, eventType, status và thời điểm |

## 4. Bàn giao và kiểm tra tồn dư

Vi rà soát tài nguyên dùng chung, CloudTrail, log bucket, IAM và Billing. Hoài Nam bổ sung REST, Lambda, event source mapping, SQS/DLQ, DynamoDB và backup. Duy bổ sung bot, WebSocket, outbound và hosting. Nhật Anh bổ sung cách dừng Simulator, lưu frontend build và gỡ cấu hình demo. Mỗi owner ghi một dòng cho mỗi tài nguyên vào `docs/CleanUp.md`.

### Kiểm tra sau khi dọn

Sau ngày dọn, Trung Nam đối chiếu từng tên/ARN trong Console với bảng bàn giao và nguồn lực có tag trong Resource Groups/Tag Editor. Ghi kết quả **đã xóa**, **giữ đến ngày…** hoặc **còn sót**, kèm giờ kiểm tra, người kiểm tra và liên kết minh chứng. Khi Billing cập nhật, Vi đối chiếu chi phí mới theo dịch vụ và kỳ sử dụng. Ghi riêng kết quả dọn môi trường CDK ở mục 5.7.3.

Xóa Log Group sẽ xóa vĩnh viễn các log event đã lưu. Xóa SNS Topic cũng xóa các subscription của Topic. [AWS CloudWatch Logs](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_DeleteLogGroup.html) · [Amazon SNS](https://docs.aws.amazon.com/sns/latest/api/API_DeleteTopic.html)
