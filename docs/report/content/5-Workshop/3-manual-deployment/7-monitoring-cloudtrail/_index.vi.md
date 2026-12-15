---
title: "Giám sát & CloudTrail"
date: 2026-12-08
weight: 7
chapter: false
pre: " <b> 5.3.7 </b> "
draft: true
params:
  owner: "Trung Nam"
  contributors: ["Vi"]
  report_section: "5.3.7"
---

CloudWatch và SNS giúp nhóm phát hiện lỗi khi xử lý tin nhắn. AWS CloudTrail lưu lại các thao tác quản trị để nhóm đối chiếu thời điểm thay đổi cấu hình với cảnh báo của ứng dụng.

<!-- Trung Nam chủ trì 5.3.7. Chèn hướng dẫn và ảnh thực tế cho log groups, retention, REST/WS access logging, bộ lọc [NORMALIZER_FAILURE], hai alarm và xác nhận đăng ký SNS tại đây. Vĩ phụ trách phần CloudTrail bên dưới. -->

<!-- VI-TRAIL-BEGIN | Vĩ phụ trách cấu hình CloudTrail. Trung Nam đối chiếu sự kiện và tổng hợp minh chứng. Ảnh VI/EN dùng chung trong static/images/5-Workshop/5-3-7/. -->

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

<!-- VI-TRAIL-END -->
