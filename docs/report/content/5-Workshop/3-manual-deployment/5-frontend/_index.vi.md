---
title: "Giao diện Frontend"
date: 2026-12-08
weight: 5
chapter: false
pre: " <b> 5.3.5 </b> "
draft: true
params:
  owner: "Nhật Anh"
  contributors: ["Duy"]
  report_section: "5.3.5"
---

<!-- TRẠNG THÁI MỤC 5.3.5: Đã hoàn thiện mã nguồn Frontend, cơ chế Mock Mode, luồng Cognito SRP và bộ kiểm tra build check-env.mjs ở local; CHƯA thực hiện nối AWS thật ở ap-southeast-2 và bàn giao dist/.
Chủ trì: Nhật Anh. Phối hợp: Duy.
Ảnh khi có minh chứng thật lưu tại: static/images/5-Workshop/5-3-5/ (tính từ docs/report). Giữ draft: true cho tới khi có đầy đủ ảnh và kết quả kiểm chứng trên CloudFront thật. -->

## Mục tiêu

Hoàn thiện giao diện web **OmniInbox Agent Portal** và **Omnichannel Customer Simulator** bằng React 19, Vite 6 và Tailwind CSS v4, chạy tách biệt hai chế độ:

- **Local Mock Mode (`VITE_USE_MOCK=true`):** giả lập đủ 7 REST route và 3 sự kiện WebSocket trong trình duyệt qua `localStorage` và `BroadcastChannel` để phát triển, kiểm thử đồng thời hai tab mà không cần hạ tầng AWS.
- **AWS Production Mode (`VITE_USE_MOCK=false`):** kết nối trực tiếp tới hệ thống AWS tại **Sydney (`ap-southeast-2`)** — xác thực nhân viên qua **Amazon Cognito**, gọi REST API công khai đi qua **Amazon CloudFront + AWS WAF (`/prod`)**, và kết nối **API Gateway WebSocket** trực tiếp bằng vé dùng một lần (`POST /ws-ticket`). Đóng gói thư mục `dist/` sạch bí mật để bàn giao cho Duy tải lên Amazon S3 (riêng tư qua OAC) ở mục 5.3.6.

## Kiến trúc Frontend và hợp đồng tích hợp đã cài đặt

1. **Phân định kênh thật và kênh mô phỏng (`ChannelBadge.jsx`, `InboxView.jsx`, `SimulatorView.jsx`):**
   - Kênh **Telegram (`telegram`)** là kênh thật duy nhất; không gắn nhãn mô phỏng.
   - Ba kênh **Shopee (`shopee`)**, **Zalo (`zalo`)**, **WebChat (`webchat`)** luôn hiển thị nhãn **"Mô phỏng"** trên danh sách hội thoại, khung chi tiết và màn hình Customer Simulator.
2. **Xác thực Amazon Cognito SRP (`src/services/auth.js`, `src/features/auth/LoginForm.jsx`):**
   - Hỗ trợ đăng nhập bằng `amazon-cognito-identity-js` (User Pool Public Client, không client secret), tự động làm mới token qua `getSession()`.
   - Hỗ trợ đầy đủ luồng đổi mật khẩu lần đầu `NEW_PASSWORD_REQUIRED` trên màn hình **"Xác thực qua Amazon Cognito"** (nút **"Đổi mật khẩu"**), khớp với bước dự phòng được tham chiếu tại mục 5.3.1 khi tài khoản còn ở trạng thái `Force change password`.
   - Danh tính nhân viên dùng `resolveAgentId(claims)` ưu tiên `cognito:username` (nếu không phải UUID) hoặc fallback về `email`, đồng bộ với 2 tài khoản demo `agent.minh@omniinbox.local` và `agent.lan@omniinbox.local`.
3. **Kết nối REST qua CloudFront và WebSocket trực tiếp (`src/services/apiClient.js`, `src/hooks/useInbox.js`):**
   - `convPath()` luôn dùng `encodeURIComponent(conversationId)` vì ID chứa ký tự `#` (ví dụ `CONV#telegram#678901234`).
   - Lọc kênh/trạng thái thực hiện ở client trên danh sách đã tải; phân công xử lý gửi kèm `expectedAssignedAgent` để bắt xung đột `409 ASSIGNMENT_CONFLICT`; thử lại tin lỗi `FAILED` gửi `retryOfMessageId`.
   - WebSocket mở kết nối tới `VITE_WS_URL?ticket=<one_time_ticket>`, giữ kết nối bằng `{"action":"ping"}` mỗi 5 phút, tự reconnect với exponential backoff kèm `onResync()`, và dừng reconnect nếu bị `401`.
   - Mọi lệnh `fetch()` đều dùng `cache: "no-store"` và khi đăng xuất/`401`, giao diện xóa sạch trạng thái hội thoại đang giữ để đổi tài khoản không nhận nhầm cache hay dữ liệu phiên cũ.
   - Trình duyệt **không** tự chèn header `X-Omni-Origin-Verify`; header này do CloudFront gắn trước khi chuyển tiếp tới REST origin.
   - Tính năng gợi ý AI (`VITE_ENABLE_AI`) mặc định tắt (`false`); chỉ hiển thị nhãn **Bedrock AI** khi backend trả `source: "bedrock"`, ngược lại hiển thị rõ **Mẫu dự phòng · Fallback**.
4. **Điều hướng tương thích CloudFront 2 origins (`src/App.jsx`):**
   - Chuyển trang bằng state và URL hash (`#inbox`, `#simulator`), không dùng đường dẫn con nhiều tầng, nên **không** cấu hình global custom error `403/404 -> /index.html` trên CloudFront (giữ nguyên mã lỗi JSON của REST API).
5. **Chốt chặn cấu hình trước khi build (`scripts/check-env.mjs`):**
   - Chạy tự động ở hook `prebuild` (`npm run build`): chặn `VITE_USE_MOCK !== "false"`, chặn placeholder `xxxxxx`/`yyyyyy`, bắt buộc `VITE_REST_API_URL` phải là `https://<distribution>.cloudfront.net/prod` (cấm trỏ thẳng `execute-api`), bắt buộc `VITE_WS_URL` bắt đầu bằng `wss://`, và cấm đưa bất kỳ secret/token nào vào biến `VITE_*`.

## Cấu hình biến môi trường công khai (`ap-southeast-2`)

Chỉ đặt ID/URL công khai trong `.env.production.local` (tuyệt đối không đưa `origin_verify_secret`, `webhook_secret` hay `telegram_bot_token` vào mã nguồn hoặc biến `VITE_*`).

| Biến môi trường | Giá trị mục tiêu (AWS Sydney) | Người bàn giao | Trạng thái |
| --- | --- | --- | --- |
| `VITE_USE_MOCK` | `false` (khi build bản AWS) | Nhật Anh | Chờ build AWS |
| `VITE_COGNITO_USER_POOL_ID` | `ap-southeast-2_<POOL_ID>` (`omniinbox-agent-pool`) | Vi (mục 5.3.1) | Chờ nhận ID từ Vi |
| `VITE_COGNITO_CLIENT_ID` | `<WEB_CLIENT_ID>` (`omniinbox-web-client`) | Vi (mục 5.3.1) | Chờ nhận ID từ Vi |
| `VITE_WS_URL` | `wss://<WS_API_ID>.execute-api.ap-southeast-2.amazonaws.com/prod` | Duy (mục 5.3.4) | Chờ nhận URL từ Duy |
| `VITE_REST_API_URL` | `https://<DISTRIBUTION>.cloudfront.net/prod` (`PUBLIC_API_BASE_URL`) | Duy / Hoài Nam (mục 5.3.3, 5.3.6) | Chờ nhận sau E01–E05 |
| `VITE_AUTH_HEADER_PREFIX` | Để trống (gửi ID token thẳng) hoặc `Bearer` theo Authorizer | Hoài Nam (mục 5.3.3) | Chờ xác nhận |
| `VITE_SIMULATOR_WEBHOOK_AUTH` | `false` (mặc định gọi `/webhook/{channel}` qua CloudFront) | Hoài Nam / Nhật Anh | Mặc định `false` |
| `VITE_ENABLE_AI` | `false` (chỉ bật `true` nếu nhóm triển khai Pha 2 Bedrock) | Duy | Mặc định `false` |
| `VITE_ENABLE_FAULT_UI` | `false` (chỉ bật tạm khi test DLQ cùng backend) | Trung Nam | Mặc định `false` |
| `VITE_AGENT_LIST` | `agent.minh@omniinbox.local,agent.lan@omniinbox.local` | Vi | Đã đồng bộ 2 tài khoản |

## Các bước thực hiện

| Bước | Thao tác và cấu hình thực tế | Kết quả mong đợi | Trạng thái & Ảnh/minh chứng |
| --- | --- | --- | --- |
| 1 | Phát triển Portal, Simulator, Cognito auth, `apiClient.js`, `mockBackend.js` và bộ test tự động (`npm test`, `npm run build` chặn mock). | 34/34 unit test đạt; script `check-env.mjs` chặn được URL `execute-api` và `VITE_USE_MOCK=true`, build thành công với cấu hình `cloudfront.net/prod` mẫu `ap-southeast-2`. | **Đã kiểm thử tại local** (chưa nối AWS thật). |
| 2 | Điền `VITE_COGNITO_USER_POOL_ID`, `VITE_COGNITO_CLIENT_ID` của pool `omniinbox-agent-pool` (Sydney) vào `.env.local` với `VITE_USE_MOCK=false`, chạy kiểm thử đăng nhập tài khoản `agent.minh` / `agent.lan` (gồm đổi mật khẩu nếu đang `Force change password`). | Đăng nhập Cognito SRP thành công, lấy được ID token, trạng thái tài khoản trên Cognito là `Confirmed`. | **Chưa thực hiện** — chờ Vi bàn giao ID và mật khẩu demo. |
| 3 | Nhận `VITE_WS_URL` (`wss://.../prod`) và `VITE_REST_API_URL` (`https://<distribution>.cloudfront.net/prod`) đã qua kiểm tra E01–E05; cập nhật `.env.production.local`, chạy `npm run build` (`check-env OK`) và nén `dist/`. | Build ra `dist/` không chứa `Local Mock Mode`, không sót secret; bàn giao gói `dist/` và commit hash cho Duy tải lên S3 ở mục 5.3.6. | **Chưa thực hiện** — chờ đầu vào REST qua CloudFront & WS. |
| 4 | Mở link HTTPS CloudFront thật trên trình duyệt, đăng nhập `agent.minh`, mở DevTools kiểm tra tab **Network**, trạng thái **Real-time Connected** và CORS với `ALLOWED_ORIGIN` của các Lambda. | Mọi request REST gọi tới `https://<distribution>.cloudfront.net/prod/...` (không gọi thẳng `execute-api`), WebSocket kết nối tới `wss://...ap-southeast-2.../prod?ticket=...` (che token/ticket trước khi lưu ảnh). | **Chưa thực hiện** — lưu ảnh đã che token vào `static/images/5-Workshop/5-3-5/`. |

## Minh chứng và kết luận

- **Trạng thái hiện tại:** Mã nguồn frontend, chế độ Local Mock và bộ kiểm tra `check-env.mjs` đã sẵn sàng và đạt `34/34` unit test tại local; phần tích hợp với Cognito, REST API qua CloudFront và WebSocket thật tại `ap-southeast-2` **chưa thực hiện** do đang chờ bàn giao ID/URL từ đội AWS. Ở Bước 5 (CDK), frontend sẽ giữ cùng phiên bản mã nguồn nhưng dùng tệp cấu hình và gói build `dist/` riêng theo outputs của môi trường CDK test.
- **Danh sách minh chứng cần bổ sung vào `static/images/5-Workshop/5-3-5/` sau khi nối AWS thật:**
  - `01-cognito-login-success.png`: màn hình đăng nhập thật (hoặc đổi mật khẩu lần đầu `NEW_PASSWORD_REQUIRED`) thành công với `omniinbox-agent-pool`.
  - `02-production-build-check-env.png`: log lệnh `npm run build` hiển thị `check-env OK` (đã che ID nhạy cảm nếu cần).
  - `03-cloudfront-portal-network.png`: giao diện Agent Portal chạy trên URL CloudFront thật (không còn nhãn Local Mock, trạng thái `Real-time Connected`) kèm DevTools Network xác nhận REST đi qua `*.cloudfront.net/prod` (đã che `Authorization` và WS `ticket`).

## Lỗi thực tế và cách xử lý

Chưa ghi nhận lỗi trên môi trường AWS thật (chưa chạy kiểm thử triển khai trực tuyến).
