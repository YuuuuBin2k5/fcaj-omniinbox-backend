# Bảng tài nguyên OmniInbox · manual-demo

Tổng hợp từ các bàn giao ngày 18–19/12/2026 cho [mục 5.6 tiếng Việt](report/content/5-Workshop/6-manual-cleanup/_index.vi.md) và [tiếng Anh](report/content/5-Workshop/6-manual-cleanup/_index.md). [CleanUp.md](CleanUp.md) mô tả trình tự dự kiến. [Evidence index](report/evidence/README.md) dẫn đến các tài liệu đối chiếu.

**Trạng thái chung là giữ nguyên, chờ nhóm rà soát.** Bảng ghi quyết định dự kiến của nhóm. Chưa có kết quả dọn AWS hay thu hồi dữ liệu QA. Mỗi người phụ trách đối chiếu ID hoặc ARN thật trong hồ sơ nội bộ với Vĩ. Bảng chỉ ghi tên, ID công khai hoặc tham chiếu đã lọc. Không đưa token, giá trị Parameter, dữ liệu phiên hay bản sao dữ liệu nghiệp vụ vào Git.

Các tài nguyên theo vùng thuộc Sydney (`ap-southeast-2`), trừ trường hợp ghi khác. Với mỗi mục, cần ghi lại quyết định cuối cùng, lý do, người xác nhận, thời điểm kèm múi giờ, liên kết minh chứng đã lọc và ngày xem lại nếu còn giữ. Mốc T0 trong Runbook chỉ là giả định sau demo, chấm bài và thời gian rollback.

## 1. Nhật Anh · phiên thử, bản phát hành và dữ liệu QA

| Tên hoặc tham chiếu | Mục đích và phụ thuộc | Quyết định dự kiến | Minh chứng và cách đối chiếu |
| --- | --- | --- | --- |
| Portal và Simulator | Client thử dùng Cognito, CloudFront, Ingest và WebSocket. Nhật Anh không quản lý hosting riêng. | Giữ đến hết QA và quay video. Kết thúc các phiên sau khi đã đối chiếu yêu cầu đang chạy. | CSV đã lọc, giờ kết thúc, trạng thái kết nối và hai cờ Simulator do Hoài Nam xác nhận. |
| #15 `ccd188e`, #14 `7c272ab`, #11 `976d013`, #7 `6a1d087` | Production và rollback dùng chung một phần asset S3 của Duy. | Giữ #15 và #14 cho đến khi hết nhu cầu khôi phục. #11 và #7 lưu ngoại tuyến. Hạn lưu chờ thống nhất. | ZIP nội bộ, manifest, SHA-256 và metadata S3. Đối chiếu 13 tệp mỗi bản, 7 asset mới và 5 asset dùng lại của #15. |
| R3 · MF-11 SENDING, UNKNOWN và MF-06 FAILED | 3 hội thoại và 6 tin nhắn trong các bảng của Hoài Nam. MF-06 đã retry một lần và chuyển sang `SENT`. | Giữ cả 9 bản ghi. Nhật Anh phụ trách nhật ký. Thu hồi cần quyết định riêng. | [R1812](report/content/5-Workshop/4-testing-demo/1-message-flow/_index.vi.md) và ảnh trước/sau. Đối chiếu chính xác 9 khóa ở bảng gốc và 3 hội thoại trong Top 50. |
| MF-08 Legacy và MF-10 | Lịch sử QA ngoài R3. | Giữ mẫu Legacy ở `version=1`. Giữ riêng log MF-10 để Hoài Nam và Duy đối chiếu GAP C. | Biên bản Legacy và log đã lọc từ 06:02 đến 06:04 UTC ngày 18/12. Kết quả Portal chưa xác minh được thứ tự ghi của hai Lambda. |

## 2. Duy · kênh nhắn tin và hosting

| Tên hoặc tham chiếu | Mục đích và phụ thuộc | Quyết định dự kiến | Minh chứng và cách đối chiếu |
| --- | --- | --- | --- |
| Telegram · `/prod/webhook/telegram` | Bot nhận tin qua CloudFront, REST và Ingest. Outbound dùng token. | Giữ bot đến khi rõ phạm vi dùng chung. Chỉ ngừng webhook demo sau khi đối chiếu các cập nhật còn chờ. | Bản trích `getWebhookInfo` đã lọc, số cập nhật chờ và sự kiện Ingest cuối cùng. |
| `OmniInbox-WebSocket-API` · `zfvwpb2tz1/prod` | Portal, Normalizer và API Handler dùng WebSocket. | Chờ đóng phiên, đối soát queue và hết nguồn gửi đến `WS_ENDPOINT` trước khi xem xét stage và integration. | Cấu hình route, access log, execution log nếu có và lần kết nối cuối. |
| `omni-ws-handler` | Xử lý `$connect`, `$disconnect`, `$default` và ghi `OmniWSConnections`. | Chờ stage và integration ngừng gọi. Giữ bảng và Role đến khi hết nguồn ghi. | Đối chiếu route, quyền invoke, `ManageConnections` và log Lambda. |
| `omni-outbound-sender` | Gửi trả lời qua `POST /messages/reply` và Telegram. | Chờ đối soát kết quả cuối, hết retry và REST ngừng gọi. | Đối chiếu integration, lịch sử gửi, trạng thái tin và log Outbound. |
| CloudFront Global · `OmniInbox-Manual` · `E39MR637G1IOL4` | Phân phối frontend và chuyển `/prod/*` đến REST origin. | Giữ qua demo, chấm bài và rollback. Sau khi ngừng phục vụ mới tách Web ACL cùng Vĩ, chờ cập nhật và xem xét distribution. | Cấu hình đã lọc, phiên bản frontend, liên kết WAF và trạng thái origin. |
| OAC của `E39MR637G1IOL4` · Global | CloudFront truy cập S3 riêng tư. | Giữ đến khi Duy xác nhận ID và không còn distribution nào tham chiếu. | Kiểm tra danh sách origin và các liên kết OAC. |
| `omniinbox-frontend-sydney-k7m2` | Chứa static asset dùng cho production và rollback. | Chỉ xem xét object của demo sau khi hosting hết phụ thuộc và đã đối chiếu các bản lưu. | Kiểm kê object version, delete marker, multipart upload và asset dùng chung theo manifest. |

## 3. Hoài Nam · backend

[Bảng 15 mục backend](report/evidence/5-6-manual-2026-12-18-backend-resources.csv) ghi phụ thuộc, dữ liệu cần lưu và tiêu chí xác minh từng dòng. Bốn mục backup là bốn đầu việc kiểm tra, chưa xác nhận có bốn bản sao. Hoài Nam cần xác nhận cách gắn mã C2, C5–C8.

| Tên hoặc tham chiếu | Mục đích và điều kiện dự kiến | Minh chứng và cách đối chiếu |
| --- | --- | --- |
| `ref-153b4a7d` | Mapping SQS đến Normalizer. Giữ consumer đến khi xử lý xong các lô và chốt phương án cho mọi tin lỗi. | Cấu hình mapping, trạng thái polling, lần gọi đang chạy và liên kết ở cả nguồn lẫn đích. |
| `OmniInbox-REST-API` · `prod` | Nhận yêu cầu từ CloudFront. Chờ Duy xác nhận origin và các domain mapping hết phụ thuộc. | Export stage đã lọc, integration, authorizer và access log. |
| `omni-webhook-ingest`, `omni-message-normalizer`, `omni-api-handler` | Tiếp nhận, chuẩn hóa và truy vấn tin. Chỉ dọn hàm riêng khi không còn trigger, caller và tác vụ đang chạy. | Mã băm ZIP, cấu hình đã lọc, alias, version, invocation, quyền invoke và log từng hàm. |
| `omni-inbound-queue`, `omni-inbound-dlq` | Xử lý tin chờ và cô lập tin lỗi. Rà queue chính trước DLQ. Giữ DLQ khi còn lỗi hoặc còn nguồn tham chiếu. | Đối chiếu nhiều thời điểm, số tin visible, delayed, in-flight, tuổi tin, log từng lô và kết quả xử lý lỗi. |
| `OmniWSConnections`, `OmniIdempotency`, `OmniMessages`, `OmniConversations` và `gsi-all-by-time` | Lưu kết nối, khóa chống trùng và lịch sử. Giữ đến khi mọi nguồn ghi dừng, nhóm chốt QA và xác minh khả năng phục hồi. | Đối chiếu từng bảng, GSI và các bản lưu cùng Vĩ. Rà PITR, AWS Backup, export, bản sao khác Region, thời hạn giữ và phí lưu trữ. |

## 4. Trung Nam · monitoring

[Bảng 11 tài nguyên monitoring](report/evidence/5-6-manual-2026-12-18-monitoring.csv) ghi tên đầy đủ, thứ tự dự kiến, người xác minh và vị trí ghi kết quả. Tất cả đang **KEEP**, chờ review. CloudWatch và SNS cần tiếp tục hoạt động khi nhóm đối soát lỗi.

| Tài nguyên | Điều kiện dự kiến | Minh chứng và cách đối chiếu |
| --- | --- | --- |
| `OmniInbox-DLQ-Messages-Alarm` và `OmniInbox-Normalizer-Failures-Alarm` | Chỉ dọn sau khi Hoài Nam đối chiếu queue và Trung Nam lưu lịch sử. | Details, History và actions. Hai email ngày 14/12 thuộc Normalizer. DLQ Alarm tạo ngày 17/12 chưa có minh chứng kích hoạt riêng. |
| Metric Filter `NormalizerFailures` | Alarm ngừng dùng `OmniInbox/NormalizerFailures` trước khi gỡ filter. | Đối chiếu pattern, giá trị và danh sách filter trên Log Group của Normalizer. |
| 5 Log Group `/aws/lambda/` và 2 Log Group `/aws/apigateway/` | Lưu trong hạn 7 ngày, xác nhận nguồn ghi dừng với Duy và Hoài Nam. | Xem đủ 7 tên trong CSV. Kiểm tra bản trích đọc được và không có Log Group xuất hiện lại. Kiểm kê riêng execution log nếu có. |
| SNS Topic `omni-alert-topic` | Xem xét cuối cùng khi hết publisher và thông báo đang chờ. Giữ nếu còn sử dụng chung. | ARN đã lọc, subscription đã xác nhận và thư thực nhận. Đối chiếu Topic và subscription theo ARN. |

## 5. Vĩ · bảo mật, audit và chi phí

| Tên hoặc tham chiếu | Mục đích và quyết định dự kiến | Minh chứng và cách đối chiếu |
| --- | --- | --- |
| WAF Global · `omniinbox-prod-web-acl` · `us-east-1` | Bảo vệ CloudFront. Giữ do chưa xác minh hết liên kết Amplify. | Bản lưu cấu hình, thứ tự 2 rule, số liệu E03, liên kết CloudFront và Amplify. |
| Cognito · `omniinbox-agent-pool` và `omniinbox-web-client` | Xác thực Portal. Giữ đến khi hết phiên, authorizer và tích hợp. | Đối chiếu hai tài khoản thử, callback, domain, App Client và bảo vệ chống xóa. |
| `/omniinbox/prod/webhook_secret` | Xác thực webhook. Giữ đến khi webhook và Ingest đều ngừng dùng. | Kiểm tra tên và tham chiếu với Duy, Hoài Nam. |
| `/omniinbox/prod/origin_verify_secret` | Xác thực origin. Giữ đến khi không còn tham chiếu từ CloudFront, Ingest, API và Outbound. | Đối chiếu tên Parameter và các nơi sử dụng. |
| `/omniinbox/prod/telegram_bot_token` | Phục vụ tích hợp Telegram. Giữ đến khi Duy xác nhận webhook, Outbound và các bên dùng chung đã dừng. | Đối chiếu tên và phạm vi dùng bot. Không lưu giá trị. |
| IAM Global · `omni-ingest-role`, `omni-normalizer-role`, `omni-api-role`, `omni-ws-role`, `omni-outbound-role` | Quyền thực thi Lambda. Rà từng Role sau phiên bản Lambda cuối cùng và các dịch vụ dùng chung. | Trust policy đã lọc và [bảng Role và Policy](CleanUp.md#bảng-role-và-policy). Giữ policy do AWS quản lý. |
| `omni-apigw-cloudwatch-role` | Giữ Role ghi log dùng chung của API Gateway tại Sydney và `AmazonAPIGatewayPushToCloudWatchLogs`. | Đối chiếu ARN trong API Gateway Settings ở cấp tài khoản và Region. |
| `omniinbox-prod-trail` và `aws-cloudtrail-logs-<ACCOUNT_ID>-c61a9bdc` | Audit đa vùng, Home Region Sydney. Giữ trail đến gần cuối. Bucket có thời hạn rà soát riêng. | Đối chiếu sự kiện cuối, prefix, nguồn ghi khác, bản sao, version, delete marker và multipart upload. |
| AWS Budgets · toàn tài khoản | Giữ `OmniInbox-Monthly-Budget` (10 USD/tháng) qua kỳ đối soát. Giữ nguyên `My-200$-budget` (200 USD). | Đối chiếu Bills và Cost Explorer nếu đã bật. Tách mức sử dụng mới, phí ghi nhận muộn và tài nguyên giữ lại. |

## 6. Phạm vi tách riêng

Môi trường CDK có [mục 5.7.3](report/content/5-Workshop/7-cdk-recreation/3-cleanup/_index.vi.md) riêng. Chưa đưa bất kỳ stack, tài nguyên giữ lại theo chính sách của stack hoặc phần bootstrap nào vào danh sách dọn manual. Nếu có `CDKToolkit`, bucket asset, ECR repository hay IAM Role dùng chung, Vĩ cần xác nhận các stack phụ thuộc và người theo dõi chi phí.
