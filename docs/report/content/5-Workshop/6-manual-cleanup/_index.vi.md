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

**Kế hoạch Cleanup cho `manual-demo`.** OmniInbox được triển khai tại Sydney (`ap-southeast-2`), với CloudFront và WAF ở phạm vi Global. Nhóm đã lập danh sách tài nguyên và đề xuất thứ tự xử lý sau khi kết thúc demo. **Chưa thực hiện Cleanup trên AWS. Toàn bộ dữ liệu QA được giữ nguyên.**

## 1. Thứ tự Cleanup và phân công

Chọn từng bước trong sơ đồ để xem điều kiện cần kiểm tra. CloudWatch và SNS vẫn cần hoạt động trong lúc nhóm đối soát tin nhắn và xác định nguồn ghi log cuối cùng.

{{< cleanup-flow >}}

| Người phụ trách | Phạm vi | Quyết định dự kiến |
| --- | --- | --- |
| Nhật Anh | Portal, Simulator, bản phát hành và 9 bản ghi QA R3 | Giữ bản production, bản rollback và nhật ký tạo dữ liệu. Việc thu hồi R3 cần được duyệt riêng. |
| Duy | Telegram, WebSocket, Outbound, CloudFront, OAC và S3 hosting | Giữ hosting đến hết thời gian chấm bài và rollback. Chỉ xem xét dọn bot và OAC khi đã xác định được phạm vi sử dụng. |
| Hoài Nam | REST API, Ingest, Normalizer, API Handler, SQS và DynamoDB | Giữ consumer đến khi đối soát xong từng lô. Các bảng còn nguồn ghi hoặc chưa rõ khả năng khôi phục đều được giữ lại. |
| Trung Nam | 2 Alarm, 1 Metric Filter, 7 Log Group và 1 SNS Topic | Dự kiến dọn theo thứ tự này khi các nguồn ghi đã dừng và minh chứng đã lưu đủ. Giữ Topic nếu còn bên sử dụng. |
| Vĩ | WAF, Cognito, Parameter Store, IAM, CloudTrail, S3 audit và Budgets | Giữ Web ACL đang chờ xác minh, Role dùng chung và Budget của tài khoản. Bản lưu audit có thời hạn rà soát riêng. |

### Lưu minh chứng và dữ liệu QA {#evidence}

Bảy Log Group ở [mục 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/) có thời hạn lưu **7 ngày**. Trung Nam cần lưu các đoạn log đã che định danh và bí mật trước khi hết hạn, ghi rõ khoảng thời gian, múi giờ và nơi lưu. Nhóm kiểm tra khả năng mở lại từng tệp phục vụ báo cáo, video và đối chiếu chi phí. Dữ liệu hiệu năng R1810 và R1809 được lưu theo hai lượt riêng.

[R1812](../4-testing-demo/1-message-flow/) đạt **17/17** trên bản frontend #14. Nhóm đã lưu ảnh trước và sau lần retry duy nhất của MF-06. Nhật Anh giữ nhật ký tạo **3 hội thoại và 6 tin nhắn**. Nếu nhóm duyệt thu hồi riêng, Nhật Anh sẽ đối chiếu từng khóa với nhật ký và dừng nếu có sai lệch. Kết quả cần được kiểm tra ở cả bảng gốc và danh sách 50 hội thoại đầu trên Portal. Không chạy lại MF-06.

### Bàn giao frontend trước khi dừng hosting {#traffic}

Nhật Anh giữ bản build và minh chứng của môi trường Sydney. Duy chỉ xem xét dọn hosting khi nhóm đã hoàn tất QA, quay video, demo, chấm bài và không còn cần rollback.

1. **Lượt thử cuối.** Nhật Anh dự kiến ngừng gửi từ Simulator, kiểm tra các yêu cầu đang xử lý và xuất CSV ở cả hai tab. Với tin chưa rõ kết quả, cần đối chiếu lịch sử với người nhận để tránh gửi trùng.
2. **Phiên Portal.** Sau khi đăng xuất, đóng các tab và dừng tiến trình `npm run dev:aws`, trình duyệt thử phải ngừng gửi webhook, xin vé và kết nối lại WebSocket. Hoài Nam sẽ kiểm tra riêng hai cờ trên Ingest, `ALLOW_SIMULATOR=false` và `REQUIRE_SIMULATOR_AUTH=true`.
3. **Bản phát hành.** Theo bàn giao ngày 19/12/2026, bản production là #15 (`ccd188e`), bản rollback trực tiếp là #14 (`7c272ab`). Nhật Anh giữ #11 (`976d013`) và #7 (`6a1d087`) ngoại tuyến. Mỗi bản cần ZIP, manifest, SHA-256, chính sách cache và metadata S3. Kho lưu nội bộ chỉ nhận dữ liệu đã lọc, loại trừ hồ sơ trình duyệt, dữ liệu phiên và tệp `.env`.
4. **Cấu hình thử.** Bản sao dùng cho demo cần tách khỏi cấu hình Sydney. Khi chạy ở chế độ `VITE_USE_MOCK=true`, ứng dụng chỉ dùng dữ liệu mô phỏng. Môi trường CDK sẽ dùng một bản build riêng từ đầu ra của stack tương ứng.

Nhật Anh phụ trách xác nhận thời điểm kết thúc thử và nơi lưu bản build. Duy kiểm kê cả các phiên bản object S3 dùng để khôi phục.

### Điều kiện ngừng lưu lượng qua CloudFront

Distribution `OmniInbox-Manual` (`E39MR637G1IOL4`) dùng OAC để đọc S3 riêng tư và chuyển `/prod/*` đến REST API. Duy cần đối chiếu cả lưu lượng từ Portal lẫn các cập nhật Telegram đang chờ. Khi demo ngừng phục vụ, Duy và Vĩ mới xem xét tách `omniinbox-prod-web-acl` và chờ CloudFront cập nhật xong. OAC được giữ đến khi không còn distribution tham chiếu. CloudFront Free vẫn là đề xuất, cấu hình WAF có metric tại `us-east-1` và chưa có đích ghi log riêng theo bàn giao của Duy.

Bản #15 thay `index.html`, thêm 7 asset, dùng lại 5 asset của #14 và không phát sinh dịch vụ AWS mới. Ngày 19/12/2026, CloudFront đạt **28/28** kiểm tra tại mỗi điểm đo. Khi đối chiếu với manifest, Nhật Anh kiểm tra đủ **13/13 tệp** từng bản. Duy kiểm kê từng phiên bản object và delete marker trong `omniinbox-frontend-sydney-k7m2`. Mỗi asset dùng chung chỉ tính một lần, nhưng cần giữ đủ 12 asset của #14 cho các tab đang mở và rollback.

### Xác định thời điểm ngừng ghi log

Duy và Hoài Nam cần đối soát hàng đợi trước khi gỡ WebSocket và Outbound. Hồ sơ bàn giao cho Trung Nam gồm cấu hình đã lọc, thời điểm sự kiện cuối và kết quả kiểm tra từng nguồn. Khoảng chờ **2–5 phút** do Duy đề xuất chỉ dùng để quan sát log đến muộn. Nếu còn sự kiện mới, nhóm giữ Log Group để kiểm tra lại nguồn ghi.

| Nguồn | Điều kiện dự kiến | Cách xác minh |
|---|---|---|
| Telegram và Ingest | Ngừng nhận tin mới từ `/prod/webhook/telegram` trước khi ngừng phân phối. Đối chiếu cập nhật đang chờ và phản hồi chưa hoàn tất. | Bản ghi `getWebhookInfo` đã lọc có URL trống, số cập nhật chờ bằng 0 và Ingest không nhận tin mới. Không mặc định bỏ tin đang chờ. |
| `OmniInbox-WebSocket-API` · `zfvwpb2tz1/prod` | Sau khi đóng Portal và Simulator, chờ Normalizer và API Handler ngừng gửi qua `WS_ENDPOINT`. Đối chiếu ba route `$connect`, `$disconnect`, `$default` với `omni-ws-handler`. | Kiểm tra stage và integration trước Lambda. Đối chiếu access log, execution log nếu có và log Lambda. Rà các quyền `ManageConnections` cùng Vĩ. |
| `omni-outbound-sender` | Chờ phản hồi cuối, CloudFront ngừng chuyển tiếp và REST API ngừng gọi qua `POST /messages/reply`. | Đối chiếu integration, quyền invoke và sự kiện cuối trong log Outbound trước khi bàn giao các bảng DynamoDB. |

### Đối soát SQS và DLQ {#queues}

Hoài Nam và Vĩ cần khớp tên tài nguyên, ARN, tài khoản, Region và stage `prod` trước khi xem xét từng mục. Hồ sơ bàn giao gồm cấu hình stage, mã băm gói Lambda, log đã lọc và trạng thái hàng đợi. Duy đối chiếu riêng các tin `SENDING` hoặc `UNKNOWN` với lịch sử để tránh gửi trùng.

1. **Kiểm tra từng lô.** Hoài Nam cần đối chiếu số tin visible, delayed, in-flight và tuổi tin ở nhiều thời điểm với log xử lý từng lô. Nếu còn tin chưa rõ kết quả, nhóm giữ consumer và thống nhất phương án trước khi hết hạn lưu **4 ngày** ở queue chính hoặc **14 ngày** ở DLQ. Kế hoạch này không bao gồm purge hay redrive.
2. **Event Source Mapping.** Khi đã đối chiếu đủ dữ liệu, Hoài Nam mới xem xét dừng polling của mapping `ref-153b4a7d`. Điều kiện để gỡ mapping là trạng thái `Disabled` và mọi lần gọi cũ đã kết thúc. Cần kiểm tra cả nguồn SQS và đích `omni-message-normalizer`.

### Gỡ phụ thuộc giữa dịch vụ và dữ liệu {#services}

1. **REST API và Lambda.** Khi CloudFront ngừng dùng origin, Hoài Nam kiểm tra domain mapping và các stage khác của `OmniInbox-REST-API`. Phần dành riêng cho demo được xem xét trước các hàm `omni-api-handler`, `omni-message-normalizer` và `omni-webhook-ingest`. Duy phụ trách WebSocket và Outbound. Mỗi hàm cần được đối chiếu trigger, caller, alias, version và quyền invoke trước khi chuyển sang IAM.
2. **SQS.** Sau khi các tác vụ chuyển tin và retry kết thúc, thứ tự dự kiến là `omni-inbound-queue` rồi đến `omni-inbound-dlq`. DLQ cần được giữ đến khi từng lỗi đã được xử lý hoặc lưu lại và mọi queue nguồn đã ngừng tham chiếu. Hoài Nam đối chiếu cả hai tên trong SQS.
3. **DynamoDB.** Khi mọi nguồn ghi đã dừng, kể cả WebSocket và Outbound, Hoài Nam và Vĩ rà PITR, AWS Backup, bản export, bản sao khác Region và khả năng khôi phục. Thứ tự đề xuất cho các bảng được duyệt là `OmniWSConnections` → `OmniIdempotency` → `OmniMessages` → `OmniConversations`. Chỉ mục `gsi-all-by-time` được đối chiếu cùng bảng mẹ. Mỗi bản sao cần ghi thời hạn giữ và chi phí dự kiến.

## 2. Hai Alarm, Metric Filter và SNS Topic {#monitoring}

Khi các nguồn ghi đã dừng và dữ liệu cần thiết đã được lưu, Trung Nam dự kiến xử lý **hai Alarm → Metric Filter → bảy Log Group ở phần 3 → SNS Topic**.

| Tài nguyên và mục đích | Phụ thuộc | Dữ liệu cần lưu | Điều kiện dự kiến để dọn | Cách xác minh |
| --- | --- | --- | --- | --- |
| `OmniInbox-DLQ-Messages-Alarm` cảnh báo tin vào DLQ | `omni-inbound-dlq` → `AWS/SQS/ApproximateNumberOfMessagesVisible` → Alarm → `omni-alert-topic` | Details, History, action và kết quả xử lý DLQ. Maximum ≥ 1, 1/1 kỳ 1 phút. | Chỉ gỡ Alarm sau khi Hoài Nam chốt trạng thái DLQ và nhóm lưu đủ lịch sử cần thiết. | Tìm theo tên đầy đủ trong **All alarms**. Ghi thời điểm và kết quả. |
| `OmniInbox-Normalizer-Failures-Alarm` cảnh báo lỗi chuẩn hóa | Metric Filter → `OmniInbox/NormalizerFailures` → Alarm → cùng SNS Topic | Details, History, action và hai email ngày 14/12 đã che định danh. Sum ≥ 1, 1/1 kỳ 5 phút. | Gỡ Alarm sau lần đối chiếu cuối và trước khi gỡ Metric Filter. | Tìm lại đúng tên Alarm và lưu kết quả. |
| Metric Filter `NormalizerFailures` đếm log lỗi | Log Group `/aws/lambda/omni-message-normalizer` → filter → metric dùng bởi Alarm trên | Pattern `"[NORMALIZER_FAILURE]"`, namespace, metric name, value 1 và default 0. | Gỡ filter trên đúng Log Group sau khi Alarm ngừng sử dụng metric và trước khi dọn log. | Kiểm tra danh sách filter ngay trên Log Group trước khi xóa Log Group. |
| SNS Topic `omni-alert-topic` gửi cảnh báo qua email | Hai Alarm, email subscription và mọi publisher khác dùng cùng ARN | ARN, protocol, trạng thái subscription, thời gian và bằng chứng email thực nhận nếu có. Che địa chỉ nhận. | Topic được xem xét cuối cùng sau khi xác nhận không còn publisher, bên nhận cần giữ hoặc thông báo đang chờ. | Tìm lại Topic và kiểm tra **Subscriptions** theo ARN cũ. Ghi các subscription hay tài nguyên dùng chung cần theo dõi. |

Ở lần kiểm tra 5.3.7, cả hai Alarm hiển thị **OK**, action bật và SNS có subscription **Confirmed**. Ngày 14/12, hộp thư nhận đủ hai email của **Normalizer Alarm**. Đối chiếu hai mốc chuyển trạng thái 21:21:47 và 22:29:47 (UTC+7) với [minh chứng ở mục 5.4.3](../4-testing-demo/3-deduplication-retry-dlq/). **DLQ Alarm** được tạo ngày 17/12 nên vẫn cần minh chứng kích hoạt và email riêng. Với cả hai Alarm, dữ liệu thiếu được xử lý là **not breaching**.

## 3. Bảy Log Group

Bảy Log Group tại Sydney có chung hai điều kiện kiểm tra.

- **Trước khi dọn**, người phụ trách xác nhận nguồn ghi đã dừng và bản trích log đọc được. Riêng Normalizer cần đối chiếu cả Metric Filter ở phần 2. Nếu có execution log của API Gateway ngoài danh sách, nhóm sẽ kiểm kê riêng và kiểm tra thời hạn lưu của từng Log Group.
- **Khi xác minh**, Trung Nam sẽ tìm theo tên đầy đủ trong **CloudWatch → Logs → Log Management**. Nếu Log Group xuất hiện trở lại, nhóm cần xác định nguồn còn ghi trước khi tiếp tục.

| Log Group | Mục đích | Phụ thuộc cần xử lý trước | Dữ liệu cần lưu |
| --- | --- | --- | --- |
| `/aws/lambda/omni-webhook-ingest` | Tiếp nhận webhook | Hoài Nam, Duy · `omni-webhook-ingest` · Webhook, Simulator | Phản hồi `QUEUED` và REPORT Ingest của R1810, lưu riêng R1809 để đối chiếu |
| `/aws/lambda/omni-message-normalizer` | Chuẩn hóa từng lô tin | Hoài Nam · `omni-message-normalizer` · SQS event source mapping, Metric Filter | REPORT R1810 và R1809 theo từng lượt, kết quả từng lô và log retry ngày 14/12 |
| `/aws/lambda/omni-api-handler` | Xử lý yêu cầu REST | Hoài Nam · `omni-api-handler` · REST API prod | Một yêu cầu QA với thời điểm, mã kết quả và thời lượng |
| `/aws/lambda/omni-ws-handler` | Xử lý kết nối WebSocket | Duy · `omni-ws-handler` · WebSocket API prod | Kết quả kết nối/ngắt kết nối, mã trạng thái và thời điểm |
| `/aws/lambda/omni-outbound-sender` | Gửi phản hồi ra kênh | Duy · `omni-outbound-sender` · Outbound integration | Kết quả gửi QA và lỗi gửi lại nếu có |
| `/aws/apigateway/omniinbox-rest-api-prod` | Access log REST | Hoài Nam · Stage `prod` của OmniInbox-REST-API đã gỡ hoặc đổi access log destination | Mẫu GET, resourcePath, status, responseLatency và integrationLatency |
| `/aws/apigateway/omniinbox-ws-api-prod` | Access log WebSocket | Duy · Stage `prod` của OmniInbox-WebSocket-API đã gỡ hoặc đổi access log destination | Mẫu routeKey, eventType, status và thời điểm |

## 4. Tài nguyên dùng chung và thời hạn lưu {#review}

Trung Nam tổng hợp quyết định của từng thành viên trong `docs/BangTaiNguyen.md`. Quy trình đối chiếu và các nội dung chờ xác nhận được ghi trong `docs/CleanUp.md`.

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

### Phân biệt tài nguyên manual và CDK

Mục 5.6 chỉ áp dụng cho `manual-demo`. Stack, tài nguyên được giữ lại theo chính sách của stack và phần bootstrap của CDK thuộc **mục 5.7.3** do Vĩ phụ trách. Nếu có `CDKToolkit`, bucket chứa asset, ECR repository hoặc IAM Role dùng chung, nhóm giữ nguyên để xác định stack nào còn phụ thuộc. Các bản sao và tài nguyên được giữ lại vẫn cần theo dõi chi phí.

## 5. Checklist xác minh cuối cùng {#checklist}

Các ô dưới đây là tiêu chí cho đợt đối chiếu sau này. Nhóm chưa ghi nhận kết quả Cleanup.

- [ ] **Phạm vi.** Mỗi tài nguyên có tên hoặc ARN đã che định danh, tài khoản, Region, người phụ trách, quyết định giữ hoặc dọn và lý do. Hoài Nam xác nhận cách ghép mã C2, C5–C8 với công việc backend trước khi nhóm duyệt.
- [ ] **Dữ liệu.** Nhật Anh kiểm tra bản build, nhật ký R3 và minh chứng MF-06. Hoài Nam đối chiếu cả hai queue, các bản backup và từng trường hợp còn chờ xử lý.
- [ ] **Lưu lượng.** Duy kiểm tra webhook, WebSocket, Outbound, CloudFront và các liên kết OAC. Vĩ đối chiếu liên kết WAF, gồm cả Amplify, cùng các dịch vụ còn sử dụng Cognito, Parameter Store và IAM.
- [ ] **Giám sát.** Trung Nam đối chiếu đủ 11 tài nguyên, tìm các Log Group xuất hiện lại và rà những subscription hoặc nguồn gửi SNS còn hoạt động. Log dùng cho audit có kỳ lưu riêng.
- [ ] **Tồn dư.** Từng người đối chiếu tên hoặc ARN trong Console của dịch vụ với bảng tài nguyên. Resource Groups và Tag Editor hỗ trợ kiểm tra thêm những tài nguyên có tag. Mỗi mục còn giữ cần có người phụ trách và ngày xem lại.
- [ ] **Chi phí.** Vĩ đối chiếu mức sử dụng mới sau T0 với các khoản cập nhật muộn và phí lưu trữ còn lại. Tổng hóa đơn tháng có thể vẫn bao gồm chi phí phát sinh trước T0.

Biên bản kiểm tra cần ghi kết quả từng mục, thời điểm kèm múi giờ, người xác nhận và liên kết minh chứng đã lọc.

Xóa Log Group sẽ xóa vĩnh viễn các log event đã lưu. Xóa SNS Topic cũng xóa các subscription của Topic. [AWS CloudWatch Logs](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_DeleteLogGroup.html) · [Amazon SNS](https://docs.aws.amazon.com/sns/latest/api/API_DeleteTopic.html)
