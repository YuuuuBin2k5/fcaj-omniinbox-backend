---
title: "Chuẩn bị"
date: 2026-12-08
weight: 2
chapter: false
pre: " <b> 5.2. </b> "
draft: false
params:
  owner: "Vi"
  contributors: ["Nhật Anh","Duy"]
  report_section: "5.2"
---

## 1. Tài khoản và dịch vụ cần có trước

- **Tài khoản AWS:** có quyền tạo và cấu hình các dịch vụ trong kiến trúc (Cognito, SSM Parameter Store, IAM, DynamoDB, SQS, Lambda, API Gateway, S3, CloudFront, WAF, CloudWatch, SNS, CloudTrail). Nếu nhóm dùng chung tài khoản thực hành, mỗi thành viên ghi rõ nhật ký tài nguyên mình tạo để dễ đối chiếu và dọn dẹp.
- **Telegram Bot:** tạo sẵn một bot demo qua BotFather và giữ riêng Bot Token (người phụ trách tích hợp Telegram sẽ tự nhập trực tiếp vào SSM Parameter Store ở bước triển khai).
- **Mã nguồn dự án:** clone sẵn hai repository backend và frontend của nhóm trên máy cá nhân.

## 2. Công cụ cài đặt trên máy

| Công cụ | Phiên bản / Yêu cầu | Mục đích sử dụng |
| --- | --- | --- |
| **Node.js & npm** | Node.js 22.x | Khớp runtime Lambda (Node.js 22.x / arm64), chạy unit test, đóng gói ZIP và build frontend |
| **AWS CLI** | v2 | Chạy các lệnh kiểm thử AWS từ máy cá nhân |
| **Git** | Bản mới ổn định | Quản lý mã nguồn, tài liệu và đồng bộ báo cáo nhóm |
| **OpenSSL** | Trên Windows, mở Git Bash và chạy `openssl version` để kiểm tra. | Tạo hai chuỗi bí mật dùng cho webhook và CloudFront ở mục 5.3.1. |
| **Trình duyệt & curl** | Chrome/Edge + curl (hoặc Postman) | Kiểm thử giao diện nhân viên, Simulator, webhook và origin guard |

## 3. Phân vùng AWS và quy ước triển khai

- **Vùng AWS:** triển khai các tài nguyên theo vùng tại **Asia Pacific (Sydney)**, vùng cố định của môi trường AWS Project (Lift Off Soon). Dùng `ap-southeast-2` cho AWS CLI, endpoint dịch vụ và ARN của tài nguyên theo vùng. Quản lý **AWS WAF cho CloudFront** tại **US East (N. Virginia) – us-east-1**.
- **Tách biệt môi trường:** bản triển khai thủ công sử dụng dữ liệu, endpoint và secret tách biệt hoàn toàn với bản thử nghiệm AWS CDK ở mục 5.7.

{{% notice warning %}}
**Quy tắc an toàn bí mật:** không gửi qua nhóm chat, không ghi vào báo cáo hoặc commit lên Git các thông tin như Telegram Bot Token, Webhook Secret, Origin Verify Secret, mật khẩu nhân viên demo và JWT/ticket. Mọi ảnh chụp màn hình phải che giá trị bí mật trước khi lưu.
{{% /notice %}}
