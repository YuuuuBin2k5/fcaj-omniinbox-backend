# Bàn giao Cleanup cho môi trường manual-demo

**Phạm vi bàn giao.** Trung Nam tổng hợp danh sách tài nguyên, quan hệ phụ thuộc và cách kiểm tra cho mục 5.6. Nhóm chỉ viết và rà soát hướng dẫn Cleanup. Các bước thao tác và tiêu chí kiểm tra dưới đây là nội dung tham khảo. Nhóm không thực hiện dọn tài nguyên AWS hay thu hồi dữ liệu QA trong phạm vi này.

## Monitoring của Trung Nam

Bảng trong báo cáo ghi tên, mục đích, phụ thuộc, dữ liệu cần lưu, cách dọn và cách kiểm tra cho **5 Lambda Log Group, 2 API Gateway Access Log Group, 1 Metric Filter, 2 CloudWatch Alarm và 1 SNS Topic** tại Sydney. Phần 2 và 3 là hướng dẫn thao tác dùng chung cho nhóm. [Mục 5.6 tiếng Việt](report/content/5-Workshop/6-manual-cleanup/_index.vi.md) · [Section 5.6 in English](report/content/5-Workshop/6-manual-cleanup/_index.md)

[Bảng theo dõi 11 tài nguyên monitoring](report/evidence/5-6-manual-2026-12-18-monitoring.csv). Tất cả đang giữ để phục vụ demo và chờ duyệt. Thứ tự trong bảng là thứ tự xử lý riêng của monitoring. Khi dọn, ghi ngày xem lại, người kiểm tra, thời điểm kèm múi giờ, kết quả và minh chứng đã lọc cho từng dòng.

- **Trước khi dừng nguồn ghi**, lưu riêng R1810 và R1809, hai email Normalizer ngày 14/12 và lịch sử Alarm. DLQ Alarm tạo ngày 17/12 vẫn cần kiểm chứng riêng.
- **Trước khi kết thúc QA**, giữ nguyên chín bản ghi R3 của ba hội thoại WebChat tại Sydney. Nhật Anh giữ nhật ký tạo dữ liệu và phụ trách thu hồi. R1812 đạt 17/17. Sau lần retry duy nhất, MF-06 giữ mã tin gốc, trạng thái `SENT`, hội thoại `IN_PROGRESS`, phiên bản 3 và 0 tin chưa đọc. Hai ca MF-11 giữ nguyên. Đã lưu minh chứng trước và sau retry. Không chạy lại MF-06. Không tạo lại dữ liệu hoặc dùng ba ca này để quay. Chỉ thu hồi khi có phê duyệt riêng và đã đối chiếu đúng chín khóa với nhật ký. [MF-08 Legacy](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/89b774724c8cf9a651e4a56867a8bbb165394a35/docs/report/evidence/5-4-1-manual-2026-12-18-legacy-7c272ab.md) đã đạt. Giữ hội thoại ngày 15/12 ở `version=1` đến khi chốt QA. Bỏ phân công sẽ tăng phiên bản và không tái tạo được trạng thái thiếu `version`.
- **MF-10 · GAP C (PARTIAL).** Giữ bản trích log đã lọc ngày 18/12 từ 06:02 đến 06:04 UTC. Hoài Nam đối chiếu DynamoDB lúc 22:02:41–22:02:44 (UTC+7), ghi nhận hai tin vào, một tin đi, `version=4` và `unreadCount=1`. Ảnh lúc 20:06 cho thấy lịch sử Portal. Hai mốc cách nhau 627 ms do Nhật Anh báo chưa có khóa nối trực tiếp hai lần xử lý với cùng hội thoại. Chưa chứng minh thứ tự ghi. Hoài Nam và Duy xác minh riêng. Không dùng ba ca R3 để tái hiện GAP C.
- **Trước khi dọn hosting**, xác nhận đã kết thúc QA, quay video, demo, chấm bài và nhu cầu khôi phục. Đối chiếu lại bản đang phục vụ với biên bản bên dưới nếu có lần phát hành mới.

## Frontend của Nhật Anh

Nhật Anh quản lý phiên thử và bản lưu, không sở hữu tài nguyên AWS riêng trong phạm vi frontend. Nhóm vẫn cần endpoint manual cho việc kiểm tra lại khi cần, video và thời gian chấm. Chưa bàn giao quyền dọn hosting. Sau khi kết thúc, ghi giờ ngừng, người xác nhận và quyết định cuối vào cột trạng thái.

| Owner | Phụ thuộc · môi trường | Mục đích | Điều kiện dọn | Dữ liệu cần lưu · nơi lưu | Cách xử lý | Cách xác minh | Trạng thái · thời điểm · minh chứng |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Nhật Anh · Hoài Nam | Simulator và Ingest · Sydney | Gửi WebChat, Shopee, Zalo mô phỏng | Kết thúc lượt QA, đối chiếu yêu cầu chưa rõ kết quả | Hai CSV gửi và nhận, giờ dừng trong bộ minh chứng R1810 | Dừng đo và xuất CSV, ngừng tiến trình thử. Owner Ingest kiểm tra cờ phía máy chủ | Tải lại cấu hình, kiểm tra `ALLOW_SIMULATOR=false` và `REQUIRE_SIMULATOR_AUTH=true` | Sau R1810, 18/12/2026 lúc 18:45:20 UTC+7, Nhật Anh đã đối chiếu hai cờ. Cần kiểm tra lại khi dọn |
| Nhật Anh · Duy · Vi | Portal, REST qua CloudFront, WebSocket và Cognito · Sydney | Phiên QA dùng chung dịch vụ | Đã lưu minh chứng và xử lý tin đang chờ | Phiên bản FE, cấu hình công khai trong manifest và kết quả E01–E05 ở bộ bàn giao nội bộ | Đăng xuất từng phiên, đóng tab, dừng proxy và gỡ cấu hình demo khỏi bản sao thử | Không có lần xin vé hay kết nối lại từ máy thử. Chạy mock không gọi Sydney | Giữ đến hết chấm và khi các owner xác nhận đã ngừng dùng |
| Nhật Anh · Duy | S3 qua CloudFront · bucket Sydney | Phát hành và khôi phục giao diện | Nhóm duyệt dọn hosting sau QA, quay video, demo, chấm bài và khi hết nhu cầu khôi phục | #15 (`ccd188e`) production, #14 (`7c272ab`) khôi phục trực tiếp, #11 (`976d013`) và #7 (`6a1d087`) lưu lịch sử ngoại tuyến | Giữ ZIP, manifest, SHA-256, cấu hình cache và bản sao metadata S3 riêng ngoài Git. Duy kiểm kê cả asset cũ, phiên bản object và dấu xóa nếu bật versioning | Nhật Anh đối chiếu từng ZIP và từng tệp với manifest. Duy và Vi kiểm tra hosting sau dọn | KEEP · Chờ nhóm duyệt ngày dọn và hạn lưu ngoại tuyến |

**Đối chiếu ngày 19/12/2026, 07:57 (UTC+7).** Biên bản phát hành và kiểm tra CloudFront xác nhận #15 (`ccd188e`). Có 14 đường dẫn tĩnh (`/`, `/index.html` và 12 asset), mỗi điểm `SGN50-P4` và `SYD3-P3` đạt cả `identity` và `gzip` (28/28, 0 sai lệch cache). Nhật Anh xác nhận 13/13 tệp mỗi bản khớp với manifest và giữ bốn ZIP gốc nội bộ (`#15`, `#14`, `#11`, `#7`). Không đưa gói khôi phục vào Hugo.

#15 thay `index.html`, thêm 7 asset, dùng lại 5 asset của #14 và không phát sinh dịch vụ AWS mới. Chỉ tính mỗi asset dùng chung một lần. Giữ 12 asset của #14 cho các tab đang mở và các lần khôi phục. Nếu có phê duyệt khôi phục riêng, Nhật Anh và Duy kiểm tra SHA-256, MIME và metadata #14, xác minh asset trước khi phục hồi HTML, làm mới cache của `/` và `/index.html`, rồi kiểm tra CloudFront và Portal. Giữ asset #15 trong suốt quá trình. Bản khôi phục web #14 chỉ phục hồi frontend, không khôi phục cấu hình WAF.

## Backend của Hoài Nam

[Bảng quyết định cho 15 mục backend](report/evidence/5-6-manual-2026-12-18-backend-resources.csv) · Sydney, stage `prod`, ngày 18/12/2026. Toàn bộ đang **KEEP**, chờ review. Bảng gồm một mapping, một REST API, ba Lambda, hai queue, bốn bảng và bốn mục kiểm tra backup. Các giá trị `ref-…` và `[api]` là tham chiếu đã ẩn danh. Hoài Nam đối chiếu ID/ARN với inventory của Vi và cấu hình hiện hành trước khi thao tác.

C2 và C5–C8 là phạm vi bàn giao chung. Số thứ tự bên dưới thể hiện phụ thuộc, còn cách gắn từng mã chờ nhóm xác nhận. Trước khi dọn, chốt người duyệt, lý do, hạn giữ và người kiểm tra từng dòng. Lưu cấu hình đã lọc, hash ZIP, export stage, metrics, log, chi phí và bằng chứng G1–G3. Vi kiểm tra khả năng khôi phục dữ liệu cần giữ trước mọi thao tác mất dữ liệu. Bản sao nghiệp vụ và bí mật được lưu ngoài Git.

1. **Ngừng nguồn vào.** Nhật Anh chốt client, Duy chốt webhook Telegram, WS, outbound và edge, Hoài Nam chốt REST, simulator, lịch và producer khác. Xác minh không còn nguồn gọi mới, đối chiếu từng request đang chạy, timeout và retry. Giữ consumer cần thiết cho xử lý đã được phê duyệt. Cách ly SENDING/UNKNOWN, không phát lại tự động.
2. **Chốt hàng đợi trước khi gỡ mapping.** Kiểm tra visible, delayed, in-flight, tuổi tin và DLQ ở nhiều thời điểm, đối chiếu kết quả xử lý từng lô và lỗi từng record. Không kết luận từ queue rỗng xấp xỉ, thiếu log hoặc thiếu metric. Nếu còn pending, dừng để chốt quyết định bảo lưu và xử lý trước hạn 4/14 ngày. Không purge hoặc tự redrive. Khi đã chốt, ngừng polling mapping ref-153b4a7d, chờ trạng thái Disabled và xác minh mọi invocation cũ đã kết thúc trước khi gỡ mapping. Xác nhận không còn mapping trỏ tới queue hoặc Normalizer.
3. **REST và Lambda.** Sau khi Duy xác nhận không còn origin phụ thuộc, kiểm tra domain mapping và stage khác của [api]. Chỉ gỡ đúng association, stage, integration và API đã duyệt. Không xóa pool Cognito hoặc resource shared. Kiểm tra quyền invoke mồ côi. Gỡ ba hàm của Hoài Nam sau khi không còn trigger, caller hay writer hoạt động. Duy quyết định WS và Outbound. Không xóa role khi còn Lambda dùng.
4. **SQS.** Sau khi Ingest, mapping, retry và tác vụ chuyển tin đã chốt, kiểm tra các source khác của DLQ và policy. Gỡ queue chính omni-inbound-queue trước. Chỉ xét omni-inbound-dlq sau khi chốt từng lỗi, bản lưu và không còn source tham chiếu. Kiểm tra lại inventory cả hai.
5. **DynamoDB.** Xác nhận toàn bộ client và writer kể cả WS và Outbound đã dừng. Chốt lưu lịch sử, khóa dedup và vé. Với từng bảng kiểm tra PITR, recovery point, AWS Backup, export và bản sao ngoài vùng. Không coi TTL hoặc PITR là bản lưu độc lập. Giữ bảng khi chưa xác minh bản cần giữ. Khi được duyệt, xử lý OmniWSConnections, OmniIdempotency rồi OmniMessages và OmniConversations. GSI gsi-all-by-time đi theo bảng mẹ. Đối chiếu lại bản sao còn tính phí và lịch hết hạn riêng.
6. **Logs, IAM và kiểm tra sau cùng.** Trung Nam chốt log /aws/lambda và API lưu 7 ngày, dashboard, filter, alarms và subscription. Bảo lưu trước khi hết hạn. Vi đối chiếu role, policy, grant, SSM, KMS, pool và WAF, Duy đối chiếu CF/S3. Chỉ owner xử lý tài nguyên dùng chung sau phụ thuộc cuối. Kiểm tra lại inventory theo vùng và Global, backup, log, lưu trữ và Billing sau độ trễ cập nhật. Ghi rõ tồn dư, chủ sở hữu, ngày xem lại và chênh lệch chi phí. Nếu thao tác không rõ kết quả, đọc trạng thái trước khi quyết định, không lặp mù.

## Tài nguyên do Vi phụ trách

Vi bàn giao danh sách theo tài liệu triển khai. Đối chiếu lại tài khoản và ARN trước khi dọn. Tài nguyên theo vùng ở Sydney (`ap-southeast-2`). Với WAF bảo vệ CloudFront, chọn **Global** (`us-east-1`). Thứ tự dưới đây chỉ áp dụng cho phần Vi. Nếu còn dịch vụ phụ thuộc hoặc chưa hết hạn lưu, giữ tài nguyên và ghi ngày kiểm tra lại.

1. **AWS WAF.** Cùng Duy lưu cấu hình Web ACL `omniinbox-prod-web-acl` và hai rule `omniinbox-rate-limit-ip`, `AWS-AWSManagedRulesCommonRuleSet`. Sau khi ngừng phân phối demo, gỡ liên kết với CloudFront. Kiểm tra không còn liên kết khác trước khi xóa Web ACL. Kiểm tra lại danh sách Web ACL ở Global.
2. **Amazon Cognito.** Sau khi đóng phiên Portal và dọn API Gateway cùng Lambda phụ thuộc, kiểm tra User Pool `omniinbox-agent-pool`, App Client `omniinbox-web-client` và hai tài khoản thử `agent.minh@omniinbox.local` và `agent.lan@omniinbox.local`. Lưu cấu hình đăng nhập và phân quyền đã lọc. Chỉ dọn tài khoản thử và App Client đã duyệt. Chỉ xóa pool nếu dành riêng cho demo. Kiểm tra lại danh sách pool và các client còn giữ.
3. **SSM Parameter Store.** Chờ Lambda, CloudFront và Telegram webhook ngừng sử dụng các tham số. Đối chiếu `/omniinbox/prod/webhook_secret`, `/omniinbox/prod/origin_verify_secret` và `/omniinbox/prod/telegram_bot_token` với Duy. Chỉ lưu tên và nơi sử dụng. Sau khi xóa các tham số được duyệt, tìm lại từng đường dẫn.
4. **AWS CloudTrail.** Giữ `omniinbox-prod-trail` trong các bước trên. Gần cuối đợt dọn, xác minh phạm vi trail, sự kiện cuối đã tới S3, khả năng đọc bản lưu và hạn giữ audit. Chỉ xóa trail riêng khi được duyệt và kiểm tra lại danh sách trail.
5. **Amazon S3.** Xóa trail không xóa log trong bucket. Đối chiếu bucket đích `aws-cloudtrail-logs-<ACCOUNT_ID>-c61a9bdc` với cấu hình đã lưu. Chỉ dọn bucket riêng khi hết hạn giữ và không còn nguồn ghi. Kiểm kê object, version và delete marker trước khi dọn. Kiểm tra lại bucket hoặc ghi hạn giữ phần còn lại. [Hướng dẫn CloudTrail](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-delete-trails-console.html)
6. **IAM.** Lưu quan hệ Role và Policy trong bảng dưới đây. Sau khi dịch vụ cuối cùng ngừng sử dụng, xóa inline policy của Role riêng đã duyệt, gỡ liên kết với managed policy rồi xóa Role. Kiểm tra riêng `omni-apigw-cloudwatch-role` vì API Gateway có thể dùng chung Role này. Chỉ gỡ liên kết với AWS managed policy `AmazonAPIGatewayPushToCloudWatchLogs`. Kiểm tra lại Role và quyền của dịch vụ còn giữ.
7. **AWS Budgets.** Mức **10 USD/tháng** là dự kiến, chưa xác nhận đã tạo Budget. Sau khi đối chiếu chi phí phát sinh cuối cùng trong Billing, kiểm tra danh sách Budgets. Nếu có Budget riêng đã được duyệt dọn, lưu cấu hình cảnh báo, xóa và kiểm tra lại. Nếu không có, ghi kết quả kiểm tra.

| IAM Role | Policy |
| --- | --- |
| `omni-ingest-role` | `omni-ingest-permissions` |
| `omni-normalizer-role` | `omni-normalizer-permissions` |
| `omni-api-role` | `omni-api-permissions` |
| `omni-ws-role` | `omni-ws-permissions` |
| `omni-outbound-role` | `omni-outbound-permissions` |
| `omni-apigw-cloudwatch-role` | `AmazonAPIGatewayPushToCloudWatchLogs` |

## Phần cần các owner bổ sung

| Owner | Nội dung cần bàn giao | Đang chờ |
| --- | --- | --- |
| Hoài Nam | Đã bàn giao trình tự và 15 dòng quyết định backend ở trên. | Đối chiếu C2, C5–C8 với từng bước thực tế và xác nhận bước nào dùng chung với Duy hoặc Vi. |
| Duy | Telegram webhook/bot, WebSocket, outbound, S3 hosting và các phiên bản object, CloudFront/OAC. Phối hợp Vi về WAF. | Xác nhận thời điểm ngừng ghi log, tài nguyên nào dùng chung và bản build nào cần giữ cho Nhật Anh. |
| Nhật Anh | Đã xác nhận vai trò bốn bản #15, #14, #11 và #7 cùng kết quả kiểm tra CloudFront. | Chờ nhóm chốt thời điểm ngừng endpoint manual, hạn lưu bản ngoại tuyến và ngày được phép dọn hosting. |
| Vi | Đã bàn giao WAF, Cognito, SSM, CloudTrail, S3, sáu IAM Role và Budget dự kiến. | Xác nhận Budget có tồn tại, phạm vi dùng chung của Role API Gateway, hạn giữ audit và backup, kỳ đối chiếu Billing với nhóm. |

### Mẫu điền

Thêm một dòng cho từng tài nguyên hoặc phụ thuộc mình quản lý. Với tài nguyên dùng chung, ghi rõ người còn sử dụng và lý do giữ. Với ARN hoặc minh chứng nội bộ, có thể dẫn đến ledger có quyền truy cập phù hợp. Chỉ ghi tên parameter và mục đích. Che endpoint cá nhân và các giá trị bí mật.

| Owner · mã bước nếu đã chốt | Tên/ID hoặc tham chiếu ARN · Region | Mục đích · dùng riêng/chung | Phụ thuộc và điều kiện được dọn | Dữ liệu cần lưu · nơi lưu | Giữ đến khi nào hoặc các thao tác dọn | Cách xác minh sau dọn | Trạng thái · thời điểm · người kiểm tra · evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| *Owner điền* | | | | | | | Chờ review |

Khi mỗi owner đã điền, Trung Nam ghép thứ tự phụ thuộc, đối chiếu các tài nguyên giao nhau và cập nhật hai bản 5.6. Khi rà soát cuối cùng, ghi rõ tài nguyên giữ lại có chủ đích, bản sao lưu, object version và chi phí có thể tiếp tục phát sinh.
