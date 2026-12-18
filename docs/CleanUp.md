# Bàn giao Cleanup cho môi trường manual-demo

Trung Nam tổng hợp mục 5.6. Nhóm đang rà soát kế hoạch và giữ demo đến hết thời gian chấm. Ngày dọn và ngày kiểm tra Billing do Vi cùng các owner xác nhận. Các kết quả kiểm tra sau dọn sẽ được điền khi có thao tác thực tế.

## Monitoring của Trung Nam

Bảng trong báo cáo ghi tên, mục đích, phụ thuộc, dữ liệu cần lưu, cách dọn và cách kiểm tra cho **5 Lambda Log Group, 2 API Gateway Access Log Group, 1 Metric Filter, 2 CloudWatch Alarm và 1 SNS Topic** tại Sydney. Phần 2 và 3 là hướng dẫn thao tác dùng chung cho nhóm. [Mục 5.6 tiếng Việt](report/content/5-Workshop/6-manual-cleanup/_index.vi.md) · [Section 5.6 in English](report/content/5-Workshop/6-manual-cleanup/_index.md)

## Frontend của Nhật Anh

Nhật Anh quản lý phiên thử và bản lưu, không sở hữu tài nguyên AWS riêng trong phạm vi frontend. Nhóm vẫn cần endpoint manual cho các ca QA còn thiếu, video và thời gian chấm. Chưa bàn giao quyền dọn hosting. Sau khi kết thúc, ghi giờ ngừng, người xác nhận và quyết định cuối vào cột trạng thái.

| Owner | Phụ thuộc · môi trường | Mục đích | Điều kiện dọn | Dữ liệu cần lưu · nơi lưu | Cách xử lý | Cách xác minh | Trạng thái · thời điểm · minh chứng |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Nhật Anh · Hoài Nam | Simulator và Ingest · Sydney | Gửi WebChat, Shopee, Zalo mô phỏng | Kết thúc lượt QA, đối chiếu yêu cầu chưa rõ kết quả | Hai CSV gửi và nhận, giờ dừng trong bộ minh chứng R1810 | Dừng đo và xuất CSV, ngừng tiến trình thử. Owner Ingest kiểm tra cờ phía máy chủ | Tải lại cấu hình, kiểm tra `ALLOW_SIMULATOR=false` và `REQUIRE_SIMULATOR_AUTH=true` | Sau R1810, 18/12/2026 lúc 18:45:20 UTC+7, Nhật Anh đã đối chiếu hai cờ. Cần kiểm tra lại khi dọn |
| Nhật Anh · Duy · Vi | Portal, REST qua CloudFront, WebSocket và Cognito · Sydney | Phiên QA dùng chung dịch vụ | Đã lưu minh chứng và xử lý tin đang chờ | Phiên bản FE, cấu hình công khai trong manifest và kết quả E01–E05 ở bộ bàn giao nội bộ | Đăng xuất từng phiên, đóng tab, dừng proxy và gỡ cấu hình demo khỏi bản sao thử | Không có lần xin vé hay kết nối lại từ máy thử. Chạy mock không gọi Sydney | Giữ đến hết chấm và khi các owner xác nhận đã ngừng dùng |
| Nhật Anh · Duy | S3 qua CloudFront · bucket Sydney | Phát hành và khôi phục giao diện | Kết thúc chấm và QA, chốt video, nhóm xác nhận hết nhu cầu khôi phục | Nhật Anh giữ `frontend-976d013.zip`, `rollback-6a1d087.zip`, hai manifest, SHA-256 và thông tin cache trong bộ `HN19-main-976d013` ngoài Git | Duy chỉ dọn hosting sau khi kiểm tra các phiên bản object và phụ thuộc dùng chung | Đọc lại ZIP, so từng tệp với manifest. Duy và Vi ghi kết quả kiểm tra hosting sau dọn | Nhật Anh đã kiểm tra SHA-256 hai ZIP và 13/13 tệp mỗi gói ngày 18/12/2026. Vẫn giữ hosting |

## Phần cần các owner bổ sung

| Owner | Nội dung cần bàn giao | Đang chờ |
| --- | --- | --- |
| Hoài Nam | REST API, ba Lambda backend, event source mapping, queue/DLQ, DynamoDB, GSI và backup. Nêu thứ tự dừng nhận tin, xử lý tin còn chờ, lưu dữ liệu rồi mới tháo mapping/consumer. | Đối chiếu C2, C5–C8 với từng bước thực tế và xác nhận bước nào dùng chung với Duy hoặc Vi. |
| Duy | Telegram webhook/bot, WebSocket, outbound, S3 hosting và các phiên bản object, CloudFront/OAC. Phối hợp Vi về WAF. | Xác nhận thời điểm ngừng ghi log, tài nguyên nào dùng chung và bản build nào cần giữ cho Nhật Anh. |
| Nhật Anh | Đã bàn giao phiên QA, gói phát hành và gói khôi phục ở bảng frontend. | Chờ nhóm chốt thời điểm ngừng dùng endpoint manual và cho phép dọn hosting. |
| Vi | Cognito, ba SSM parameter, IAM/role dùng chung, WAF, CloudTrail/log bucket, Budget và Billing. | Xác nhận owner thực tế, hạn giữ audit/backup/demo và kỳ đối chiếu chi phí mới. |

### Mẫu điền

Thêm một dòng cho từng tài nguyên hoặc phụ thuộc mình quản lý. Với tài nguyên dùng chung, ghi rõ người còn sử dụng và lý do giữ. Với ARN hoặc minh chứng nội bộ, có thể dẫn đến ledger có quyền truy cập phù hợp. Chỉ ghi tên parameter và mục đích. Che endpoint cá nhân và các giá trị bí mật.

| Owner · mã bước nếu đã chốt | Tên/ID hoặc tham chiếu ARN · Region | Mục đích · dùng riêng/chung | Phụ thuộc và điều kiện được dọn | Dữ liệu cần lưu · nơi lưu | Giữ đến khi nào hoặc các thao tác dọn | Cách xác minh sau dọn | Trạng thái · thời điểm · người kiểm tra · evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| *Owner điền* | | | | | | | Chờ review |

Khi mỗi owner đã điền, Trung Nam ghép thứ tự phụ thuộc, đối chiếu các tài nguyên giao nhau và cập nhật hai bản 5.6. Khi rà soát cuối cùng, ghi rõ tài nguyên giữ lại có chủ đích, bản sao lưu, object version và chi phí có thể tiếp tục phát sinh.
