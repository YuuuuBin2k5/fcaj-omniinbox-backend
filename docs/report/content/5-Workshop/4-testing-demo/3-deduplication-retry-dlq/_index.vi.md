---
title: "Chống trùng, thử lại và DLQ"
date: 2026-12-08
weight: 3
chapter: false
pre: " <b> 5.4.3 </b> "
draft: false
params:
  owner: "Hoài Nam"
  contributors: ["Trung Nam"]
  report_section: "5.4.3"
---

Mục tiêu là phân biệt lần nhận SQS với một tin nghiệp vụ. Chuẩn bị [hàng đợi và bảng](../../3-manual-deployment/2-dynamodb-sqs-dlq/), [Normalizer và mapping](../../3-manual-deployment/3-lambda-rest-api/), quyền xem metrics và dữ liệu tổng hợp trong lab riêng. Chạy test bên dưới tại thư mục gốc với Node.js và các phụ thuộc đã cài. Không cần gửi Telegram hoặc bật cờ gây lỗi.

**Hai cách theo dõi.** Với lab mới chưa có tin, bắt đầu bằng các kiểm thử cục bộ ở bước 2 để quan sát đầu vào và điều kiện ghi. Các bước đọc bảng, log và DLQ cần dữ liệu thử đã có từ [luồng tin nhắn](../1-message-flow/). Nếu chưa có dữ liệu, đối chiếu với ảnh lịch sử và bỏ qua redrive. Không cần tạo lỗi để hoàn thành phần đọc mã.

## 1. Theo dõi một tin

Ingest xác thực rồi đưa envelope vào SQS Standard. Phản hồi nhận tin chỉ xác nhận đã xếp hàng. Normalizer đọc từng record, kiểm tra payload và tạo khóa ổn định. Telegram dùng `telegram#chatId#msgId`. Webchat dùng `channel#customerId#externalMessageId`. Giữ cùng định danh nguồn khi thử lại, dù ID của SQS thay đổi.

1. Trong `functions` → `omni-message-normalizer` → `index.mjs`, tìm `PROCESSING`. Ghi có điều kiện xác lập chủ sở hữu và cố định `canonicalMessageId` cùng `canonicalCreatedAtMs`. Nếu DONE, bỏ qua bản lặp. Nếu khóa còn mới, trả lỗi để thử lại.
2. Khi khóa đã cũ hơn 20 giây, chỉ giành lại khóa cũ nếu điều kiện về trạng thái, thời gian, chủ cũ và định danh vẫn khớp. Giữ định danh cũ. Bản ghi cũ thiếu thông tin cần được điều tra.
3. Tìm `TransactWriteCommand`. Ba thay đổi cùng commit hoặc cùng thất bại.

| Bảng | Điều kiện và tác động |
|---|---|
| OmniMessages | Chỉ thêm khi khóa tin chưa tồn tại |
| OmniConversations | Kiểm tra trạng thái và phiên bản, tăng unread, bảo vệ preview |
| OmniIdempotency | Kiểm tra quyền sở hữu và định danh trước khi chuyển DONE |

**Ba loại thử lại.** Khóa được tạo trước giao dịch, có TTL 86.400 giây. Khi gặp xung đột có thể thử lại, hàm đọc lại hội thoại và thử giao dịch tối đa ba lần tính cả lần đầu. Một bản ghi chưa xử lý được có thể quay lại qua SQS. Sau redrive, ID SQS có thể đổi nên phải đối chiếu khóa nghiệp vụ. WebSocket nằm ngoài giao dịch.

**Đối chiếu một tin Webchat đã lưu.** Trong **DynamoDB → Explore items**, chọn **Query**. Ví dụ dưới dùng `customerId` là `lab-01` và `externalMessageId` là `m-01`. Thay bằng ID của cùng một tin thử đã có trong lab.

1. Trong `OmniIdempotency`, tìm `messageKey` bằng `webchat#lab-01#m-01`. Với bản ghi mới xử lý thành công, kiểm tra `state` là `DONE` và ghi lại `canonicalMessageId`.
2. Trong `OmniMessages`, dùng `conversationId` là `CONV#webchat#lab-01` và `messageId` bằng `canonicalMessageId` vừa đọc. Kiểm tra `direction` là `INBOUND`.
3. Trong `OmniConversations`, tìm cùng `conversationId`. Nếu đã có kết quả trước và sau khi phát lại cùng tin, so sánh `version` và `unreadCount`. Khi không có thao tác khác xen vào, lần phát lại không làm tăng hai giá trị này.

Ảnh dưới ghi nhận một lần thử riêng. Chỉ thấy khóa DONE chưa đủ chứng minh giao dịch nguyên tử.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-05-done-record.png" alt="Bản ghi DynamoDB có state là DONE. Thuộc tính ttl quy định hạn lưu của khóa." >}}

*Bản ghi DynamoDB có state là DONE. Thuộc tính ttl quy định hạn lưu của khóa.*

## 2. Kiểm tra phát lại

```sh
node --test tests/normalizer-atomic-recovery.test.mjs
node --test tests/message-normalizer.test.mjs
```

Kiểm tra TAP không có ca lỗi. Đối chiếu ca mất phản hồi sau commit với ca lỗi trước commit. Với cùng tin nguồn, kỳ vọng một tin, unread tăng một lần và DONE. HN-18 có 20/20 kiểm tra hồi quy sau sửa và bằng chứng AWS phát lại cùng record lẫn envelope mới. Đây là kiểm tra trong phạm vi khóa còn hiệu lực, không bảo đảm exactly-once vĩnh viễn hay phát WS đúng một lần.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-01-replay.png" alt="Phát lại cùng record và thay envelope đều giữ một message và unread bằng 1." >}}

*Phát lại cùng record và thay envelope đều giữ một message và unread bằng 1.*

## 3. Tách lỗi theo record

Trong kết quả test lô trộn, so sánh `batchItemFailures[].itemIdentifier` với `record.messageId` của SQS. Chỉ ID SQS lỗi được trả lại. Kiểm tra **Lambda → Normalizer → Triggers** có ReportBatchItemFailures. Nếu cả invocation lỗi, cả lô có thể quay lại. Sau thời gian ẩn, record chưa được xử lý thành công có thể được nhận lại.

HN-13 kiểm tra trực tiếp lô năm record có bốn thành công, một lỗi. Qua mapping thực tế, lô trộn quan sát được có hai record. Tổng hợp nhiều lượt cho thấy bốn tin tốt và năm lượt nhận lỗi của tin còn lại. Batch size là giới hạn trên.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-02-partial.png" alt="Bốn bản ghi hợp lệ được lưu, chỉ đúng ID lỗi được trả lại." >}}

*Bốn bản ghi hợp lệ được lưu, chỉ đúng ID lỗi được trả lại.*

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-03-attempts.png" alt="Lô trộn có hai record. Tin thử r5 đã lỗi qua năm lượt nhận." >}}

*Lô trộn có hai record. Tin thử r5 đã lỗi qua năm lượt nhận.*

## 4. Kiểm tra phục hồi DLQ

1. Trong **SQS → source queue → Dead-letter queue**, kiểm tra đích và ngưỡng 5. Xem tuổi tin, số tin đang xử lý và DLQ. Đối chiếu số lượt nhận với log thử nghiệm đã ẩn dữ liệu.
2. Chỉ trong lab được phép và đã cách ly, xác minh toàn bộ DLQ thuộc lô thử, sửa nguyên nhân, kiểm tra consumer khỏe và cờ lỗi tắt. Nếu chưa rõ phạm vi hoặc có dữ liệu thật, dừng.
3. Nếu cần khôi phục lô lab, chọn **DLQ → Start DLQ redrive → source queue**, giới hạn tốc độ theo năng lực consumer. Theo dõi tác vụ và dừng nếu lỗi tái diễn. Không purge. Đối chiếu khóa nghiệp vụ, DONE, unread và tin tốt trước/sau.

**Quyền và điểm dừng.** Tài khoản vận hành cần quyền khởi động, theo dõi, dừng tác vụ và đọc/xóa tin ở DLQ, cùng quyền gửi tới hàng đợi đích. Xem [quyền redrive của SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-configure-dead-letter-queue-redrive.html). Chỉ thực hiện với dữ liệu thử đã xác định. Không tự gửi lại phản hồi Outbound ở trạng thái `SENDING` hoặc `UNKNOWN`.

HN-14 đã chuyển lại một tin, từ bốn lên năm tin, năm DONE và unread bằng năm. Bốn tin trước giữ nguyên định danh.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-04-quarantine.png" alt="HN-14 ghi nhận một tin cách ly và bốn bản ghi đã lưu trước phục hồi." >}}

*HN-14 ghi nhận một tin cách ly và bốn bản ghi đã lưu trước phục hồi.*

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-06-recovery.png" alt="Sau redrive, 4 thành 5 message, 5 DONE và cờ lỗi đã tắt." >}}

*Sau redrive, 4 thành 5 message, 5 DONE và cờ lỗi đã tắt.*

## 5. Kiểm tra thứ tự và giám sát

So sánh thời điểm chuẩn của tin với `lastMessageAt`. Khi bằng nhau, mã dùng `lastMessageId` để phân định. Tin cũ đến muộn vẫn được lưu, tăng unread và version nhưng không thay preview. Tin mới có thể mở lại hội thoại RESOLVED mà vẫn giữ người phụ trách.

Kiểm tra tranh chấp giữa các hàm ghi trên máy cục bộ.

```sh
node --test diagnostics/hn19-reproduction.test.mjs
```

Trong GAP C, một tin đến được lưu giữa lần đọc và lần ghi của Outbound. Kiểm tra số chưa đọc của tin đến vẫn còn. Xem [kết quả kiểm thử cô lập trên DynamoDB tại Sydney](../). Thứ tự phản hồi ở trình duyệt không xác định thứ tự ghi trên AWS.

Trong ca kiểm thử Normalizer nhận tin mới trước tin cũ, kiểm tra cả hai tin tồn tại và preview không lùi như HN-17. HN-20 đo năm lần gọi trực tiếp, mỗi lần năm record, tối đa 1.260,30 ms trên timeout 5.000 ms. Đây là số đo trước 39d, không bao gồm chờ SQS hoặc giao diện.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-07-ordering.png" alt="Hai message được lưu, preview vẫn là tin mới hơn." >}}

*Hai message được lưu, preview vẫn là tin mới hơn.*

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-08-timing.png" alt="Năm lần gọi trực tiếp, gồm một lần khởi động lạnh và bốn lần có thể dùng lại môi trường." >}}

*Năm lần gọi trực tiếp, gồm một lần khởi động lạnh và bốn lần có thể dùng lại môi trường.*

Trong **CloudWatch → Metrics**, chọn cùng khoảng UTC cho Lambda Errors, Throttles, Duration và SQS ApproximateAgeOfOldestMessage, ApproximateNumberOfMessagesVisible, ApproximateNumberOfMessagesNotVisible. Theo dõi riêng DLQ visible và log `NORMALIZER_RECORD_FAILED`. Lỗi từng record có thể không tăng Errors. Thiếu điểm đo là chưa biết. Giới hạn thời gian truy vấn và không xuất nội dung tin.

**Kiểm tra giám sát.** Tìm `[NORMALIZER_FAILURE]` cho bộ lọc cảnh báo và `NORMALIZER_RECORD_FAILED` để đối chiếu lượt nhận. Hai dòng có thể cùng mô tả một lỗi. Với DLQ, kiểm tra Maximum ≥ 1 trong 1 phút, 1/1, dữ liệu thiếu được xử lý là `notBreaching`. Muốn xác minh thông báo, đối chiếu thời điểm retry, tin xuất hiện ở DLQ, lịch sử chuyển ALARM và email SNS đã che. Trạng thái OK hiện tại không xác nhận email đã tới.

#### Đối chiếu email SNS với CloudWatch {#sns-history}

Trong ảnh dưới đây, đọc **State Change** và **Timestamp** của hai email AWS Notifications ngày 14/12/2026. So sánh từng mốc với tab **History** của `OmniInbox-Normalizer-Failures-Alarm` tại Sydney. Nội dung thư ghi giờ UTC, còn Gmail hiển thị giờ Việt Nam đến phút.

| Lượt | OK → ALARM trong thư (UTC) | Gmail (UTC+7) | Về OK theo History (UTC+7) |
| --- | --- | --- | --- |
| A | 14:21:47 | 21:21 | 21:28:47 |
| B | 15:29:47 | 22:29 | 22:36:47 |

Cả hai email đều khớp với thời điểm Normalizer Alarm chuyển từ `OK` sang `ALARM`.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/543-07-normalizer-sns-email-received.png" alt="Hai email SNS khi Normalizer Alarm chuyển từ OK sang ALARM tại Sydney" >}}

#### Kiểm tra DLQ Alarm và khôi phục tin nhắn {#dlq-recovery}

DLQ Alarm được tạo ngày 17/12/2026. Hai lượt ngày 14/12 kiểm tra retry tự động. Ngày 19/12, một lượt riêng tại Sydney kiểm tra xem SNS có gửi email khi DLQ có tin và tin đó có được lưu đúng một lần sau khi redrive hay không.

**1. Đối chiếu trạng thái ban đầu.** Khi webhook Telegram tạm ngắt, cả hai queue đều trống trong ba lần kiểm tra. Một tin WebChat thử nghiệm được gửi trực tiếp vào `omni-inbound-dlq`. Lượt này không kích hoạt lỗi Normalizer.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-dlq-01.png" alt="Telegram tạm ngắt và ba mẫu queue trống" >}}

**2. Đối chiếu email với Alarm History.** Trong email, tìm **State Change** và **Timestamp**. Mốc 12:41:06 UTC tương ứng với 19:41:06 giờ Việt Nam. Đây là thời điểm Alarm đổi trạng thái.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-dlq-02.png" alt="Email SNS và lịch sử chuyển trạng thái DLQ Alarm" >}}

**3. Kiểm tra kết quả redrive.** Hai mẫu trước redrive đều cho thấy DLQ có một tin và inbound trống. Tác vụ chuyển tin về `omni-inbound-queue`. Log Normalizer có một lần `COMMITTED` trong cùng khoảng thời gian. Để xác định đúng tin, đối chiếu khóa nghiệp vụ trong DynamoDB. Kết quả có đúng một tin `INBOUND` ở trạng thái `RECEIVED` và một bản ghi chống trùng `DONE`.

| Giờ Việt Nam (UTC+7) | Kết quả |
| --- | --- |
| 19:37:43 | Amazon SQS xác nhận đã nhận một tin. |
| 19:41:06 | `OmniInbox-DLQ-Messages-Alarm` chuyển từ `OK` sang `ALARM`. Email SNS ghi đúng thời điểm 12:41:06 UTC. |
| 19:44:25 | Bắt đầu redrive về `omni-inbound-queue`. Tác vụ kết thúc với `COMPLETED`, chuyển đúng một tin. |
| 19:47:06 | Alarm tự trở về `OK`. Giá trị Maximum của `ApproximateNumberOfMessagesVisible` bằng 0 ở cả phút 19:45 và 19:46. |

Webhook Telegram được khôi phục lúc 19:48:37 với `pending_update_count = 0`. Cả hai queue đều trống lúc 19:50:37 và 19:51:13. Không có tin Telegram mới để kiểm tra lại luồng đầu cuối trong khoảng theo dõi này.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-dlq-03.png" alt="Webhook đã khôi phục và hai queue trống" >}}

[Xem bảng đối chiếu theo giờ UTC](../../../../evidence/5-4-3-dlq-20261219.csv).

**Đọc biểu đồ theo từng chuỗi.** Trong Graphed metrics, chọn chu kỳ một phút. Dùng Sum cho số tin gửi và xóa, Maximum cho số tin hiển thị, đang xử lý và bị trì hoãn. Hai chuỗi có giá trị 1 ở 09:57 UTC không đồng nghĩa có hai tin trong DLQ. Không suy ra số lần retry từ chiều cao của biểu đồ xếp chồng.

{{< workshop-screenshot src="images/5-Workshop/5-4-3/annotated/vi/543-09-sqs-metrics.png" alt="CloudWatch ngày 17/12/2026, 09:55–10:05 UTC. Đây là cửa sổ giám sát riêng, không phải lần thử lỗi HN-14 hoặc phép đo REST 11:52 UTC." >}}

*CloudWatch ngày 17/12/2026, 09:55–10:05 UTC. Đây là cửa sổ giám sát riêng, không phải lần thử lỗi HN-14 hoặc phép đo REST 11:52 UTC.*

*Kết quả HN-20 ngày 14/12/2026 được ghi nhận trước 39d. Đối chiếu logic với mã đã hợp nhất ngày 17/12/2026. HN-07 xác nhận cục bộ hai chat cùng ID tin tạo hai khóa riêng. Chưa xác minh lưu thật cho ca này hoặc chuyển trạng thái alarm từ ảnh queue.*

Tiếp theo, [đo hiệu năng](../4-performance-demo-video/) và tách độ trễ phía client khỏi thời gian chạy Lambda.
