---
title: "Giới thiệu"
date: 2026-12-08
weight: 1
chapter: false
pre: " <b> 5.1. </b> "
draft: true
params:
  owner: "Vi"
  contributors: ["Hoài Nam","Duy","Nhật Anh"]
  report_section: "5.1"
---

<!-- KHUNG BÁO CÁO — chưa ghi nhận đã thực hiện.
Chủ trì: Vi. Phối hợp: Hoài Nam, Duy, Nhật Anh.
Viết cùng bản EN; thay TODO bằng nội dung và bằng chứng thật.
Ảnh: static/images/5-Workshop/5-1/ (tính từ docs/report).
-->

## Bài toán và mục tiêu

TODO: Trình bày bài toán chăm sóc khách hàng đa kênh cho cửa hàng vừa và nhỏ (~2 nhân viên, 6.000 tin/tháng), phạm vi Telegram thật và 3 kênh mô phỏng (Shopee, Zalo, WebChat), cùng vai trò tùy chọn của AI.

## Kiến trúc hệ thống

TODO: Chèn sơ đồ kiến trúc đã chốt và giải thích vai trò các nhóm dịch vụ (`ap-southeast-1` cho backend; Global/`us-east-1` cho CloudFront + WAF; Cognito và WebSocket kết nối trực tiếp; Bedrock tùy chọn).

## Luồng dữ liệu

TODO: Tóm tắt luồng nhận tin inbound (Telegram/mô phỏng → CloudFront/WAF → ingest → SQS/DLQ → normalizer → DynamoDB → WebSocket) và luồng trả lời outbound.
