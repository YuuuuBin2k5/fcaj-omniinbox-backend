---
title: "Workshop"
date: 2026-12-08
weight: 5
chapter: false
pre: " <b> 5. </b> "
draft: false
params:
  owner: "Trung Nam"
  contributors: ["Vi","Hoài Nam","Duy","Nhật Anh"]
  report_section: "5"
---

# OmniInbox — Hệ thống chăm sóc khách hàng đa kênh Serverless trên AWS

#### Tổng quan

Các cửa hàng trực tuyến vừa và nhỏ thường tiếp nhận tin nhắn khách hàng rải rác trên nhiều nền tảng khác nhau. Khi nhân sự ít, việc phải chuyển qua lại giữa nhiều ứng dụng dễ dẫn đến bỏ sót tin, phản hồi chậm và hai nhân viên cùng xử lý một khách. Ngoài ra, quản lý cũng khó theo dõi tiến độ và phân công hội thoại rõ ràng.

**OmniInbox** giải quyết bài toán này bằng một hộp thư hợp nhất chạy trên kiến trúc **AWS Serverless**, cho phép nhân viên đọc, phân công và trả lời tin nhắn theo thời gian thực ngay trên một giao diện web. Phiên bản workshop kết nối **Telegram** làm kênh thật cùng ba kênh mô phỏng (**Shopee, Zalo, WebChat**) để minh họa xử lý đa kênh. Trong phần này, nhóm trình bày toàn bộ quá trình từ triển khai thủ công, kiểm thử, tối ưu chi phí, dọn dẹp cho đến tái tạo hệ thống bằng **AWS CDK**.

Workshop triển khai các tài nguyên theo vùng tại **Asia Pacific (Sydney)** (ap-southeast-2).

#### Nội dung

1. [Giới thiệu](1-introduction/)
2. [Chuẩn bị](2-prerequisites/)
3. [Triển khai thủ công](3-manual-deployment/)
4. [Kiểm thử & Demo](4-testing-demo/)
5. [Chi phí & tối ưu](5-cost-optimization/)
6. [Dọn dẹp](6-manual-cleanup/)
7. [Tái tạo bằng CDK](7-cdk-recreation/)
