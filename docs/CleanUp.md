# Bàn giao Cleanup cho môi trường manual-demo

**Phạm vi bàn giao.** Trung Nam tổng hợp danh sách tài nguyên, quan hệ phụ thuộc và cách kiểm tra cho mục 5.6. Nhóm chỉ viết và rà soát hướng dẫn Cleanup. Các bước thao tác và tiêu chí kiểm tra dưới đây là nội dung tham khảo. Nhóm không thực hiện dọn tài nguyên AWS hay thu hồi dữ liệu QA trong phạm vi này.

[Bảng tài nguyên chung](BangTaiNguyen.md) · [Danh mục minh chứng](report/evidence/README.md)

## Monitoring của Trung Nam

Bảng trong báo cáo ghi tên, mục đích, phụ thuộc, dữ liệu cần lưu, cách dọn và cách kiểm tra cho **5 Lambda Log Group, 2 API Gateway Access Log Group, 1 Metric Filter, 2 CloudWatch Alarm và 1 SNS Topic** tại Sydney. Phần 2 và 3 là kế hoạch xử lý và xác minh dùng chung cho nhóm. [Mục 5.6 tiếng Việt](report/content/5-Workshop/6-manual-cleanup/_index.vi.md) · [Section 5.6 in English](report/content/5-Workshop/6-manual-cleanup/_index.md)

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
| Nhật Anh · Duy · Vĩ | Portal, REST qua CloudFront, WebSocket và Cognito · Sydney | Phiên QA dùng chung dịch vụ | Đã lưu minh chứng và xử lý tin đang chờ | Phiên bản FE, cấu hình công khai trong manifest và kết quả E01–E05 ở bộ bàn giao nội bộ | Đăng xuất từng phiên, đóng tab, dừng proxy và gỡ cấu hình demo khỏi bản sao thử | Không có lần xin vé hay kết nối lại từ máy thử. Chạy mock không gọi Sydney | Giữ đến hết chấm và khi các owner xác nhận đã ngừng dùng |
| Nhật Anh · Duy | S3 qua CloudFront · bucket Sydney | Phát hành và khôi phục giao diện | Nhóm duyệt dọn hosting sau QA, quay video, demo, chấm bài và khi hết nhu cầu khôi phục | #15 (`ccd188e`) production, #14 (`7c272ab`) khôi phục trực tiếp, #11 (`976d013`) và #7 (`6a1d087`) lưu lịch sử ngoại tuyến | Giữ ZIP, manifest, SHA-256, cấu hình cache và bản sao metadata S3 riêng ngoài Git. Duy kiểm kê cả asset cũ, phiên bản object và dấu xóa nếu bật versioning | Nhật Anh đối chiếu từng ZIP và từng tệp với manifest. Duy và Vĩ kiểm tra hosting sau dọn | KEEP · Chờ nhóm duyệt ngày dọn và hạn lưu ngoại tuyến |

**Đối chiếu ngày 19/12/2026, 07:57 (UTC+7).** Biên bản phát hành và kiểm tra CloudFront xác nhận #15 (`ccd188e`). Có 14 đường dẫn tĩnh (`/`, `/index.html` và 12 asset), mỗi điểm `SGN50-P4` và `SYD3-P3` đạt cả `identity` và `gzip` (28/28, 0 sai lệch cache). Nhật Anh xác nhận 13/13 tệp mỗi bản khớp với manifest và giữ bốn ZIP gốc nội bộ (`#15`, `#14`, `#11`, `#7`). Không đưa gói khôi phục vào Hugo.

#15 thay `index.html`, thêm 7 asset, dùng lại 5 asset của #14 và không phát sinh dịch vụ AWS mới. Chỉ tính mỗi asset dùng chung một lần. Giữ 12 asset của #14 cho các tab đang mở và các lần khôi phục. Nếu có phê duyệt khôi phục riêng, Nhật Anh và Duy kiểm tra SHA-256, MIME và metadata #14, xác minh asset trước khi phục hồi HTML, làm mới cache của `/` và `/index.html`, rồi kiểm tra CloudFront và Portal. Giữ asset #15 trong suốt quá trình. Bản khôi phục web #14 chỉ phục hồi frontend, không khôi phục cấu hình WAF.

## Backend của Hoài Nam

[Bảng quyết định cho 15 mục backend](report/evidence/5-6-manual-2026-12-18-backend-resources.csv) · Sydney, stage `prod`, ngày 18/12/2026. Toàn bộ đang **KEEP**, chờ review. Bảng gồm một mapping, một REST API, ba Lambda, hai queue, bốn bảng và bốn mục kiểm tra backup. Các giá trị `ref-…` và `[api]` là tham chiếu đã ẩn danh. Hoài Nam đối chiếu ID/ARN với inventory của Vĩ và cấu hình hiện hành trước khi thao tác.

C2 và C5–C8 là phạm vi bàn giao chung. Số thứ tự bên dưới thể hiện phụ thuộc, còn cách gắn từng mã chờ nhóm xác nhận. Trước khi dọn, chốt người duyệt, lý do, hạn giữ và người kiểm tra từng dòng. Lưu cấu hình đã lọc, hash ZIP, export stage, metrics, log, chi phí và bằng chứng G1–G3. Vĩ kiểm tra khả năng khôi phục dữ liệu cần giữ trước mọi thao tác mất dữ liệu. Bản sao nghiệp vụ và bí mật được lưu ngoài Git.

1. **Ngừng nguồn vào.** Nhật Anh chốt client, Duy chốt webhook Telegram, WS, outbound và edge, Hoài Nam chốt REST, simulator, lịch và producer khác. Xác minh không còn nguồn gọi mới, đối chiếu từng request đang chạy, timeout và retry. Giữ consumer cần thiết cho xử lý đã được phê duyệt. Cách ly SENDING/UNKNOWN, không phát lại tự động.
2. **Chốt hàng đợi trước khi gỡ mapping.** Kiểm tra visible, delayed, in-flight, tuổi tin và DLQ ở nhiều thời điểm, đối chiếu kết quả xử lý từng lô và lỗi từng record. Không kết luận từ queue rỗng xấp xỉ, thiếu log hoặc thiếu metric. Nếu còn pending, dừng để chốt quyết định bảo lưu và xử lý trước hạn 4/14 ngày. Không purge hoặc tự redrive. Khi đã chốt, ngừng polling mapping ref-153b4a7d, chờ trạng thái Disabled và xác minh mọi invocation cũ đã kết thúc trước khi gỡ mapping. Xác nhận không còn mapping trỏ tới queue hoặc Normalizer.
3. **REST và Lambda.** Sau khi Duy xác nhận không còn origin phụ thuộc, kiểm tra domain mapping và stage khác của `OmniInbox-REST-API` (tham chiếu `[api]` trong CSV). Chỉ gỡ đúng association, stage, integration và API đã duyệt. Không xóa pool Cognito hoặc resource shared. Kiểm tra quyền invoke mồ côi. Gỡ ba hàm của Hoài Nam sau khi không còn trigger, caller hay writer hoạt động. Duy quyết định WS và Outbound. Không xóa role khi còn Lambda dùng.
4. **SQS.** Sau khi Ingest, mapping, retry và tác vụ chuyển tin đã chốt, kiểm tra các source khác của DLQ và policy. Gỡ queue chính omni-inbound-queue trước. Chỉ xét omni-inbound-dlq sau khi chốt từng lỗi, bản lưu và không còn source tham chiếu. Kiểm tra lại inventory cả hai.
5. **DynamoDB.** Xác nhận toàn bộ client và writer kể cả WS và Outbound đã dừng. Chốt lưu lịch sử, khóa dedup và vé. Với từng bảng kiểm tra PITR, recovery point, AWS Backup, export và bản sao ngoài vùng. Không coi TTL hoặc PITR là bản lưu độc lập. Giữ bảng khi chưa xác minh bản cần giữ. Khi được duyệt, xử lý OmniWSConnections, OmniIdempotency rồi OmniMessages và OmniConversations. GSI gsi-all-by-time đi theo bảng mẹ. Đối chiếu lại bản sao còn tính phí và lịch hết hạn riêng.
6. **Logs, IAM và kiểm tra sau cùng.** Trung Nam chốt log /aws/lambda và API lưu 7 ngày, dashboard, filter, alarms và subscription. Bảo lưu trước khi hết hạn. Vĩ đối chiếu role, policy, grant, SSM, KMS, pool và WAF, Duy đối chiếu CF/S3. Chỉ owner xử lý tài nguyên dùng chung sau phụ thuộc cuối. Kiểm tra lại inventory theo vùng và Global, backup, log, lưu trữ và Billing sau độ trễ cập nhật. Ghi rõ tồn dư, chủ sở hữu, ngày xem lại và chênh lệch chi phí. Nếu thao tác không rõ kết quả, đọc trạng thái trước khi quyết định, không lặp mù.

## Tích hợp, hosting và nguồn ghi log của Duy

Duy đối chiếu ba nguồn dưới đây với Hoài Nam trước khi bàn giao cho Trung Nam. Lưu cấu hình đã che thông tin nhạy cảm, thời điểm sự kiện cuối và kết quả đối chiếu. Khoảng chờ **2–5 phút** do Duy đề xuất chỉ để quan sát log đến muộn. Nếu còn sự kiện mới, giữ Log Group và kiểm tra lại nguồn ghi.

| Nguồn | Điều kiện dự kiến | Cách xác minh |
|---|---|---|
| Telegram và Ingest | Ngừng nhận tin mới từ `/prod/webhook/telegram` trước khi ngừng phân phối. Đối chiếu cập nhật đang chờ và phản hồi chưa hoàn tất. | Bản ghi `getWebhookInfo` đã lọc có URL trống, số cập nhật chờ bằng 0 và Ingest không nhận tin mới. Không mặc định bỏ tin đang chờ. |
| `OmniInbox-WebSocket-API` · `zfvwpb2tz1/prod` | Sau khi đóng Portal và Simulator, chờ Normalizer và API Handler ngừng gửi qua `WS_ENDPOINT`. Đối chiếu ba route `$connect`, `$disconnect`, `$default` với `omni-ws-handler`. | Kiểm tra stage và integration trước Lambda. Đối chiếu access log, execution log nếu có và log Lambda. Rà các quyền `ManageConnections` cùng Vĩ. |
| `omni-outbound-sender` | Chờ phản hồi cuối, CloudFront ngừng chuyển tiếp và REST API ngừng gọi qua `POST /messages/reply`. | Đối chiếu integration, quyền invoke và sự kiện cuối trong log Outbound trước khi bàn giao các bảng DynamoDB. |

**Hosting.** Distribution `OmniInbox-Manual` (`E39MR637G1IOL4`) dùng OAC cho S3 riêng tư và chuyển `/prod/*` đến REST API. Đối chiếu liên kết WAF với Vĩ khi distribution đã ngừng phục vụ. Chỉ xem xét dọn OAC khi không còn distribution tham chiếu. Kiểm kê phiên bản và delete marker trong `omniinbox-frontend-sydney-k7m2` theo danh sách build ở trên. CloudFront Free vẫn là đề xuất. Theo bàn giao của Duy, WAF có metric ở `us-east-1` và chưa cấu hình đích ghi log riêng.

## Tài nguyên và quyết định giữ theo bàn giao của Vĩ

Ngày 19/12/2026, Vĩ bàn giao cấu hình sau cho môi trường Sydney. Tài nguyên dùng chung và tài nguyên chưa xác minh hết liên kết đều được ghi **giữ**.

1. **AWS WAF · Global (`us-east-1`).** Web ACL `omniinbox-prod-web-acl` gồm `omniinbox-rate-limit-ip` và `AWS-AWSManagedRulesCommonRuleSet`. Lưu thứ tự, hành động và số liệu đã lọc. Vĩ xác nhận liên kết CloudFront nhưng chưa đủ quyền liệt kê liên kết Amplify. **Giữ Web ACL** cho đến khi xác minh cả hai. Việc gỡ liên kết CloudFront chưa đủ để kết luận Web ACL chỉ dùng cho demo. Giữ nhóm quy tắc do AWS quản lý.
2. **Cognito.** Hai tài khoản thử `agent.minh@omniinbox.local` và `agent.lan@omniinbox.local` đều ở trạng thái `Confirmed`. Lưu minh chứng đăng nhập và phân quyền đã lọc. Sau khi đóng phiên Portal, đối chiếu tài khoản, App Client `omniinbox-web-client`, callback và các tích hợp. Kiểm tra authorizer, Lambda, domain và bảo vệ chống xóa trước khi xem xét User Pool `omniinbox-agent-pool`. Kiểm tra lại danh sách Users, App Clients và User Pools.
3. **SSM Parameter Store.** Chỉ ghi tên và nơi sử dụng dưới `/omniinbox/prod/`. Giữ `webhook_secret` đến khi cả webhook và Ingest dừng. Giữ `origin_verify_secret` đến khi gỡ liên kết origin và Ingest, API, Outbound ngừng sử dụng. Giữ `telegram_bot_token` đến khi webhook và Outbound dừng. Duy xác nhận phạm vi dùng chung của bot. Đối chiếu lại từng đường dẫn với Vĩ.
4. **IAM.** Năm Role Lambda trong bảng dưới có inline policy tương ứng và cùng gắn `AWSLambdaBasicExecutionRole`. Lưu trust policy đã lọc và danh sách liên kết. Chỉ xem xét Role riêng khi không còn phiên bản Lambda hoặc dịch vụ nào tham chiếu. **Giữ `omni-apigw-cloudwatch-role` cùng `AmazonAPIGatewayPushToCloudWatchLogs`** vì API Gateway Settings tại Sydney dùng Role ở cấp tài khoản và Region. Đối chiếu ARN trong Settings. Giữ các policy do AWS quản lý.
5. **CloudTrail và S3 audit.** `omniinbox-prod-trail` có Home Region Sydney, ghi đa vùng và đang ở trạng thái `Logging` khi bàn giao. Giữ trail đến gần cuối quy trình dự kiến. Kiểm tra sự kiện cuối đã đến S3, nguồn ghi khác và khả năng đọc bản lưu. [Xóa trail vẫn giữ log trong S3](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-delete-trails-console.html). **Giữ** `aws-cloudtrail-logs-<ACCOUNT_ID>-c61a9bdc` đến hạn rà soát. Bucket chưa có quy tắc Lifecycle. Versioning và Object Lock đang tắt. Rà prefix dùng chung, bản sao, phiên bản cũ, delete marker và multipart upload chưa hoàn tất.
6. **AWS Budgets.** Vĩ xác nhận đã tạo `OmniInbox-Monthly-Budget` ngày 19/12/2026. Ngân sách **10 USD/tháng** tính chi phí thực tế toàn tài khoản, loại trừ Credit. Email nhận cảnh báo đã xác thực. Hai ngưỡng là 80% (8 USD) và 100% (10 USD). Không có Budget Actions tự dừng dịch vụ. Giữ đến khi đối soát xong. **Giữ nguyên** `My-200$-budget` (200 USD) của tài khoản. Đối chiếu cả hai tên trong Budgets.

**Mốc đối soát đề xuất.** T0 là mốc giả định sau demo, chấm bài và khi hết nhu cầu khôi phục. Nhóm chỉ lập kế hoạch, không đặt lịch xóa.

| Mốc | Nội dung đối soát |
|---|---|
| Trước T0 | Lưu minh chứng trong hạn log 7 ngày và ghi chi phí theo ngày, dịch vụ, Region. |
| T0 + 24 giờ và 48 giờ | Vĩ và Trung Nam đối chiếu Bills và Cost Explorer nếu đã bật. Tách phí cập nhật muộn khỏi mức sử dụng mới. |
| T0 + 7 ngày | Hoài Nam và Vĩ rà backup, bản xuất và nhu cầu phục hồi của demo. |
| T0 + 30 ngày | Vĩ rà thời hạn audit, nguồn ghi và yêu cầu giữ thêm. |
| Hóa đơn cuối kỳ | Tách chi phí demo, tài nguyên chủ động giữ và phần khác trong tài khoản. Đối chiếu kỳ sau nếu còn bản lưu. |

### Bảng Role và Policy

| IAM Role | Policy |
| --- | --- |
| `omni-ingest-role` | `omni-ingest-permissions` |
| `omni-normalizer-role` | `omni-normalizer-permissions` |
| `omni-api-role` | `omni-api-permissions` |
| `omni-ws-role` | `omni-ws-permissions` |
| `omni-outbound-role` | `omni-outbound-permissions` |
| `omni-apigw-cloudwatch-role` | `AmazonAPIGatewayPushToCloudWatchLogs` |

## Trạng thái bàn giao và nội dung cần đối chiếu

| Owner | Nội dung cần bàn giao | Đang chờ |
| --- | --- | --- |
| Hoài Nam | Đã bàn giao trình tự và 15 dòng quyết định backend ở trên. | Đối chiếu C2, C5–C8 với từng bước thực tế và xác nhận bước nào dùng chung với Duy hoặc Vĩ. |
| Duy | Đã bàn giao Telegram, WebSocket, hai Lambda, CloudFront, OAC, S3 hosting và mốc ngừng log. | Dùng bản #15, rollback #14 theo cập nhật của Nhật Anh. #11 và #7 là lịch sử. Xác nhận phạm vi dùng chung của bot và OAC khi rà kế hoạch. |
| Nhật Anh | Đã xác nhận vai trò bốn bản #15, #14, #11 và #7 cùng kết quả kiểm tra CloudFront. | Chờ nhóm chốt thời điểm ngừng endpoint manual, hạn lưu bản ngoại tuyến và ngày được phép dọn hosting. |
| Vĩ | Đã bàn giao WAF, Cognito, SSM, CloudTrail, S3, IAM và hai Budget. | Giữ Role ghi log của API Gateway. Liên kết Amplify chưa được xác minh. Các mốc giữ backup và audit là đề xuất. |

### Checklist trước khi nhóm duyệt

[Bảng tài nguyên chung](BangTaiNguyen.md) ghi phạm vi từng người, quyết định dự kiến và cách xác minh. Các bảng CSV ở trên giữ chi tiết 11 tài nguyên monitoring và 15 mục backend. Nhóm chưa thực hiện Cleanup.

- [ ] Nhật Anh rà bốn bản phát hành, thời hạn giữ bản offline và nhật ký 9 bản ghi R3. Việc thu hồi QA cần được duyệt riêng.
- [ ] Duy xác nhận phạm vi dùng bot và OAC, các liên kết với REST, thời điểm ngừng nguồn gửi và thứ tự bàn giao log.
- [ ] Hoài Nam đối chiếu mã C2, C5–C8, các tác vụ đang xử lý và chính sách giữ backup cùng Vĩ.
- [ ] Vĩ rà liên kết Amplify của Web ACL, các Role dùng chung, thời hạn audit và phần chi phí cần theo dõi tiếp.
- [ ] Trung Nam đối chiếu hai bản VI/EN với từng quyết định, kiểm tra minh chứng đã lọc và ghi lại các mục cần xem lại trước khi chuyển sang phần CDK.

**Phạm vi CDK.** Stack, tài nguyên giữ lại theo chính sách của stack và phần bootstrap thuộc [mục 5.7.3](report/content/5-Workshop/7-cdk-recreation/3-cleanup/_index.vi.md). Nếu có `CDKToolkit`, bucket chứa asset, ECR repository hay IAM Role dùng chung, nhóm giữ nguyên để kiểm tra phụ thuộc và chi phí riêng.

### Tiêu chí xác minh nếu có đợt dọn được duyệt sau này

Đối chiếu tên hoặc ARN trong Console của từng dịch vụ với bảng tài nguyên. Kiểm tra bổ sung theo tag, các nguồn ghi còn hoạt động, Log Group được tạo lại, bản sao lưu, object version, delete marker và chi phí sau khi Billing cập nhật. Tổng phí tháng có thể gồm cả mức sử dụng trước T0.

Mỗi kết quả cần có tham chiếu tài nguyên, người kiểm tra, thời điểm kèm múi giờ, trạng thái thực tế và liên kết minh chứng đã lọc. Với tài nguyên còn giữ, ghi thêm lý do, người quản lý, hạn xem lại và chi phí dự kiến. Các tiêu chí trên chưa được đánh dấu hoàn thành.
