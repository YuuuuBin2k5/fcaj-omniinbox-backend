---
title: "DynamoDB, SQS & DLQ"
date: 2026-12-08
weight: 2
chapter: false
pre: " <b> 5.3.2 </b> "
draft: false
params:
  owner: "Hoài Nam"
  contributors: []
  report_section: "5.3.2"
---

Trong bài này bạn tạo nơi lưu lịch sử hội thoại và hàng đợi tiếp nhận tin. Ingest đưa tin vào SQS. Normalizer đọc theo lô và ghi DynamoDB. Tin lỗi nhiều lần chuyển sang hàng đợi cách ly (DLQ) để điều tra.

Dùng tài khoản lab riêng tại **Sydney (ap-southeast-2)**. [Bước 5.3.1](../1-cognito-ssm-iam/) đã chuẩn bị role cho Lambda. Dùng danh tính triển khai của bạn để tạo tài nguyên. Nếu đổi tên, cập nhật cả biến môi trường và policy.

**Trước khi tạo.** Chọn đúng tài khoản và vùng ở góc phải. Bật cảnh báo ngân sách ở [5.2](../../2-prerequisites/). Dùng danh tính triển khai có quyền tạo bảng, chỉ mục, TTL, PITR, hàng đợi và chính sách hàng đợi. Nếu gặp tài nguyên trùng tên, dừng và kiểm tra chủ sở hữu.

## 1. Tạo bốn bảng

Trong **DynamoDB → Tables → Create table**, nhập tên và khóa của từng dòng. Chọn kiểu **String** cho tất cả khóa. Để trống sort key khi thấy dấu —. Chọn **Customize settings → On-demand**, giữ mã hóa mặc định và tạo bảng. Đợi cả bốn bảng đạt **Active**.

PK là khóa phân vùng. SK là khóa sắp xếp. Với **OmniMessages**, nhập hai khóa vào hai ô riêng.

| Bảng | PK / SK |
|---|---|
| OmniConversations | conversationId / — |
| OmniMessages | conversationId / messageId |
| OmniIdempotency | messageKey / — |
| OmniWSConnections | connectionId / — |

- **OmniConversations** — Trạng thái, phiên bản và tin mới nhất
- **OmniMessages** — Lịch sử theo hội thoại
- **OmniIdempotency** — Khóa chống trùng và vé WS
- **OmniWSConnections** — Kết nối WebSocket

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/vi/532-01-tables.png" alt="Bốn bảng Active và khóa của từng bảng." >}}

*Bốn bảng Active và khóa của từng bảng.*

## 2. Cấu hình truy vấn và vòng đời

1. Mở **OmniConversations → Indexes → Create index**. Đặt tên `gsi-all-by-time`, khóa phân vùng `gsi1pk`, khóa sắp xếp `lastMessageAt` (đều String), projection **All**. Chờ Active. API dùng chỉ mục này để liệt kê hội thoại theo thời gian.
2. Trong **Additional settings → Time to Live**, bật TTL riêng cho **OmniIdempotency** và **OmniWSConnections** với thuộc tính `ttl`. Ứng dụng ghi Number theo giây Unix, không dùng mili giây. Kiểm tra trạng thái Enabled. TTL xóa bất đồng bộ nên ứng dụng vẫn phải kiểm tra hạn của vé.
3. Trong **Backups**, bật point-in-time recovery (PITR) cho **OmniConversations** và **OmniMessages**. Hai bảng này tắt TTL. Giữ PITR ở trạng thái tắt trên hai bảng dùng TTL để khớp cấu hình lab. Ghi lại ARN bảng và ARN chỉ mục cho IAM.

**Đối chiếu với mã nguồn.** Normalizer ghi `gsi1pk` bằng `CONV` và `lastMessageAt` theo UTC. API truy vấn chỉ mục theo thứ tự giảm dần. Chỉ mục có thể cập nhật chậm hơn bảng. Với cấu hình này, đừng thêm khóa sắp xếp cho bảng hội thoại hoặc tạo chỉ mục trên bảng tin nhắn.

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/vi/532-03-index.png" alt="Chỉ mục gsi-all-by-time đã Active, với hai khóa kiểu String." >}}

*Chỉ mục gsi-all-by-time đã Active, với hai khóa kiểu String.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/vi/532-04-ttl-idempotency.png" alt="TTL đang bật trên OmniIdempotency với tên thuộc tính ttl viết thường." >}}

*TTL đang bật trên OmniIdempotency với tên thuộc tính ttl viết thường.*

**Đối chiếu PITR trên từng bảng.** Kiểm tra tên bảng được chọn ở bên trái, sau đó đọc trạng thái On ở phần General information. On-demand là chế độ tính phí, độc lập với PITR. Hai ảnh dưới đây ghi nhận cấu hình lúc tạo bảng, không chứng minh đã thử khôi phục dữ liệu.

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/vi/532-02-pitr-conversations.png" alt="OmniConversations dùng On-demand, có khóa phân vùng conversationId và PITR đang bật." >}}

*OmniConversations dùng On-demand, có khóa phân vùng conversationId và PITR đang bật.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/vi/532-05-pitr-messages.png" alt="OmniMessages có thêm khóa sắp xếp messageId. PITR cũng đang bật trên bảng này." >}}

*OmniMessages có thêm khóa sắp xếp messageId. PITR cũng đang bật trên bảng này.*

## 3. Tạo DLQ trước hàng đợi chính

1. Chọn **SQS → Create queue → Standard**, tên `omni-inbound-dlq`, visibility timeout **30 giây**, retention **14 ngày**, mã hóa SSE-SQS. Sao chép ARN.
2. Tạo `omni-inbound-queue` cùng loại và mã hóa, visibility **30 giây**, retention **4 ngày**. Bật **Dead-letter queue**, chọn ARN vừa tạo và đặt **Maximum receives = 5**. Lưu URL hàng đợi chính cho Ingest và ARN cho Lambda.
3. Quay lại DLQ → **Edit → Redrive allow policy → By queue**. Chỉ chọn ARN hàng đợi chính. Mở lại hai trang chi tiết, kiểm tra cả hai chiều.

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/vi/532-06-dlq.png" alt="DLQ giữ tin 14 ngày và có thời gian ẩn 30 giây." >}}

*DLQ giữ tin 14 ngày và có thời gian ẩn 30 giây.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/vi/532-07-inbound.png" alt="Queue chính giữ tin 4 ngày và ẩn tin trong 30 giây." >}}

*Queue chính giữ tin 4 ngày và ẩn tin trong 30 giây.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/vi/532-08-redrive.png" alt="Ngưỡng chuyển sang DLQ là 5 lần nhận." >}}

*Ngưỡng chuyển sang DLQ là 5 lần nhận.*

{{< workshop-screenshot src="images/5-Workshop/5-3-2/annotated/vi/532-09-allow.png" alt="Chính sách By queue trên DLQ chỉ cho phép một hàng đợi nguồn." >}}

*Chính sách By queue trên DLQ chỉ cho phép một hàng đợi nguồn.*

Thời gian ẩn bằng sáu lần timeout 5 giây của Normalizer với cửa sổ gom lô 0 giây. Ngưỡng 5 tính lượt nhận, không phải năm lượt thử thêm. DLQ giữ lâu hơn để có thời gian điều tra.

**Bàn giao cho bước 5.3.3.** Trong trang chi tiết SQS, phân biệt URL dùng để gửi với ARN dùng cho quyền và nguồn sự kiện. Ghi riêng URL của hàng đợi chính, hai ARN và bốn tên bảng vào sổ lab. Giữ các hàng đợi trống đến khi đã nối đúng consumer. Nếu đổi tên bảng hội thoại, giữ tên chỉ mục vì API đặt cố định `gsi-all-by-time`.

**Kiểm tra trước khi tiếp tục.** Đối chiếu khóa ở bước 1, sau đó kiểm tra chỉ mục, TTL và PITR theo bước 2. Không nối Lambda vào DLQ. Số tin xấp xỉ không chứng minh xử lý thành công. On-demand vẫn tính phí truy cập, lưu trữ, GSI và PITR. Dùng dữ liệu giả và chuyển sang [Lambda và REST API](../3-lambda-rest-api/).

*Đối chiếu lab thủ công ngày 17/12/2026 tại Sydney. Ảnh trích từ các bước cấu hình trước đó.*
