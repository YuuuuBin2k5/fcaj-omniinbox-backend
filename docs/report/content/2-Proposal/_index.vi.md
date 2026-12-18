---
title: "Bản đề xuất"
date: 2026-12-08
weight: 2
chapter: false
pre: " <b> 2. </b> "
params:
  screenshot_revision: "955c7cbaa70a"
---

# OmniInbox — Chăm sóc khách hàng đa kênh

## 1. Tóm tắt điều hành

OmniInbox giúp cửa hàng trực tuyến tập trung tin nhắn khách hàng vào một giao diện chung, nơi nhân viên đọc, trả lời hội thoại. Phiên bản đầu dành cho cửa hàng vừa và nhỏ với khoảng 2 nhân viên, dùng Telegram làm kênh thật và mô phỏng thêm ba kênh Shopee, Zalo, WebChat. Giải pháp dùng kiến trúc AWS Serverless với các tài nguyên theo vùng đặt tại Sydney (ap-southeast-2), kết hợp Amazon CloudFront và AWS WAF Global để phân phối, bảo vệ lưu lượng web và API, giảm công việc quản lý máy chủ.

## 2. Tuyên bố vấn đề

### Vấn đề hiện tại
Các cửa hàng tiếp cận khách hàng từ nhiều nền tảng để tăng tỉ lệ tiếp cận khách hàng, cho nên tin nhắn nằm rải rác trên nhiều nền tảng khiến cửa hàng ít nhân sự dễ bỏ sót khách, trả lời chậm và khó biết ai đang phụ trách hội thoại nào.

### Giải pháp
Xây dựng một cổng chat chung: tin mới hiển thị trực tiếp không cần tải lại trang, lịch sử được lưu lại, và nhân viên trả lời ngay trên cùng giao diện. Mỗi hội thoại có trạng thái (mở, đang xử lý, đã giải quyết) và người phụ trách.

### Lợi ích và hiệu quả đầu tư (ROI)
- Giảm thời gian chuyển qua lại giữa các ứng dụng.
- Hỗ trợ bàn giao hội thoại giữa nhân viên và hạn chế hai người cùng xử lý một khách.
- Với 2 nhân viên hỗ trợ và 6.000 tin nhắn mỗi tháng, chi phí hạ tầng ước tính là **8,50 USD/tháng**, chưa bao gồm tính năng AI tùy chọn và thuế. Nhóm đề xuất đặt ngân sách **10 USD/tháng** trong AWS Budgets và nhận cảnh báo khi chi phí đạt **80% và 100%** ngân sách.

## 3. Kiến trúc giải pháp

Các tài nguyên theo vùng đặt tại Sydney (ap-southeast-2). Amazon CloudFront và AWS WAF Global nằm ngoài phạm vi Region này. Yêu cầu tải web, REST API và webhook đi qua CloudFront được bảo vệ bởi Web ACL của WAF; CloudFront định tuyến tới S3 hoặc API Gateway. Tin nhắn tiếp tục đi qua hàng đợi và bộ xử lý trước khi được lưu và hiển thị cho nhân viên.

### Kiến trúc OmniInbox

{{< workshop-screenshot src="images/2-Proposal/omniinbox-architecture.png" alt="Kiến trúc OmniInbox" >}}

### Các dịch vụ AWS sử dụng
- **Amazon API Gateway (REST và WebSocket) và AWS Lambda:** tiếp nhận, xử lý và gửi tin nhắn; đẩy tin mới xuống trình duyệt theo thời gian thực.
- **Amazon SQS và Amazon DynamoDB:** xếp hàng xử lý, lưu hội thoại và tin nhắn.
- **Amazon CloudFront và AWS WAF:** một distribution gắn Global Web ACL để lọc yêu cầu, giới hạn tần suất và định tuyến lưu lượng web, REST API, webhook.
- **Amazon S3:** lưu giao diện web trong bucket riêng tư, cho CloudFront truy cập qua Origin Access Control (OAC).
- **Amazon Cognito, AWS IAM và AWS Systems Manager Parameter Store:** xác thực nhân viên, phân quyền tối thiểu và lưu thông tin bí mật.
- **Amazon CloudWatch, Amazon SNS và AWS CloudTrail:** giám sát, cảnh báo và ghi nhận thay đổi hệ thống.
- **Amazon Bedrock (tùy chọn):** gợi ý câu trả lời cho nhân viên.

### Thiết kế thành phần
- **Kênh giao tiếp:** Telegram (kênh thật) và ba kênh mô phỏng (Shopee, Zalo, WebChat), luôn gắn nhãn "Mô phỏng".
- **Điểm vào web và API:** WAF kiểm tra yêu cầu tại CloudFront; nội dung tĩnh được phân phối từ S3, REST API và webhook được chuyển tới API Gateway và không cache. Web ACL gắn với CloudFront, không có endpoint riêng.
- **Bộ xử lý:** chuẩn hóa tin nhắn, kiểm tra tin trùng, lưu dữ liệu và chuyển phản hồi về kênh gốc.
- **Giao diện nhân viên:** xem, phân công và trả lời hội thoại; đăng nhập trực tiếp với Cognito và nhận cập nhật qua kết nối WebSocket dùng ticket. Hai đường kết nối này không đi qua Web ACL của CloudFront.

## 4. Triển khai kỹ thuật

### Các giai đoạn triển khai
1. **Xác định chức năng và thiết kế kiến trúc:** chốt phạm vi, kênh, luồng nhận tin và trả lời, vẽ sơ đồ kiến trúc.
2. **Ước tính chi phí và điều chỉnh quy mô:** lập dự toán cơ sở theo pay-as-you-go cho kiến trúc đã chốt; dành việc so sánh CloudFront flat-rate plan có WAF và các biện pháp giảm chi phí cho giai đoạn tối ưu sau khi có số liệu vận hành.
3. **Xây dựng giao diện và kết nối dịch vụ AWS:** dựng giao diện nhân viên, cấu hình CloudFront + WAF, API, hàng đợi, cơ sở dữ liệu, xác thực và kênh Telegram.
4. **Kiểm thử, hoàn thiện và trình diễn:** kiểm thử luồng nhận/trả lời, tin trùng, tin lỗi, bảo mật và cảnh báo; kiểm tra REST API/webhook không cache và truy cập trực tiếp API origin bị chặn để tránh bỏ qua WAF; hoàn thiện tài liệu và demo.

### Yêu cầu kỹ thuật
- Tài khoản AWS và một Telegram Bot.
- Kiến thức cơ bản về ứng dụng web và các dịch vụ AWS Serverless.
- Giao diện dùng React/Vite; xử lý nghiệp vụ dùng Node.js 22.x trên AWS Lambda (kiến trúc arm64).

## 5. Lộ trình và mốc triển khai

- **Tuần 1–8:** học và thực hành các dịch vụ AWS.
- **Tuần 9:** chốt ý tưởng, kiến trúc và dự toán.
- **Tuần 10–11:** xây dựng và tích hợp sản phẩm.
- **Tuần 12:** kiểm thử, hoàn thiện tài liệu và demo.

## 6. Ước tính ngân sách

### Giả định tính chi phí

- **Quy mô:** 2 nhân viên, 8 giờ/ngày, 22 ngày/tháng; 6.000 tin nhắn/tháng gồm 3.000 tin đến và 3.000 tin trả lời.
- **Web và API:** 10.000 request web tĩnh và 12.000 REST API/webhook đi qua cùng CloudFront và WAF, tổng khoảng 22.000 request/tháng; API/webhook không cache.
- **Truyền dữ liệu:** dự toán 1.12 GB/tháng từ CloudFront tới người dùng, gồm 1 GB web tĩnh và 0.12 GB phản hồi API; 0.12 GB/tháng từ CloudFront tới API origin. Dành riêng 0.18 GB/tháng cho WebSocket, Telegram và lưu lượng trực tiếp khác; không cộng lại phần phản hồi REST qua CloudFront vào khoản này.
- **WebSocket:** 21.120 phút kết nối, 20.000 message và tối thiểu 176 phiên/tháng. Điều chỉnh tải Lambda lên khoảng 19.276 lượt gọi và 905.27 GB-giây; 12.000 REST request đã bao gồm phần cấp ticket tăng thêm.
- **Cơ sở so sánh:** chưa dùng CloudFront Free/flat-rate plan, Savings Bundle hoặc AWS credits; các khoản tính theo mức dùng được dự toán theo đơn giá niêm yết trước hạn mức miễn phí. Cognito Lite và các dịch vụ có mức sử dụng cơ bản miễn phí vẫn áp dụng mức giá tương ứng. Không bổ sung dịch vụ ngoài kiến trúc đã chốt.

### Chi phí hạ tầng theo tháng

| Hạng mục | USD/tháng |
| --- | ---: |
| API Gateway (REST + WebSocket) | 0.08 |
| AWS Lambda | 0.02 |
| Amazon SQS | 0.26 |
| Amazon DynamoDB | 0.06 |
| Amazon S3 | 0.03 |
| Amazon CloudFront (web + REST API/webhook) | 0.17 |
| Amazon Cognito | 0.00 |
| AWS WAF (1 Global Web ACL, 2 rule, 22.000 request) | 7.01 |
| CloudWatch, SNS, CloudTrail, Parameter Store | 0.85 |
| Truyền dữ liệu trực tiếp ngoài CloudFront | 0.02 |
| **Tổng cơ sở, chưa gồm Bedrock và thuế** | **8.50** |
| Amazon Bedrock (tùy chọn, tính riêng) | 0.06 |

## 7. Đánh giá rủi ro

### Ma trận rủi ro

| Rủi ro | Khả năng | Ảnh hưởng |
| --- | --- | --- |
| Mất kết nối hoặc xử lý tin lỗi | Trung bình | Cao |
| Truy cập trái phép | Trung bình | Cao |
| Chi phí vượt dự kiến | Trung bình | Trung bình |

### Biện pháp giảm thiểu
Dùng hàng đợi và cơ chế thử lại; yêu cầu đăng nhập và giới hạn quyền; lọc yêu cầu bằng WAF tại CloudFront và chặn truy cập trực tiếp REST API origin. Thiết lập cảnh báo lỗi và AWS Budgets ở mức 10 USD/tháng, theo dõi chi phí khi đạt 80% và 100% ngân sách.

### Phương án dự phòng
Lưu tin lỗi để xử lý lại sau khi khắc phục. Cho phép tải lại hội thoại khi mất cập nhật trực tiếp. Dùng câu trả lời mẫu nếu AI chưa sẵn sàng.

## 8. Kết quả kỳ vọng

### Cải thiện kỹ thuật
Có bản demo nhận và trả lời tin Telegram trên một giao diện chung, minh họa xử lý đa kênh bằng các kênh mô phỏng, kèm theo dõi trạng thái hội thoại.

### Giá trị dài hạn
Tạo nền tảng để mở rộng thêm kênh thật và hỗ trợ AI, đồng thời là một bài thực hành AWS gắn với nhu cầu của cửa hàng nhỏ.
