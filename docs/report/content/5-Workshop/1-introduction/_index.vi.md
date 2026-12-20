---
title: "Giới thiệu"
date: 2026-12-08
weight: 1
chapter: false
pre: " <b> 5.1. </b> "
draft: false
params:
  owner: "Vi"
  contributors: ["Hoài Nam","Duy","Nhật Anh"]
  report_section: "5.1"
  screenshot_revision: "828f847d14b0"
---

## 1. Phạm vi và mục tiêu

Hệ thống được thiết kế cho cửa hàng trực tuyến quy mô nhỏ (**2 nhân viên, khoảng 6.000 tin nhắn/tháng**) với phạm vi rõ ràng:

- **Kênh thật:** Telegram — nhận webhook trực tiếp từ Telegram Bot API và gửi phản hồi hai chiều.
- **Kênh mô phỏng:** Shopee, Zalo và WebChat — gửi qua trang Simulator để minh họa xử lý đa kênh, lưu lịch sử vào hệ thống và gắn nhãn mô phỏng.
- **Mục tiêu cốt lõi:** tiếp nhận tin nhắn bất đồng bộ không mất tin, chống trùng lặp, cập nhật theo thời gian thực qua WebSocket và phân công hội thoại để tránh hai nhân viên trả lời trùng. Chi phí hạ tầng ước tính là **8,45 USD/tháng**, với ngân sách đề xuất **10 USD/tháng**.

## 2. Kiến trúc hệ thống và luồng hoạt động

Các tài nguyên theo vùng đặt tại Sydney (ap-southeast-2), kết hợp Amazon CloudFront và AWS WAF Global (quản lý tại us-east-1) ở tầng biên. Các đường kết nối đánh số 1–13 trên sơ đồ hoạt động như sau:

{{< workshop-screenshot src="images/5-Workshop/5-1/omniinbox-architecture.png" alt="Kiến trúc hệ thống OmniInbox" >}}

1. **Tiếp nhận webhook qua tầng biên:** Telegram Bot (kênh thật) và Simulator (Shopee, Zalo, WebChat) gửi tin nhắn qua AWS WAF Global và Amazon CloudFront (nhánh REST/webhooks không cache) tới Amazon API Gateway (REST) rồi vào Lambda tiếp nhận webhook.
2. **Đẩy tin vào hàng đợi.** Ingest kiểm tra header xác minh origin cho cả hai đường dẫn. Telegram cần thêm webhook secret. Route Simulator yêu cầu Cognito và chỉ nhận tin khi `ALLOW_SIMULATOR=true`. Ingest xác nhận tiếp nhận sau khi gửi tin vào SQS.
3. **Lấy tin chuẩn hóa:** Lambda chuẩn hóa tin nhắn đọc theo batch từ hàng đợi SQS để chuẩn hóa định dạng và kiểm tra điều kiện chống trùng.
4. **Lưu tin nhắn và cập nhật hội thoại:** Lambda chuẩn hóa lấy khóa chống trùng trước khi xử lý tin nhắn. Sau đó, Lambda lưu tin nhắn và cập nhật hội thoại trong cùng một giao dịch DynamoDB. Khi ghi thành công, Lambda đánh dấu tin nhắn đã được xử lý.
5. **Đẩy sự kiện thời gian thực:** Sau khi lưu thành công, hệ thống gửi sự kiện tin mới tới Amazon API Gateway WebSocket dựa trên danh sách kết nối lưu trong DynamoDB.
6. **Cập nhật trực tiếp tới trình duyệt:** Staff Portal duy trì kết nối WebSocket (dùng ticket một lần) trực tiếp tới API Gateway WebSocket để nhận hội thoại và tin mới theo thời gian thực, không đi qua Web ACL của CloudFront.
7. **Truy cập web và REST API của nhân viên:** Nhân viên mở giao diện web và gọi các API nghiệp vụ (xem danh sách hội thoại, nhận phân công, xin WebSocket ticket, gửi trả lời) đi qua AWS WAF và Amazon CloudFront.
8. **Xử lý yêu cầu của nhân viên:** API Gateway chuyển yêu cầu REST đã xác thực tới Lambda phụ trách hội thoại hoặc Lambda gửi phản hồi. Mỗi Lambda đọc các giá trị cần thiết từ AWS Systems Manager Parameter Store theo quyền IAM được cấp.
9. **Gửi phản hồi ra kênh thật:** Với hội thoại Telegram, Lambda phản hồi gọi Telegram Bot API để gửi tin tới khách hàng; với các kênh mô phỏng, hệ thống chỉ ghi nhận trạng thái đã xử lý mà không gọi ra ngoài.
10. **Phân phối giao diện tĩnh:** CloudFront tải các tệp giao diện web từ bucket Amazon S3 riêng tư thông qua Origin Access Control (OAC).
11. **Đăng nhập và xác thực JWT:** Nhân viên đăng nhập trực tiếp với Amazon Cognito để nhận JWT; API Gateway REST dùng Cognito Authorizer xác thực token này trước khi cho phép gọi các API nội bộ.
12. **Ghi log và theo dõi.** CloudWatch thu thập log và các chỉ số về lỗi chuẩn hóa và tin trong DLQ. Mục tiêu lưu log là 7 ngày. Trong [lần rà soát ngày 19/12](../4-testing-demo/2-auth-access-security/), 8/9 nhóm log đạt mốc này. Riêng execution log của WebSocket chưa có thời hạn xóa tự động. CloudTrail ghi nhận sự kiện quản trị.
13. **Gửi cảnh báo.** Khi một trong hai alarm chuyển sang trạng thái `ALARM`, CloudWatch gửi thông báo đến SNS. Người nhận phải xác nhận đăng ký email để nhận được thông báo.

{{% notice info %}}
Mỗi hàm Lambda sử dụng một IAM Role riêng với các quyền tối thiểu cần thiết để thực hiện nhiệm vụ.
{{% /notice %}}
