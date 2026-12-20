---
title: "Giám sát & CloudTrail"
date: 2026-12-08
weight: 7
chapter: false
pre: " <b> 5.3.7 </b> "
draft: false
params:
  owner: "Trung Nam"
  contributors: ["Vi"]
  report_section: "5.3.7"
---

CloudWatch theo dõi quá trình xử lý tin nhắn. Amazon SNS gửi email khi có cảnh báo. Khi cần tìm nguyên nhân, bạn có thể dùng AWS CloudTrail để đối chiếu thời điểm phát sinh lỗi với những thay đổi cấu hình gần đó.

[Lambda Log Groups](#lambda-log-groups) · [SNS](#sns-alerts) · [Cảnh báo DLQ](#dlq-alarm) · [Metric Filter](#normalizer-metric-filter) · [Cảnh báo Normalizer](#normalizer-alarm) · [REST API](#rest-access-logging) · [WebSocket](#websocket-access-logging) · [CloudTrail](#cloudtrail)

## Giám sát quá trình xử lý tin nhắn bằng Amazon CloudWatch và Amazon SNS {#monitoring}

Khi một tin nhắn không xuất hiện trên Portal, bạn có thể kiểm tra lần lượt log của Ingest, hàng đợi SQS và log của Normalizer. Trong phần này, bạn sẽ cấu hình CloudWatch để theo dõi các bước đó, sau đó dùng Amazon SNS để nhận email khi Normalizer gặp lỗi hoặc có tin trong DLQ.

### 1. Tạo năm Log Group cho Lambda {#lambda-log-groups}

Tại **Asia Pacific (Sydney)** (`ap-southeast-2`), bạn sẽ tạo một Log Group cho mỗi hàm Lambda và đặt **Retention** là **1 week**. Mỗi Log Group lưu log của một hàm để bạn tra cứu riêng từng bước xử lý tin nhắn.

#### Mở Amazon CloudWatch

1. Mở [AWS Management Console](https://console.aws.amazon.com/). Nhập <code data-copy>CloudWatch</code> vào ô tìm kiếm ở đầu trang. Trong nhóm **Services**, chọn **CloudWatch**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-01-cw-search.png" alt="Kết quả CloudWatch trong nhóm Services của AWS Console" >}}

2. Ở góc trên bên phải, kiểm tra vùng **Asia Pacific (Sydney)** (<code data-copy>ap-southeast-2</code>). Trong thanh điều hướng bên trái, mở **Logs** rồi chọn **Log Management**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-02-cw-logs.png" alt="Vùng Sydney và mục Log Management trong thanh điều hướng" >}}

#### Tên Log Group của năm hàm Lambda

| Lambda | Log Group | Thời hạn lưu |
| --- | --- | --- |
| <code data-copy>omni-api-handler</code> | <code data-copy>/aws/lambda/omni-api-handler</code> | **1 week** |
| <code data-copy>omni-message-normalizer</code> | <code data-copy>/aws/lambda/omni-message-normalizer</code> | **1 week** |
| <code data-copy>omni-outbound-sender</code> | <code data-copy>/aws/lambda/omni-outbound-sender</code> | **1 week** |
| <code data-copy>omni-webhook-ingest</code> | <code data-copy>/aws/lambda/omni-webhook-ingest</code> | **1 week** |
| <code data-copy>omni-ws-handler</code> | <code data-copy>/aws/lambda/omni-ws-handler</code> | **1 week** |

Trong **Log Management**, tìm từng tên trong bảng. Nếu Log Group đã có, mở Log Group và kiểm tra **Retention**. Nếu cần, chọn **Edit retention setting**, đặt **1 week** rồi lưu. Chỉ chọn **Create log group** cho những tên chưa có.

#### Tạo Log Group omni-webhook-ingest {#log-group-webhook-ingest}

1. Trong tab **Log groups**, chọn **Create log group** ở góc trên bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="Nút Create log group ở góc trên bên phải" >}}

2. Trong **Log group name**, nhập <code data-copy>/aws/lambda/omni-webhook-ingest</code>. Đối chiếu phần sau <code data-copy>/aws/lambda/</code> với tên hàm trong bảng.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-04-cw-name.png" alt="Ô Log group name chứa tên Log Group của hàm omni-webhook-ingest" >}}

3. Bên dưới ô tên Log Group, mở danh sách **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-05-cw-retention-menu.png" alt="Danh sách thời hạn lưu tại trường Retention setting" >}}

4. Chọn **1 week (7 days)** để lưu nhật ký trong bảy ngày.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-06-cw-retention-week.png" alt="Tùy chọn 1 week (7 days) trong danh sách thời hạn lưu" >}}

5. Kiểm tra **Retention setting** là **1 week (7 days)** và **Log class** là **Standard**. Để trống ô **KMS key ARN** và giữ **Deletion protection** ở giá trị mặc định.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-07-cw-class.png" alt="Biểu mẫu hiển thị thời hạn bảy ngày, Standard, ô KMS và Deletion protection" >}}

6. Cuộn xuống cuối biểu mẫu rồi chọn **Create**. Khi trở lại tab **Log groups**, tìm Log Group <code data-copy>/aws/lambda/omni-webhook-ingest</code> trong danh sách.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-08-cw-submit.png" alt="Nút Create ở cuối biểu mẫu tạo Log Group" >}}

#### Tạo Log Group omni-api-handler {#log-group-api-handler}

1. Trong tab **Log groups**, chọn **Create log group** ở góc trên bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="Nút Create log group ở góc trên bên phải" >}}

2. Trong **Log group name**, nhập <code data-copy>/aws/lambda/omni-api-handler</code>. Đối chiếu phần sau <code data-copy>/aws/lambda/</code> với tên hàm trong bảng.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-02-name.png" alt="Ô Log group name chứa tên Log Group của hàm omni-api-handler" >}}

3. Bên dưới ô tên Log Group, mở danh sách **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-03-retention.png" alt="Danh sách thời hạn lưu tại trường Retention setting" >}}

4. Chọn **1 week (7 days)** để lưu nhật ký trong bảy ngày.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-04-seven-days.png" alt="Tùy chọn 1 week (7 days) trong danh sách thời hạn lưu" >}}

5. Kiểm tra **Retention setting** là **1 week (7 days)** và **Log class** là **Standard**. Để trống ô **KMS key ARN** và giữ **Deletion protection** ở giá trị mặc định.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-05-standard.png" alt="Biểu mẫu hiển thị thời hạn bảy ngày, Standard, ô KMS và Deletion protection" >}}

6. Cuộn xuống cuối biểu mẫu rồi chọn **Create**. Khi trở lại tab **Log groups**, tìm Log Group <code data-copy>/aws/lambda/omni-api-handler</code> trong danh sách.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-api-handler-06-submit.png" alt="Nút Create ở cuối biểu mẫu tạo Log Group" >}}

#### Tạo Log Group omni-message-normalizer {#log-group-message-normalizer}

1. Trong tab **Log groups**, chọn **Create log group** ở góc trên bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="Nút Create log group ở góc trên bên phải" >}}

2. Trong **Log group name**, nhập <code data-copy>/aws/lambda/omni-message-normalizer</code>. Đối chiếu phần sau <code data-copy>/aws/lambda/</code> với tên hàm trong bảng.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-02-name.png" alt="Ô Log group name chứa tên Log Group của hàm omni-message-normalizer" >}}

3. Bên dưới ô tên Log Group, mở danh sách **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-03-retention.png" alt="Danh sách thời hạn lưu tại trường Retention setting" >}}

4. Chọn **1 week (7 days)** để lưu nhật ký trong bảy ngày.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-04-seven-days.png" alt="Tùy chọn 1 week (7 days) trong danh sách thời hạn lưu" >}}

5. Kiểm tra **Retention setting** là **1 week (7 days)** và **Log class** là **Standard**. Để trống ô **KMS key ARN** và giữ **Deletion protection** ở giá trị mặc định.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-05-standard.png" alt="Biểu mẫu hiển thị thời hạn bảy ngày, Standard, ô KMS và Deletion protection" >}}

6. Cuộn xuống cuối biểu mẫu rồi chọn **Create**. Khi trở lại tab **Log groups**, tìm Log Group <code data-copy>/aws/lambda/omni-message-normalizer</code> trong danh sách.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-message-normalizer-06-submit.png" alt="Nút Create ở cuối biểu mẫu tạo Log Group" >}}

#### Tạo Log Group omni-outbound-sender {#log-group-outbound-sender}

1. Trong tab **Log groups**, chọn **Create log group** ở góc trên bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="Nút Create log group ở góc trên bên phải" >}}

2. Trong **Log group name**, nhập <code data-copy>/aws/lambda/omni-outbound-sender</code>. Đối chiếu phần sau <code data-copy>/aws/lambda/</code> với tên hàm trong bảng.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-02-name.png" alt="Ô Log group name chứa tên Log Group của hàm omni-outbound-sender" >}}

3. Bên dưới ô tên Log Group, mở danh sách **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-03-retention.png" alt="Danh sách thời hạn lưu tại trường Retention setting" >}}

4. Chọn **1 week (7 days)** để lưu nhật ký trong bảy ngày.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-04-seven-days.png" alt="Tùy chọn 1 week (7 days) trong danh sách thời hạn lưu" >}}

5. Kiểm tra **Retention setting** là **1 week (7 days)** và **Log class** là **Standard**. Để trống ô **KMS key ARN** và giữ **Deletion protection** ở giá trị mặc định.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-05-standard.png" alt="Biểu mẫu hiển thị thời hạn bảy ngày, Standard, ô KMS và Deletion protection" >}}

6. Cuộn xuống cuối biểu mẫu rồi chọn **Create**. Khi trở lại tab **Log groups**, tìm Log Group <code data-copy>/aws/lambda/omni-outbound-sender</code> trong danh sách.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-outbound-sender-06-submit.png" alt="Nút Create ở cuối biểu mẫu tạo Log Group" >}}

#### Tạo Log Group omni-ws-handler {#log-group-ws-handler}

1. Trong tab **Log groups**, chọn **Create log group** ở góc trên bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-03-cw-create.png" alt="Nút Create log group ở góc trên bên phải" >}}

2. Trong **Log group name**, nhập <code data-copy>/aws/lambda/omni-ws-handler</code>. Đối chiếu phần sau <code data-copy>/aws/lambda/</code> với tên hàm trong bảng.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-02-name.png" alt="Ô Log group name chứa tên Log Group của hàm omni-ws-handler" >}}

3. Bên dưới ô tên Log Group, mở danh sách **Retention setting**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-03-retention.png" alt="Danh sách thời hạn lưu tại trường Retention setting" >}}

4. Chọn **1 week (7 days)** để lưu nhật ký trong bảy ngày.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-04-seven-days.png" alt="Tùy chọn 1 week (7 days) trong danh sách thời hạn lưu" >}}

5. Kiểm tra **Retention setting** là **1 week (7 days)** và **Log class** là **Standard**. Để trống ô **KMS key ARN** và giữ **Deletion protection** ở giá trị mặc định.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-05-standard.png" alt="Biểu mẫu hiển thị thời hạn bảy ngày, Standard, ô KMS và Deletion protection" >}}

6. Cuộn xuống cuối biểu mẫu rồi chọn **Create**. Khi trở lại tab **Log groups**, tìm Log Group <code data-copy>/aws/lambda/omni-ws-handler</code> trong danh sách.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/lambda-ws-handler-06-submit.png" alt="Nút Create ở cuối biểu mẫu tạo Log Group" >}}

#### Kiểm tra danh sách Log Groups

1. Sau khi tạo cả năm Log Group, quay lại tab **Log groups** và nhập <code data-copy>/aws/lambda/omni-</code> vào ô lọc. Đối chiếu năm kết quả với các tên trong bảng.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-09-cw-filter.png" alt="Bộ lọc theo tiền tố của OmniInbox và số lượng năm kết quả" >}}

2. Kiểm tra cột **Retention**. Cả năm dòng phải hiển thị **1 week**. Đối chiếu thêm cột **Log class** để xác nhận cả năm Log Group đều là **Standard**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/01-10-cw-result.png" alt="Năm Log Group Lambda và thời hạn lưu 1 week của từng Log Group" >}}

### 2. Tạo Topic và Subscription trong Amazon SNS {#sns-alerts}

Tạo một SNS Topic để nhận thông báo từ cả hai CloudWatch Alarm. Dùng địa chỉ email bạn có thể mở để xác nhận Subscription.

#### Mở Amazon SNS

1. Trong ô tìm kiếm của AWS Management Console, nhập <code data-copy>SNS</code>. Trong nhóm **Services**, chọn **Simple Notification Service**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-01-sns-search.png" alt="Kết quả Simple Notification Service trong AWS Console" >}}

2. Trong thanh điều hướng của Amazon SNS, chọn **Topics**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-02-sns-topics.png" alt="Mục Topics trong thanh điều hướng Amazon SNS" >}}

#### Tạo Standard Topic

1. Trên trang **Topics**, chọn **Create topic**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-03-sns-create-topic.png" alt="Nút Create topic trên trang Topics" >}}

2. Trong **Details**, chọn **Standard** ở mục **Type**. Tại **Name**, nhập <code data-copy>omni-alert-topic</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-04-sns-topic-details.png" alt="Type là Standard và Name là omni-alert-topic" >}}

3. Cuộn xuống cuối trang rồi chọn **Create topic**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-05-sns-topic-submit.png" alt="Nút Create topic ở cuối biểu mẫu" >}}

#### Đăng ký email nhận cảnh báo

1. Mở Topic <code data-copy>omni-alert-topic</code>. Trong tab **Subscriptions**, chọn **Create subscription**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-06-sns-add-subscription.png" alt="Nút Create subscription trong tab Subscriptions của omni-alert-topic" >}}

2. Kiểm tra **Topic ARN** trỏ tới <code data-copy>omni-alert-topic</code>. Tại **Protocol**, chọn **Email**. Trong **Endpoint**, nhập địa chỉ email dùng để nhận cảnh báo.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-07-sns-protocol-endpoint.png" alt="Protocol Email và trường Endpoint có địa chỉ ví dụ" >}}

3. Chọn **Create subscription**. Trong hộp thư của địa chỉ vừa nhập, mở email xác nhận từ Amazon SNS rồi chọn **Confirm subscription**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-08-sns-subscription-submit.png" alt="Nút Create subscription và thông báo cần xác nhận" >}}

4. Quay lại tab **Subscriptions** của Topic rồi làm mới trang. Kiểm tra **Status** hiển thị **Confirmed** và **Protocol** hiển thị **EMAIL**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/02-09-sns-subscription-confirmed.png" alt="Subscription EMAIL của omni-alert-topic ở trạng thái Confirmed" >}}

### 3. Tạo CloudWatch Alarm cho DLQ {#dlq-alarm}

Alarm này theo dõi `omni-inbound-dlq` đã tạo ở [mục 5.3.2](../2-dynamodb-sqs-dlq/). Khi giá trị **Maximum** của `ApproximateNumberOfMessagesVisible` đạt ít nhất 1 trong một phút, Alarm chuyển sang `ALARM` và gửi thông báo qua SNS.

#### Chọn metric của DLQ

1. Trong CloudWatch, mở **Alarms** rồi chọn **Create alarm**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-01-dlq-create-alarm.png" alt="Nút Create alarm trong CloudWatch" >}}

2. Trong **Data source**, chọn **Metrics**. Trong **Type**, chọn **Classic** rồi chọn **Select metric**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-02-dlq-select-metric.png" alt="Lựa chọn Metrics, Classic và nút Select metric" >}}

3. Trong tab **Browse**, cuộn đến **AWS namespaces** rồi chọn **SQS**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-03-dlq-sqs-namespace.png" alt="SQS trong danh sách AWS namespaces" >}}

4. Chọn **Queue Metrics** để xem các metric theo **QueueName**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-04-dlq-queue-metrics.png" alt="Mục Queue Metrics trong namespace SQS" >}}

5. Chọn dòng có **QueueName** là <code data-copy>omni-inbound-dlq</code> và **Metric name** là <code data-copy>ApproximateNumberOfMessagesVisible</code>. Chọn **Select metric** ở cuối hộp thoại.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-05-dlq-visible-metric.png" alt="Metric đã chọn cho omni-inbound-dlq" >}}

#### Đặt ngưỡng và SNS action

1. Đặt **Statistic** là **Maximum** và **Period** là **1 minute**. Trong **Conditions**, chọn **Static**, chọn **Greater/Equal** rồi nhập <code data-copy>1</code> vào ô ngưỡng.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-06-dlq-conditions.png" alt="Maximum trong 1 minute với ngưỡng Greater/Equal 1" >}}

2. Mở **Additional configuration**. Đặt **Datapoints to alarm** là **1 out of 1** và **Missing data treatment** là **Treat missing data as good (not breaching threshold)**. Chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-07-dlq-missing-data.png" alt="Datapoints to alarm, Missing data treatment và nút Next" >}}

3. Trong **Configure actions**, giữ **In alarm**. Chọn **Select an existing SNS topic**, chọn <code data-copy>omni-alert-topic</code>, rồi cuộn xuống và chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-08-dlq-sns-action.png" alt="Thông báo In alarm gửi tới omni-alert-topic" >}}

#### Đặt tên và kiểm tra Alarm

1. Trong **Add alarm details**, nhập <code data-copy>OmniInbox-DLQ-Messages-Alarm</code> vào **Alarm name** rồi chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-09-dlq-alarm-name.png" alt="Trường Alarm name và nút Next" >}}

2. Trong **Preview and create**, kiểm tra ngưỡng **Greater/Equal 1**, **1 out of 1** và thông báo **In alarm** gửi đến <code data-copy>omni-alert-topic</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-10-dlq-preview.png" alt="Preview hiển thị điều kiện Alarm và SNS action" >}}

3. Cuộn xuống cuối trang rồi chọn **Create alarm**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-11-dlq-submit.png" alt="Nút Create alarm ở cuối Preview and create" >}}

4. Trong **Alarms**, mở <code data-copy>OmniInbox-DLQ-Messages-Alarm</code> và kiểm tra tab **Details**. Ảnh bên dưới ghi nhận **State** là **OK** và **Actions enabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/03-12-dlq-details.png" alt="Details của DLQ Alarm ở trạng thái OK" >}}

### 4. Tạo Metric Filter cho lỗi Normalizer {#normalizer-metric-filter}

Metric Filter đếm mỗi log event mới có chuỗi <code data-copy>[NORMALIZER_FAILURE]</code>. CloudWatch dùng metric này để đánh giá Alarm ở phần tiếp theo.

#### Mở Metric filters

1. Trong CloudWatch, vào **Logs** → **Log Management**, rồi tìm và mở <code data-copy>/aws/lambda/omni-message-normalizer</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-01-normalizer-log-group.png" alt="Kết quả tìm Log Group omni-message-normalizer" >}}

2. Trong trang chi tiết của Log Group, mở tab **Metric filters**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-02-normalizer-filter-tab.png" alt="Tab Metric filters của Log Group" >}}

3. Chọn **Create metric filter**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-03-normalizer-create-filter.png" alt="Nút Create metric filter" >}}

#### Nhập và thử Filter pattern

1. Tại **Filter pattern**, nhập <code data-copy>"[NORMALIZER_FAILURE]"</code> kèm dấu ngoặc kép. Trong **Test pattern**, chọn **Custom log data**. Nhập <code data-copy>ERROR [NORMALIZER_FAILURE] Sample normalization error</code> và <code data-copy>INFO Sample message processed</code> trên hai dòng riêng rồi chọn **Test pattern**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-04-normalizer-pattern.png" alt="Filter pattern và hai dòng Custom log data" >}}

2. Kiểm tra mục **Results**. Chỉ dòng có <code data-copy>[NORMALIZER_FAILURE]</code> khớp với pattern. Cuộn xuống và chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-05-normalizer-pattern-result.png" alt="Test pattern tìm đúng một dòng trong hai dòng log mẫu" >}}

#### Gán metric và kiểm tra kết quả

1. Trong **Assign metric**, nhập <code data-copy>NormalizerFailures</code> cho **Filter name** và **Metric name**. Dùng <code data-copy>OmniInbox</code> cho **Metric namespace**. Đặt **Metric value** là <code data-copy>1</code> và **Default value** là <code data-copy>0</code>. Để trống **Unit** và **Dimensions**, rồi chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-06-normalizer-assign-metric.png" alt="Tên filter, namespace, metric và giá trị trong Assign metric" >}}

2. Trong **Review and create**, đối chiếu pattern và thông số metric rồi chọn **Create metric filter**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-07-normalizer-review-filter.png" alt="Bản xem lại pattern và nút Create metric filter" >}}

3. Trong tab **Metric filters**, kiểm tra filter <code data-copy>NormalizerFailures</code> dùng metric <code data-copy>OmniInbox/NormalizerFailures</code> với **Metric value** bằng **1** và **Default value** bằng **0**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/04-08-normalizer-filter-details.png" alt="Metric Filter NormalizerFailures đã cấu hình trên Log Group" >}}

### 5. Tạo CloudWatch Alarm cho lỗi Normalizer {#normalizer-alarm}

Alarm dùng tổng số log event khớp Metric Filter trong mỗi chu kỳ năm phút. Một lỗi trong chu kỳ đánh giá đủ để đạt ngưỡng cảnh báo.

#### Đặt điều kiện cảnh báo

1. Trong tab **Metric filters** của Log Group <code data-copy>/aws/lambda/omni-message-normalizer</code>, đánh dấu filter <code data-copy>NormalizerFailures</code> rồi chọn **Create alarm**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-01-normalizer-create-alarm.png" alt="Metric Filter được chọn và nút Create alarm" >}}

2. Kiểm tra **Namespace** là <code data-copy>OmniInbox</code> và **Metric name** là <code data-copy>NormalizerFailures</code>. Đặt **Statistic** là **Sum**, **Period** là **5 minutes**. Trong **Conditions**, chọn **Static**, **Greater/Equal** rồi nhập ngưỡng <code data-copy>1</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-02-normalizer-alarm-conditions.png" alt="NormalizerFailures với Sum trong 5 minutes và ngưỡng Greater/Equal 1" >}}

3. Trong **Additional configuration**, đặt **Datapoints to alarm** là **1 out of 1** và **Missing data treatment** là **Treat missing data as good (not breaching threshold)**. Chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-03-normalizer-alarm-missing-data.png" alt="Datapoints to alarm và Missing data treatment của Normalizer Alarm" >}}

#### Cấu hình thông báo và tạo Alarm

1. Trong **Configure actions**, chọn **In alarm** và **Select an existing SNS topic**. Chọn <code data-copy>omni-alert-topic</code>, cuộn xuống và chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-04-normalizer-alarm-sns.png" alt="SNS topic nhận thông báo In alarm" >}}

2. Tại **Alarm name**, nhập <code data-copy>OmniInbox-Normalizer-Failures-Alarm</code> rồi chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-05-normalizer-alarm-name.png" alt="Trường Alarm name cho Normalizer Alarm" >}}

3. Trong **Preview and create**, đối chiếu ngưỡng, số datapoint và SNS topic.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-06-normalizer-alarm-review.png" alt="Preview hiển thị điều kiện Normalizer Alarm và SNS action" >}}

4. Cuộn tới cuối trang và chọn **Create alarm**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-07-normalizer-alarm-submit.png" alt="Nút Create alarm ở cuối Preview and create" >}}

5. Trong **Alarms**, mở <code data-copy>OmniInbox-Normalizer-Failures-Alarm</code>. Trong tab **Details**, kiểm tra lại **Threshold**, **Statistic**, **Period** và **Actions**. Ảnh bên dưới ghi nhận **State** là **OK** và **Actions enabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/05-08-normalizer-alarm-details.png" alt="Details của Normalizer Alarm ở trạng thái OK" >}}

### 6. Bật Access logging cho REST API {#rest-access-logging}

Mở stage `prod` của REST API ở [mục 5.3.3](../3-lambda-rest-api/). Access log cho biết phương thức HTTP, đường dẫn, mã phản hồi và thời gian xử lý của từng yêu cầu.

#### Tạo Log Group đích

1. Trong CloudWatch, mở **Logs** → **Log Management**. Tại tab **Log groups**, tìm `/aws/apigateway/omniinbox-rest-api-prod`. Dùng lại nếu đã có; nếu chưa có thì chọn **Create log group**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-00-api-create-log-group.png" alt="Nút Create log group trong CloudWatch Log Management" >}}

2. Nếu tạo mới, nhập <code data-copy>/aws/apigateway/omniinbox-rest-api-prod</code> tại **Log group name**, đặt **Retention setting** là **1 week (7 days)** và **Log class** là **Standard**. Nếu đã có, kiểm tra và cập nhật retention khi cần.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-00a-rest-log-group-settings.png" alt="Tên, retention và Log class của Log Group REST" >}}

3. Cuộn xuống cuối biểu mẫu rồi chọn **Create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-00b-rest-log-group-submit.png" alt="Nút Create trong biểu mẫu Log Group REST" >}}

#### Cấu hình logging trên stage prod

1. Trong ô tìm kiếm của AWS Management Console, nhập <code data-copy>API Gateway</code>. Trong nhóm **Services**, chọn **API Gateway**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-01-api-gateway-search.png" alt="API Gateway trong kết quả Services" >}}

2. Trong danh sách **APIs**, mở <code data-copy>OmniInbox-REST-API</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-02-rest-api-list.png" alt="OmniInbox-REST-API trong danh sách APIs" >}}

3. Trong thanh điều hướng của API, chọn **Stages**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-03-rest-stages.png" alt="Mục Stages của REST API" >}}

4. Chọn stage <code data-copy>prod</code>. Trong **Logs and tracing**, chọn **Edit**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-04-rest-stage-edit.png" alt="Stage prod và nút Edit của Logs and tracing trên REST API" >}}

5. Kiểm tra **Logging level** là **Errors and info logs**, **Data tracing** tắt và **Access logging** đang bật. Đây là cấu hình đã hướng dẫn ở 5.3.3. Nếu access logging chưa có, hãy bật và dùng đích `/aws/apigateway/omniinbox-rest-api-prod` hiện có thay vì tạo nhóm thứ hai. Nếu ARN kết thúc bằng `:*`, bỏ hậu tố đó. Dùng JSON một dòng dưới đây làm định dạng thống nhất cho cả hai mục.

   ```json
   {"requestId":"$context.requestId","extendedRequestId":"$context.extendedRequestId","requestTime":"$context.requestTime","httpMethod":"$context.httpMethod","resourcePath":"$context.resourcePath","status":"$context.status","responseLatency":"$context.responseLatency","integrationLatency":"$context.integrationLatency","responseLength":"$context.responseLength"}
   ```

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-05-rest-logging-settings.png" alt="Biểu mẫu logging của REST API với Log Group đích và trường Log format" >}}

6. Cuộn xuống cuối biểu mẫu rồi chọn **Save**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-07-rest-logging-save.png" alt="Nút lưu ở cuối biểu mẫu logging của REST API" >}}

#### Kiểm tra access log trong CloudWatch

1. Tại stage <code data-copy>prod</code>, kiểm tra **Access logging** hiển thị **Active** và đích trỏ tới Log Group đã tạo.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-06-rest-stage-verified.png" alt="Access logging Active trên stage prod của REST API" >}}

2. Mở liên kết Log Group ở mục **Access log destination**. Trong CloudWatch, chọn một stream có **Last event time** gần lần bạn sử dụng OmniInbox.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-08-rest-log-stream.png" alt="Tab Log streams của Log Group REST" >}}

3. Mở rộng một log event để đọc JSON. Ảnh dưới đây ghi nhận request <code data-copy>GET</code> tới <code data-copy>/conversations/{conversationId}/messages</code> với <code data-copy>status</code> là <code data-copy>200</code>. Dùng <code data-copy>responseLatency</code> và <code data-copy>integrationLatency</code> để đối chiếu thời gian xử lý request đó.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-09-rest-access-event.png" alt="Log REST với phương thức GET, status 200 và các trường latency" >}}

### 7. Bật Custom access logging cho WebSocket API {#websocket-access-logging}

Dùng stage `prod` của WebSocket API ở [mục 5.3.4](../4-telegram-websocket/) để ghi thông tin kết nối vào CloudWatch Logs. Cuối bước này, bạn sẽ kiểm tra một sự kiện `CONNECT` thành công.

Execution Log Group do API Gateway tạo riêng, khác với Custom access Log Group tạo bên dưới. Trong CloudWatch, tìm execution group được tạo cho WebSocket API và stage `prod` của bạn rồi đặt retention **1 week (7 days)**. Tên nhóm do AWS tạo có API ID và stage; không dùng thay Log Group access tùy chỉnh. Đây là thiết lập khuyến nghị cho lab. [CSV kiểm tra ngày 19/12](../../../../evidence/5-4-2-cloudwatch-2026-12-19.csv) ghi nhận nhóm execution log này của bản demo vẫn là `no_expiry`.

#### Tạo Log Group đích

1. Trong **CloudWatch → Logs → Log Management**, tìm `/aws/apigateway/omniinbox-ws-api-prod`. Nếu đã tạo ở 5.3.4, kiểm tra retention, sao chép ARN và chuyển tới phần cấu hình stage. Nếu chưa có, chọn **Create log group**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/06-00-api-create-log-group.png" alt="Nút Create log group trong CloudWatch Log Management" >}}

2. Nhập <code data-copy>/aws/apigateway/omniinbox-ws-api-prod</code> tại **Log group name**. Đặt **Retention setting** là **1 week (7 days)** và **Log class** là **Standard**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-00a-ws-log-group-settings.png" alt="Tên, retention và Log class của Log Group WebSocket" >}}

3. Cuộn xuống cuối biểu mẫu rồi chọn **Create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-00b-ws-log-group-submit.png" alt="Nút Create trong biểu mẫu Log Group WebSocket" >}}

#### Cấu hình logging trên stage prod

1. Trong danh sách **APIs**, mở <code data-copy>OmniInbox-WebSocket-API</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-01-ws-api-list.png" alt="OmniInbox-WebSocket-API trong danh sách APIs" >}}

2. Trong thanh điều hướng của API, chọn **Stages**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-02-ws-stages.png" alt="Mục Stages của WebSocket API" >}}

3. Chọn stage <code data-copy>prod</code>. Trong **Logs and tracing**, chọn **Edit**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-03-ws-stage-edit.png" alt="Stage prod và nút Edit của Logs and tracing trên WebSocket API" >}}

4. Đặt **CloudWatch logs** là **Errors and info logs**, để **Data tracing** tắt và bật **Custom access logging**. Tại **Access log destination ARN**, nhập ARN của Log Group <code data-copy>/aws/apigateway/omniinbox-ws-api-prod</code>. Nếu ARN sao chép từ CloudWatch kết thúc bằng `:*`, bỏ phần `:*` trước khi dán. Trong **Log format**, dán JSON một dòng bên dưới.

   ```json
   {"requestId":"$context.requestId","ip":"$context.identity.sourceIp","requestTime":"$context.requestTime","routeKey":"$context.routeKey","status":"$context.status","connectionId":"$context.connectionId","eventType":"$context.eventType","error":"$context.error.message"}
   ```

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-04-ws-logging-settings.png" alt="Biểu mẫu logging của WebSocket API với Log Group đích và trường Log format" >}}

5. Cuộn xuống cuối biểu mẫu rồi chọn **Save changes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-05-ws-logging-save.png" alt="Nút lưu ở cuối biểu mẫu logging của WebSocket API" >}}

#### Kiểm tra access log trong CloudWatch

1. Tại stage <code data-copy>prod</code>, kiểm tra **Custom access logging** hiển thị **Active** và đích trỏ tới Log Group đã tạo.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-06-ws-stage-verified.png" alt="Access logging Active trên stage prod của WebSocket API" >}}

2. Trong **CloudWatch** → **Log Management**, tìm theo <code data-copy>/aws/apigateway/omniinbox-</code>. Đối chiếu cột **Retention** hiển thị **1 week** rồi mở Log Group <code data-copy>/aws/apigateway/omniinbox-ws-api-prod</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-07-api-log-group-retention.png" alt="Hai Log Group access logs hiển thị Retention 1 week" >}}

3. Trong Log Group, chọn một stream có **Last event time** gần lần bạn sử dụng OmniInbox.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-08-ws-log-stream.png" alt="Tab Log streams của Log Group WebSocket" >}}

4. Tại **Filter events**, nhập <code data-copy>{ $.eventType = "CONNECT" }</code> rồi nhấn **Enter**. Mở rộng một log event khớp.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-09-ws-connect-filter.png" alt="Lọc log events theo eventType CONNECT" >}}

5. Trong JSON, đối chiếu <code data-copy>routeKey</code> là <code data-copy>$connect</code>, <code data-copy>eventType</code> là <code data-copy>CONNECT</code> và <code data-copy>status</code> là <code data-copy>200</code>.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/07-10-ws-connect-event.png" alt="Sự kiện WebSocket CONNECT với status 200" >}}

## Theo dõi thay đổi cấu hình bằng AWS CloudTrail {#cloudtrail}

Trong phần này, bạn sẽ kiểm tra cách AWS CloudTrail chuyển nhật ký hoạt động của tài khoản đến Amazon S3 và tra cứu lần tạo Web ACL cho OmniInbox ở mục **5.3.6**.

Một **trail** xác định những sự kiện CloudTrail cần ghi và nơi lưu tệp log. **Event history** cho phép bạn xem các sự kiện quản trị trong 90 ngày gần nhất theo từng vùng AWS, kể cả khi tài khoản chưa có trail. Nếu bạn đã tạo Web ACL trước khi bật trail, bạn vẫn có thể tra cứu sự kiện đó ở phần 5. Trail mới chỉ chuyển log phát sinh từ khi bắt đầu ghi.

### 1. Kiểm tra trail có sẵn trong tài khoản

#### Mở AWS CloudTrail

1. Trên [AWS Management Console](https://console.aws.amazon.com/), nhập `CloudTrail` vào ô tìm kiếm trên cùng. Trong nhóm **Services**, chọn **CloudTrail**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-open-service.png" alt="CloudTrail trong nhóm Services trên AWS Management Console" >}}

2. Trên trang **AWS CloudTrail**, chọn **Trails** trong thanh điều hướng bên trái.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-trails-menu.png" alt="Mục Trails trong thanh điều hướng bên trái của AWS CloudTrail" >}}

#### Kiểm tra danh sách trail

1. Trên trang **Trails**, kiểm tra danh sách bên dưới cột **Name**. Trong bài thực hành này, danh sách trống và hiển thị thông báo **No trails to display.**

2. Chọn **Create trail** ở góc trên bên phải để mở trang **Choose trail attributes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-01-inventory.png" alt="Trang Trails hiển thị No trails và nút Create trail ở góc trên bên phải" >}}

### 2. Tạo trail cho OmniInbox

#### Đặt tên trail và chọn bucket lưu log

1. Trên trang **Choose trail attributes**, tìm khung **General details**. Nhập `omniinbox-prod-trail` vào ô **Trail name**.

2. Để trống ô **Enable for all accounts in my organization** để chỉ tạo trail cho tài khoản thực hành.

3. Trong **Storage location**, chọn **Create new S3 bucket** để lưu nhật ký trong một bucket riêng.

4. Trong ô **Trail log bucket and folder**, giữ nguyên tên bucket do CloudTrail đề xuất. Sao chép tên này để đối chiếu ở phần 3. Dòng bên dưới ô nhập hiển thị đường dẫn lưu log trong bucket.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-bucket.png" alt="Tên trail omniinbox-prod-trail, tùy chọn Create new S3 bucket và tên bucket do CloudTrail đề xuất" >}}

#### Chọn cách mã hóa và bật kiểm tra tính toàn vẹn

1. Ngay bên dưới tên bucket, bỏ dấu tích ở ô **Enabled** trong **Log file SSE-KMS encryption**. Amazon S3 vẫn mã hóa các tệp log bằng khóa do S3 quản lý (**SSE-S3**).

2. Mở **Additional settings**. Trong **Log file validation**, giữ dấu tích ở ô **Enabled**. CloudTrail sẽ gửi thêm tệp digest đến S3 để bạn có thể kiểm tra tính toàn vẹn của các tệp log.

3. Trong **Recursive logging**, bỏ dấu tích ở ô **Enabled** để tránh ghi lặp các sự kiện phát sinh khi CloudTrail chuyển log.

4. Trong **SNS notification delivery**, để trống ô **Enabled**. Bài thực hành không yêu cầu gửi thông báo mỗi khi CloudTrail chuyển một tệp log đến S3.

5. Cuộn xuống khung **CloudWatch Logs**. Để trống ô **Enabled** vì trail này chỉ gửi log đến Amazon S3.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-validation.png" alt="Chỉ Log file validation được bật trong các tùy chọn mã hóa, kiểm tra và chuyển log" >}}

#### Thêm thẻ cho trail

1. Cuộn xuống khung **Tags** và chọn **Add tag**.

2. Nhập `Project` vào ô **Key** và `OmniInbox` vào ô **Value**. Thẻ này giúp nhận diện trail của dự án. CloudTrail vẫn ghi các sự kiện quản trị của cả tài khoản.

3. Chọn **Next** ở góc dưới bên phải để chuyển sang **Choose log events**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-tags.png" alt="Thẻ Project có giá trị OmniInbox và nút Next bên dưới khung Tags" >}}

#### Chọn sự kiện quản trị

1. Trên trang **Choose log events**, tìm khung **Events**. Trong **Event type**, chỉ tích chọn **Management events** để ghi các thao tác quản trị tài nguyên AWS, chẳng hạn như tạo Web ACL ở mục **5.3.6**.

2. Để trống ba ô **Data events**, **Insights events** và **Network activity events**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-event-type.png" alt="Management events là loại sự kiện duy nhất được chọn trong Event type" >}}

3. Cuộn xuống khung **Management events**. Trong **API activity**, chọn cả **Read** và **Write** để ghi các thao tác xem và thay đổi cấu hình.

4. Để trống hai ô **Exclude AWS KMS events** và **Exclude Amazon RDS Data API events**.

5. Chọn **Next** ở góc dưới bên phải để chuyển sang **Review and create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-api-activity.png" alt="Read và Write được chọn trong API activity, hai ô loại trừ sự kiện để trống" >}}

#### Kiểm tra cấu hình và tạo trail

1. Trên trang **Review and create**, kiểm tra tên trail là `omniinbox-prod-trail` và tên bucket trùng với tên bạn đã lưu ở bước đầu.

2. Cuộn xuống **Management events**. Khi bạn chọn cả **Read** và **Write**, **API activity** hiển thị **All**. Kiểm tra **Exclude AWS KMS events** và **Exclude Amazon RDS Data API events** đều hiển thị **No**.

3. Kiểm tra ba khung **Data events**, **Insights events** và **Network activity events** đều hiển thị thông báo chưa cấu hình. Chọn **Create trail** ở góc dưới bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-review.png" alt="Trang Review and create hiển thị API activity là All và nút Create trail ở cuối trang" >}}

4. Khi CloudTrail đưa bạn về trang **Trails**, kiểm tra thông báo **Trail successfully created**. Trong cột **Name**, tìm `omniinbox-prod-trail`. Trên cùng dòng, **Home region** hiển thị **Asia Pacific (Sydney)** và **Multi-region trail** hiển thị **Yes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-created.png" alt="Thông báo Trail successfully created và dòng omniinbox-prod-trail trong danh sách Trails" >}}

### 3. Xác nhận phạm vi ghi và nơi lưu log

#### Kiểm tra trạng thái của trail

1. Trên trang **Trails**, tìm `omniinbox-prod-trail` trong cột **Name**. Kiểm tra **Home region** hiển thị **Asia Pacific (Sydney)** rồi bấm vào tên trail.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-open-details.png" alt="Tên omniinbox-prod-trail trong cột Name trên trang Trails" >}}

2. Trong khung **General details**, kiểm tra **Trail logging** hiển thị **Logging**. Trạng thái này cho biết trail đang ghi sự kiện.

3. Kiểm tra **Multi-region trail** hiển thị **Yes** và **Log file validation** hiển thị **Enabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-02-settings.png" alt="Khung General details hiển thị Logging, Multi-region trail là Yes và Log file validation là Enabled" >}}

4. Cuộn xuống khung **Management events**. Kiểm tra **API activity** hiển thị **All**, tương ứng với hai tùy chọn **Read** và **Write** đã chọn ở phần 2.

5. Kiểm tra **Exclude AWS KMS events** và **Exclude Amazon RDS Data API events** đều hiển thị **No**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-03-management.png" alt="Khung Management events hiển thị API activity là All và hai tùy chọn loại trừ đều là No" >}}

#### Xác định bucket và thư mục lưu log

1. Cuộn lên khung **General details**. Tại **Trail log location**, đối chiếu tên bucket với tên đã lưu ở phần 2. Trong bài thực hành này, thư mục `AWSLogs` nằm ngay sau tên bucket.

2. Bấm vào đường dẫn trong **Trail log location** để mở thư mục lưu log trên Amazon S3.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-location.png" alt="Liên kết Trail log location dẫn đến thư mục của tài khoản trong AWSLogs" >}}

3. Trên trang **Amazon S3**, kiểm tra đường dẫn ở đầu trang. Sau `AWSLogs/` là thư mục mang mã tài khoản AWS của bạn.

4. Trong tab **Objects**, tìm hai thư mục `CloudTrail/` và `CloudTrail-Digest/`. Thư mục `CloudTrail/` chứa các tệp log bạn sẽ kiểm tra ở phần 4. Thư mục `CloudTrail-Digest/` chứa các tệp dùng để kiểm tra tính toàn vẹn của log.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-log-folders.png" alt="Hai thư mục CloudTrail-Digest và CloudTrail trong tab Objects của Amazon S3" >}}

#### Kiểm tra quyền truy cập và thời hạn lưu log

1. Trên đường dẫn ở đầu trang, bấm vào tên bucket ngay trước `AWSLogs/` để trở về trang của bucket.

2. Chọn tab **Permissions** rồi cuộn xuống khung **Block public access (bucket settings)**.

3. Kiểm tra **Block all public access** hiển thị **On**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-permissions.png" alt="Tab Permissions hiển thị Block all public access ở trạng thái On" >}}

4. Chọn tab **Management** và xem danh sách **Lifecycle rules**. Trong bài thực hành này, bucket chưa có quy tắc nào. Ghi **Chưa đặt thời hạn tự động xóa** vào mục thời hạn lưu log trong bảng tài nguyên.

### 4. Kiểm tra CloudTrail chuyển log đến S3

#### Mở user pool trên Amazon Cognito

Ở phần 3, bạn đã kiểm tra trail ghi cả thao tác đọc và ghi. Trong phần này, bạn sẽ mở trang **Overview** của user pool để tạo một thao tác đọc rồi dùng thời điểm đó làm mốc tìm tệp log mới trên Amazon S3.

1. Trên AWS Management Console, nhập `Cognito` vào ô tìm kiếm trên cùng. Trong nhóm **Services**, chọn **Cognito**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-cognito-search.png" alt="Cognito trong nhóm Services trên AWS Management Console" >}}

2. Trong thanh điều hướng bên trái, chọn **User pools**. Tìm `omniinbox-agent-pool` trong cột **User pool name** rồi bấm vào tên user pool.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-cognito-user-pools.png" alt="Tên omniinbox-agent-pool trong danh sách User pools của Amazon Cognito" >}}

3. Khi trang **Overview** mở ra, ghi lại ngày, giờ và múi giờ trên máy. Trong khung **User pool information**, đối chiếu **User pool ID** với ID đã lưu ở mục **5.3.1**. Giữ nguyên cấu hình của user pool.

#### Mở bucket lưu log trên Amazon S3

1. Trên AWS Management Console, nhập <code data-copy>S3</code> vào ô tìm kiếm trên cùng. Trong nhóm **Services**, chọn **S3**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-s3-search.png" alt="S3 trong nhóm Services trên AWS Management Console" >}}

2. Trong thanh điều hướng bên trái, chọn **General purpose buckets**. Trong cột **Name**, tìm tên bucket đã đối chiếu ở phần 3 rồi bấm vào tên bucket. Trong bài thực hành này, tên bucket bắt đầu bằng `aws-cloudtrail-logs-`.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-s3-bucket.png" alt="Bucket lưu log CloudTrail tại Asia Pacific (Sydney) trong danh sách General purpose buckets" >}}

3. Trong tab **Objects**, chọn thư mục `AWSLogs/`.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-awslogs.png" alt="Thư mục AWSLogs trong tab Objects của bucket lưu log" >}}

4. Trong thư mục `AWSLogs/`, chọn thư mục mang mã tài khoản AWS của bạn.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-account-folder.png" alt="Thư mục mang mã tài khoản AWS bên trong AWSLogs" >}}

#### Tìm tệp log theo vùng và ngày

1. Trong cột **Name**, chọn thư mục `CloudTrail/` để xem nhật ký hoạt động. Thư mục `CloudTrail-Digest/` chứa các tệp dùng để kiểm tra tính toàn vẹn của nhật ký.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-cloudtrail-folder.png" alt="Hai thư mục CloudTrail-Digest và CloudTrail trong thư mục của tài khoản" >}}

2. Chọn thư mục `ap-southeast-2/`. Đây là vùng **Asia Pacific (Sydney)**, nơi bạn vừa mở user pool của OmniInbox.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-region.png" alt="Thư mục ap-southeast-2 trong danh sách các vùng của CloudTrail" >}}

3. CloudTrail sắp xếp tệp theo ngày chuyển log tính bằng **UTC**. Chọn thư mục năm tương ứng. Trong ví dụ này, ngày chuyển log là 15 tháng 12 năm 2026 nên bạn chọn **2026/**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-year.png" alt="Thư mục năm 2026 trong ap-southeast-2" >}}

4. Trong thư mục năm, chọn thư mục tháng. Trong ví dụ này, chọn **12/**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-month.png" alt="Thư mục tháng 12 trong thư mục năm 2026" >}}

5. Trong thư mục tháng, chọn thư mục ngày. Trong ví dụ này, chọn **15/**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-day.png" alt="Thư mục ngày 15 trong thư mục tháng 12" >}}

#### Kiểm tra thời điểm chuyển log

1. Trong tab **Objects**, tìm các tệp có tên kết thúc bằng `.json.gz`. Đối chiếu cột **Last modified** với thời điểm bạn mở trang **Overview** trên Amazon Cognito. Chú ý múi giờ hiển thị trong cột này.

2. Tìm một tệp có thời điểm **Last modified** sau thời điểm bạn đã ghi lại. Nếu chưa thấy tệp mới, đợi vài phút rồi bấm nút làm mới bên trái **Copy S3 URI** trong khung **Objects**.

3. Ghi lại vùng và thời điểm chuyển log. Trong ảnh, tệp ở dòng cuối thuộc vùng `ap-southeast-2` và có thời điểm **Last modified** là **15:30:54 (UTC+07:00)** ngày **15/12/2026**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-04-delivery.png" alt="Tệp log CloudTrail có đuôi .json.gz và thời điểm Last modified là 15:30:54 (UTC+07:00) ngày 15/12/2026" >}}

Danh sách tệp xác nhận CloudTrail đã chuyển log đến Amazon S3. Để xác định tệp nào chứa thao tác mở user pool, bạn cần kiểm tra các bản ghi bên trong tệp.

### 5. Tìm một thay đổi thật của OmniInbox trong Event history

Trong phần này, bạn sẽ tìm sự kiện `CreateWebACL` và đối chiếu với Web ACL đã tạo ở mục **5.3.6**. Dùng ngày tạo Web ACL của bạn để tra cứu. Bạn không cần tạo lại Web ACL hoặc thay đổi quy tắc đang sử dụng.

#### Chọn vùng và thời gian tra cứu

1. Nhập `CloudTrail` vào ô tìm kiếm trên cùng rồi chọn **CloudTrail**. Trong thanh điều hướng bên trái, chọn **Event history**.

2. Ở góc trên bên phải, chọn **United States (N. Virginia)** để tra cứu sự kiện tạo Web ACL cho CloudFront.

3. Phía trên danh sách sự kiện, chọn **Filter by date and time**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-history-menu.png" alt="Trang Event history tại United States (N. Virginia) và nút Filter by date and time" >}}

4. Chọn **Absolute range**. Nhập ngày và giờ bắt đầu, kết thúc sao cho khoảng thời gian này bao gồm lúc bạn tạo Web ACL ở mục **5.3.6**. Trong ví dụ này, khoảng thời gian bắt đầu lúc **00:00:00** ngày **01/12/2026** và kết thúc lúc **23:59:59** ngày **15/12/2026**.

5. Trong **Time zone**, chọn **Local time zone** rồi bấm **Apply**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-history-time.png" alt="Khoảng thời gian từ ngày 1 đến ngày 15 tháng 12 năm 2026 theo múi giờ địa phương trong Absolute range" >}}

#### Tìm sự kiện theo tên thao tác

1. Trong **Lookup attributes**, bấm dấu **×** bên phải giá trị **false** để xóa bộ lọc **Read-only**.

2. Mở danh sách **Lookup attributes** và chọn **Event name**.

3. Nhập `CreateWebACL` vào ô tìm kiếm bên cạnh rồi nhấn **Enter**.

4. Kiểm tra cột **Event source** hiển thị `wafv2.amazonaws.com`. Đối chiếu **Event time** với thời điểm tạo Web ACL ở mục **5.3.6**. Trong ảnh, **Event history** trả về một sự kiện lúc **00:07:40** ngày **15/12/2026**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-05-history.png" alt="Kết quả tìm kiếm CreateWebACL lúc 00:07:40 ngày 15/12/2026 với nguồn sự kiện wafv2.amazonaws.com" >}}

#### Đối chiếu thông tin của sự kiện

1. Trong cột **Event name**, bấm vào liên kết `CreateWebACL` để mở trang chi tiết sự kiện.

2. Trong khung **Details**, đối chiếu **Event time** với thời điểm ở danh sách sự kiện. Trong ảnh, CloudTrail ghi nhận thao tác lúc **00:07:40 (UTC+07:00)** ngày **15/12/2026**.

3. Kiểm tra **Event source** hiển thị `wafv2.amazonaws.com` và **AWS region** hiển thị `us-east-1`. Trường **Error code** hiển thị dấu **–**, cho biết CloudTrail không ghi nhận lỗi khi tạo Web ACL.

   {{< workshop-screenshot src="images/5-Workshop/5-3-7/trail-06-event.png" alt="Khung Details của sự kiện CreateWebACL hiển thị thời gian, nguồn wafv2.amazonaws.com và vùng us-east-1" >}}

Tham khảo [tạo trail bằng Console](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-create-a-trail-using-the-console-first-time.html), [tìm tệp log](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/get-and-view-cloudtrail-log-files.html) và [tra cứu Event history](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events-console.html).
