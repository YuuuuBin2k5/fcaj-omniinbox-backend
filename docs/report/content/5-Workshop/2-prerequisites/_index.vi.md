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

- **Tài khoản AWS:** có quyền tạo và cấu hình các dịch vụ trong kiến trúc (Cognito, SSM Parameter Store, IAM, DynamoDB, SQS, Lambda, API Gateway, S3, CloudFront, WAF, CloudWatch, SNS, CloudTrail). Nếu dùng chung tài khoản lab, ghi lại tài nguyên bạn tạo để nhận diện và dọn dẹp sau.
- **Telegram Bot:** tạo bot demo của bạn qua BotFather và giữ riêng Bot Token. Nhập token trực tiếp vào SSM Parameter Store khi triển khai.
- **Mã nguồn.** Lấy [backend ở bản dùng để đóng gói](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/tree/3e995b1fe3e8763fe6c6108d8e8c98f656b0681b) và [frontend có bộ kiểm thử MF-11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/tree/005e715b912940b152e98f67d6fb0e9e7d4e47ce). Mục 5.3.5 chỉ rõ commit dùng để tái tạo bản phát hành #15.

## 2. Tạo cảnh báo ngân sách

Trong **Billing and Cost Management → Budgets**, kiểm tra ngân sách hiện có trước khi tạo mới. Theo [Proposal](../../2-proposal/), đặt ngân sách chi phí **10 USD/tháng** và gửi email khi chi phí thực tế đạt **80%** và **100%**. Kiểm tra người nhận và cả hai ngưỡng trước khi tạo tài nguyên. Cảnh báo có thể đến trễ và chi phí vẫn có thể vượt ngân sách. Ghi lại tên ngân sách cho mục 5.6. Nhóm dùng tên ví dụ `OmniInbox-Monthly-Budget`.

## 3. Công cụ cài đặt trên máy

| Công cụ | Phiên bản / Yêu cầu | Mục đích sử dụng |
| --- | --- | --- |
| **Node.js & npm** | Node.js 22.x | Khớp runtime Lambda (Node.js 22.x / arm64), chạy unit test, đóng gói ZIP và build frontend |
| **AWS CLI** | v2 | Chạy các lệnh kiểm thử AWS từ máy cá nhân |
| **Git** | Bản mới ổn định | Lấy một revision mã nguồn cụ thể và xem thay đổi |
| **OpenSSL** | Trên Windows, mở Git Bash và chạy `openssl version` để kiểm tra. | Tạo hai chuỗi bí mật dùng cho webhook và CloudFront ở mục 5.3.1. |
| **Trình duyệt & curl** | Chrome/Edge + curl (hoặc Postman) | Kiểm thử giao diện nhân viên, Simulator, webhook và origin guard |

## 4. Phân vùng AWS và quy ước triển khai

- **Vùng AWS:** triển khai các tài nguyên theo vùng tại **Asia Pacific (Sydney)**, vùng cố định của môi trường AWS Project (Lift Off Soon). Dùng `ap-southeast-2` cho AWS CLI, endpoint dịch vụ và ARN của tài nguyên theo vùng. Quản lý **AWS WAF cho CloudFront** tại **US East (N. Virginia) – us-east-1**.

{{% notice warning %}}
**Quy tắc an toàn bí mật:** không gửi qua nhóm chat, không ghi vào báo cáo hoặc commit lên Git các thông tin như Telegram Bot Token, Webhook Secret, Origin Verify Secret, mật khẩu nhân viên demo và JWT/ticket. Mọi ảnh chụp màn hình phải che giá trị bí mật trước khi lưu.
{{% /notice %}}
