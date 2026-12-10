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

## Các bước khi REST origin sẵn sàng

1. Nhận `REST_ORIGIN_URL` của API Gateway Regional từ Hoài Nam. Tạo CloudFront distribution và đặt default behavior trỏ tới S3. Dùng OAC ký yêu cầu và bucket policy giới hạn quyền đọc theo distribution. Đặt default root object là `index.html`.
2. Thêm REST API làm origin thứ hai. Với behavior `/prod/*`, giữ Origin path trống vì URL đã chứa stage `/prod`. Dùng HTTPS tới origin, cache policy `CachingDisabled` và origin request policy `AllViewerExceptHostHeader`. Chọn nhóm phương thức đầy đủ để hỗ trợ cả `POST`, `PATCH` và `OPTIONS`.
3. Phối hợp Vi gắn WAF Global Web ACL cho CloudFront. Duy cấu hình header xác minh origin theo thỏa thuận của nhóm. Kiểm tra Lambda tương ứng xác minh header trước khi xử lý nghiệp vụ. Cognito và kết nối WebSocket đi trực tiếp theo thiết kế.
4. Bàn giao `PUBLIC_API_BASE_URL=https://<cloudfront-domain>/prod` cho Nhật Anh, cập nhật `ALLOWED_ORIGIN` theo domain web và tải bản build thật lên S3. Frontend dùng hash navigation. Giữ mã lỗi và nội dung lỗi API, tránh quy tắc chung đổi `403/404` thành `index.html` với HTTP `200`.

## Kiểm tra sau triển khai

Kiểm chứng giao diện tải qua HTTPS và file S3 bị từ chối khi truy cập công khai trực tiếp. Kiểm tra `/prod/*` đi đúng REST origin, API động không được cache và lỗi API giữ đúng mã. Phối hợp Vi và Hoài Nam kiểm tra WAF và xác nhận gọi trực tiếp API origin với thông tin xác thực hợp lệ vẫn bị origin guard từ chối. Ghi kết quả E01–E05 sau khi chạy.

## Minh chứng và kết luận

Hai ảnh ngày 09/12/2026 xác nhận bucket nằm ở Sydney và đã bật Block all public access. CloudFront, OAC, WAF và kiểm thử E01–E05 sẽ được bổ sung khi REST origin và các đầu vào tích hợp sẵn sàng.

![Bucket S3 của frontend tại Sydney](/images/5-Workshop/5-3-6/01-s3-bucket-sydney.png)

![Bucket S3 đã bật Block all public access](/images/5-Workshop/5-3-6/02-s3-block-public-access.png)

## Lỗi thực tế và cách xử lý

Chưa ghi nhận lỗi phát sinh ở bước dựng ban đầu.
