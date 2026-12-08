# GuideTeam — Kế hoạch thực hiện OmniInbox (v3)

Cập nhật **07/12/2026**. Architecture và proposal đã chốt; thư mục `CaiTien` hướng dẫn team triển khai, thu thập bằng chứng và tái tạo bằng CDK. Đây là kế hoạch làm việc, chưa xác nhận nhóm đã deploy, đo hiệu năng hoặc thử CDK.

## 1. Thứ tự team đã thống nhất

| Bước | Việc cần làm | Đầu ra bàn giao | Điều kiện hoàn tất |
| --- | --- | --- | --- |
| **1. Làm tay theo sơ đồ** | Dựng từng service và nối luồng; code ứng dụng vẫn phát triển bình thường | Bản manual-demo chạy đúng kiến trúc, cấu hình thực tế | Web/REST/webhook qua CloudFront + WAF; Telegram nhận/trả lời, WS và auth hoạt động |
| **2. Ghi tài nguyên và chụp ảnh khi làm** | Cập nhật cùng lúc với bước 1 và mỗi lần sửa | Resource ledger, ảnh/log đã làm sạch, hướng dẫn VI/EN từng người | Tài nguyên nào đã tạo cũng có owner, cấu hình, dependency và evidence |
| **3. Hoàn thiện demo, đo hiệu năng, bảng chi phí** | Test chức năng/bảo mật/retry, quay demo, đo baseline; sau đó thử tối ưu | Test report, dữ liệu p50/p95, Calculator/bảng chi phí, Billing khi có, kết quả tối ưu riêng | Không dùng số giả; phân biệt dự toán và số thực tế, có giải thích chênh lệch |
| **4. Viết hướng dẫn clean-up** | Viết theo tài nguyên thật và thứ tự phụ thuộc; review chéo | Runbook xóa/giữ tài nguyên, dữ liệu cần lưu, bước kiểm tra còn sót | Bao phủ cả tài nguyên ngoài luồng nghiệp vụ; không cần xóa bản demo để hoàn tất bước này |
| **5. Viết CDK và thử ở bản riêng** | Chuyển cấu hình đã kiểm chứng thành mã, deploy/test/destroy riêng | CDK app + README + evidence tái tạo và dọn môi trường test | Hành vi tương đương baseline, manual-demo vẫn hoạt động, chi phí thử ghi riêng |

**Bước 2 chạy xuyên suốt, không chờ làm xong mới chụp ảnh.** Có thể ghi nháp bước clean-up của tài nguyên khi tạo, nhưng chỉ hoàn thiện runbook sau khi inventory ổn định. CDK bắt đầu sau các đầu ra bước 1–4; không cần dựng SAM/CloudFormation riêng ở đầu sprint.

## 2. Nguồn tài liệu và phạm vi đã chốt

- [Architecture service-level](../OmniInbox_AWS.md), [sơ đồ nguồn](../OmniInbox.xml), [ảnh sơ đồ](../OmniInbox.png), [proposal](../OmniInbox_Proposal.md) là baseline. Không vẽ lại kiến trúc chỉ vì đổi cách deploy Manual → CDK.
- CloudFront gắn WAF Global Web ACL; phục vụ S3 riêng tư qua OAC và REST API/webhook không cache. Cognito login và WebSocket ticket đi trực tiếp, ngoài Web ACL này. Backend ở Singapore; WAF scope CloudFront quản lý tại us-east-1.
- 5 Lambda lõi: ingest, normalizer, core API, WS handler, outbound. Bedrock và Lambda AI là **tùy chọn**; nếu chưa bật thì ghi “chưa triển khai” trong bảng đối chiếu, giữ nhãn optional trên kiến trúc đã chốt.
- Telegram là kênh thật. Shopee/Zalo/WebChat là mô phỏng và luôn có nhãn tương ứng. Mock local chỉ phục vụ phát triển, không phải demo AWS.
- Baseline chi phí theo proposal hiện tại: **8.50 USD/tháng**, Budget **10 USD/tháng**, 2 nhân viên/6.000 tin. Chưa áp dụng CloudFront Free/flat-rate để giữ cơ sở đo tối ưu sau triển khai. Các estimate cũ trong thư mục gốc không thay thế số đã chốt.
- Yêu cầu workshop tham khảo [Project requirement](../docs/Project_requirement.md). Yêu cầu cá nhân/worklog/điểm danh theo tài liệu chương trình; không trộn vào điều kiện kỹ thuật của 5 bước này.

## 3. Bộ tài liệu dùng trong khi làm

| Tài liệu | Khi nào dùng | Người cập nhật chính |
| --- | --- | --- |
| [Triển khai thủ công](TrienKhaiThuCong.md) | Thứ tự dựng service, endpoint, CF/WAF, origin guard | Vi + Duy + Hoài Nam |
| [Hợp đồng tích hợp](HopDongTichHop.md) | Data/API/WS chung cho frontend và backend | Nhật Anh + Hoài Nam + Duy |
| [Bảng tài nguyên](BangTaiNguyen.md) | Mỗi lần tạo/sửa/giữ/xóa tài nguyên | Mỗi owner; Vi đối chiếu |
| [Minh chứng, kiểm thử, chi phí](MinhChung_KiemThu_ChiPhi.md) | Chụp ảnh, chạy test, đo và báo cáo | Trung Nam + Vi tổng hợp |
| [Clean-up](CleanUp.md) | Viết runbook bước 4; thực hiện khi kết thúc môi trường | Trung Nam + các owner |
| [CDK môi trường riêng](CDK_MoiTruongRieng.md) | Bước 5, sau baseline manual | Vi tích hợp, cả nhóm cung cấp module |

Các guide cá nhân bên dưới giữ code và thao tác chi tiết. Phần kế hoạch v3 và cấu hình chung ở các tài liệu trên xác định thứ tự; mốc “Ngày” còn trong ví dụ kỹ thuật chỉ là gợi ý thời lượng, không được vượt qua điều kiện bàn giao.

## 4. Phân công 5 người và điểm bàn giao

| Người | Bước 1–2: làm tay và ghi bằng chứng | Bước 3: demo/đo/cost | Bước 4: clean-up | Bước 5: CDK |
| --- | --- | --- | --- | --- |
| [Nhật Anh](NhatAnh.md) | Portal/Simulator/mock; nối API public qua CF, WS/Cognito; build thật, ảnh UI | Happy path, lỗi UI, đo client/E2E, video cùng Trung Nam | Cách ngừng simulator, lưu build/config, gỡ cấu hình demo | Build riêng theo outputs, không dùng endpoint manual |
| [Vi](Vi.md) | Account/IAM/Cognito/SSM/WAF/CloudTrail/Budget; đối chiếu service | Calculator, Billing, bảng tối ưu, review auth/WAF/origin | Kiểm tra shared resources, secrets/IAM/WAF/trail/Budget | App config, IAM/security, ghép module/stack và review diff |
| [Hoài Nam](HoaiNam.md) | DynamoDB/SQS/DLQ, ingest/normalizer/API, REST authorizer và origin guard | Dedupe/retry/DLQ, API tests, dữ liệu usage/performance | Queue/mapping, API/Lambda/data/backups | Data/queue/REST/backend constructs |
| [Duy](Duy.md) | Telegram, WS/outbound, S3/OAC/CloudFront; origin guard outbound; AI nếu bật | Telegram hai chiều, WS/auth, hosting/cache | Bot/CF/OAC/S3/WS/outbound; token theo môi trường | WS/outbound/hosting, bot test riêng |
| [Trung Nam](TrungNam.md) | Logs/metrics/alarms/SNS, evidence index, hướng dẫn VI/EN | Test report, p50/p95, demo/video, tổng hợp lỗi thật | Chủ trì runbook, review theo ledger, verification | Observability, lặp lại test, kiểm tra destroy và tài nguyên còn sót |

**Bàn giao bắt buộc:** người tạo gửi ID/ARN/URL đúng loại, thông số không bí mật, code version và link ảnh; người nhận tự kiểm tra rồi xác nhận ở ledger. Không gửi token/password qua chat nhóm. Hoài Nam chỉ gửi REST origin cho Duy cấu hình CF; frontend và Telegram nhận **PUBLIC_API_BASE_URL qua CloudFront**.

## 5. Thứ tự triển khai trong bước 1

1. Vi chốt môi trường/quyền/Budget; Trung Nam mở mẫu evidence; cả nhóm đọc hợp đồng. Nhật Anh có thể làm mock ngay.
2. Vi dựng security; Hoài Nam dựng data/queue; Trung Nam tạo log groups/SNS; Duy chuẩn bị bot và WS.
3. Backend/WS/Lambda có ID → Vi thu hẹp IAM, Hoài Nam deploy REST Regional/authorizer, Duy chuẩn bị hosting.
4. Duy cấu hình 2 origin/behavior; Vi gắn WAF; Hoài Nam/Duy thêm guard. Chạy E01–E05 trước khi coi endpoint public là sẵn sàng.
5. Nhật Anh build với CloudFront REST URL, Cognito/WS IDs; Duy upload và setWebhook; cả nhóm hoàn thành luồng Telegram hai chiều.
6. Hoàn thiện các tính năng, giám sát, fault recovery; snapshot cấu hình để đo bước 3. Không để thiếu ảnh đến ngày cuối mới xử lý.

Không cố định sprint 14 ngày khi chưa có lịch rảnh thực tế của nhóm. Team ghi ngày dự kiến/người nhận sau khi ước lượng các dependency; việc bị chặn có owner và đầu vào cần nhận rõ ràng.

## 6. Bảng theo dõi tiến độ

Không tick sẵn vì tài liệu đã được viết; chỉ tick sau thao tác và kiểm tra thực tế.

| Mốc | Owner xác nhận | Dự kiến | Kết quả / evidence | Trạng thái |
| --- | --- | --- | --- | --- |
| G1: manual end-to-end đúng architecture | Vi + Duy + Hoài Nam + Nhật Anh | Chưa chốt lịch | — | Chưa xác nhận |
| G2: ledger/ảnh/hướng dẫn theo kịp tài nguyên | Mỗi owner + Trung Nam | Theo mỗi buổi | — | Chưa xác nhận |
| G3: demo/tests/hiệu năng/chi phí baseline | Trung Nam + Vi | Sau G1/G2 | — | Chưa xác nhận |
| G4: clean-up được review | Trung Nam + các owner | Sau inventory ổn định | — | Chưa xác nhận |
| G5: CDK deploy/test/destroy riêng | Vi + cả nhóm | Sau G1–G4 | — | Chưa bắt đầu |

## 7. Nguyên tắc kết thúc và cải tiến

- Mỗi cấu hình mới hoặc sửa lỗi phải phản ánh vào ledger, hướng dẫn và test liên quan; không cập nhật mỗi ảnh mà bỏ thông số.
- Tối ưu cost sau baseline, thay từng yếu tố và so cùng workload. Phân biệt lựa chọn thiết kế sẵn có với tiết kiệm đã đo; chưa thử thì ghi đề xuất.
- Tài liệu clean-up được viết trước khi CDK chạy, nhưng demo manual giữ đến hết nhu cầu nộp/chấm. Môi trường CDK dùng bot, dữ liệu, secrets, endpoints và tên tài nguyên riêng.
- Nếu không đủ thời gian bật AI, giữ phạm vi core, ghi optional chưa triển khai. Không để AI hoặc CDK kéo lùi việc có demo và bằng chứng đầy đủ.
