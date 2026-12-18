---
title: "Giao diện Frontend"
date: 2026-12-18
weight: 5
chapter: false
pre: " <b> 5.3.5 </b> "
draft: true
params:
  owner: "Nhật Anh"
  contributors: ["Duy"]
  report_section: "5.3.5"
---

<!-- Nhật Anh chủ trì, Duy phối hợp. Giữ draft đến khi nhóm duyệt ảnh và cả hai bản ngôn ngữ. -->

Trong phần này, bạn chạy **Agent Portal** và **Customer Simulator** trên máy, cấu hình đăng nhập Amazon Cognito rồi tạo bản build cho Sydney (`ap-southeast-2`). Telegram là kênh thật duy nhất. Shopee, Zalo và WebChat có nhãn **Mô phỏng**, kể cả khi tin nhắn đi qua AWS.

> **Bản đã kiểm tra ngày 18/12/2026.** CloudFront phục vụ frontend [PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/11) tại `976d013`. Hai lần build sạch cho cùng 13 tệp và cùng mã băm. Nhóm đã kiểm tra đăng nhập Cognito bằng hai phiên riêng, đổi tài khoản và gửi tin hai chiều. Gói PR #7 (`6a1d087`) được giữ để khôi phục.

## 1. Chọn cách chạy

- **Phát triển không cần AWS.** Chạy `npm run dev` với `VITE_USE_MOCK=true`. Trình duyệt lưu dữ liệu trong `localStorage`. Các tab cùng origin trao đổi sự kiện qua `BroadcastChannel`.
- **Thử API thật từ máy cá nhân.** Chạy `npm run dev:aws`. Vite lắng nghe tại `127.0.0.1:5174`, tắt mock cho tiến trình này và chuyển tiếp `/prod/*` tới CloudFront.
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

Sau khi cài các gói npm, chạy các lệnh sau từ thư mục gốc frontend. Chỉ cần cài Chromium một lần cho phiên bản Playwright đang dùng.

```bash
npx playwright install chromium
npm run test:e2e -- --workers=1 --reporter=list
```

Bộ [kiểm thử local](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/README.md) có 23 bài trên cây mã nguồn PR #11. Trong đó có 21 bài cho MF-01 đến MF-11 và 2 bài [đo hiệu năng](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/performance.spec.js) trên mock. Hai bài mới kiểm tra dữ liệu xuất từ hai tab, cách tính p50/p95 và cách xử lý HTTP 409 cùng lỗi sao chép CSV.

Để diễn tập quy trình nghiệm thu AWS ngay trên máy, chạy riêng lệnh dưới đây sau khi bộ trên kết thúc.

```bash
npm run test:e2e:aws:local
```

Lệnh này kiểm tra các điều kiện an toàn rồi chạy 17 bài bằng dữ liệu giả lập. Hai bộ dùng chung cổng `127.0.0.1:5189`, tự khởi động Vite và chặn truy cập bên ngoài. Không cần tài khoản AWS. Hậu tố `:local` rất quan trọng vì `npm run test:e2e:aws` có thể ghi dữ liệu thật.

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
- Vite đưa các biến `VITE_*` vào mã trình duyệt. Không điền mật khẩu, JWT, vé WebSocket, token bot hay secret của webhook và origin. CloudFront gắn header xác minh origin. Không đưa tệp cấu hình local vào Git.

Khi được phép dùng AWS thật, chạy `npm run dev:aws` rồi mở `http://127.0.0.1:5174/#login`. Chọn **Đăng nhập**. Nếu gặp `NEW_PASSWORD_REQUIRED` ở lần đầu, nhập mật khẩu mới theo chính sách của pool, bấm **Đổi mật khẩu** và kiểm tra Hộp thư. Portal ưu tiên `cognito:username` nếu đó không phải UUID, sau đó dùng email nếu có. Đối chiếu định danh này với `assignedAgent` khi nhận ca.

**Sau khi đăng nhập.** Kiểm tra Hộp thư và dấu **Trực tuyến**. Ảnh dưới đây chụp phiên nhận trên CloudFront sau khi đăng nhập Cognito trong [lượt R1810](../../4-testing-demo/4-performance-demo-video/) ngày 18/12/2026. Ô tìm kiếm chỉ hiện hội thoại WebChat **Mô phỏng** của lượt thử.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/02-r1810-portal-ws.png" alt="Hộp thư sau khi đăng nhập Cognito, trạng thái Trực tuyến và hội thoại WebChat mô phỏng R1810" >}}

## 4. Tạo và bàn giao bản build

Dùng thư mục nguồn sạch. Đặt bản sao của các lần build trước ở ngoài thư mục này để Tailwind không quét nhầm và làm đổi CSS. Tại máy thực hành, giữ các ID và URL công khai của bước 3 trong `.env.local` và tạo `.env.production.local` cạnh đó. Kiểm tra xem terminal có biến `VITE_*` nào ghi đè cấu hình tệp hay không. Đặt hai cờ production sau.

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

**Nếu tên bundle khác manifest**, kiểm tra cả biến rỗng. Khi nhóm bỏ dòng `VITE_AUTH_HEADER_PREFIX=`, tên một số tệp JavaScript thay đổi dù `check-env` vẫn đạt. Đặt lại dòng này với giá trị rỗng trong tệp môi trường và giữ đúng bộ biến của bản phát hành. PR #11 dùng danh sách nhân viên mặc định, không đặt thêm `VITE_AGENT_LIST`.

### Đối chiếu bản phát hành và bản khôi phục

Nén **nội dung** của `dist/` với `index.html` ở gốc ZIP và 12 tệp trong `assets/`. Ghi commit, thời điểm build, biến public, kích thước và SHA-256 của ZIP và từng tệp, kể cả module tải sau. Chỉ đưa nội dung web lên S3. Giữ ZIP, manifest và minh chứng bên ngoài website.

| Vai trò | Gói web | Manifest | SHA-256 của ZIP | SHA-256 của HTML |
| --- | --- | --- | --- | --- |
| Đã phát hành #11 | `frontend-976d013.zip` | `build-manifest.json` | `bd057c91c61f` | `d80c8a90c3d8` |
| Khôi phục #7 | `rollback-6a1d087.zip` | `rollback-manifest.json` | `11ba90c0ac95` | `bab0e5f15ac0` |

Bảng dùng 12 ký tự đầu để nhận diện gói ngày 17/12. Khi xác minh, dùng toàn bộ SHA-256 trong manifest của đúng lần build. Nếu có bộ bàn giao `HN19-main-976d013`, chạy hai lệnh sau tại thư mục chứa `verify.py` với Python 3.10 trở lên. Cả hai lệnh chỉ đọc tệp local.

```bash
python verify.py candidate
python verify.py baseline
```

Gói #11 đã qua 87/87 bài kiểm thử đơn vị. Chromium ngoại tuyến đã tải trang chủ, màn hình đăng nhập và toàn bộ module của cả hai gói. Bước này chưa dùng tài khoản Cognito.

### Phối hợp chuyển bản với người quản lý CloudFront

1. Trước đợt phát hành đã duyệt, lưu phiên bản hoặc bản sao đối tượng S3 cùng `Content-Type`, `Cache-Control` và cấu hình mã hóa. Kiểm tra gói khôi phục vẫn khớp bản đang phục vụ. Nếu khác, dừng và xác định lại bản dự phòng. Lưu nháp, tạm dừng ghi và đóng tab cũ.
2. Giữ các tệp cũ. Tải 11 asset tên mới trước. Đối chiếu đủ 12 asset, kể cả `assets/vendor-motion-CjMwq0pQ.js` dùng chung với #7. Dùng `application/javascript` cho JS và `text/css` cho CSS. Đặt `public,max-age=31536000,immutable` cho JS/CSS có tên gắn hash. Bốn tệp vendor của #7 thiếu header này tại điểm kiểm tra, trong đó có tệp dùng chung. Kiểm tra metadata S3 ngay cả khi công cụ đồng bộ bỏ qua tệp trùng.
3. Xác nhận API Handler, Normalizer và Outbound cùng xử lý `version`. Tải `index.html` **cuối cùng** với `text/html; charset=utf-8` và `no-cache,max-age=0,must-revalidate`. Trong [CloudFront](../6-s3-cloudfront-waf/), tạo invalidation cho `/` và `/index.html`. Thêm đường dẫn của tệp dùng chung nếu cần làm mới header. Chờ **Completed**, sau đó mở phiên mới.
4. Nếu màn hình trắng, đăng nhập lỗi hoặc không tải được module, tạm dừng thử ghi và thống nhất với nhóm có cần khôi phục hay không. Khi khôi phục, kiểm tra lại asset của #7, phục hồi metadata đã lưu rồi chuyển HTML cũ cuối cùng. Làm mới cache và đối chiếu với `rollback-manifest.json`. Bản #7 thiếu bản sửa MF-10 và bảng đo của #11. Việc khôi phục frontend không hoàn tác dữ liệu đã ghi. Khi thử CDK, tạo build riêng từ outputs của môi trường CDK.

## 5. Kiểm tra trên CloudFront

Ngày 17/12/2026, khoảng 20:17 (UTC+7), nhóm kiểm tra `/`, `/index.html` và 12 asset tại `SGN50-P4`. Cả 14 URL khớp **bản #7** qua hai lượt không nén và một lượt yêu cầu gzip. Kết quả này chỉ áp dụng cho điểm phân phối và thời điểm đó. Behavior `/prod/*` dùng `Managed-CachingDisabled`, còn `Default (*)` dùng `Managed-CachingOptimized`.

**Sau khi phát hành PR #11**, lúc 07:31 ngày 18/12/2026 (UTC+7), nhóm đối chiếu 14 URL tại `HAN51-P2` với manifest `976d013`. Mỗi URL được kiểm tra ở hai chế độ `identity` và `gzip`. Cả 28 lần kiểm tra đều đạt. Hai đường dẫn `/` và `/index.html` trả `no-cache,max-age=0,must-revalidate`. Cả 12 asset trả `public,max-age=31536000,immutable`. Có 14 URL vì trang chủ và đường dẫn HTML cùng tham chiếu một tệp.

**Đọc sau khi đổi tài khoản.** Trong bài E05 lúc 08:56, hai phiên thực hiện 11 GET và 2 PATCH trên một hội thoại QA. Cả 13 yêu cầu trả HTTP 200, `no-store`, không có `Age`. Phiên thứ hai thấy thay đổi ngay lần đọc đầu tiên. Nhóm đã khôi phục trạng thái nghiệp vụ của ca thử. Xem [kết quả nhắn tin](../../4-testing-demo/1-message-flow/) và [kiểm tra truy cập](../../4-testing-demo/2-auth-access-security/).

**Kiểm tra sau đợt thử R1809.** Bản chạy trên CloudFront vẫn là #11. Nhóm dùng bộ kiểm thử ở `d81e307` (PR #13) để kiểm tra lịch sử 51 tin và dùng bảng đo của #11 cho [20 tin WebChat mô phỏng](../../4-testing-demo/4-performance-demo-video/). Lúc 14:56:41 (UTC+7), nhóm xác nhận Ingest đã trở về `ALLOW_SIMULATOR=false` và vẫn giữ `REQUIRE_SIMULATOR_AUTH=true`. Giữ `VITE_SIMULATOR_WEBHOOK_AUTH=true` trong bản build. Cờ này yêu cầu trình duyệt gửi thông tin xác thực khi thử, còn Ingest quyết định có nhận tin mô phỏng hay không.

Với bộ bàn giao trên, dùng `python verify.py baseline --live` trước khi chuyển hoặc sau khi khôi phục #7. **Chỉ sau khi phát hành #11**, chạy `python verify.py candidate --live`. Các lệnh này đọc tệp tĩnh công khai. Kiểm tra HTTP 200, MIME, SHA-256 sau giải nén và header cache ở cả hai chế độ `identity` và `gzip`. Với #7, `CACHE_MISMATCH` là cảnh báo cần rà lại dù lệnh trả về thành công. Với #11, sai chính sách cache khiến bước xác minh thất bại. Nếu HTML hoặc asset sai, dừng thử ghi và báo người phụ trách. Mở **Developer Tools → Network** trước khi đăng nhập.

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
