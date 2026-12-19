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
3. Sau khi nhóm chốt dừng demo, Nhật Anh và Duy ngừng Simulator, webhook và lưu lượng thử. Hoài Nam đối chiếu queue, DLQ, tác vụ đang xử lý và dữ liệu cần giữ trước khi dừng consumer. Duy và Vĩ phối hợp xử lý các liên kết CloudFront, WAF, OAC. Owner của từng API và Lambda xác nhận nguồn đã ngừng ghi. Giữ monitoring trong suốt bước này.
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

Các bước dưới đây dựa trên cấu hình trong workshop. Chờ Hoài Nam xác nhận đã xử lý xong hàng đợi trước khi gỡ WebSocket và outbound. Duy và Vĩ cần đối chiếu với tài nguyên thực tế và xác nhận phạm vi dùng chung trước khi dọn.

| Người phụ trách | Điều kiện và thứ tự | Cách kiểm tra |
| --- | --- | --- |
| Nhật Anh và Duy | #15 thay `index.html`, thêm 7 asset và dùng chung 5 asset với #14. Giữ 12 asset của #14 cho tab đang mở và khôi phục. Không phát sinh dịch vụ AWS mới. | Ngày 19/12/2026, CloudFront đạt 28/28 kiểm tra tại mỗi điểm đo. Đối chiếu 13/13 tệp từng bản với manifest. Kiểm kê các phiên bản object S3 riêng và chỉ tính mỗi asset dùng chung một lần. |
| Duy | Lưu trạng thái webhook Telegram đã che định danh. Khi đã kết thúc demo, ngừng nhận tin mới, chờ xử lý xong phản hồi rồi gỡ liên kết webhook dành riêng cho demo. | Kiểm tra trạng thái webhook với Duy, số cập nhật còn chờ và log Ingest. Đối chiếu từng phản hồi chưa rõ kết quả. |
| Duy và Hoài Nam | Sau khi ngừng phiên Portal, kiểm tra các kết nối và lần gửi còn chạy. Gỡ tích hợp, quyền gọi và tài nguyên WebSocket, outbound dành riêng cho demo trước khi dọn các bảng liên quan. | Đối chiếu stage `prod`, `omni-ws-handler`, `omni-outbound-sender` và các nguồn ghi vào DynamoDB. |
| Duy và Vĩ | Lưu cấu hình đã lọc và danh sách phiên bản S3. Ngừng phân phối demo trước khi tháo bảo vệ. Đối chiếu liên kết với `omniinbox-prod-web-acl`, REST origin và OAC. Chỉ gỡ tài nguyên riêng khi đã hết tham chiếu. | Kiểm tra trạng thái distribution, liên kết Web ACL và OAC. Kiểm kê object version và delete marker trong `omniinbox-frontend-sydney-k7m2` trước khi quyết định dọn bucket. |

### Điểm ngừng ghi log của Duy

Duy đối chiếu ba nguồn dưới đây với Hoài Nam trước khi bàn giao cho Trung Nam. Lưu cấu hình đã che thông tin nhạy cảm, thời điểm sự kiện cuối và kết quả đối chiếu. Khoảng chờ **2–5 phút** do Duy đề xuất chỉ để quan sát log đến muộn. Nếu còn sự kiện mới, giữ Log Group và kiểm tra lại nguồn ghi.

| Nguồn | Điều kiện dự kiến | Cách xác minh |
|---|---|---|
| Telegram và Ingest | Ngừng nhận tin mới từ `/prod/webhook/telegram` trước khi ngừng phân phối. Đối chiếu cập nhật đang chờ và phản hồi chưa hoàn tất. | Bản ghi `getWebhookInfo` đã lọc có URL trống, số cập nhật chờ bằng 0 và Ingest không nhận tin mới. Không mặc định bỏ tin đang chờ. |
| `OmniInbox-WebSocket-API` · `zfvwpb2tz1/prod` | Sau khi đóng Portal và Simulator, chờ Normalizer và API Handler ngừng gửi qua `WS_ENDPOINT`. Đối chiếu ba route `$connect`, `$disconnect`, `$default` với `omni-ws-handler`. | Kiểm tra stage và integration trước Lambda. Đối chiếu access log, execution log nếu có và log Lambda. Rà các quyền `ManageConnections` cùng Vĩ. |
| `omni-outbound-sender` | Chờ phản hồi cuối, CloudFront ngừng chuyển tiếp và REST API ngừng gọi qua `POST /messages/reply`. | Đối chiếu integration, quyền invoke và sự kiện cuối trong log Outbound trước khi bàn giao các bảng DynamoDB. |

**Hosting.** Distribution `OmniInbox-Manual` (`E39MR637G1IOL4`) dùng OAC cho S3 riêng tư và chuyển `/prod/*` đến REST API. Đối chiếu liên kết WAF với Vĩ khi distribution đã ngừng phục vụ. Chỉ xem xét dọn OAC khi không còn distribution tham chiếu. Kiểm kê phiên bản và delete marker trong `omniinbox-frontend-sydney-k7m2` theo danh sách build ở trên. CloudFront Free vẫn là đề xuất. Theo bàn giao của Duy, WAF có metric ở `us-east-1` và chưa cấu hình đích ghi log riêng.

### Dừng backend sau khi ngừng nguồn gửi

Hoài Nam đối chiếu tài khoản, Region, stage `prod` và từng ARN với Vĩ. Trước khi thao tác, lưu cấu hình stage, mã băm gói Lambda, log đã lọc và trạng thái queue. Duy xác nhận trạng thái webhook, WebSocket và outbound. Tách riêng các tin `SENDING` hoặc `UNKNOWN` để kiểm tra lịch sử và tránh gửi trùng.

1. **Kiểm tra hàng đợi.** Trong SQS, kiểm tra nhiều lần số tin visible, delayed, in-flight và tuổi tin. Đối chiếu log từng lô và từng lỗi. Nếu còn tin chưa xử lý, dừng để thống nhất phương án trước khi hết retention 4 ngày ở queue chính hoặc 14 ngày ở DLQ. Giữ consumer cần thiết cho đến khi xử lý xong. Không tự purge hoặc redrive.
2. **Gỡ Event Source Mapping.** Khi đã chốt dữ liệu, dừng polling và chờ mapping chuyển sang `Disabled`. Chờ các lần gọi đang chạy kết thúc rồi gỡ mapping. Kiểm tra lại cả nguồn SQS và đích `omni-message-normalizer`.
3. **Gỡ REST API và Lambda.** Sau khi Duy xác nhận CloudFront đã ngừng dùng origin, kiểm tra domain mapping và các stage khác. Chỉ gỡ phần dành riêng cho demo. Khi đã hết trigger và caller, lần lượt kiểm tra và gỡ `omni-api-handler`, `omni-message-normalizer` và `omni-webhook-ingest`. Rà lại alias, version và quyền invoke còn sót. Giữ các role đang dùng.
4. **Dọn SQS.** Xác nhận các tác vụ chuyển tin và retry đã kết thúc. Gỡ `omni-inbound-queue` trước. Chỉ gỡ `omni-inbound-dlq` khi từng lỗi đã được xử lý hoặc lưu lại và mọi queue nguồn đã ngừng tham chiếu. Kiểm tra lại cả hai tên trong SQS.
5. **Dọn DynamoDB và kiểm tra backup.** Chờ mọi nguồn ghi dừng, kể cả WebSocket và outbound. Cùng Vĩ kiểm tra PITR, AWS Backup, export, bản sao khác Region và khả năng khôi phục trước khi xóa. Giữ bảng nếu còn nghi vấn. Với các bảng đã duyệt, xử lý theo thứ tự `OmniWSConnections` → `OmniIdempotency` → `OmniMessages` → `OmniConversations`. Đối chiếu GSI `gsi-all-by-time` cùng bảng mẹ. Ghi hạn giữ và chi phí từng bản sao còn lại.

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

### Tài nguyên và quyết định giữ theo bàn giao của Vĩ

Ngày 19/12/2026, Vĩ bàn giao cấu hình sau cho môi trường Sydney. Tài nguyên dùng chung và tài nguyên chưa xác minh hết liên kết đều được ghi **giữ**.

1. **AWS WAF · Global (`us-east-1`).** Web ACL `omniinbox-prod-web-acl` gồm `omniinbox-rate-limit-ip` và `AWS-AWSManagedRulesCommonRuleSet`. Lưu thứ tự, hành động và số liệu đã lọc. Vĩ xác nhận liên kết CloudFront nhưng chưa đủ quyền liệt kê liên kết Amplify. **Giữ Web ACL** cho đến khi xác minh cả hai. Việc gỡ liên kết CloudFront chưa đủ để kết luận Web ACL chỉ dùng cho demo. Giữ nhóm quy tắc do AWS quản lý.
2. **Cognito.** Hai tài khoản thử đều ở trạng thái `Confirmed`. Lưu minh chứng đăng nhập và phân quyền đã lọc. Sau khi đóng phiên Portal, đối chiếu tài khoản, App Client `omniinbox-web-client`, callback và các tích hợp. Kiểm tra authorizer, Lambda, domain và bảo vệ chống xóa trước khi xem xét User Pool `omniinbox-agent-pool`. Kiểm tra lại danh sách Users, App Clients và User Pools.
3. **SSM Parameter Store.** Chỉ ghi tên và nơi sử dụng dưới `/omniinbox/prod/`. Giữ `webhook_secret` đến khi cả webhook và Ingest dừng. Giữ `origin_verify_secret` đến khi gỡ liên kết origin và Ingest, API, Outbound ngừng sử dụng. Giữ `telegram_bot_token` đến khi webhook và Outbound dừng. Duy xác nhận phạm vi dùng chung của bot. Đối chiếu lại từng đường dẫn với Vĩ.
4. **IAM.** Năm Role Lambda trong bảng dưới có inline policy tương ứng và cùng gắn `AWSLambdaBasicExecutionRole`. Lưu trust policy đã lọc và danh sách liên kết. Chỉ xem xét Role riêng khi không còn phiên bản Lambda hoặc dịch vụ nào tham chiếu. **Giữ `omni-apigw-cloudwatch-role` cùng `AmazonAPIGatewayPushToCloudWatchLogs`** vì API Gateway Settings tại Sydney dùng Role ở cấp tài khoản và Region. Đối chiếu ARN trong Settings. Giữ các policy do AWS quản lý.
5. **CloudTrail và S3 audit.** `omniinbox-prod-trail` có Home Region Sydney, ghi đa vùng và đang ở trạng thái `Logging` khi bàn giao. Giữ trail đến gần cuối quy trình dự kiến. Kiểm tra sự kiện cuối đã đến S3, nguồn ghi khác và khả năng đọc bản lưu. [Xóa trail vẫn giữ log trong S3](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-delete-trails-console.html). **Giữ** `aws-cloudtrail-logs-<ACCOUNT_ID>-c61a9bdc` đến hạn rà soát. Bucket chưa có quy tắc Lifecycle. Versioning và Object Lock đang tắt. Rà prefix dùng chung, bản sao, phiên bản cũ, delete marker và multipart upload chưa hoàn tất.
6. **AWS Budgets.** Vĩ xác nhận đã tạo `OmniInbox-Monthly-Budget` ngày 19/12/2026. Ngân sách **10 USD/tháng** tính chi phí thực tế toàn tài khoản, loại trừ Credit. Email nhận cảnh báo đã xác thực. Hai ngưỡng là 80% (8 USD) và 100% (10 USD). Không có Budget Actions tự dừng dịch vụ. Giữ đến khi đối soát xong. **Giữ nguyên** `My-200$-budget` (200 USD) của tài khoản. Đối chiếu cả hai tên trong Budgets.

**Mốc đối soát đề xuất.** T0 là mốc giả định sau demo, chấm bài và khi hết nhu cầu khôi phục. Nhóm chỉ lập kế hoạch, không đặt lịch xóa.

| Mốc | Nội dung đối soát |
|---|---|
| Trước T0 | Lưu minh chứng trong hạn log 7 ngày và ghi chi phí theo ngày, dịch vụ, Region. |
| T0 + 24 giờ và 48 giờ | Vĩ và Trung Nam đối chiếu Bills và Cost Explorer nếu đã bật. Tách phí cập nhật muộn khỏi mức sử dụng mới. |
| T0 + 7 ngày | Hoài Nam và Vĩ rà backup, bản xuất và nhu cầu phục hồi của demo. |
| T0 + 30 ngày | Vĩ rà thời hạn audit, nguồn ghi và yêu cầu giữ thêm. |
| Hóa đơn cuối kỳ | Tách chi phí demo, tài nguyên chủ động giữ và phần khác trong tài khoản. Đối chiếu kỳ sau nếu còn bản lưu. |

### Bảng Role và Policy

| IAM Role | Policy |
| --- | --- |
| `omni-ingest-role` | `omni-ingest-permissions` |
| `omni-normalizer-role` | `omni-normalizer-permissions` |
| `omni-api-role` | `omni-api-permissions` |
| `omni-ws-role` | `omni-ws-permissions` |
| `omni-outbound-role` | `omni-outbound-permissions` |
| `omni-apigw-cloudwatch-role` | `AmazonAPIGatewayPushToCloudWatchLogs` |

### Kiểm tra sau khi dọn

Sau ngày dọn, Trung Nam đối chiếu từng tên/ARN trong Console với bảng bàn giao và nguồn lực có tag trong Resource Groups/Tag Editor. Ghi kết quả **đã xóa**, **giữ đến ngày…** hoặc **còn sót**, kèm giờ kiểm tra, người kiểm tra và liên kết minh chứng. Khi Billing cập nhật, Vĩ đối chiếu chi phí mới theo dịch vụ và kỳ sử dụng. Ghi riêng kết quả dọn môi trường CDK ở mục 5.7.3.

Xóa Log Group sẽ xóa vĩnh viễn các log event đã lưu. Xóa SNS Topic cũng xóa các subscription của Topic. [AWS CloudWatch Logs](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_DeleteLogGroup.html) · [Amazon SNS](https://docs.aws.amazon.com/sns/latest/api/API_DeleteTopic.html)
