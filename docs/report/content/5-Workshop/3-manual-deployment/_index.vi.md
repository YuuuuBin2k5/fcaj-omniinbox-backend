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
**Thứ tự triển khai**

- Làm 5.3.1, 5.3.2 và bước 1–4 của 5.3.3. Tạo đủ năm Lambda trước khi gắn các phương thức REST.
- Tại 5.3.6, tạo bucket, distribution, hai origin và Web ACL. Dùng API ID để xác định hostname ngay cả khi chưa có stage. Dừng trước phép thử E03.
- Quay lại 5.3.3, đặt origin chính xác, cấu hình CORS và triển khai stage `prod`. Xác minh REST ở bước 6.
- Hoàn tất WebSocket và Telegram ở 5.3.4, build và tải giao diện ở 5.3.5. Trở lại 5.3.6 để thử E03 với `index.html`, sau đó kiểm tra giám sát ở 5.3.7.
{{% /notice %}}

## Nội dung

1. [5.3.1. Cognito, SSM & IAM](1-cognito-ssm-iam/)
2. [5.3.2. DynamoDB, SQS & DLQ](2-dynamodb-sqs-dlq/)
3. [5.3.3. Lambda & REST API](3-lambda-rest-api/)
4. [5.3.4. Telegram & WebSocket](4-telegram-websocket/)
5. [5.3.5. Giao diện Frontend](5-frontend/)
6. [5.3.6. S3, CloudFront & WAF](6-s3-cloudfront-waf/)
7. [5.3.7. Giám sát & CloudTrail](7-monitoring-cloudtrail/)
