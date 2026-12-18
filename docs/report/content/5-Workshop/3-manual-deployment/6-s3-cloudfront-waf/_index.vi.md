---
title: "S3, CloudFront & WAF"
date: 2026-12-09
weight: 6
chapter: false
pre: " <b> 5.3.6 </b> "
draft: true
params:
  owner: "Duy"
  contributors: ["Vi","Hoài Nam"]
  report_section: "5.3.6"
---

## Mục tiêu

Phục vụ frontend qua HTTPS bằng CloudFront và giữ bucket S3 riêng tư. Dùng cùng distribution để chuyển REST API và Telegram webhook đến API Gateway Regional.

## S3 riêng tư tại Sydney

Trên tài khoản nhóm, vào **S3 → General purpose buckets → Create bucket**. Tạo bucket `omniinbox-frontend-sydney-k7m2` tại Sydney (`ap-southeast-2`). Trong **Permissions**, kiểm tra **Block all public access** ở trạng thái **On**. Giữ chế độ website hosting tắt để CloudFront dùng endpoint bucket thông thường với Origin Access Control (OAC).

![Chọn Sydney khi tạo bucket frontend](/images/5-Workshop/5-3-6/29-s3-create-frontend-bucket-sydney.png)

![Bật Block all public access khi tạo bucket](/images/5-Workshop/5-3-6/30-s3-create-bucket-ownership-and-block-public-access.png)

## Các bước khi REST origin sẵn sàng

1. Nhận `REST_ORIGIN_URL` của API Gateway Regional từ Hoài Nam. Tạo CloudFront distribution và đặt default behavior trỏ tới S3. Dùng OAC ký yêu cầu và bucket policy giới hạn quyền đọc theo distribution. Đặt default root object là `index.html`.

   ![Chọn gói Pay as you go](/images/5-Workshop/5-3-6/33-cloudfront-create-select-pay-as-you-go.png)

   ![Đặt tên CloudFront distribution](/images/5-Workshop/5-3-6/34-cloudfront-create-distribution-details.png)

   ![Chọn S3 origin và cấp CloudFront quyền truy cập bucket riêng tư](/images/5-Workshop/5-3-6/35-cloudfront-create-private-s3-origin.png)

   ![Rà soát cấu hình CloudFront trước khi tạo](/images/5-Workshop/5-3-6/37-cloudfront-review-before-creation.png)
2. Thêm REST API làm origin thứ hai. Với behavior `/prod/*`, giữ Origin path trống vì URL đã chứa stage `/prod`. Dùng HTTPS tới origin, cache policy `CachingDisabled` và origin request policy `AllViewerExceptHostHeader`. Chọn nhóm phương thức đầy đủ để hỗ trợ cả `POST`, `PATCH` và `OPTIONS`.

   ![Chọn nhóm phương thức HTTP cho API behavior](/images/5-Workshop/5-3-6/47-cloudfront-prod-behavior-allowed-http-methods.png)

   ![Chọn cache policy và origin request policy cho API](/images/5-Workshop/5-3-6/48-cloudfront-prod-behavior-cache-and-origin-request-policies.png)
3. Phối hợp Vi gắn WAF Global Web ACL cho CloudFront. Duy đã cấu hình custom header `x-omni-origin-verify` trên REST API origin của distribution `E39MR637G1IOL4` với giá trị khớp `/omniinbox/prod/origin_verify_secret` (giá trị được che trong ảnh minh chứng). Kiểm tra Lambda tương ứng xác minh header trước khi xử lý nghiệp vụ. Cognito và kết nối WebSocket đi trực tiếp theo thiết kế.

   ![Cấu hình custom header x-omni-origin-verify trên REST API origin của CloudFront (đã che giá trị bí mật)](/images/5-Workshop/5-3-6/43-cloudfront-api-origin-custom-header.png)
4. Bàn giao `PUBLIC_API_BASE_URL=https://<cloudfront-domain>/prod` cho Nhật Anh, cập nhật `ALLOWED_ORIGIN` theo domain web và tải bản build thật lên S3. Frontend dùng hash navigation. Giữ mã lỗi và nội dung lỗi API, tránh quy tắc chung đổi `403/404` thành `index.html` với HTTP `200`.

   ![S3 báo tải bản build thành công](/images/5-Workshop/5-3-6/54-s3-frontend-upload-succeeded.png)

   ![Kiểm tra index.html và assets ở gốc bucket](/images/5-Workshop/5-3-6/55-s3-frontend-root-index-html-and-assets.png)

<!-- VI-WAF-BEGIN | Vĩ phụ trách WAF. Duy giữ S3, CloudFront và custom header. Hoài Nam và Duy kiểm tra origin guard. Dùng chung ảnh VI/EN trong static/images/5-Workshop/5-3-6/. -->

## Bảo vệ CloudFront bằng AWS WAF {#waf}

Trong phần này, bạn sẽ tạo Web ACL để bảo vệ giao diện web, REST API và webhook Telegram của OmniInbox. Web ACL là tập hợp các quy tắc AWS WAF áp dụng cho những yêu cầu đi qua CloudFront.

Trước khi bắt đầu, hãy kiểm tra lại distribution đã tạo ở đầu mục **5.3.6**. Các tệp giao diện ở mục **5.3.5** cần có trong bucket S3 và đường dẫn `/prod/*` cần trỏ đến REST API ở mục **5.3.3**. Các tên nút dưới đây tương ứng với giao diện AWS Console tiếng Anh.

### 1. Xác định distribution cần bảo vệ

#### Mở distribution của OmniInbox

1. Mở [AWS Management Console](https://console.aws.amazon.com/) và đăng nhập bằng tài khoản thực hành ở mục **5.2**. Nhập `CloudFront` vào ô tìm kiếm trên cùng. Trong nhóm **Services**, chọn **CloudFront**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-open-service.png" alt="CloudFront trong nhóm Services của AWS Console" >}}

2. Trong thanh điều hướng bên trái, chọn **Distributions**. Tìm distribution bạn đã tạo cho OmniInbox trong cột **Name**. Trong ảnh, distribution có tên **OmniInbox-Manual**. Nếu bạn đặt tên khác, dùng tên của bạn trong các bước tiếp theo.

3. Trên cùng dòng, kiểm tra **Status** hiển thị **Enabled**. Ghi lại **ID** của distribution rồi bấm vào tên trong cột **Name**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-distributions-menu.png" alt="Distribution OmniInbox-Manual có trạng thái Enabled trong danh sách Distributions" >}}

4. Trong khung **Details**, bấm biểu tượng sao chép bên trái **Distribution domain name**. Lưu tên miền cùng với ID vừa ghi. Bạn sẽ dùng hai giá trị này để chọn đúng tài nguyên trong AWS WAF và kiểm tra trang web ở phần 6.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-domain.png" alt="Trường Distribution domain name và nút sao chép trong khung Details" >}}

#### Kiểm tra origin của giao diện web

1. Bên dưới khung **Details**, chọn tab **Behaviors**. Trong cột **Path pattern**, tìm dòng **Default (\*)**.

2. Trên dòng **Default (\*)**, bấm vào liên kết trong cột **Origin or origin group** để xem nơi CloudFront lấy các tệp giao diện.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-default-behavior.png" alt="Dòng Default (*) và liên kết đến origin của giao diện web trong bảng Behaviors" >}}

3. CloudFront chuyển sang tab **Origins**. Trong khung bên phải, kiểm tra **Origin type** là **S3**. Đối chiếu **Origin domain** với tên bucket chứa giao diện OmniInbox đã tạo ở đầu mục 5.3.6.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-s3-origin.png" alt="Khung chi tiết của origin mặc định hiển thị Origin type là S3" >}}

#### Kiểm tra origin của REST API

1. Bấm mũi tên ở góc trên bên phải của khung chi tiết để thu gọn khung. Quay lại tab **Behaviors**.

2. Trong cột **Path pattern**, tìm dòng <code data-copy>/prod/*</code>. Kiểm tra dòng này nằm trên **Default (\*)** để CloudFront chuyển yêu cầu đến REST API đúng origin.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-api-behavior.png" alt="Dòng /prod/* có Precedence bằng 0 và nằm trên Default (*) trong bảng Behaviors" >}}

3. Trên dòng `/prod/*`, bấm vào tên origin trong cột **Origin or origin group**.

4. Trong khung bên phải của tab **Origins**, kiểm tra ba trường sau.

   - **Origin type** hiển thị **API Gateway**.

   - **Origin domain** trùng với phần tên miền trong URL của REST API ở mục **5.3.3**.

   - **Origin path** để trống và hiển thị dấu **–**. Đường dẫn yêu cầu đã chứa stage `/prod`.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-api-origin.png" alt="Origin của /prod/* có Origin type là API Gateway và Origin path để trống" >}}

Nếu thiếu dòng `/prod/*` hoặc một trong hai origin chưa khớp, kiểm tra lại cấu hình CloudFront ở đầu mục **5.3.6** trước khi tiếp tục.

#### Kiểm tra trạng thái AWS WAF

1. Thu gọn khung chi tiết của origin rồi chọn tab **Security**. Cuộn đến **Security - Web Application Firewall (WAF)**. Nếu khung đang thu gọn, bấm mũi tên bên trái tiêu đề.

2. Kiểm tra trạng thái bảo vệ của distribution. Trong ảnh, **Core protections**, **Advanced DDoS protection**, **Rate limiting** và **SQL protections** đều hiển thị **Not enabled**. Giữ nguyên các thiết lập trên trang này.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-security-before.png" alt="Tab Security hiển thị bốn mục bảo vệ ở trạng thái Not enabled trước khi cấu hình AWS WAF" >}}

Bài thực hành dùng distribution chưa gắn Web ACL. Nếu bạn thấy tên một Web ACL bên dưới trạng thái **Enabled**, giữ nguyên liên kết đó và chọn lại distribution dành cho bài thực hành.

### 2. Tạo Web ACL cho CloudFront

#### Mở AWS WAF

1. Nhập <code data-copy>WAF</code> vào ô tìm kiếm trên cùng của AWS Console. Trong nhóm **Services**, chọn **WAF & Shield**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-open-service.png" alt="Dịch vụ WAF & Shield trong kết quả tìm kiếm của AWS Console" >}}

2. Trong thanh điều hướng bên trái, mở nhóm **AWS WAF** rồi chọn **Protection packs (web ACLs)**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-waf-menu.png" alt="Mục Protection packs (web ACLs) trong nhóm AWS WAF" >}}

3. Trên trang **Resources and protection packs (web ACLs)**, chọn **Create protection pack (web ACL)** ở góc trên bên phải của danh sách.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-add-pack.png" alt="Nút Create protection pack (web ACL) phía trên danh sách Web ACL" >}}

#### Chọn loại ứng dụng

1. Trong khung **Tell us about your app**, mở danh sách **App category**. Tích chọn **Enterprise & business applications** rồi bấm ra ngoài để đóng danh sách.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-app-category.png" alt="Danh mục Enterprise & business applications đã được chọn trong App category" >}}

2. Trong **App focus**, chọn **Both API and web** vì OmniInbox dùng cùng một distribution cho giao diện web và REST API.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-app-traffic.png" alt="Tùy chọn Both API and web trong phần App focus" >}}

#### Chọn distribution cần bảo vệ

1. Cuộn xuống khung **Select resources to protect**. Chọn **Add resources** ở góc trên bên phải.

2. Trong nhóm **Global**, chọn **Add CloudFront or Amplify resources** để mở danh sách tài nguyên.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-resource-type.png" alt="Tùy chọn Add CloudFront or Amplify resources trong nhóm Global của menu Add resources" >}}

3. Trong bảng **Resources**, tìm ID của distribution ở đầu cột **Name**. Đối chiếu tên miền ngay sau ID với **Distribution domain name** đã lưu ở phần 1.

4. Tích ô ở đầu dòng có cả ID và tên miền trùng khớp. Kiểm tra bạn chỉ chọn một distribution rồi chọn **Add** ở góc dưới bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-pick-distribution.png" alt="Dòng tài nguyên của OmniInbox đã được chọn trong bảng Resources và nút Add ở cuối cửa sổ" >}}

5. Khi trở lại biểu mẫu, tìm dòng vừa thêm trong **Select resources to protect**. Kiểm tra cột **Type** hiển thị **CloudFront distribution**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-02-scope.png" alt="Distribution của OmniInbox trong khung Select resources to protect với Type là CloudFront distribution" >}}

6. Cuộn đến **Choose initial protections**. Trong cột **You build it**, chọn **Build your own pack from all of the protections AWS WAF offers**. Giữ biểu mẫu này để thêm hai quy tắc ở phần 3 và phần 4.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-you-build-it.png" alt="Tùy chọn Build your own pack from all of the protections AWS WAF offers trong cột You build it" >}}

### 3. Thêm nhóm quy tắc AWS Managed Rules

#### Chọn nhóm Core rule set

1. Bên dưới **Choose initial protections**, chọn **Add rules**. Khung **Add rules** mở ra bên phải biểu mẫu.

2. Trong khung này, chọn **AWS-managed rule group** rồi bấm **Next** ở góc dưới bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-managed-type.png" alt="Tùy chọn AWS-managed rule group và nút Next trong khung Add rules" >}}

3. Trong danh sách **Free**, tìm dòng **Core rule set**. Bấm mũi tên ở cuối dòng để mở cấu hình của nhóm.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-managed-list.png" alt="Core rule set đứng đầu danh sách Free với Capacity là 700" >}}

#### Kiểm tra cấu hình và thêm nhóm quy tắc

1. Trong khung **Details**, kiểm tra **AWS-managed rule group name** là **Core rule set**. Tại **Version**, giữ **Default**. Số phiên bản có thể khác với ảnh minh họa.

2. Tại **Inspection**, giữ **All requests** để kiểm tra các yêu cầu đến giao diện web, REST API và webhook Telegram đi qua distribution này.

3. Giữ hành động mặc định của từng quy tắc trong nhóm. Chọn **Add rule** ở góc dưới bên phải.

   Trong nhóm này, quy tắc `NoUserAgent_HEADER` chặn yêu cầu thiếu trường `User-Agent`. Bạn sẽ kiểm tra quy tắc này ở phần 6.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-managed-inspection.png" alt="Khung Add rules hiển thị Core rule set, phiên bản Default, phạm vi All requests và nút Add rule" >}}

4. Khi trở lại **Add rules**, kiểm tra trạng thái **Saved** bên dưới `AWS-AWSManagedRulesCommonRuleSet`. Dòng này hiển thị **700 WCU**. WCU là đơn vị AWS WAF dùng để đo dung lượng cần cho các quy tắc.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-managed-saved.png" alt="Nhóm AWS-AWSManagedRulesCommonRuleSet có trạng thái Saved và dung lượng 700 WCU" >}}

### 4. Giới hạn tần suất theo địa chỉ IP

Trong bài thực hành, bạn sẽ đặt ngưỡng 1.000 yêu cầu trong 5 phút cho mỗi địa chỉ IP nguồn. Khi tần suất vượt ngưỡng, AWS WAF bắt đầu chặn các yêu cầu tiếp theo từ địa chỉ IP đó.

#### Chọn loại quy tắc

1. Trong khung **Add rules**, chọn **Add rule** ngay bên dưới nhóm `AWS-AWSManagedRulesCommonRuleSet`.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rate-add.png" alt="Nút Add rule bên dưới nhóm AWS-AWSManagedRulesCommonRuleSet" >}}

2. Chọn **Custom rule** rồi bấm **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-custom-type.png" alt="Tùy chọn Custom rule và nút Next trong khung Add rules" >}}

3. Cuộn xuống, chọn **Rate-based rule** rồi bấm **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rate-type.png" alt="Tùy chọn Rate-based rule và nút Next" >}}

#### Đặt ngưỡng giới hạn cho mỗi địa chỉ IP

1. Giữ chế độ **Visual**. Tại **Action**, chọn **Block**.

2. Trong ô **Rule name**, nhập `omniinbox-rate-limit-ip`.

3. Trong khung **Statement**, bấm vào ô **Rate limit**, nhấn **Ctrl + A** rồi nhập <code data-copy>1000</code>.

4. Tại **Evaluation window**, chọn **5 minutes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-04-rate-limit.png" alt="Quy tắc omniinbox-rate-limit-ip với hành động Block và ngưỡng 1000 yêu cầu trong 5 phút" >}}

5. Cuộn xuống khung **Rule configuration**. Trong **Request aggregation**, chọn **Source IP address** để AWS WAF đếm số yêu cầu theo từng địa chỉ IP nguồn.

6. Trong **Scope of inspection and rate limiting**, chọn **Consider all requests**. AWS WAF sẽ tính cả yêu cầu tải tệp giao diện và yêu cầu đến đường dẫn `/prod/*`.

7. Chọn **Add rule** ở góc dưới bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rate-source-ip.png" alt="Hai tùy chọn Source IP address và Consider all requests cùng nút Add rule" >}}

#### Sắp xếp thứ tự kiểm tra

1. Trong khung **Add rules**, kiểm tra dòng `omniinbox-rate-limit-ip` hiển thị **Saved** và **2 WCU**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rate-saved.png" alt="Quy tắc omniinbox-rate-limit-ip đã lưu bên dưới nhóm quy tắc của AWS và nút Edit rule order" >}}

2. Chọn **Edit rule order** bên dưới danh sách.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rule-order-edit.png" alt="Nút Edit rule order bên dưới danh sách hai quy tắc trong khung Add rules" >}}

3. Nhấn giữ biểu tượng sáu chấm bên trái `omniinbox-rate-limit-ip`. Kéo dòng này lên trên `AWS-AWSManagedRulesCommonRuleSet` rồi thả chuột.

4. Chọn **Save rule order** ở góc dưới bên phải của khung **Add rules**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rule-order-save.png" alt="Quy tắc omniinbox-rate-limit-ip ở dòng đầu và nút Save rule order" >}}

5. Khi thấy thông báo **Successfully updated the rule priority**, kiểm tra `omniinbox-rate-limit-ip` đã nằm ở dòng đầu tiên.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rule-order-updated.png" alt="Thông báo Successfully updated the rule priority sau khi lưu thứ tự hai quy tắc" >}}

   AWS WAF kiểm tra các quy tắc từ trên xuống. Với thứ tự này, AWS WAF đếm yêu cầu theo địa chỉ IP trước khi kiểm tra nội dung bằng **Core rule set**.

6. Bấm mũi tên ở góc trên bên phải khung **Add rules** để trở về biểu mẫu tạo Web ACL.

### 5. Lưu cấu hình và kiểm tra liên kết

#### Đặt tên và lưu Web ACL

1. Trong khung **Select resources to protect**, đối chiếu ID của distribution với ID bạn đã lưu ở phần 1.

2. Cuộn xuống **Name and describe**. Trong ô **Name**, nhập `omniinbox-prod-web-acl`.

   AWS WAF dùng tên này để nhận diện Web ACL và các chỉ số trên CloudWatch. Kiểm tra lại tên trước khi lưu vì bạn không thể đổi tên Web ACL sau khi tạo.

3. Trong ô **Description - optional**, nhập `Protect the OmniInbox web portal, REST API and Telegram webhook on CloudFront.`

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-acl-name.png" alt="Tên và mô tả của omniinbox-prod-web-acl trong khung Name and describe" >}}

4. Bấm mũi tên bên cạnh **Customize protection pack (web ACL) - optional** để mở phần **Logging destination**.

5. Giữ **Logging destination type** là **Amazon CloudWatch Logs**. Để trống ô **Amazon CloudWatch Logs log group**.

   Ở phần 6, bạn sẽ xem số yêu cầu bị chặn qua chỉ số `BlockedRequests` trên CloudWatch. Bạn có thể xem chỉ số này mà không cần tạo nhóm nhật ký để lưu từng yêu cầu.

6. Chọn **Create protection pack (web ACL)** ở góc dưới bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-acl-save.png" alt="Ô Amazon CloudWatch Logs log group để trống và nút Create protection pack (web ACL)" >}}

#### Kiểm tra Web ACL vừa tạo

1. Khi AWS WAF chuyển về trang **Resources and protection packs (web ACLs)**, kiểm tra thông báo liên kết thành công. Đối chiếu ID và tên miền trong thông báo với hai giá trị bạn đã lưu ở phần 1.

2. Trong bảng **Protection packs (web ACLs)**, chọn dòng `omniinbox-prod-web-acl`. Kiểm tra cột **Rules** hiển thị **2 rules**.

3. Trong khung bên phải, bấm biểu tượng sao chép cạnh **ARN** và lưu giá trị này để dùng ở mục **5.4.2**. Chọn **Manage rules** để xem hai quy tắc vừa thêm.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-acl-open-saved.png" alt="Thông báo liên kết CloudFront thành công, cột Rules hiển thị 2 rules và nút Manage rules ở bên phải" >}}

4. Trong khung **Manage rules for omniinbox-prod-web-acl**, cuộn đến danh sách quy tắc bên dưới thông báo **Introducing new rule management**.

5. Kiểm tra thứ tự của hai quy tắc đã lưu ở phần 4.

   - Dòng đầu là `omniinbox-rate-limit-ip`, hiển thị **2 WCU**.

   - Dòng thứ hai là `AWS-AWSManagedRulesCommonRuleSet`, hiển thị **700 WCU**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-05-rule-order.png" alt="Trong Manage rules, quy tắc giới hạn theo IP đứng trước nhóm Core rule set" >}}

#### Tắt tính năng lấy mẫu yêu cầu

Yêu cầu đến API và webhook Telegram có thể chứa token trong các trường `Authorization` và `X-Telegram-Bot-Api-Secret-Token`. Trong bài thực hành, bạn sẽ tắt tính năng lấy mẫu trước khi gửi yêu cầu có thông tin xác thực.

1. Trong khung **Manage rules**, bấm mũi tên sang trái cạnh `omniinbox-prod-web-acl` để trở về phần thông tin Web ACL.

2. Cuộn xuống cuối khung bên phải, chọn **Configure logging and sampled requests**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-open.png" alt="Nút Configure logging and sampled requests trong khung thông tin của omniinbox-prod-web-acl" >}}

3. Trên trang **Configure logging**, xem trạng thái **Sampled requests** trong khung **Logging**. Trong ảnh, AWS WAF vẫn lấy mẫu yêu cầu dù **Logging destination** hiển thị **Disabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-overview.png" alt="Trạng thái của Logging destination và Sampled requests trước khi thay đổi cấu hình" >}}

4. Cuộn qua **Data protection settings** đến khung **Sampled requests**. Kiểm tra trạng thái lấy mẫu cho hành động mặc định của Web ACL. Nếu trạng thái đã là **Disabled**, chuyển đến bước 9 để kiểm tra cả hai quy tắc.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-enabled.png" alt="Tính năng lấy mẫu cho hành động mặc định của Web ACL đang bật" >}}

5. Chọn **Edit** ở góc trên bên phải khung **Sampled requests**. Giữ nguyên **CloudWatch metrics** để đối chiếu kết quả ở phần 6.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-edit.png" alt="Nút Edit trong khung Sampled requests phía trên Cross-Region analytics" >}}

6. Trong khung bên phải, tại **Status**, chọn **Disable sampled requests**. Tùy chọn này tắt lấy mẫu cho cả hai quy tắc và hành động mặc định của Web ACL.

7. Chọn **Save** ở góc dưới bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-disable.png" alt="Tùy chọn Disable sampled requests và nút Save trong khung bên phải" >}}

8. Sau khi AWS WAF thông báo cập nhật thành công, kiểm tra trạng thái **Disabled** ở cột bên trái của khung **Sampled requests**.

9. Trong **Rules with no sample requests**, kiểm tra có đủ `omniinbox-rate-limit-ip` và `AWS-AWSManagedRulesCommonRuleSet`. Nếu còn thiếu một dòng, thực hiện các bước 5 đến 8 để tắt lấy mẫu cho tất cả quy tắc.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-disabled.png" alt="Tính năng lấy mẫu đã tắt cho hành động mặc định và hai quy tắc của Web ACL" >}}

#### Đối chiếu Web ACL trên CloudFront

1. Nhập `CloudFront` vào ô tìm kiếm trên thanh điều hướng của AWS Console. Trong nhóm **Services**, chọn **CloudFront**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-return.png" alt="Dịch vụ CloudFront trong kết quả tìm kiếm của AWS Console" >}}

2. Trong thanh điều hướng bên trái, chọn **Distributions**.

3. Tìm distribution có **ID** trùng với ID đã lưu ở phần 1. Trên cùng dòng, kiểm tra **Status** hiển thị **Enabled**.

4. Bấm vào tên distribution trong cột **Name**. Trong ảnh, tên này là **OmniInbox-Manual**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-check-distribution.png" alt="Distribution OmniInbox-Manual ở trạng thái Enabled trong danh sách Distributions" >}}

5. Bên dưới khung **Details**, chọn tab **Security**.

6. Trong khung **Security - Web Application Firewall (WAF)**, kiểm tra trạng thái **Enabled**. Bên dưới trạng thái, đối chiếu tên Web ACL với tên đã nhập trong **Name and describe**. Trong ảnh, liên kết hiển thị **omniinbox-prod-web-acl (WAFv2)**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-06-association.png" alt="Tab Security của OmniInbox-Manual hiển thị Enabled và Web ACL omniinbox-prod-web-acl (WAFv2)" >}}

### 6. Kiểm tra một yêu cầu hợp lệ và một yêu cầu bị chặn (E03)

Bạn sẽ gửi hai yêu cầu đến cùng một tệp `index.html` trên CloudFront. Yêu cầu đầu tiên có trường `User-Agent`. Yêu cầu thứ hai bỏ trường này để kiểm tra quy tắc `NoUserAgent_HEADER` trong nhóm **Core rule set**.

#### Mở trang chủ OmniInbox qua CloudFront

1. Trong khung **Details** của distribution, sao chép **Distribution domain name**. Dán tên miền vào thanh địa chỉ của trình duyệt rồi nhấn **Enter**.

2. Kiểm tra trình duyệt mở được trang chủ OmniInbox. Trong ảnh, nút **Đăng nhập Portal** nằm ở góc trên bên phải. Bạn chưa cần đăng nhập để thực hiện phép thử này.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-portal-check.png" alt="Trang chủ OmniInbox hiển thị nút Đăng nhập Portal trên tên miền CloudFront" >}}

#### Gửi hai yêu cầu đến cùng một tệp trên CloudFront

1. Trên Windows, nhấn **Windows + S**. Nhập `PowerShell` vào ô tìm kiếm.

2. Trong nhóm **Best match**, chọn **Windows PowerShell**. Đợi cửa sổ dòng lệnh hiển thị dấu nhắc.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-powershell-open.png" alt="Windows PowerShell trong nhóm Best match của Windows Search" >}}

3. Bấm biểu tượng sao chép ở khối lệnh bên dưới. Trong PowerShell, nhấn **Ctrl + V** để dán toàn bộ khối lệnh rồi nhấn **Enter**.

   ```powershell
   & {
       $domain = (Read-Host "CloudFront domain (dxxxx.cloudfront.net)").Trim()
       if ($domain -notmatch '^[a-z0-9-]+\.cloudfront\.net$') {
           throw "Enter only the distribution domain, without https:// or a path."
       }
       $url = "https://$domain/index.html"
       Get-Date -Format o
       Write-Output "Normal"
       curl.exe -sS -D - -o NUL "$url" |
           Where-Object { $_ -match '^(HTTP/|x-amz-cf-id:)' }
       Write-Output "No User-Agent"
       curl.exe -sS -D - -o NUL -H "User-Agent:" "$url" |
           Where-Object { $_ -match '^(HTTP/|x-amz-cf-id:)' }
   }
   ```

4. Đợi PowerShell hiển thị dòng **CloudFront domain (dxxxx.cloudfront.net)**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-powershell-domain.png" alt="PowerShell chờ nhập tên miền CloudFront sau khi chạy khối lệnh" >}}

5. Sao chép tên miền đã lưu ở phần 1. Chỉ lấy phần kết thúc bằng `.cloudfront.net`, bỏ `https://` và đường dẫn nếu có. Dán tên miền sau dấu nhắc rồi nhấn **Enter**.

#### Kiểm tra kết quả trong PowerShell

1. Tìm dòng **Normal**. Ngay bên dưới, kiểm tra mã **200 OK**. Kết quả này cho biết CloudFront đã trả về tệp `index.html`.

2. Tìm dòng **No User-Agent**. Kiểm tra mã **403 Forbidden** ngay bên dưới. Đây là kết quả mong đợi khi AWS WAF chặn yêu cầu thiếu trường `User-Agent`.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-07-e03-http.png" alt="PowerShell hiển thị 200 OK cho Normal và 403 Forbidden cho No User-Agent" >}}

3. Ghi lại ngày, giờ và múi giờ ở dòng ngay trên **Normal**. Giữ kết quả PowerShell để đối chiếu với biểu đồ CloudWatch.

Nếu kết quả khác với ảnh, kiểm tra các thiết lập sau trước khi chạy lại lệnh.

- **Cả hai yêu cầu đều trả về 403.** Kiểm tra tệp `index.html` có ở thư mục gốc của bucket S3 hay chưa. Đối chiếu quyền đọc của CloudFront trong bucket policy và cấu hình Origin Access Control (OAC) ở đầu mục **5.3.6**.

- **Cả hai yêu cầu đều trả về 200.** Đối chiếu tên miền vừa nhập với **Distribution domain name**. Kiểm tra lại liên kết ở tab **Security** và hành động **Block** của `NoUserAgent_HEADER` trong **Core rule set**. Nếu vừa lưu cấu hình, đợi vài phút rồi thử lại.

#### Mở danh sách chỉ số AWS WAF trong CloudWatch

1. Quay lại AWS Console. Nhập `CloudWatch` vào ô tìm kiếm trên cùng, rồi chọn **CloudWatch** trong nhóm **Services**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-open-service.png" alt="Kết quả CloudWatch trong nhóm Services" >}}

2. Mở danh sách Region ở góc trên bên phải và chọn **United States (N. Virginia)** (`us-east-1`). Đây là vùng dùng để xem chỉ số AWS WAF của CloudFront trong bài thực hành. Bucket S3 và REST API vẫn ở **Asia Pacific (Sydney)**.

3. Trong thanh bên trái, mở **Metrics**. Chọn **Classic metrics** ngay bên dưới **Query Studio**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-classic-metrics.png" alt="CloudWatch ở vùng United States (N. Virginia) với mục Classic metrics trong nhóm Metrics" >}}

4. Trong tab **Browse**, chọn **WAFV2** rồi chọn **Rule, WebACL**. Kiểm tra vùng bên dưới là **N. Virginia**.

5. Nhập `BlockedRequests` vào ô tìm kiếm phía trên bảng. Trong danh sách gợi ý, chọn **Metric name = BlockedRequests**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-search.png" alt="Gợi ý Metric name = BlockedRequests trong nhóm Rule, WebACL của WAFV2" >}}

6. Tìm tên Web ACL của bạn trong cột **WebACL**. Trong các dòng có **Metric name** là **BlockedRequests**, tích ô ở đầu hai dòng **ALL** và **AWS-AWSManagedRulesCommonRuleSet** trong cột **Rule**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-metric-row.png" alt="Đã chọn hai dòng BlockedRequests của OmniInbox và tab Graphed metrics hiển thị số 2" >}}

   **ALL** cho biết tổng số yêu cầu bị Web ACL chặn. Dòng **AWS-AWSManagedRulesCommonRuleSet** cho biết số yêu cầu do riêng nhóm **Core rule set** chặn. Một yêu cầu có thể được tính ở cả hai dòng, vì vậy bạn không cần cộng hai giá trị.

Nếu chưa thấy đủ hai dòng, kiểm tra vùng **N. Virginia** và kết quả **403 Forbidden** trong PowerShell. Đợi vài phút rồi bấm nút làm mới ở góc trên bên phải biểu đồ.

#### Đối chiếu thời gian chặn trên Amazon CloudWatch

1. Chọn tab **Graphed metrics (2)** bên phải **Multi source query**. Trong cột **Statistic**, chọn <code data-copy>Sum</code> cho cả hai dòng.

2. Trong cột **Period**, chọn **1 minute** cho cả hai dòng để xem số lượt chặn theo từng phút.

3. Phía trên biểu đồ, chọn khoảng thời gian bao gồm lần chạy lệnh của bạn. Kiểm tra múi giờ bên cạnh **Custom**. Nếu biểu đồ dùng **UTC timezone**, đổi thời gian trong PowerShell sang UTC trước khi đối chiếu.

   Ví dụ, dòng thời gian trong ảnh PowerShell có đuôi `+07:00`. Trừ 7 giờ từ `13:55:54`, bạn được `06:55:54 UTC` cùng ngày.

4. Trên biểu đồ **BlockedRequests**, đưa con trỏ đến điểm dữ liệu gần thời gian bạn vừa ghi. Đọc số lượt chặn của nhóm **Core rule set** trong phút đó. Trong ảnh minh họa, nhóm này ghi nhận **1** lượt chặn gần **06:55 UTC**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-period.png" alt="Biểu đồ BlockedRequests có một điểm ở mức 1 gần 06:55 UTC, cả hai dòng dùng Sum và 1 minute" >}}

5. Lưu ảnh kết quả PowerShell và biểu đồ CloudWatch để dùng ở mục **5.4.2**. Đối chiếu kết quả của bạn với ba dấu hiệu sau để xác nhận phép thử **E03** thành công.

   - Yêu cầu thông thường trả về **200 OK**.

   - Yêu cầu thiếu `User-Agent` trả về **403 Forbidden**.

   - Chỉ số `BlockedRequests` của nhóm **Core rule set** ghi nhận lượt chặn trong cùng khoảng thời gian.

   Biểu đồ cho biết nhóm quy tắc đã chặn yêu cầu. Để dễ đối chiếu khi có nhiều người cùng dùng ứng dụng, hãy thực hiện phép thử vào lúc ít lưu lượng.

#### Chuẩn bị cho phần kiểm tra bảo mật ở mục 5.4.2

Lưu ID và tên miền của distribution cùng với ARN của Web ACL. Ghi lại thứ tự, số WCU của từng quy tắc và ngưỡng giới hạn theo IP. Trước khi chia sẻ ảnh, che mã tài khoản AWS, địa chỉ IP và thông tin phiên đăng nhập.

Web ACL chỉ kiểm tra các yêu cầu đi qua CloudFront. Để chuẩn bị cho phép thử **E04**, kiểm tra REST origin đã có trường `X-Omni-Origin-Verify` và các hàm Lambda nhận yêu cầu REST có quyền đọc `/omniinbox/prod/origin_verify_secret` như ở mục **5.3.1**. Không đưa giá trị của tham số vào ảnh chụp, mã giao diện hoặc lịch sử lệnh.

Ở mục **5.4.2**, bạn sẽ kiểm tra quyền truy cập S3 qua OAC (E01), đường dẫn đến REST API (E02), khả năng từ chối yêu cầu gọi trực tiếp đến API Gateway khi thiếu trường xác minh (E04) và cấu hình bộ nhớ đệm của API (E05).

Tham khảo [cách tạo Web ACL](https://docs.aws.amazon.com/waf/latest/developerguide/web-acl-creating.html), [Core rule set](https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-baseline.html) và [quy tắc giới hạn tần suất](https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-rate-based-high-level-settings.html).

<!-- VI-WAF-END -->

## Kiểm tra sau triển khai

Kiểm chứng giao diện tải qua HTTPS và file S3 bị từ chối khi truy cập công khai trực tiếp. Kiểm tra `/prod/*` đi đúng REST origin, API động không được cache và lỗi API giữ đúng mã. Phối hợp Vi và Hoài Nam kiểm tra WAF và xác nhận gọi trực tiếp API origin với thông tin xác thực hợp lệ vẫn bị origin guard từ chối. Ghi kết quả E01–E05 sau khi chạy.

### Phát hành bản cập nhật HN-19 (PR #11 · `976d013`) & CloudFront Invalidation

Ngày 17–18/12/2026, Duy thực hiện nâng cấp giao diện từ PR #7 (`6a1d087`) lên **PR #11 (`976d013`)** qua AWS CloudShell (`ap-southeast-2`) theo đúng quy trình kiểm soát rủi ro:
1. Xác minh bucket `omniinbox-frontend-sydney-k7m2` đang bật đủ 4 cờ Block Public Access, distribution `E39MR637G1IOL4` (`dm57eupshw0mv.cloudfront.net`) ở trạng thái `Deployed`.
2. Backup đủ 21 object hiện có cùng metadata trước khi chuyển; ghi nhận tệp dùng chung `assets/vendor-motion-CjMwq0pQ.js` đang thiếu `CacheControl` tại S3 origin.
3. Giữ nguyên asset cũ (không `--delete`), upload 11 asset mới trước và cập nhật `Cache-Control: public,max-age=31536000,immutable` cho `assets/vendor-motion-CjMwq0pQ.js`, đối chiếu đủ 12/12 asset trên S3 rồi mới upload `index.html` cuối cùng (`text/html; charset=utf-8`, `no-cache,max-age=0,must-revalidate`).
4. Tạo CloudFront invalidation đúng 3 đường dẫn `/`, `/index.html`, `/assets/vendor-motion-CjMwq0pQ.js` (ID `I37C1PJ008BLGDXHBQKIZCW50H`, trạng thái `Completed`).
5. Đối chiếu `verify.py candidate --live` đạt **28/28 request** (14 URL × `identity` & `gzip`, 0 `CACHE_MISMATCH`) tại hai POP `SYD3-P3` và `SGN50-P4`; kiểm tra DevTools Network trên trình duyệt mới xác nhận các bundle PR #11 (`index-BDdyFcwU.js`, `InboxView-CVMG2Jyh.js`, `vendor-motion-CjMwq0pQ.js`, `index-Bc_aoMG0.css`) tải `200 OK`, không có lỗi 403/404 chunk.

![Xác minh S3 private và CloudFront distribution trước khi chuyển bản HN-19 (đã che Account ID và ARN)](/images/5-Workshop/5-3-6/65-hn19-predeploy-s3-cloudfront-check.png)

![Backup 21 object S3 hiện tại và đối chiếu metadata trước khi phát hành PR #11](/images/5-Workshop/5-3-6/66-hn19-s3-backup-and-metadata-before.png)

![Upload index.html sau cùng và hoàn tất CloudFront invalidation cho 3 đường dẫn](/images/5-Workshop/5-3-6/67-hn19-index-upload-and-cf-invalidation.png)

![Kiểm tra verify.py candidate --live đạt 28/28 request tại POP SYD3-P3](/images/5-Workshop/5-3-6/68-hn19-verify-candidate-live-syd3.png)

![DevTools Network xác nhận các asset FE PR #11 tải thành công qua CloudFront HTTPS](/images/5-Workshop/5-3-6/69-hn19-browser-network-pr11-assets.png)

## Minh chứng và kết luận

Ảnh cấu hình xác nhận bucket ở Sydney, Block all public access đang bật, custom header `x-omni-origin-verify` đã cấu hình trên REST API origin, bản build đã tải lên S3 và trang đăng nhập mở được qua CloudFront HTTPS. Toàn bộ bộ kiểm thử biên **E01–E05** (S3/OAC, routing `/prod/*`, WAF Block, chặn gọi trực tiếp API origin có JWT hợp lệ nhưng thiếu header xác minh, và API không cache) đã đạt và được lưu đầy đủ bằng chứng tại mục 5.4.2.

![Bucket S3 của frontend tại Sydney](/images/5-Workshop/5-3-6/01-s3-bucket-sydney.png)

![Bucket S3 đã bật Block all public access](/images/5-Workshop/5-3-6/02-s3-block-public-access.png)

![Trang chủ tải qua CloudFront HTTPS](/images/5-Workshop/5-3-6/56-frontend-cloudfront-index-html-https.png)

![Form đăng nhập hiển thị khi mở trực tiếp /#login qua CloudFront HTTPS](/images/5-Workshop/5-3-6/57-frontend-cloudfront-login-form-https.png)

## Lỗi thực tế và cách xử lý

AWS ban đầu yêu cầu xác minh tài khoản khi tạo CloudFront distribution. Sau khi liên hệ AWS Support, nhóm đã tạo được distribution. Sau khi tải frontend, truy cập trực tiếp /#login từng trả AccessDenied. Sau khi xử lý cấu hình trang mặc định, mở lại /#login đã hiển thị form đăng nhập.
