---
title: "Giao diện Frontend"
date: 2026-12-19
weight: 5
chapter: false
pre: " <b> 5.3.5 </b> "
draft: false
params:
  screenshot_revision: "c2779d104ab3"
  owner: "Nhật Anh"
  contributors: ["Duy"]
  report_section: "5.3.5"
---

<!-- Nhật Anh chủ trì, Duy phối hợp. Giữ draft đến khi nhóm duyệt ảnh và cả hai bản ngôn ngữ. -->

Trong phần này, bạn chạy **Agent Portal** và **Customer Simulator** trên máy, cấu hình đăng nhập Amazon Cognito rồi tạo bản build cho Sydney (`ap-southeast-2`). Telegram là kênh thật duy nhất. Shopee, Zalo và WebChat có nhãn **Mô phỏng**, kể cả khi tin nhắn đi qua AWS.

> **Bản phát hành ngày 19/12/2026.** CloudFront phục vụ [frontend #15](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/15) (`ccd188e`). Bản khôi phục là #14 (`7c272ab`). [PR #16](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/16) (`005e715`) chỉ cập nhật bộ kiểm thử AWS dùng để nghiệm thu lại MF-11.
>
> Ảnh build, Network, kết quả đổi tài khoản và nhắn tin hai chiều trên #11 được giữ để đối chiếu. Bảng E01–E05 ghi kết quả trên #14.

## 1. Chọn cách chạy

- **Phát triển không cần AWS.** Chạy `npm run dev` với `VITE_USE_MOCK=true`. Trình duyệt lưu dữ liệu trong `localStorage`. Các tab cùng origin trao đổi sự kiện qua `BroadcastChannel`.
- **Thử API thật từ máy cá nhân.** Lệnh này chỉ có trong checkout frontend kiểm thử được tài liệu hóa. Chạy `npm run` tại thư mục gốc và xác nhận danh sách có `dev:aws` trước khi chạy `npm run dev:aws`; checkout local hiện tại có thể không có script này. Trong checkout được tài liệu hóa, Vite lắng nghe tại `127.0.0.1:5174`, tắt mock cho tiến trình và chuyển tiếp `/prod/*` tới CloudFront.
- **Chuẩn bị bản phát hành.** Chạy `npm run build`. Khi triển khai, CloudFront đọc tệp tĩnh từ S3 riêng tư qua OAC. AWS WAF bảo vệ distribution. Behavior `/prod/*` chuyển REST đến API Gateway Regional.

Trong hai chế độ dùng AWS, trình duyệt kết nối trực tiếp tới Cognito và API Gateway WebSocket. Proxy Vite chỉ áp dụng cho REST trong `dev:aws`. Lệnh `npm run preview` và gói `dist/` không có proxy này.

## 2. Chạy thử với dữ liệu mô phỏng

Dùng Node.js 22 và npm. Mở terminal tại thư mục gốc repo frontend, cạnh `package-lock.json`. Tạo tệp `.env.local` với dòng `VITE_USE_MOCK=true` rồi chạy lần lượt các lệnh sau.

```bash
npm ci --ignore-scripts
npm test
npm run dev
```

1. Mở URL do Vite in ra, vào `#login` và chọn một tài khoản trực ca có sẵn ở chế độ mock. Không cần mật khẩu Cognito. Kiểm tra trạng thái **Mock** trong Hộp thư.
2. Mở `#simulator` ở tab thứ hai cùng origin. Chọn WebChat, nhập nội dung thử và bấm **Gửi tin mô phỏng**.
3. Về `#inbox`, mở đúng hội thoại, chọn **Nhận ca** nếu chưa có người phụ trách và trả lời. Xác nhận Simulator hiện một phản hồi. Tải lại Hộp thư để kiểm tra lịch sử.

Hai tab này chia sẻ dữ liệu mô phỏng. Khi thử hai người dùng Cognito khác nhau ở mục 5.4.1, dùng hai hồ sơ trình duyệt độc lập.

### Chạy lại bộ kiểm thử trên Chromium

Các lệnh Playwright dưới đây áp dụng cho checkout kiểm thử được tài liệu hóa. Trước tiên chạy `npm run` và xác nhận có `test:e2e`, sau đó cài phiên bản Playwright mà checkout khai báo và Chromium một lần.

```bash
npx playwright install chromium
npm run test:e2e -- --workers=1 --reporter=list
```

Checkout kiểm thử #15 của nhóm ghi nhận 34 bài Playwright local đạt. Trong đó, hai bài đo hiệu năng kiểm tra dữ liệu xuất từ hai tab, cách tính p50/p95 và xử lý HTTP 409 cùng lỗi sao chép CSV trên mock. Đây là minh chứng lịch sử cho checkout đó, không phải kết quả cho mọi phiên bản mã nguồn hay repository frontend local hiện tại.

Để diễn tập quy trình nghiệm thu AWS ngay trên máy, chạy riêng lệnh dưới đây sau khi bộ trên kết thúc.

```bash
npm run test:e2e:aws:local
```

Trong checkout kiểm thử #16 được tài liệu hóa, lệnh này đã chạy 9 bài kiểm tra an toàn rồi 17 bài bằng dữ liệu mô phỏng. Hai bộ chạy Vite tại `127.0.0.1:5189` và chặn truy cập bên ngoài. Kết quả lịch sử này không khẳng định các script có trong checkout khác. Kiểm tra bằng `npm run` trước khi chạy. Giữ hậu tố `:local` vì `npm run test:e2e:aws` có thể ghi dữ liệu thật.

## 3. Cấu hình Sydney và đăng nhập

Dừng Vite. Trong `.env.local`, giữ mock làm mặc định và bổ sung các giá trị công khai bên dưới. Thay từng phần trong dấu `< >` bằng giá trị của môi trường thực hành.

```dotenv
VITE_USE_MOCK=true
VITE_COGNITO_USER_POOL_ID=ap-southeast-2_<POOL_ID>
VITE_COGNITO_CLIENT_ID=<WEB_CLIENT_ID>
VITE_REST_API_URL=https://<DISTRIBUTION>.cloudfront.net/prod
VITE_WS_URL=wss://<WS_API_ID>.execute-api.ap-southeast-2.amazonaws.com/prod
VITE_AUTH_HEADER_PREFIX=
VITE_ENABLE_AI=false
VITE_ENABLE_FAULT_UI=false
```

- Lấy **User pool ID** và **Client ID** của ứng dụng web công khai, không có client secret, ở [mục 5.3.1](../1-cognito-ssm-iam/). `VITE_AGENT_LIST` là danh sách tùy chọn cho giao diện phân công. Dùng định danh nhân viên khớp với API.
- Dùng URL WebSocket ở [mục 5.3.4](../4-telegram-websocket/) và URL CloudFront ở [mục 5.3.6](../6-s3-cloudfront-waf/). Bạn có thể chạy mock trước khi các dịch vụ này sẵn sàng. URL REST có đúng một đoạn `/prod`.
- Theo cấu hình [mục 5.3.3](../3-lambda-rest-api/) đã xác nhận ngày 14/12, authorizer `COGNITO_USER_POOLS` đọc `Authorization` và không đặt scope. Để trống `VITE_AUTH_HEADER_PREFIX` để gửi `Authorization: <ID_TOKEN>` trực tiếp, không thêm `Bearer`.
- Trước khi dùng chức năng nhận ca hoặc đổi trạng thái, xác nhận checkout frontend gửi giá trị `expectedVersion` theo hợp đồng `PATCH /conversations/{id}` có điều kiện của backend. Dùng phiên bản frontend và backend tương thích; frontend thiếu trường này không đáp ứng hợp đồng request của backend.
- Vite đưa các biến `VITE_*` vào mã trình duyệt. Không điền mật khẩu, JWT, vé WebSocket, token bot hay secret của webhook và origin. CloudFront gắn header xác minh origin. Không đưa tệp cấu hình local vào Git.

Khi được phép dùng AWS thật, chạy `npm run dev:aws` rồi mở `http://127.0.0.1:5174/#login`. Chọn **Đăng nhập**. Nếu gặp `NEW_PASSWORD_REQUIRED` ở lần đầu, nhập mật khẩu mới theo chính sách của pool, bấm **Đổi mật khẩu** và kiểm tra Hộp thư. Portal ưu tiên `cognito:username` nếu đó không phải UUID, sau đó dùng email nếu có. Đối chiếu định danh này với `assignedAgent` khi nhận ca.

**Sau khi đăng nhập.** Kiểm tra Hộp thư và dấu **Trực tuyến**. Ảnh dưới đây chụp phiên nhận trên CloudFront sau khi đăng nhập Cognito trong [lượt R1810](../../4-testing-demo/4-performance-demo-video/) ngày 18/12/2026. Ô tìm kiếm chỉ hiện hội thoại WebChat **Mô phỏng** của lượt thử.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/02-r1810-portal-ws.png" alt="Hộp thư sau khi đăng nhập Cognito, trạng thái Trực tuyến và hội thoại WebChat mô phỏng R1810" >}}

## 4. Tạo và bàn giao bản build

Để tái tạo bản #15, dùng thư mục nguồn sạch tại [`ccd188e`](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/commit/ccd188e65f01f2bfce17842be4352dd06643ae3c). Đặt bản sao của các lần build trước ở ngoài thư mục này để Tailwind không quét nhầm và làm đổi CSS. Nhóm tạo bản #15 từ mã nguồn do `git archive` xuất ra và 9 biến công khai trong manifest, không nạp `.env.local`. Nếu thực hành bằng tệp môi trường, giữ các ID và URL công khai của bước 3 trong `.env.local` và tạo `.env.production.local` cạnh đó. Kiểm tra xem terminal có biến `VITE_*` nào ghi đè cấu hình tệp hay không. Đặt hai cờ production sau.

```dotenv
VITE_USE_MOCK=false
VITE_SIMULATOR_WEBHOOK_AUTH=true
```

`dev:aws` tự bật xác thực Simulator. Khi build, đặt cờ này trong cấu hình production để gửi qua `POST /prod/simulator/webhook/{channel}` có Cognito. Xác nhận API Gateway có route riêng trước khi dùng. Cờ frontend không thay đổi quyền nhận tin của Lambda Ingest. Giữ AI và nút tạo lỗi DLQ tắt.

```bash
git rev-parse HEAD
npm test
npm run build
```

`prebuild` chạy `scripts/check-env.mjs` để kiểm tra chế độ mock, trường bắt buộc, URL REST CloudFront, tiền tố `wss://` và một số tên biến bí mật. Nếu thấy cảnh báo về route Simulator, đối chiếu cấu hình ở bước trên. Kiểm tra thêm URL và các cờ trong mã đã build. `check-env OK` chỉ xác nhận cấu hình qua bước kiểm tra local.

**Build lại bản PR #11 ngày 18/12/2026.** Nhóm dùng mã nguồn `976d013` trong thư mục riêng với Node.js 22.21.0, npm 11.6.2 và Vite 6.4.6. Cả 87 bài kiểm thử đều đạt. Sau khi chạy `npm run build`, nhóm so sánh riêng kích thước và SHA-256 của từng tệp với `build-manifest.json`. Cả **13/13 tệp** khớp bản đã phát hành. Lượt kiểm tra này chỉ tạo tệp trên máy.

{{< workshop-screenshot src="images/5-Workshop/5-3-5/02-production-build-check-env.png" alt="Terminal của bản 976d013 hiển thị cảnh báo route Simulator, check-env OK, kết quả Vite và 13/13 tệp dist khớp manifest" >}}

**Nếu tên bundle khác manifest**, kiểm tra cả biến rỗng. Khi nhóm bỏ dòng `VITE_AUTH_HEADER_PREFIX=`, tên một số tệp JavaScript thay đổi dù `check-env` vẫn đạt. Đặt lại dòng này với giá trị rỗng trong tệp môi trường và giữ đúng bộ biến của bản phát hành. PR #15 dùng danh sách nhân viên mặc định, không đặt thêm `VITE_AGENT_LIST`.

### Đối chiếu bản phát hành và bản khôi phục

Nén **nội dung** của `dist/` với `index.html` ở gốc ZIP và 12 tệp trong `assets/`. Ghi commit, thời điểm build, biến public, kích thước và SHA-256 của ZIP và từng tệp, kể cả module tải sau. Chỉ đưa nội dung web lên S3. Giữ ZIP, manifest và minh chứng bên ngoài website.

| Vai trò | Gói web | Manifest | SHA-256 của ZIP | SHA-256 của HTML |
| --- | --- | --- | --- | --- |
| Đã phát hành #15 | `frontend-ccd188e.zip` | `build-manifest.json` | `8ee06e053ab4` | `c21669e53ce5` |
| Khôi phục #14 | `rollback-7c272ab.zip` | `rollback-manifest.json` | `ea63ee189b09` | `3571f4936bc7` |

Bảng dùng 12 ký tự đầu để nhận diện gói ngày 19/12. Khi xác minh, dùng toàn bộ SHA-256 trong manifest của đúng lần build. Nếu có bộ bàn giao `HN19-main-ccd188e`, chạy hai lệnh sau tại thư mục chứa `verify.py` với Python 3.10 trở lên. Cả hai lệnh chỉ đọc tệp local.

```bash
python verify.py candidate
python verify.py baseline
```

Bản #15 đạt 102/102 bài kiểm thử đơn vị. Hai lần build sạch khớp cả 13/13 tệp về kích thước và SHA-256. Trước khi chuyển bản, nhóm xác minh 13 tệp của #14 trên S3 và lưu riêng bản sao kèm metadata. ZIP dùng để khôi phục chỉ chứa tệp tĩnh.

### Phối hợp chuyển bản với người quản lý CloudFront

1. Trước đợt phát hành đã duyệt, lưu phiên bản hoặc bản sao đối tượng S3 cùng `Content-Type`, `Cache-Control` và cấu hình mã hóa. Kiểm tra gói khôi phục vẫn khớp bản đang phục vụ. Nếu khác, dừng và xác định lại bản dự phòng. Lưu nháp, tạm dừng ghi và đóng tab cũ.
2. Giữ asset của bản cũ. Với #15, tải 7 tệp tên mới rồi kiểm tra đủ 12 asset, gồm 5 tệp dùng chung với #14. Dùng `application/javascript` cho JS và `text/css` cho CSS. Đặt `public,max-age=31536000,immutable` cho tài nguyên có tên gắn hash. Đối chiếu cả metadata của tệp dùng chung.
3. Xác nhận API Handler, Normalizer và Outbound cùng xử lý `version`. Tải `index.html` **cuối cùng** với `text/html; charset=utf-8` và `no-cache,max-age=0,must-revalidate`. Trong [CloudFront](../6-s3-cloudfront-waf/), tạo invalidation cho `/` và `/index.html`. Thêm đường dẫn của tệp dùng chung nếu cần làm mới header. Chờ **Completed**, sau đó mở phiên mới.
4. Nếu gặp lỗi nghiêm trọng, dừng thử ghi và thống nhất phương án khôi phục. Kiểm tra 12 asset của #14, phục hồi `index.html` của #14 cuối cùng với metadata đã lưu, làm mới cache và đối chiếu `rollback-manifest.json`. Trên #14, cảnh báo `UNKNOWN` của WebChat có thể ghi nhầm Telegram. Khôi phục giao diện không hoàn tác dữ liệu đã ghi. Với CDK, build riêng từ outputs của môi trường thử.

## 5. Kiểm tra trên CloudFront

### Bản #15 ngày 19/12/2026

Trong bộ `HN19-main-ccd188e`, chạy `python verify.py baseline --live` khi #14 còn đang phục vụ hoặc sau khi khôi phục #14. Sau khi chuyển sang #15, chạy `python verify.py candidate --live`. Kiểm tra HTTP 200, MIME, kích thước, SHA-256 sau giải nén và header cache. Dừng thử ghi nếu kết quả khác manifest.

Lúc 07:57 (UTC+7), sau khi CloudFront hoàn tất invalidation cho `/` và `/index.html`, cả `SGN50-P4` và `SYD3-P3` đều đạt **28/28**. Mỗi điểm kiểm tra `/`, `/index.html` và 12 asset ở hai chế độ `identity` và `gzip`. Tất cả header cache đều khớp. S3 giữ đủ 12 asset của #14.

Chromium tải trang đăng nhập trong phiên mới và sau khi tải lại, không ghi nhận lỗi JavaScript. Nhóm kiểm tra tiếp [hai trạng thái WebChat của MF-11](../../4-testing-demo/1-message-flow/) trên #15.

### E03 trên bản #15 {#e03-query}

Ngày 19/12, nhóm dùng [`SizeRestrictions_QUERYSTRING`](https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-baseline.html) để kiểm tra WAF trước và sau khi bỏ rule riêng cho Telegram. Rule này thuộc nhóm `AWSManagedRulesCommonRuleSet` và chặn query string dài hơn 2.048 byte.

Trong đợt thử đã duyệt, gửi hai GET đến `/index.html` qua CloudFront. Giữ cùng `User-Agent` và `Accept-Encoding: identity`. Dùng `e03=` theo sau bởi 8 hoặc 2.045 ký tự ASCII `a`. Tổng độ dài query lần lượt là 12 và 2.049 byte, không tính dấu `?`. Đối chiếu mã HTTP với [CloudWatch](https://docs.aws.amazon.com/waf/latest/developerguide/waf-metrics.html) tại `us-east-1`. Chọn `AWS/WAFV2`, `BlockedRequests`, Sum trong 60 giây.

| Giờ ngày 19/12/2026 (UTC+7) | Web ACL | Điểm CloudFront | GET ngắn / dài | Lượt chặn đúng rule |
| --- | --- | --- | --- | --- |
| 09:26 | 3 rule | `SYD3-P3` | 200 / 403 | 1 |
| 09:30 | 2 rule | `SGN50-P4` | 200 / 403 | 1 |

**Hai ảnh dưới thuộc lượt 09:26, trước khi bỏ rule riêng.** HTML trả về có SHA-256 bắt đầu bằng `c21669e53ce5`, khớp manifest #15. Bốn cột trên biểu đồ lúc 02:26 UTC cùng phản ánh một yêu cầu bị chặn, từ Web ACL đến nhóm, rule và nhãn. Không cộng bốn cột.

{{< workshop-screenshot src="images/5-Workshop/5-3-5/06-e03-query-http.png" alt="CloudShell tại Sydney ghi nhận HTTP 200 với query 12 byte và HTTP 403 với query 2.049 byte" >}}

{{< workshop-screenshot src="images/5-Workshop/5-3-5/07-e03-query-cloudwatch.png" alt="CloudWatch lúc 02:26 UTC ghi nhận một lượt chặn theo Web ACL, nhóm, rule và nhãn SizeRestrictions_QueryString" >}}

**Lượt 09:30 sau thay đổi.** CloudWatch ghi nhận một lượt chặn của cùng rule và nhãn `SizeRestrictions_QueryString` lúc 02:30 UTC. Lượt này có kết quả đối chiếu trong phiên kiểm tra, không có ảnh riêng. Web ACL còn giới hạn 1.000 yêu cầu mỗi IP trong 300 giây và nhóm Core rule set. `NoUserAgent_HEADER` vẫn ở Count, nên thiếu User-Agent không còn là tiêu chí để kỳ vọng HTTP 403. Xem [kiểm tra Telegram](../../4-testing-demo/1-message-flow/#telegram-waf).

Console cho phép chọn CloudFront Free. Nhóm giữ Pay-as-you-go. Chưa có kết quả vận hành hoặc số liệu tiết kiệm trên gói Free.

### Các lần kiểm tra trước

Ngày 17/12/2026, khoảng 20:17 (UTC+7), nhóm kiểm tra `/`, `/index.html` và 12 asset tại `SGN50-P4`. Cả 14 URL khớp **bản #7** qua hai lượt không nén và một lượt yêu cầu gzip. Kết quả này chỉ áp dụng cho điểm phân phối và thời điểm đó. Behavior `/prod/*` dùng `Managed-CachingDisabled`, còn `Default (*)` dùng `Managed-CachingOptimized`.

**Sau khi phát hành PR #11**, lúc 07:31 ngày 18/12/2026 (UTC+7), nhóm đối chiếu 14 URL tại `HAN51-P2` với manifest `976d013`. Mỗi URL được kiểm tra ở hai chế độ `identity` và `gzip`. Cả 28 lần kiểm tra đều đạt. Hai đường dẫn `/` và `/index.html` trả `no-cache,max-age=0,must-revalidate`. Cả 12 asset trả `public,max-age=31536000,immutable`. Có 14 URL vì trang chủ và đường dẫn HTML cùng tham chiếu một tệp.

**Đọc sau khi đổi tài khoản.** Trong bài E05 lúc 08:56, hai phiên thực hiện 11 GET và 2 PATCH trên một hội thoại QA. Cả 13 yêu cầu trả HTTP 200, `no-store`, không có `Age`. Phiên thứ hai thấy thay đổi ngay lần đọc đầu tiên. Nhóm đã khôi phục trạng thái nghiệp vụ của ca thử. Xem [kết quả nhắn tin](../../4-testing-demo/1-message-flow/) và [kiểm tra truy cập](../../4-testing-demo/2-auth-access-security/).

**Kiểm tra sau đợt thử R1809.** Bản chạy trên CloudFront vẫn là #11. Nhóm dùng bộ kiểm thử ở `d81e307` (PR #13) để kiểm tra lịch sử 51 tin và dùng bảng đo của #11 cho [20 tin WebChat mô phỏng](../../4-testing-demo/4-performance-demo-video/). Lúc 14:56:41 (UTC+7), nhóm xác nhận Ingest đã trở về `ALLOW_SIMULATOR=false` và vẫn giữ `REQUIRE_SIMULATOR_AUTH=true`. Giữ `VITE_SIMULATOR_WEBHOOK_AUTH=true` trong bản build. Cờ này yêu cầu trình duyệt gửi thông tin xác thực khi thử, còn Ingest quyết định có nhận tin mô phỏng hay không.

**Chuyển sang #14 ngày 18/12/2026.** Lúc 20:44 (UTC+7), CloudFront hoàn tất invalidation cho `/` và `/index.html`. Cả `SGN50-P4` và `SYD3-P3` đều đạt 28/28 lượt kiểm tra (14 URL × 2 chế độ), không sai chính sách cache. S3 vẫn giữ 12 asset cũ. Tab mở từ trước và phiên mới đều tải được trang đăng nhập. Mở **Developer Tools → Network** trước khi đăng nhập để kiểm tra API.

### E01–E05 trên frontend #14

Tối 18/12/2026 (UTC+7), nhóm kiểm tra lại sau khi phát hành #14. Simulator vẫn tắt. Bản `7c272ab` đạt 28/28 lượt kiểm tra tệp tĩnh tại SGN50-P4.

| Mốc | Quan sát trên AWS Sydney |
| --- | --- |
| E01 | CloudFront trả 200 và tệp khớp SHA-256. Truy cập trực tiếp S3 trả 403. OAC luôn ký SigV4. |
| E02 | `/prod/*` đến đúng stage. GET thiếu phiên trả 401 JSON. Cùng URL với phiên hợp lệ trả 200. |
| E03 | Đọc `/index.html` có User-Agent trả 200, thiếu User-Agent trả 403. CloudWatch ghi nhận một lượt chặn. |
| E04 | Cùng JWT và GET danh sách qua CloudFront, trực tiếp REST rồi qua CloudFront lần nữa cho kết quả 200 → 403 → 200. |
| E05 | Sau khi đổi tài khoản trên cùng tab, lần đọc đầu tiên đã thấy ca hoàn tất ở phiên bản 4. Sau khôi phục, hai phiên thấy `IN_PROGRESS`, phiên bản 5. |

{{< workshop-screenshot src="images/5-Workshop/5-3-5/04-e01-e03-powershell.png" alt="PowerShell kiểm tra S3, REST và hai GET CloudFront có và không có User-Agent lúc 14:11 UTC" >}}

**Cách đọc E03 trên #14.** Mục 5.3.6 mô tả cấu hình ban đầu. Trên hệ thống này, `NoUserAgent_HEADER` đếm và gắn nhãn. Rule `block-no-user-agent-except-telegram-webhook` chặn yêu cầu có nhãn, trừ POST đúng đường dẫn `/prod/webhook/telegram`. Khi xem CloudWatch ở `us-east-1`, chọn Sum trong một phút. Lúc 14:11 UTC, trục trái ghi một lượt chặn và trục phải ghi một lượt đếm. Đây là hai chỉ số của cùng phép thử.

{{< workshop-screenshot src="images/5-Workshop/5-3-5/05-e03-cloudwatch.png" alt="CloudWatch AWS WAF ghi nhận một BlockedRequests ở rule riêng và một CountedRequests ở NoUserAgent_HEADER" >}}

**Kiểm tra cache ở E05.** Trên một ca WebChat QA, A chuyển `IN_PROGRESS` sang `RESOLVED`, B đăng nhập và đọc lại, sau đó A khôi phục. Hai PATCH đều kèm phiên bản, người phụ trách và mốc tin cuối. Cả 11 GET và 2 PATCH đều trả 200, `no-store`, `Miss from cloudfront` và không có `Age`. Access log API Gateway khớp 16/16 mã yêu cầu của E04 và E05. Cờ xác thực Simulator vẫn bật.

### Kiểm tra ứng dụng sau phát hành

| Điểm kiểm tra | Kết quả cần thấy |
| --- | --- |
| Hộp thư | `GET /prod/conversations` trả JSON. Khi mở hội thoại, ký tự `#` trong ID được mã hóa thành `%23`. Client dùng `cache: "no-store"`. Đối chiếu thêm E05 để kiểm tra cache phía dịch vụ. |
| WebSocket | `POST /prod/ws-ticket` cấp vé dùng một lần. Kết nối `wss://` mở thành công, Portal hiện **Trực tuyến**. Khi nối lại, client xin vé mới và đồng bộ lại danh sách cùng hội thoại đang mở. |
| Điều hướng và phiên | Tải lại `#inbox` và `#simulator`. Đăng xuất, đổi tài khoản và kiểm tra dữ liệu phiên cũ không còn hiển thị. Giữ nguyên status và JSON khi REST báo lỗi, tránh chuyển mọi lỗi 403/404 thành `index.html`. |

**Kiểm tra tệp giao diện.** Ảnh của Duy ở [mục 5.3.6](../6-s3-cloudfront-waf/) cho thấy trình duyệt tải các tệp JavaScript và CSS của PR #11 qua CloudFront.

{{< workshop-screenshot src="images/5-Workshop/5-3-6/69-hn19-browser-network-pr11-assets.png" alt="Network trên bản PR #11 hiển thị tài liệu HTML và các tệp JavaScript, CSS qua CloudFront" >}}

**Kiểm tra REST trên Portal.** Đăng nhập trên tên miền CloudFront và giữ Hộp thư ở trạng thái **Trực tuyến**. Trong DevTools, chọn **Network → Fetch/XHR**, lọc `/prod/conversations` rồi bấm **Đồng bộ danh sách** trên Portal. Kiểm tra dòng `conversations?limit=50` có trạng thái **200**. Khi chụp, đóng phần chi tiết yêu cầu để tránh lộ thông tin xác thực và ẩn URL chứa vé.

{{< workshop-screenshot src="images/5-Workshop/5-3-5/03-cloudfront-portal-network.png" alt="Portal trên CloudFront hiện Trực tuyến và hội thoại WebChat mô phỏng R1810. Network hiển thị conversations?limit=50 trả HTTP 200" >}}

Ngày 18/12/2026 lúc 19:37:49 (UTC+7), `GET /prod/conversations?limit=50` trả HTTP 200. Nhóm kiểm tra riêng định dạng JSON và `Cache-Control: no-store`. Ô tìm kiếm R1810 chỉ lọc danh sách trên giao diện. Nhóm không mở hội thoại hay gửi tin trong lần kiểm tra này. Thời gian ở cột **Time** chỉ thuộc yêu cầu đang hiển thị. Xem [mục 5.4.4](../../4-testing-demo/4-performance-demo-video/) để đối chiếu p50/p95.

Nếu REST trả HTML, kiểm tra behavior `/prod/*`, đường dẫn stage và trang lỗi CloudFront. Nếu API trả 400 cho PATCH, kiểm tra tab đang tải đúng JS và payload có `expectedVersion`. Khi Simulator trả 403, đối chiếu phản hồi với trạng thái Ingest và nhật ký WAF trước khi kết luận.

Sau khi ghi nhận E01–E05 và phiên bản thực tế, chuyển sang [5.4.1. Luồng tin nhắn](../../4-testing-demo/1-message-flow/).
