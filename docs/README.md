# Tài liệu Backend — OmniInbox

Thư mục này tổng hợp quy ước làm việc nhóm, thiết kế kiến trúc AWS, cấu trúc bảng DynamoDB, đặc tả API và hướng dẫn dựng hạ tầng cho phần backend của dự án **OmniInbox** (AWS First Cloud Journey).

**Thứ tự đọc:** [GuideTeam.md](./GuideTeam.md) → guide cá nhân → tài liệu kỹ thuật bên dưới. Sáu guide mới là chuẩn về kế hoạch và cấu hình: làm thủ công, ghi tài nguyên/ảnh trong lúc làm, kiểm thử/đo chi phí, hoàn thiện hướng dẫn clean-up, rồi tái tạo bằng CDK ở môi trường riêng. Các tài liệu này không xác nhận đã triển khai AWS; phần mở rộng của mã trong repo được ghi riêng khi khác baseline guide.

```text
docs/
├── README.md            # Mục lục tra cứu nhanh
├── GuideTeam.md         # Kế hoạch chung, thứ tự triển khai và bàn giao
├── Vi.md                # Architecture, IAM/Cognito/SSM, WAF/CloudTrail, chi phí, tích hợp CDK
├── HoaiNam.md           # DynamoDB, SQS/DLQ, ingest/normalizer, REST API
├── Duy.md               # Telegram, WebSocket, outbound, S3/CloudFront, AI tùy chọn
├── NhatAnh.md           # Frontend, mock, Simulator và kết nối AWS
├── TrungNam.md          # Giám sát, kiểm thử, minh chứng, clean-up và báo cáo
├── team-conventions.md  # Quy ước Git, chuẩn viết Lambda, bảo mật và phân công nhóm
├── architecture.md      # Sơ đồ hệ thống Serverless và các luồng chạy chính
├── database-schema.md   # Cấu trúc 4 bảng DynamoDB, khóa chống trùng và trạng thái
├── api-spec.md          # 6 REST API lõi + 1 AI tùy chọn, WebSocket và 3 sự kiện
├── setup-and-test.md    # Chạy local, unit test, đóng gói ZIP và test curl/wscat
├── aws-deploy.md        # Thông số Lambda, biến môi trường, IAM Policy, Alarm và Clean-up
└── report/              # Khung báo cáo chung phần 5, VI/EN, phân công và ảnh minh chứng
```

## Tra cứu nhanh theo việc cần làm

| Khi bạn cần... | Mở file |
| :--- | :--- |
| Xem kế hoạch chuẩn và đầu việc của từng người | [GuideTeam.md](./GuideTeam.md) và các guide cá nhân phía trên |
| Viết báo cáo phần 5, tìm mục của mình và lưu minh chứng | [report/README.md](./report/README.md) |
| Xem quy tắc Git, PR, viết code Lambda và ai giữ phần nào | [team-conventions.md](./team-conventions.md) |
| Hiểu luồng nhận tin, WebSocket và lý do chọn kiến trúc | [architecture.md](./architecture.md) |
| Tạo bảng DynamoDB, xem khóa chính, GSI và TTL | [database-schema.md](./database-schema.md) |
| Ghép frontend với REST API, WebSocket và xử lý mã lỗi | [api-spec.md](./api-spec.md) |
| Chạy test ở máy, đóng gói file ZIP hoặc test webhook bằng `curl` | [setup-and-test.md](./setup-and-test.md) |
| Dựng dịch vụ trên AWS Console, gắn IAM Role, Alarm và dọn tài nguyên | [aws-deploy.md](./aws-deploy.md) |
