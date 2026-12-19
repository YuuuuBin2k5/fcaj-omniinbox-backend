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

**Phạm vi thực hành.** Trong mục này, bạn lập kế hoạch Cleanup cho môi trường `manual-demo` tại Sydney (`ap-southeast-2`). Chỉ ghi lại tài nguyên, thứ tự xử lý và cách xác minh dự kiến. Giữ nguyên dữ liệu QA và tài nguyên AWS. Các bước dưới đây dùng để tham khảo khi viết báo cáo.

## 1. Chốt dữ liệu và thứ tự dọn

1. Trung Nam và từng owner đối chiếu tên, ARN, tài khoản, Region và phạm vi dùng chung. Ghi quyết định **giữ** hoặc **xóa** cho từng tài nguyên. Nếu còn người dùng, giữ tài nguyên và ghi người phụ trách cùng ngày xem lại.
2. Lưu minh chứng ngay trong kỳ retention **7 ngày** của bảy Log Group ở [mục 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/). Lưu bản trích đã che định danh và bí mật, khoảng thời gian kèm múi giờ, cấu hình và nơi lưu. Kiểm tra mở lại được dữ liệu cần cho báo cáo, video và đối chiếu chi phí.
3. Sau khi nhóm chốt dừng demo, Nhật Anh và Duy ngừng Simulator, webhook và lưu lượng thử. Hoài Nam đối chiếu queue, DLQ, tác vụ đang xử lý và dữ liệu cần giữ trước khi dừng consumer. Duy và Vi phối hợp xử lý các liên kết CloudFront, WAF, OAC. Owner của từng API và Lambda xác nhận nguồn đã ngừng ghi. Giữ monitoring trong suốt bước này.
4. Khi các owner xác nhận đã thu xong dữ liệu, xử lý lần lượt **hai Alarm → Metric Filter → bảy Log Group → SNS Topic**. Owner của CloudTrail và log bucket chốt thời hạn lưu audit riêng.

**Dữ liệu QA R3.** Sau khi [R1812](../4-testing-demo/1-message-flow/) đạt 17/17, nhóm đã lưu ảnh trước và sau lần gửi lại duy nhất của MF-06. Giữ nguyên ba hội thoại và sáu tin nhắn cho đến khi nhóm duyệt việc thu hồi riêng. Nhật Anh giữ nhật ký tạo dữ liệu và đối chiếu đủ chín khóa trước khi thu hồi. Nếu có thay đổi ngoài dự kiến, hãy dừng để đối soát. Sau khi thu hồi, kiểm tra cả bảng gốc và 50 hội thoại đầu trên Portal. Không chạy lại MF-06.

### Bàn giao frontend trước khi dừng hosting

Nhật Anh giữ bản build và minh chứng của môi trường Sydney. Giữ nguyên dữ liệu QA đang đối chiếu. Duy chỉ dọn hosting sau khi nhóm xác nhận đã hoàn tất QA, quay video, demo và chấm bài, đã xử lý các yêu cầu đang chạy và không còn cần khôi phục.

1. **Kết thúc lượt thử.** Ngừng gửi từ Simulator và dừng các tiến trình kiểm thử. Chờ các yêu cầu đang xử lý có kết quả. Nếu chưa biết tin đã gửi hay chưa, đối chiếu lịch sử với người nhận trước khi quyết định gửi lại. Dừng đo và xuất CSV ở cả hai tab trước khi đăng xuất.
2. **Đóng phiên.** Đăng xuất từng phiên Portal, đóng tất cả tab Portal và Simulator, dừng `npm run dev:aws` nếu đang chạy. Kiểm tra trình duyệt thử không còn gửi webhook, xin vé hoặc kết nối lại WebSocket. Nhờ người quản lý Ingest xác nhận `ALLOW_SIMULATOR=false` và `REQUIRE_SIMULATOR_AUTH=true` sau khi tải lại cấu hình. Việc đóng trình duyệt chỉ ngừng lưu lượng từ máy đó.
3. **Lưu bản phát hành.** Giữ bản production #15 (`ccd188e`) và bản khôi phục trực tiếp #14 (`7c272ab`). Lưu #11 (`976d013`) và #7 (`6a1d087`) ngoại tuyến làm lịch sử theo thời hạn đã thống nhất. Với mỗi bản, giữ ZIP, manifest, SHA-256, chính sách cache và bản sao metadata S3 ở kho nội bộ. Đối chiếu từng tệp với manifest. Giữ CSV đã làm sạch và minh chứng đã duyệt. Loại hồ sơ trình duyệt, dữ liệu phiên và tệp `.env`.
4. **Gỡ cấu hình thử.** Sau khi lưu đủ dữ liệu, gỡ biến thử của tiến trình và cấu hình Sydney khỏi bản sao dùng riêng cho demo. Kiểm tra `npm run dev` với `VITE_USE_MOCK=true` không gọi API, Cognito hoặc WebSocket của Sydney. Nếu chạy CDK, tạo bản build riêng từ đầu ra của stack đó.

Ghi giờ ngừng thử, người giữ bản lưu và quyết định giữ hoặc dọn vào `docs/CleanUp.md`. Trước khi dọn bản lưu trên S3, Duy kiểm tra cả các phiên bản object dùng để khôi phục.

### Phối hợp dọn các kết nối và hosting

Các bước dưới đây dựa trên cấu hình trong workshop. Chờ Hoài Nam xác nhận đã xử lý xong hàng đợi trước khi gỡ WebSocket và outbound. Duy và Vi cần đối chiếu với tài nguyên thực tế và xác nhận phạm vi dùng chung trước khi dọn.

| Người phụ trách | Điều kiện và thứ tự | Cách kiểm tra |
| --- | --- | --- |
| Nhật Anh và Duy | #15 thay `index.html`, thêm 7 asset và dùng chung 5 asset với #14. Giữ 12 asset của #14 cho tab đang mở và khôi phục. Không phát sinh dịch vụ AWS mới. | Ngày 19/12/2026, CloudFront đạt 28/28 kiểm tra tại mỗi điểm đo. Đối chiếu 13/13 tệp từng bản với manifest. Kiểm kê các phiên bản object S3 riêng và chỉ tính mỗi asset dùng chung một lần. |
| Duy | Lưu trạng thái webhook Telegram đã che định danh. Khi đã kết thúc demo, ngừng nhận tin mới, chờ xử lý xong phản hồi rồi gỡ liên kết webhook dành riêng cho demo. | Kiểm tra trạng thái webhook với Duy, số cập nhật còn chờ và log Ingest. Đối chiếu từng phản hồi chưa rõ kết quả. |
| Duy và Hoài Nam | Sau khi ngừng phiên Portal, kiểm tra các kết nối và lần gửi còn chạy. Gỡ tích hợp, quyền gọi và tài nguyên WebSocket, outbound dành riêng cho demo trước khi dọn các bảng liên quan. | Đối chiếu stage `prod`, `omni-ws-handler`, `omni-outbound-sender` và các nguồn ghi vào DynamoDB. |
| Duy và Vi | Lưu cấu hình đã lọc và danh sách phiên bản S3. Ngừng phân phối demo trước khi tháo bảo vệ. Đối chiếu liên kết với `omniinbox-prod-web-acl`, REST origin và OAC. Chỉ gỡ tài nguyên riêng khi đã hết tham chiếu. | Kiểm tra trạng thái distribution, liên kết Web ACL và OAC. Kiểm kê object version và delete marker trong `omniinbox-frontend-sydney-k7m2` trước khi quyết định dọn bucket. |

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
| `OmniInbox-Normalizer-Failures-Alarm` cảnh báo lỗi chuẩn hóa | Metric Filter → `OmniInbox/NormalizerFailures` → Alarm → cùng SNS Topic | Details, History, action và hai email ngày 14/12 đã che định danh. Sum ≥ 1, 1/1 kỳ 5 phút. | Sau lần đối chiếu cuối, xóa đúng Alarm này trong **All alarms**, trước khi gỡ filter. | Tìm lại đúng tên Alarm và lưu kết quả. |
| Metric Filter `NormalizerFailures` đếm log lỗi | Log Group `/aws/lambda/omni-message-normalizer` → filter → metric dùng bởi Alarm trên | Pattern `"[NORMALIZER_FAILURE]"`, namespace, metric name, value 1 và default 0. | Mở Log Group → **Metric filters**. Sau khi gỡ Alarm, chọn đúng filter rồi **Delete**. | Kiểm tra danh sách filter ngay trên Log Group trước khi xóa Log Group. |
| SNS Topic `omni-alert-topic` gửi cảnh báo qua email | Hai Alarm, email subscription và mọi publisher khác dùng cùng ARN | ARN, protocol, trạng thái subscription, thời gian và bằng chứng email thực nhận nếu có. Che địa chỉ nhận. | Sau khi gỡ hai Alarm, kiểm tra publisher khác, chủ subscription và thông báo còn chờ. Nếu Topic dành riêng cho demo, vào **SNS → Topics**, chọn đúng ARN rồi **Delete**. | Tìm lại Topic và kiểm tra **Subscriptions** theo ARN cũ. Ghi các subscription hay tài nguyên dùng chung cần theo dõi. |

Ở lần kiểm tra 5.3.7, cả hai Alarm hiển thị **OK**, action bật và SNS có subscription **Confirmed**. Ngày 14/12, hộp thư nhận đủ hai email của **Normalizer Alarm**. Đối chiếu hai mốc chuyển trạng thái 21:21:47 và 22:29:47 (UTC+7) với [minh chứng ở mục 5.4.3](../4-testing-demo/3-deduplication-retry-dlq/). **DLQ Alarm** được tạo ngày 17/12 nên vẫn cần minh chứng kích hoạt và email riêng. Với cả hai Alarm, dữ liệu thiếu được xử lý là **not breaching**.

## 3. Bảy Log Group

Mỗi dòng dưới đây áp dụng cùng hai thao tác tại Sydney.

- **Dọn Log Group:** Khi owner xác nhận nguồn đã dừng và bản trích log đã lưu đọc được, mở **CloudWatch → Logs → Log Management**, chọn đúng tên trong bảng rồi **Delete log group**. Với Normalizer, đối chiếu kết quả gỡ Metric Filter ở phần 2 trước.
- **Xác minh Log Group:** Tìm lại tên đầy đủ trong **Log Management**. Sau khi owner hoàn tất dọn nguồn, kiểm tra lần nữa xem Log Group có được tạo lại. Nếu xuất hiện lại, ghi nhận và cùng owner tìm nguồn còn ghi.

| Log Group | Mục đích | Phụ thuộc cần xử lý trước | Dữ liệu cần lưu |
| --- | --- | --- | --- |
| `/aws/lambda/omni-webhook-ingest` | Tiếp nhận webhook | Hoài Nam, Duy · `omni-webhook-ingest` · Webhook, Simulator | Phản hồi `QUEUED` và REPORT Ingest của R1810, lưu riêng R1809 để đối chiếu |
| `/aws/lambda/omni-message-normalizer` | Chuẩn hóa từng lô tin | Hoài Nam · `omni-message-normalizer` · SQS event source mapping, Metric Filter | REPORT R1810 và R1809 theo từng lượt, kết quả từng lô và log retry ngày 14/12 |
| `/aws/lambda/omni-api-handler` | Xử lý yêu cầu REST | Hoài Nam · `omni-api-handler` · REST API prod | Một yêu cầu QA với thời điểm, mã kết quả và thời lượng |
| `/aws/lambda/omni-ws-handler` | Xử lý kết nối WebSocket | Duy · `omni-ws-handler` · WebSocket API prod | Kết quả kết nối/ngắt kết nối, mã trạng thái và thời điểm |
| `/aws/lambda/omni-outbound-sender` | Gửi phản hồi ra kênh | Duy · `omni-outbound-sender` · Outbound integration | Kết quả gửi QA và lỗi gửi lại nếu có |
| `/aws/apigateway/omniinbox-rest-api-prod` | Access log REST | Hoài Nam · Stage `prod` của OmniInbox-REST-API đã gỡ hoặc đổi access log destination | Mẫu GET, resourcePath, status, responseLatency và integrationLatency |
| `/aws/apigateway/omniinbox-ws-api-prod` | Access log WebSocket | Duy · Stage `prod` của OmniInbox-WebSocket-API đã gỡ hoặc đổi access log destination | Mẫu routeKey, eventType, status và thời điểm |

## 4. Bàn giao và kiểm tra tồn dư

Trung Nam ghi quyết định cho từng tài nguyên trong `docs/CleanUp.md` và các bảng kiểm đi kèm. Duy xác nhận nguồn ghi đã dừng. Hoài Nam xác nhận trạng thái hàng đợi, bảng và backup. Nhật Anh xác nhận có thể đọc lại các bản phát hành cần giữ.

### Tài nguyên do Vi phụ trách

Vi bàn giao danh sách theo tài liệu triển khai. Đối chiếu lại tài khoản và ARN trước khi dọn. Tài nguyên theo vùng ở Sydney (`ap-southeast-2`). Với WAF bảo vệ CloudFront, chọn **Global** (`us-east-1`). Thứ tự dưới đây chỉ áp dụng cho phần Vi. Nếu còn dịch vụ phụ thuộc hoặc chưa hết hạn lưu, giữ tài nguyên và ghi ngày kiểm tra lại.

1. **AWS WAF.** Cùng Duy lưu cấu hình Web ACL `omniinbox-prod-web-acl` và hai rule `omniinbox-rate-limit-ip`, `AWS-AWSManagedRulesCommonRuleSet`. Sau khi ngừng phân phối demo, gỡ liên kết với CloudFront. Kiểm tra không còn liên kết khác trước khi xóa Web ACL. Kiểm tra lại danh sách Web ACL ở Global.
2. **Amazon Cognito.** Sau khi đóng phiên Portal và dọn API Gateway cùng Lambda phụ thuộc, kiểm tra User Pool `omniinbox-agent-pool`, App Client `omniinbox-web-client` và hai tài khoản thử. Lưu cấu hình đăng nhập và phân quyền đã lọc. Chỉ dọn tài khoản thử và App Client đã duyệt. Chỉ xóa pool nếu dành riêng cho demo. Kiểm tra lại danh sách pool và các client còn giữ.
3. **SSM Parameter Store.** Chờ Lambda, CloudFront và Telegram webhook ngừng sử dụng các tham số. Đối chiếu `/omniinbox/prod/webhook_secret`, `/omniinbox/prod/origin_verify_secret` và `/omniinbox/prod/telegram_bot_token` với Duy. Chỉ lưu tên và nơi sử dụng. Sau khi xóa các tham số được duyệt, tìm lại từng đường dẫn.
4. **AWS CloudTrail.** Giữ `omniinbox-prod-trail` trong các bước trên. Gần cuối đợt dọn, xác minh phạm vi trail, sự kiện cuối đã tới S3, khả năng đọc bản lưu và hạn giữ audit. Chỉ xóa trail riêng khi được duyệt và kiểm tra lại danh sách trail.
5. **Amazon S3.** Xóa trail không xóa log trong bucket. Đối chiếu bucket đích `aws-cloudtrail-logs-<ACCOUNT_ID>-c61a9bdc` với cấu hình đã lưu. Chỉ dọn bucket riêng khi hết hạn giữ và không còn nguồn ghi. Kiểm kê object, version và delete marker trước khi dọn. Kiểm tra lại bucket hoặc ghi hạn giữ phần còn lại. [Hướng dẫn CloudTrail](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-delete-trails-console.html)
6. **IAM.** Lưu quan hệ Role và Policy trong bảng dưới đây. Sau khi dịch vụ cuối cùng ngừng sử dụng, xóa inline policy của Role riêng đã duyệt, gỡ liên kết với managed policy rồi xóa Role. Kiểm tra riêng `omni-apigw-cloudwatch-role` vì API Gateway có thể dùng chung Role này. Chỉ gỡ liên kết với AWS managed policy `AmazonAPIGatewayPushToCloudWatchLogs`. Kiểm tra lại Role và quyền của dịch vụ còn giữ.
7. **AWS Budgets.** Mức **10 USD/tháng** là dự kiến, chưa xác nhận đã tạo Budget. Sau khi đối chiếu chi phí phát sinh cuối cùng trong Billing, kiểm tra danh sách Budgets. Nếu có Budget riêng đã được duyệt dọn, lưu cấu hình cảnh báo, xóa và kiểm tra lại. Nếu không có, ghi kết quả kiểm tra.

| IAM Role | Policy |
| --- | --- |
| `omni-ingest-role` | `omni-ingest-permissions` |
| `omni-normalizer-role` | `omni-normalizer-permissions` |
| `omni-api-role` | `omni-api-permissions` |
| `omni-ws-role` | `omni-ws-permissions` |
| `omni-outbound-role` | `omni-outbound-permissions` |
| `omni-apigw-cloudwatch-role` | `AmazonAPIGatewayPushToCloudWatchLogs` |

### Kiểm tra sau khi dọn

Sau ngày dọn, Trung Nam đối chiếu từng tên/ARN trong Console với bảng bàn giao và nguồn lực có tag trong Resource Groups/Tag Editor. Ghi kết quả **đã xóa**, **giữ đến ngày…** hoặc **còn sót**, kèm giờ kiểm tra, người kiểm tra và liên kết minh chứng. Khi Billing cập nhật, Vi đối chiếu chi phí mới theo dịch vụ và kỳ sử dụng. Ghi riêng kết quả dọn môi trường CDK ở mục 5.7.3.

Xóa Log Group sẽ xóa vĩnh viễn các log event đã lưu. Xóa SNS Topic cũng xóa các subscription của Topic. [AWS CloudWatch Logs](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_DeleteLogGroup.html) · [Amazon SNS](https://docs.aws.amazon.com/sns/latest/api/API_DeleteTopic.html)
