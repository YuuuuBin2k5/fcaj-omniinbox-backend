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

Trong phần này, bạn sẽ tìm hiểu cách dọn các tài nguyên đã tạo ở [mục 5.3](../3-manual-deployment/) sau khi hoàn tất bài thực hành. Với OmniInbox, cần ngừng nhận tin mới trước, xử lý hết tin đang chờ rồi mới gỡ các dịch vụ lưu trữ và giám sát.

> **Lưu ý.** Tại thời điểm lập báo cáo, môi trường `manual-demo` vẫn được giữ để trình diễn và đối chiếu kết quả. Các bước dưới đây mô tả quy trình dọn dẹp. Chưa có tài nguyên AWS hay dữ liệu kiểm thử nào bị xóa trong bước này.

{{< cleanup-flow >}}

## 1. Chuẩn bị trước khi dọn dẹp {#evidence}

1. Mở [AWS Management Console](https://console.aws.amazon.com/), kiểm tra tài khoản và chọn **Asia Pacific (Sydney)** (`ap-southeast-2`). Với CloudFront và Web ACL gắn với CloudFront, chọn phạm vi **Global**.
2. Đối chiếu tên tài nguyên với cấu hình đã tạo trong bài thực hành. Nếu chưa rõ tài nguyên có được dùng chung hay không, hãy giữ lại để kiểm tra.
3. Lưu lịch sử hội thoại cần đối chiếu, kết quả [kiểm thử](../4-testing-demo/) và các bản sao cần cho việc khôi phục. Kiểm tra lại khả năng đọc dữ liệu trước khi tiếp tục.

| Dữ liệu | Nội dung cần kiểm tra |
| --- | --- |
| CloudWatch Logs | Bảy Log Group ở [mục 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/#monitoring) lưu log trong **7 ngày**. Xuất các log event cần thiết trước khi hết hạn. |
| Hiệu năng và cảnh báo | Lưu riêng CSV của R1809 và R1810, các dòng `REPORT` của Lambda, lịch sử Alarm và email SNS. Che thông tin nhận diện trước khi chia sẻ. |
| Frontend | Đối chiếu bản build, manifest, SHA-256 và metadata của object trên S3. Giữ các asset dùng chung với bản rollback cho đến khi không còn cần khôi phục. |
| DynamoDB | Kiểm tra dữ liệu hội thoại, tin nhắn, khóa chống trùng và các bản backup hoặc export. Dữ liệu của ba hội thoại kiểm thử gồm chín bản ghi vẫn được giữ nguyên trong môi trường minh họa. |

## 2. Ngừng nhận tin mới {#traffic}

1. Trên **Customer Simulator**, chọn **Dừng đo** nếu đang đo hiệu năng. Xuất CSV ở cả phía gửi và phía nhận. Dừng gửi tin thử từ các kênh mô phỏng.
2. Trên **Agent Portal**, mở lại lịch sử của các tin đang ở trạng thái `SENDING` hoặc `UNKNOWN`. Kiểm tra `messageId` trước khi kết thúc phiên để tránh gửi trùng. Đăng xuất và đóng các tab Portal và Simulator.
3. Với bot dành riêng cho bài thực hành, gỡ webhook Telegram đã cấu hình ở [mục 5.3.4](../3-manual-deployment/4-telegram-websocket/). Giữ lại các bản cập nhật đang chờ xử lý. Kiểm tra `getWebhookInfo` và đối chiếu `pending_update_count` với log của `omni-webhook-ingest`.
4. Kiểm tra các nguồn gửi khác vào REST API. Chỉ chuyển sang bước tiếp theo khi Ingest không còn nhận yêu cầu mới và các phản hồi đang gửi đã có kết quả.

**Giữ Lambda Normalizer, WebSocket, CloudWatch và SNS hoạt động trong lúc kiểm tra hàng đợi.** Nếu gỡ Normalizer quá sớm, các tin đã được Ingest tiếp nhận có thể vẫn còn trong SQS.

## 3. Kiểm tra Amazon SQS và DLQ {#queues}

1. Vào **Amazon SQS → Queues**, chọn `omni-inbound-queue` và mở tab **Monitoring**.
2. Kiểm tra số tin đang chờ, đang xử lý và bị trì hoãn qua các metric `ApproximateNumberOfMessagesVisible`, `ApproximateNumberOfMessagesNotVisible` và `ApproximateNumberOfMessagesDelayed`. Theo dõi qua nhiều chu kỳ và so sánh với log xử lý từng lô của Normalizer.
3. Mở `omni-inbound-dlq`. Nếu còn tin lỗi, dừng tại đây để lưu và đối chiếu từng trường hợp theo [mục 5.4.3](../4-testing-demo/3-deduplication-retry-dlq/). Không dùng **Purge** để làm trống hàng đợi.
4. Khi đã đối chiếu toàn bộ tin và lưu các trường hợp cần kiểm tra, mở **Lambda → Functions → omni-message-normalizer**. Trong **Configuration → Triggers**, chọn trigger của `omni-inbound-queue` và chọn **Disable**. Đợi trạng thái `Disabled` và các lần chạy hiện tại kết thúc rồi gỡ trigger.

**Kết quả cần kiểm tra.** Hàng đợi không nhận thêm tin, không còn lô đang xử lý và không còn Event Source Mapping giữa hàng đợi với Normalizer. Thời hạn lưu đã cấu hình ở [mục 5.3.2](../3-manual-deployment/2-dynamodb-sqs-dlq/) là 4 ngày cho hàng đợi chính và 14 ngày cho DLQ.

## 4. Gỡ các dịch vụ của ứng dụng {#services}

### CloudFront, AWS WAF và S3

1. Trong **CloudFront → Distributions**, chọn `OmniInbox-Manual`. Kiểm tra hai origin gồm S3 lưu frontend và REST API phục vụ đường dẫn `/prod/*`.
2. Khi không còn cần truy cập bản demo, chọn **Disable** và đợi CloudFront cập nhật xong. Gỡ liên kết với Web ACL của bài thực hành, đợi thay đổi có hiệu lực rồi chọn **Delete** cho distribution đã tắt. Xem [hướng dẫn xóa distribution của AWS](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/HowToDeleteDistribution.html).
3. Trong **AWS WAF**, kiểm tra các tài nguyên liên kết với `omniinbox-prod-web-acl`. Chỉ [xóa Web ACL](https://docs.aws.amazon.com/waf/latest/developerguide/web-acl-deleting.html) khi không còn liên kết. Trong môi trường minh họa, liên kết với Amplify chưa được xác minh nên Web ACL được giữ lại.
4. Kiểm tra **Origin Access Control (OAC)** đã cấu hình ở [mục 5.3.6](../3-manual-deployment/6-s3-cloudfront-waf/). Chỉ xóa OAC khi không còn distribution nào sử dụng.
5. Vào **Amazon S3 → General purpose buckets**, chọn bucket frontend `omniinbox-frontend-sydney-k7m2`. Sau khi kiểm tra bản lưu và các phiên bản object, chọn **Empty**, rồi **Delete** nếu bucket chỉ dành cho bài thực hành.

> **Cảnh báo.** Thao tác [Empty bucket](https://docs.aws.amazon.com/AmazonS3/latest/userguide/empty-bucket.html) có thể xóa cả các phiên bản object cũ. Bucket lưu log CloudTrail được xử lý riêng ở bước 6.

### API Gateway và Lambda

1. Vào **API Gateway → APIs**. Kiểm tra stage `prod`, domain mapping, integration và các stage khác của `OmniInbox-WebSocket-API` và `OmniInbox-REST-API`. Nếu API chỉ phục vụ bài thực hành, chọn API tương ứng và dùng **Delete**. Với API dùng chung, giữ nguyên API và các stage ngoài phạm vi bài thực hành.
2. Vào **Lambda → Functions**, kiểm tra trigger và quyền gọi của các hàm trong bảng. Với từng hàm đã hết nguồn gọi và không còn tác vụ đang chạy, chọn **Actions → Delete**.
3. Kiểm tra lại danh sách API, hàm Lambda và các quyền invoke còn lại. Giữ IAM Role cho đến khi các dịch vụ liên quan đã ngừng sử dụng.

| Lambda | Phụ thuộc cần kiểm tra |
| --- | --- |
| `omni-webhook-ingest` | Webhook Telegram, Simulator và REST API |
| `omni-message-normalizer` | Event Source Mapping của SQS và các lô tin đang xử lý |
| `omni-api-handler` | Các route REST và thao tác cập nhật hội thoại |
| `omni-ws-handler` | Các route `$connect`, `$disconnect` và `$default` của WebSocket |
| `omni-outbound-sender` | `POST /messages/reply` và phản hồi gửi qua Telegram |

### SQS và DynamoDB

1. Trong **Amazon SQS → Queues**, kiểm tra lại các tác vụ retry và redrive. Khi các tác vụ đã kết thúc, [xóa hàng đợi](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/step-delete-queue.html) `omni-inbound-queue` trước. Chỉ xóa `omni-inbound-dlq` sau khi đã đối chiếu các tin lỗi và xác nhận không còn hàng đợi nguồn tham chiếu đến DLQ.
2. Vào **DynamoDB → Tables**. Kiểm tra nguồn ghi, bản backup và bản export của từng bảng. Đối chiếu cấu hình **Point-in-time recovery (PITR)** của `OmniMessages` và `OmniConversations` với mục 5.3.2. Nếu còn cần lịch sử để đối chiếu, giữ lại bảng tương ứng.
3. Với các bảng chỉ dùng cho bài thực hành và đã đủ điều kiện xóa, lần lượt chọn `OmniWSConnections`, `OmniIdempotency`, `OmniMessages` và `OmniConversations` rồi chọn **Delete** cho từng bảng. Kiểm tra chỉ mục `gsi-all-by-time` cùng bảng `OmniConversations`.

### Amazon Cognito và Parameter Store

1. Vào **Amazon Cognito → User pools → omniinbox-agent-pool**. Kiểm tra hai tài khoản thử, App Client `omniinbox-web-client`, domain và các ứng dụng còn sử dụng User Pool. Chỉ xóa tài nguyên dành riêng cho bài thực hành sau khi đã gỡ các tích hợp. Kiểm tra [Deletion protection](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-deletion-protection.html) trước khi xem xét xóa User Pool.
2. Vào **Systems Manager → Parameter Store**. Tìm theo tiền tố `/omniinbox/prod/` và đối chiếu từng Parameter trong bảng. Chọn **Delete** cho Parameter đã hết nơi sử dụng. Không đưa giá trị bí mật vào ảnh chụp hoặc tệp báo cáo.

| Parameter | Điều kiện trước khi xóa |
| --- | --- |
| `webhook_secret` | Webhook Telegram và Ingest đã ngừng sử dụng. |
| `origin_verify_secret` | CloudFront, Ingest, API Handler và Outbound không còn dùng giá trị xác thực origin. |
| `telegram_bot_token` | Webhook và Outbound đã dừng, bot không dùng chung với ứng dụng khác. |

## 5. Dọn Amazon CloudWatch và Amazon SNS {#monitoring}

### Xóa Alarm và Metric Filter

1. Vào **CloudWatch → Alarms → All alarms**. Mở **History** của từng Alarm và lưu các lần chuyển trạng thái cần đối chiếu với email SNS.
2. Chọn `OmniInbox-DLQ-Messages-Alarm` và `OmniInbox-Normalizer-Failures-Alarm` đã tạo ở [mục 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/#dlq-alarm). Chọn **Actions → Delete** và kiểm tra lại danh sách Alarm.
3. Mở **Logs → Log Management → /aws/lambda/omni-message-normalizer**. Trong tab **Metric filters**, chọn `NormalizerFailures` rồi chọn **Delete**. Kiểm tra filter không còn trong danh sách của Log Group.

### Xóa Log Group và SNS Topic

1. Trong **Log Management**, tìm các Log Group theo bảng dưới đây. Mở từng Log Group để kiểm tra **Last event time** trong tab **Log streams**. Sau khi xác nhận bản lưu đọc được, quay lại danh sách, chọn đúng Log Group rồi chọn **Actions → Delete log group(s)**.

| Nguồn ghi | Log Group |
| --- | --- |
| Lambda Ingest | `/aws/lambda/omni-webhook-ingest` |
| Lambda Normalizer | `/aws/lambda/omni-message-normalizer` |
| Lambda API Handler | `/aws/lambda/omni-api-handler` |
| Lambda WebSocket | `/aws/lambda/omni-ws-handler` |
| Lambda Outbound | `/aws/lambda/omni-outbound-sender` |
| REST API | `/aws/apigateway/omniinbox-rest-api-prod` |
| WebSocket API | `/aws/apigateway/omniinbox-ws-api-prod` |

2. Đối chiếu với [danh sách ở mục 5.4.2](../4-testing-demo/2-auth-access-security/). Ngoài 5 Log Group của Lambda và 2 Access Log của API Gateway, kiểm tra riêng 2 Execution Log của REST API và WebSocket. Tại thời điểm kiểm tra, 8 trong 9 Log Group có **Retention** là **1 week**. Riêng Execution Log của WebSocket chưa có thời hạn xóa tự động.
3. Sau khi dừng các nguồn ghi, tìm lại từng tên. Nếu Log Group xuất hiện lại, kiểm tra hàm Lambda hoặc stage nào vẫn đang ghi log.
4. Vào **Amazon SNS → Topics**, mở `omni-alert-topic`. Kiểm tra publisher và subscription. Nếu Topic chỉ dùng cho hai Alarm vừa gỡ và không còn thông báo đang chờ, chọn **Delete**. Kiểm tra lại **Topics** và **Subscriptions**.

> **Lưu ý.** [Xóa Log Group](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_DeleteLogGroup.html) sẽ xóa các log event đã lưu. [Xóa SNS Topic](https://docs.aws.amazon.com/sns/latest/api/API_DeleteTopic.html) cũng xóa các subscription của Topic.

## 6. Kiểm tra tài nguyên còn lại và chi phí {#review}

### IAM và CloudTrail

1. Vào **IAM → Roles**, đối chiếu `omni-ingest-role`, `omni-normalizer-role`, `omni-api-role`, `omni-ws-role` và `omni-outbound-role` với [cấu hình IAM](../3-manual-deployment/1-cognito-ssm-iam/). Kiểm tra các dịch vụ còn tham chiếu và lần sử dụng gần nhất trước khi [xóa Role](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_manage_delete.html) dành riêng cho Lambda.
2. Giữ `omni-apigw-cloudwatch-role` vì **API Gateway → Settings** tại Sydney dùng Role này ở cấp tài khoản và Region. Giữ nguyên các policy do AWS quản lý.
3. Mở **CloudTrail → Trails → omniinbox-prod-trail** tại Sydney. Kiểm tra sự kiện quản trị cuối cùng đã được chuyển đến S3 theo [mục 5.3.7](../3-manual-deployment/7-monitoring-cloudtrail/#cloudtrail). Chỉ xem xét xóa trail riêng của bài thực hành khi không còn yêu cầu ghi nhật ký.
4. [Xóa trail vẫn giữ các tệp log trong S3](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-delete-trails-console.html). Giữ bucket `aws-cloudtrail-logs-<ACCOUNT_ID>-c61a9bdc` đến hết thời hạn lưu. Trước khi dọn bucket, kiểm tra các nguồn ghi khác, phiên bản object, delete marker và multipart upload chưa hoàn tất.

### Xác minh sau khi dọn {#checklist}

| Nơi kiểm tra | Kết quả mong đợi |
| --- | --- |
| Console của từng dịch vụ | Các tài nguyên đã chọn để xóa không còn trong danh sách. Những tài nguyên dùng chung vẫn hoạt động. |
| CloudWatch và SNS | Không phát sinh log mới từ nguồn đã gỡ. Các Alarm, Metric Filter và subscription dành riêng cho demo không còn hoạt động. |
| S3, DynamoDB và AWS Backup | Mỗi bản sao còn lưu đều có mục đích, thời hạn lưu và chi phí cần theo dõi. |
| Billing and Cost Management | Khi dữ liệu Billing cập nhật, đối chiếu **Bills** và **Cost Explorer** nếu đã bật. Tách mức sử dụng mới khỏi các khoản phí ghi nhận muộn và phí lưu trữ còn lại. |

Bạn có thể kiểm tra lại sau **24 giờ** và **48 giờ**, sau đó đối chiếu hóa đơn cuối kỳ. Tổng chi phí tháng vẫn có thể bao gồm thời gian đã sử dụng dịch vụ trước khi dọn. Giữ `OmniInbox-Monthly-Budget` (10 USD/tháng) trong thời gian đối chiếu và giữ nguyên Budget dùng chung của tài khoản.

Phạm vi trên chỉ gồm các tài nguyên tạo thủ công. Phần dọn dẹp các stack, tài nguyên có chính sách giữ lại và tài nguyên bootstrap như `CDKToolkit` thuộc **mục 5.7.3**.
