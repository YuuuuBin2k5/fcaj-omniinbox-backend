# Quy ước làm việc & Phân công nhóm (`team-conventions.md`)

Tài liệu này ghi các quy tắc chung để cả 5 thành viên phối hợp code và dựng AWS, theo [GuideTeam.md](./GuideTeam.md) và các guide cá nhân mới. Thứ tự chung: làm thủ công → ghi tài nguyên/ảnh xuyên suốt → demo/kiểm thử/đo baseline rồi tối ưu → hoàn thiện hướng dẫn clean-up → CDK ở môi trường riêng; các mốc “Ngày” chỉ gợi ý thời lượng.

---

## 1. Quy ước Git & Pull Request

- **Nhánh làm việc:** Luôn tách nhánh mới từ `main`, không push thẳng lên `main`.
  - Tính năng mới: `feat/<mo-ta-ngan>`
  - Sửa lỗi: `fix/<mo-ta-ngan>`
  - Tài liệu / cấu hình: `docs/<mo-ta-ngan>` hoặc `chore/<mo-ta-ngan>`
- **Commit message:** Dùng tiền tố rõ nghĩa như `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`.
- **Kiểm tra trước khi mở PR mã nguồn:** Chạy `npm.cmd run check` trong thư mục `fcaj-omniinbox-backend/`. Bộ test hiện có kiểm tra mã repo, không thay cho kiểm thử bản manual hoặc các đoạn code trong guide.
- **Không commit file tạm:** Thư mục `dist/`, `node_modules/`, file `.zip` và `.env.local` đều đã nằm trong [.gitignore](../.gitignore). Nếu build thử `package:core` ở máy thì xóa `dist/` trước khi commit.

---

## 2. Quy ước viết code AWS Lambda trong repo

Mã nguồn hàm trong repo nằm tại `functions/<ten-ham>/index.mjs`. Khi đồng bộ với guide mới, cập nhật kiểm tra tự động và cách đóng gói tương ứng; xem [setup-and-test.md](./setup-and-test.md):

1. **ESM Node.js 22.x (`index.mjs`):** Ingest/API/outbound và AI nếu bật cần đóng gói thêm `origin-guard.mjs` cùng SDK theo guide Hoài Nam/Duy. Không coi ZIP một file hoặc copy riêng `index.mjs` là đủ cho các hàm này. Normalizer và WS handler không dùng origin guard.
2. **Tách `createHandler(deps = {})` khi bảo trì mã repo:** Giữ khả năng truyền mock DynamoDB/SQS/SSM/fetch để test offline, đồng thời export `handler` cho Lambda. Code mẫu guide export `handler` trực tiếp nên cần kiểm thử riêng trước khi ghép vào bộ test repo.
3. **Không chứa dữ liệu nhạy cảm hay model đã ngừng hỗ trợ:** Tuyệt đối không ghi token Telegram, khóa AWS hay model Claude 3 Haiku đã ngừng hỗ trợ vào code.
4. **Comment đúng chỗ cần thiết:** Viết comment tiếng Việt ngắn gọn ở chỗ dễ nhầm (ví dụ khóa idempotency phải kèm `chat.id`, quan hệ giữa khóa/timeout/visibility hoặc xử lý retry). Thông số và hành vi phải khớp code version được triển khai.

---

## 3. Quy ước nghiệp vụ & Bảo mật chung

- **Phân biệt rõ kênh thật và kênh mô phỏng:** `telegram` là kênh thật duy nhất (nhận webhook thật và gọi Telegram Bot API gửi ra ngoài). `shopee`, `zalo`, `webchat` là 3 kênh mô phỏng do trang Simulator gửi vào để test đa kênh, hệ thống chỉ lưu DB và gắn `deliveredVia: "simulator"`.
- **AI là phần tùy chọn pha 2:** Hàm `omni-ai-suggester` không nằm trong gói `package:core`. Chỉ deploy sau khi luồng Telegram hai chiều và các kiểm thử bảo mật đã đạt; không cố định ngày, không để AI chặn demo lõi.
- **Đường vào công khai:** Frontend/Simulator/Telegram dùng `PUBLIC_API_BASE_URL` qua CloudFront + WAF; REST không cache, các HTTP Lambda kiểm tra origin header trước nghiệp vụ. Cognito login và kết nối WS đi trực tiếp.
- **Quản lý secret an toàn:**
  - Không gửi token bot, webhook secret, origin secret hay mật khẩu Cognito qua chat nhóm, không commit vào Git và luôn che kỹ khi chụp ảnh báo cáo. Origin secret không đưa vào frontend/biến `VITE_*`.
  - Telegram Bot Token do **Duy** tự nhập thẳng vào SSM Parameter Store (`/omniinbox/prod/telegram_bot_token`).
  - Trong tài liệu chỉ dùng placeholder như `<ACCOUNT_ID>`, `<REST_API_ID>`, `<WS_API_ID>`, `<WEBHOOK_SECRET>`, `<TELEGRAM_BOT_TOKEN>`.

---

## 4. Phân công đầu mối giữa code và dịch vụ AWS

Phân công và điểm bàn giao theo [GuideTeam.md](./GuideTeam.md):

- **Đầu mối mã nguồn:** Nhật Anh phụ trách frontend/mock; Hoài Nam phụ trách ingest/normalizer/core API; Duy phụ trách WS/outbound và AI nếu bật. Ba người cùng đồng bộ hợp đồng REST/WS, fixtures và test; Vi tích hợp CDK ở bước 5, mỗi owner cung cấp module phần mình.
- **Đầu mối dịch vụ AWS:** Vi, Hoài Nam, Duy, Trung Nam dựng và tự kiểm thử phần dịch vụ của mình. Người bàn giao ghi ID/ARN/URL đúng loại, cấu hình không bí mật, code version và link ảnh; người nhận kiểm tra rồi xác nhận vào bảng tài nguyên.
- **Tài liệu Workshop:** Mỗi thành viên tự viết phần hướng dẫn **VI + EN** kèm ảnh chụp đã che thông tin nhạy cảm cho mảng mình làm, rồi gửi Trung Nam biên tập thống nhất thuật ngữ và ghép trang.

| Thành viên | Phạm vi phụ trách chính | Đầu ra bàn giao & phối hợp chéo |
| :--- | :--- | :--- |
| **Nhật Anh** | Frontend (`Agent Portal`, `Simulator`), fixtures/mock, auth và kết nối REST/WS; chốt hợp đồng với Hoài Nam/Duy. | Build `VITE_USE_MOCK=false` qua `scripts/check-env.mjs`, gửi `dist/` cho Duy; REST qua CloudFront, WS/Cognito trực tiếp; test UI/E2E, đo client, viết VI/EN. Bước 5 build riêng từ outputs CDK. |
| **Vi** | Đối chiếu kiến trúc đã chốt, IAM/Cognito/3 SSM parameters, WAF Global/CloudTrail, Calculator và Budget **10 USD/tháng**; baseline dự toán lõi **8.50 USD/tháng**. Tạo 5 role Lambda lõi + AI nếu bật trên Console, dán inline policy bằng JSON editor; role logging dùng managed policy tương ứng. | Gửi Cognito IDs, quản lý quyền đọc secret; thu hẹp ARN theo IDs thật, review auth/WAF/origin. Ghi chi phí baseline rồi tối ưu, review tài nguyên dùng chung/clean-up; tích hợp config/security và các module CDK ở bước 5. |
| **Hoài Nam** | 4 bảng DynamoDB (GSI/TTL), SQS + DLQ (`maxReceiveCount=5`), ingest/normalizer/API và REST Regional (**6 route lõi** + AI nếu bật), Cognito/CORS/Gateway Responses/throttling `20 rps / burst 40`, origin guard ingest/API. | Gửi `REST_ORIGIN_URL` cho Duy cấu hình CloudFront; chỉ bàn giao `PUBLIC_API_BASE_URL` cho frontend/Telegram khi edge đạt kiểm thử. Nhận `WS_ENDPOINT` (`https://`) và web domain; test data/API/dedupe/retry/DLQ, viết VI/EN và clean-up. Bước 5 cung cấp module data/queue/REST/backend. |
| **Duy** | Telegram, WS/outbound, S3 Private + OAC + CloudFront 2 origins; phối hợp WAF, origin guard; AI chỉ khi bật sau baseline lõi. | Gửi `WS_URL` (`wss://`), `WS_ENDPOINT` (`https://`) và `<WS_API_ID>`; cấu hình `/prod/*` không cache, không fallback lỗi API sang HTML. Upload build thật, bàn giao URL CloudFront, chạy `setWebhook` qua CloudFront. Viết VI/EN, clean-up bot/hosting/WS; bước 5 dùng bot riêng cho CDK. |
| **Trung Nam** | Tạo sẵn 5 log groups lõi (+ AI nếu bật), retention 7 ngày; REST/WS logging, Metric Filter `"[NORMALIZER_FAILURE]"`, 2 alarms/SNS; phối hợp Vi lấy bằng chứng CloudTrail. | Ghi evidence index, kiểm thử chức năng/auth/retry và E01–E05, đo p50/p95, video demo, biên tập VI/EN/lỗi thực tế. Chủ trì review clean-up trước CDK; bước 5 cung cấp observability, lặp test và kiểm tra tài nguyên còn lại sau destroy. |

### Lưu ý phối hợp dễ bị quên

1. **Quyền đọc `webhook_secret` khi chạy `setWebhook`:** Vi cấp quyền `ssm:GetParameter` trên `/omniinbox/prod/webhook_secret` cho Duy; Duy giữ Telegram Bot Token và tự chạy `setWebhook`, tuyệt đối không gửi Bot Token qua chat.
2. **Đồng bộ baseline:** Năm Lambda lõi 256 MB/arm64, normalizer timeout `5s`, SQS visibility `30s`; code mẫu Hoài Nam dùng `STALE_LOCK_MS = 40_000`. Ghi code version/cấu hình và kiểm thử retry/DLQ; không lấy thông số SAM cũ thay baseline này.
3. **Go/No-Go AI sau baseline lõi:** Nếu không bật thì không deploy Lambda/route AI, tắt nút AI và ghi “optional chưa triển khai”; giữ kiến trúc đã chốt. Nếu bật, Duy kiểm thử model/profile thực tế, Nhật Anh kiểm tra nhãn `bedrock`/`fallback` trung thực.
4. **Tài khoản Lab và clean-up:** Nếu bị hạn chế IAM, ghi role/quyền thực dùng. Viết/review runbook theo inventory trước CDK; chỉ xóa manual khi hết nhu cầu nộp/chấm. Kiểm tra tài nguyên dùng chung, WAF/CloudTrail/3 SSM, bucket versions/backups và retained resources; Vi đối chiếu phí mới sau khi Billing cập nhật. CDK dùng bot/data/secrets/endpoints riêng.
