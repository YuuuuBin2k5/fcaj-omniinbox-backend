---
title: "Triển khai thủ công"
date: 2026-12-08
weight: 3
chapter: false
pre: " <b> 5.3. </b> "
draft: false
params:
  owner: "Vi"
  contributors: []
  report_section: "5.3"
---

Phần này hướng dẫn dựng thủ công toàn bộ hạ tầng **OmniInbox** trên AWS Console tại **ap-southeast-2 (Sydney)** (WAF cho CloudFront quản lý toàn cục tại **us-east-1**). Các bước đi lần lượt từ bảo mật, lưu trữ, xử lý lõi đến phân phối biên và giám sát.

{{% notice note %}}
**Thứ tự triển khai:** hoàn tất các mục 5.3.1–5.3.3, bước 1–4 để tạo tầng dữ liệu, Lambda và REST API. Sau đó làm 5.3.6 để tạo CloudFront, WAF và REST origin; quay lại 5.3.3 đặt chính xác frontend origin, CORS và hoàn tất kiểm tra API. Tiếp tục 5.3.4 để tạo WebSocket và đăng ký Telegram, rồi 5.3.5 để build và tải frontend lên. Dùng tài khoản, Region, ID và domain của bạn xuyên suốt. Ảnh và giá trị ở các mục sau ghi nhận lần triển khai của nhóm.
{{% /notice %}}

## Nội dung

1. [5.3.1. Cognito, SSM & IAM](1-cognito-ssm-iam/)
2. [5.3.2. DynamoDB, SQS & DLQ](2-dynamodb-sqs-dlq/)
3. [5.3.3. Lambda & REST API](3-lambda-rest-api/)
4. [5.3.4. Telegram & WebSocket](4-telegram-websocket/)
5. [5.3.5. Giao diện Frontend](5-frontend/)
6. [5.3.6. S3, CloudFront & WAF](6-s3-cloudfront-waf/)
7. [5.3.7. Giám sát & CloudTrail](7-monitoring-cloudtrail/)
