---
title: "Hiệu năng & Video"
date: 2026-12-18
weight: 4
chapter: false
pre: " <b> 5.4.4 </b> "
draft: true
params:
  owner: "Trung Nam"
  contributors: ["Nhật Anh"]
  report_section: "5.4.4"
---

<!-- Trung Nam chủ trì, Nhật Anh phối hợp. Giữ draft đến khi có video và duyệt cả hai bản. -->

Khi gửi một tin WebChat, bạn cần trả lời ba câu hỏi. Mất bao lâu để Simulator nhận phản hồi từ API? Khi nào Portal nhận sự kiện? Mỗi hàm Lambda chạy trong bao lâu? Trong bài này, bạn thu hai tệp CSV trên cùng máy và đối chiếu với CloudWatch tại Sydney (`ap-southeast-2`).

> **Sydney, 18/12/2026 · WebChat mô phỏng trên AWS.** Lượt **R1810** ghi nhận 20/20 phản hồi `QUEUED` và 20/20 tin đến Portal. p95 của webhook là **641,8 ms** và p95 từ lúc gửi đến Portal là **1.505 ms**. Sáu ảnh dưới đây đều thuộc R1810. Giữ **R1809** làm mốc đối chiếu riêng ở phần 5.

## 1. Chọn đúng phép đo

- **REST trên Simulator.** [API client](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/services/apiClient.js) dùng `performance.now()` sau khi lấy token, ngay trước khi gửi, đến khi đọc xong JSON hoặc gặp lỗi. Mỗi lần gọi có một dòng. Lỗi lấy token xảy ra trước khi ghi mẫu. HTTP 200 với `QUEUED` chỉ xác nhận Ingest đã đưa yêu cầu vào hàng đợi.
- **Simulator → Portal.** [Simulator](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/features/simulator/SimulatorView.jsx) đặt `sentAtMs` bằng `Date.now()`. [Normalizer](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/057b8cf257ef17a06083824b44bcbdb7913d01f8/functions/omni-message-normalizer/index.mjs) chuyển mốc này thành `clientSentAtMs`. [Portal](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/hooks/useInbox.js) ghi thời điểm nhận `NEW_MESSAGE` trước khi cập nhật state. Khoảng này bao gồm xử lý trước khi WebSocket chuyển tin. Đo riêng thời điểm DOM hiển thị nếu cần đánh giá giao diện. Telegram và chiều trả lời `OUTBOUND_MESSAGE` nằm ngoài phép đo.
- **Lambda.** Lấy `Duration` từ từng dòng `REPORT` trong CloudWatch Logs. Một lần gọi hàm có thể xử lý một lô SQS. Ghi riêng thời gian khởi tạo và số lần gọi từng hàm.

Thời gian gọi REST và thời gian từ Simulator đến Portal có thể chồng lấp. Không cộng hai số này hoặc lấy hiệu để suy ra thời gian chờ SQS.

### Kiểm tra công cụ trên máy

Sau khi cài các gói và Chromium theo [mục 5.3.5](../../3-manual-deployment/5-frontend/), chạy tại thư mục frontend.

```bash
node --test tests/performance.test.mjs tests/latencyAndEnvCheck.test.mjs
npm run test:e2e -- performance.spec.js --workers=1
```

[Hai bài Playwright](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/performance.spec.js) đối chiếu hai CSV sau 20 lần gửi, tính lại p50/p95 và kiểm tra HTTP 409 cùng lỗi sao chép. Dữ liệu `mock` và `local-e2e` chỉ dùng để kiểm tra công cụ trên máy.

## 2. Chuẩn bị lượt đo Sydney

1. Đối chiếu bản CloudFront với `build-manifest.json` theo mục 5.3.5. Ghi phiên bản frontend và Lambda thực tế. Khi đo R1809 và R1810 trên #11, nhóm giữ #7 để khôi phục. Bản #7 thiếu bảng đo. Ngày 19/12/2026, nhóm triển khai #15 (`ccd188e`) và giữ #14 (`7c272ab`) để khôi phục. Các số đo bên dưới vẫn thuộc #11. Nhãn `http` chỉ cho biết ứng dụng dùng HTTP.
2. Xác nhận E01–E05 và thử WebChat hai chiều theo [MF-03 ở mục 5.4.1](../1-message-flow/). Chỉ gửi dữ liệu thử trong thời gian đã duyệt. Kiểm tra `VITE_SIMULATOR_WEBHOOK_AUTH=true`, `REQUIRE_SIMULATOR_AUTH=true` và nhờ người phụ trách xác nhận `ALLOW_SIMULATOR=true` cho lượt thử. Ghi lại giá trị ban đầu.
3. Dùng hai hồ sơ trình duyệt độc lập trên cùng máy để hai phiên dùng chung đồng hồ. Giữ quy ước MF-03. **A nhận ở Portal, B gửi từ Simulator**. [Hướng dẫn frontend](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/PERFORMANCE.md) gọi hai tab theo thứ tự ngược lại. Đặt tên tệp theo vai trò.
4. Đặt mã lượt đo. Ghi giờ bắt đầu và kết thúc kèm múi giờ, môi trường, trình duyệt, mạng, số tab, số người gửi đồng thời, kênh, kích thước tin, nhịp gửi, số lần dự kiến và khoảng chờ sau tin cuối. Chọn lúc ít lưu lượng khác để nhận diện đúng các tin thử.

### Điều kiện của hai lượt đo

Cả hai lượt chạy trên `prod` qua CloudFront với frontend [PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/11) (`976d013`) và hai phiên Chromium 151.0.7922.34 trên cùng máy. Mỗi lượt có một người gửi tuần tự 20 tin WebChat mô phỏng, mỗi tin 8 byte ASCII. B chờ ít nhất 600 ms sau mỗi phản hồi `QUEUED` trước khi gửi tiếp. Hai tab tiếp tục ghi 10 giây sau phản hồi cuối.

| Điều kiện | R1810 | R1809 · mốc đối chiếu |
| --- | --- | --- |
| Trước khi đo | Hội thoại QA mới, không gửi tin làm nóng | Đã nhận 51 sự kiện MF-09, đặt lại cả hai bộ đo và đổi hội thoại |
| Lần gửi đầu và cuối (UTC+7) | 18:44:43.576–18:45:04.599 | 14:56:13.723–14:56:33.418 |
| Khoảng cách giữa hai lần bắt đầu gửi | 878–2.346 ms, trung vị 1.011 ms | 900–1.354 ms, trung vị 932 ms |

Ở R1810, kích thước và SHA-256 của các tệp frontend đã tải khớp manifest. Bộ kiểm thử dùng mã nguồn `d81e307`. Chỉ tính độ trễ từ từng mẫu, loại thời gian chạy Playwright và 51 tin MF-09 khỏi kết quả.

Bộ [tổng hợp kết quả của PR #12](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/scripts/acceptance/README.md) chạy trên máy. Đặt tên tệp của B là `sender.csv`, của A là `receiver.csv`. Với bản mô phỏng `local-e2e`, nhóm đã ghép đủ 20 cặp. Phần 5 chỉ dùng số đo trên AWS đã đối chiếu với CloudWatch.

## 3. Thu hai tệp CSV

1. Để lặp lại R1810, bỏ qua bước làm nóng. Nếu cần làm nóng cho lượt khác, gửi tin thử trước khi đặt lại hai bộ đo. Trong Hộp thư của cả hai phiên, mở **Công cụ QA và đo độ trễ**, chọn **Phiên mới** và xác nhận xóa số liệu cũ. Kiểm tra **Hiệu năng · http** và **Đang đo**.
2. Giữ A ở Hộp thư và kiểm tra **Trực tuyến**. Chuyển B sang Simulator trong cùng tab. Ví dụ, gửi tuần tự 20 tin WebChat đến cùng một hội thoại thử. Dùng `externalMessageId` khác nhau, cùng kích thước và nhịp gửi. Ghi số lần thực sự gửi. Tách riêng Shopee, Zalo, thử gửi trùng, gây lỗi và gửi lại.
3. Đợi hết khoảng quan sát đã chọn. Ghi số **Đang chờ** và chọn **Dừng đo** ở A. Quay về Hộp thư ở B bằng điều hướng trong ứng dụng rồi dừng đo ở B. Dừng đo giữ nguyên các dòng đang chờ và yêu cầu vẫn có thể hoàn tất sau đó.
4. Chọn **Tải CSV** ở từng tab, lưu riêng tệp người gửi và người nhận. **Xuất CSV** sao chép vào bộ nhớ tạm. Nếu trình duyệt từ chối, dùng **Tải CSV**. Kiểm tra tệp trước khi tải lại trang, đăng xuất hoặc mở phiên mới vì các thao tác này xóa dữ liệu đo trong tab.
5. Chụp trọn hai bảng sau khi dừng đo. Che thông tin nhận diện trước khi chia sẻ. Ngay khi kết thúc hoặc gặp lỗi, nhờ người phụ trách khôi phục cờ Simulator và kiểm tra lại sau khi tải lại Console.

[Bảng đo](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/features/inbox/PerformancePanel.jsx) vẫn ghi khi đóng bảng. Mỗi tab giữ tối đa 1.000 dòng chung cho REST và WS. Khi thấy **Đã đủ mẫu**, lưu CSV và bắt đầu lượt mới. Đánh dấu lượt bị giới hạn để tránh coi dữ liệu thiếu là kết quả đầy đủ.

**Ảnh 01 · WebChat mô phỏng, tab gửi B.** Đọc dòng POST đầu tiên. Trong 40 dòng CSV có 20 POST và 20 sự kiện WS từ Portal chạy nền. p95 WS ở B là 1.514 ms. Loại cả 20 sự kiện này để tránh đếm hai lần.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/01-r1810-sender-rest.png" alt="R1810 · WebChat mô phỏng. Tab B ghi 20 webhook thành công, REST p50 232,8 ms và p95 641,8 ms." >}}

**Ảnh 02 · WebChat mô phỏng, Portal nhận A.** Dùng dòng `NEW_MESSAGE webchat` của phiên độc lập này. Cả hai ảnh giao diện được chụp lúc 18:45:15 (UTC+7) trong phiên đo R1810.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/02-r1810-portal-ws.png" alt="R1810 · WebChat mô phỏng. Portal A nhận 20 tin duy nhất, p50 331 ms và p95 1.505 ms." >}}

## 4. Đối chiếu từng mẫu và tính p50/p95

Mở hai tệp `omniinbox-<mode>-<sessionStartMs>.csv`. Khi nhập bảng tính, giữ `sessionStartMs`, `startedAtMs`, `finishedAtMs` và `clientSentAtMs` ở dạng mili giây Unix. Kiểm tra môi trường trong `mode`, kết quả trong `outcome` và mã HTTP trong `status` nếu có. Lọc từng tệp theo phiên, `kind` và `operation` như sau.

**B gửi · REST.** Lọc `kind` bằng `REST` và `operation` bằng `POST /simulator/webhook/webchat`. Đếm mọi lần gọi webhook. Nhãn trong CSV bỏ tiền tố `/prod`.

**A nhận · WS.** Lọc `kind` bằng `WS` và `operation` bằng `NEW_MESSAGE webchat`. Mỗi `messageId` hợp lệ chỉ được tính một lần trong phiên. Bỏ qua WS nền của B.

- **Ghép tin.** Đối chiếu kênh và `clientSentAtMs` trong lượt gửi tuần tự. Nếu nhiều tin trùng mili giây, ghi rõ chưa ghép được. `messageAlias` và `conversationAlias` chỉ có ý nghĩa trong một phiên của một tab. WS bỏ qua ID trống hoặc trùng, mốc thiếu hoặc không hợp lệ, mốc trước phiên và độ trễ âm.
- **Đếm kết quả.** Tách `ok`, `pending` và `timeout`. Timeout gồm HTTP 408, 504 và lỗi hết thời gian do client nhận diện. Cột **Lỗi** gộp `http_error`, `network_error`, `invalid_json` và `business_error`. HTTP 409 là lỗi HTTP. Kết quả `ok: false` hoặc tin đi `FAILED`, `SENDING`, `UNKNOWN` có thể là lỗi nghiệp vụ dù HTTP 200. Đối chiếu lịch sử trước khi cân nhắc gửi lại.
- **Tính phân vị.** Theo [mã tính của PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/services/latencyTracker.js), sắp `latencyMs` tăng dần cho `n` dòng `ok` của từng nhóm. Lấy vị trí `ceil(p × n / 100)`, tính từ 1. Với 20 mẫu thành công, p50 là mẫu thứ 10 và p95 là mẫu thứ 19. Nếu không có mẫu thành công, để trống cả hai. Dùng trực tiếp `latencyMs` cho REST vì đồng hồ đo khác với đồng hồ ghi thời điểm. Với WS, kiểm tra `latencyMs` = `finishedAtMs` − `clientSentAtMs`.
- **Kiểm tra lại.** Đối chiếu với `groupSuccess`, `groupP50Ms` và `groupP95Ms`. Ba giá trị lặp lại trên từng dòng của nhóm, chỉ đọc một lần. Khi gộp các lượt cùng điều kiện, tính lại từ mẫu thô. Với `PATCH /conversations/:id`, tách lượt nhận ca, đổi trạng thái và đánh dấu đã đọc vì chúng dùng chung nhãn.

Với mỗi nhóm REST, kiểm tra **Tổng = Thành công + Lỗi + Timeout + Đang chờ**. Đối chiếu số lần gửi, số webhook thành công và số tin duy nhất ở A. Nếu lệch, kiểm tra giới hạn phiên, thời điểm gửi, mất kết nối và lịch sử sau khi lưu CSV. WS chỉ ghi tin quan sát được. Dấu gạch ở cột lỗi WS và tin còn thiếu chưa đủ để kết luận tỷ lệ lỗi hay timeout.

## 5. Kết quả tại Sydney và cách kiểm chứng

### Từ lúc gửi đến Portal

Mỗi lượt có 20 lần gửi, 20 phản hồi HTTP 200 `QUEUED` và 20 sự kiện `NEW_MESSAGE` duy nhất ở A. Ghép đủ 20 cặp theo kênh và `clientSentAtMs`, không có lỗi, timeout hay yêu cầu đang chờ. Loại WS nền của B ở cả hai lượt và một GET lịch sử ở R1809. Bảng ghi độ trễ theo mili giây (ms). Tính phân vị riêng từng lượt, giữ cả 20 mẫu phía trình duyệt.

| Lượt · phép đo | Min | p50 | p95 | Max |
| --- | --- | --- | --- | --- |
| **R1810 · REST** | 186,1 | 232,8 | 641,8 | 1.607,6 |
| **R1810 · WS** | 296 | 331 | 1.505 | 3.003 |
| R1809 · REST | 181 | 242,7 | 582,9 | 643,9 |
| R1809 · WS | 264 | 291 | 700 | 813 |

Ở R1810, sau khi tắt Simulator, nhóm đọc lại lịch sử qua REST và xác nhận đủ 20 `messageId` đã nhận ở A. Không gửi lại hay gọi PATCH. Lúc 18:45:20.724 (UTC+7), nhóm xác nhận `ALLOW_SIMULATOR=false`, `REQUIRE_SIMULATOR_AUTH=true`. Khi tải lại Console, cả sáu biến môi trường Ingest khớp cấu hình ban đầu.

**Vì sao cần giữ hai lượt riêng?** p95 đến Portal của R1810 cao hơn mốc đối chiếu 805 ms. Hai tin đầu mất 3.003 ms và 1.505 ms, lâu nhất trong lượt. Theo thời gian ghi log, hai tin này trùng với hai lần khởi động lạnh của Normalizer. Nhóm chưa đo riêng độ trễ mạng, thời gian chờ SQS hay tác động của khởi động lạnh. Hai lượt gửi tuần tự chưa đủ để kết luận mã nguồn làm thay đổi hiệu năng.

### Thời gian chạy Lambda

Phân loại **cold** khi `REPORT` có trường `Init Duration` và **warm** khi bản ghi đầy đủ nhưng thiếu trường này. Để riêng bản ghi không đầy đủ. Tính p50/p95 trên `Duration` của các lần gọi thành công trong từng nhóm. Với 18 hoặc 19 mẫu warm, p95 theo cách tính ở phần 4 bằng giá trị lớn nhất.

| Lượt · hàm | Warm (n) | p50 (ms) | p95 (ms) |
| --- | --- | --- | --- |
| **R1810 · Ingest** | 19 | 17,78 | 170,59 |
| **R1810 · Normalizer** | 18 | 97,17 | 466,02 |
| R1809 · Ingest | 20 | 13,51 | 55,99 |
| R1809 · Normalizer | 20 | 99,36 | 145,02 |

R1809 có 40 mẫu warm. R1810 có 37 mẫu warm và 3 mẫu cold. Bảng sau liệt kê từng mẫu cold vì số mẫu quá ít để mô tả phân phối. Cột `Init Duration` ghi riêng thời gian khởi tạo.

| R1810 · cold | Duration (ms) | Init Duration (ms) |
| --- | --- | --- |
| Ingest | 637,25 | 340,08 |
| Normalizer (1) | 794,95 | 448,43 |
| Normalizer (2) | 793,41 | 395,13 |

### Đối chiếu tin thứ hai của R1810

1. Trong tệp `5-4-4-manual-2026-12-18-R1810-matched.csv`, tìm dòng `seq = 2`. Simulator đọc xong phản hồi HTTP 200 sau **210,5 ms**. Portal nhận tin sau **1.505 ms** tính từ lúc gửi.
2. Dùng cùng `clientSentAtMs` để tìm hai dòng trong tệp Lambda của R1810. Ingest có `Duration` 25,98 ms (warm). Normalizer có `Duration` 793,41 ms và `Init Duration` 395,13 ms (cold).
3. Sắp xếp 20 giá trị `Portal_WS_ms` từ nhỏ đến lớn. Tin thứ hai đứng ở vị trí 19, nên độ trễ của tin này chính là **p95**. Tin đầu tiên mất 3.003 ms và đứng ở vị trí 20.

### Kiểm tra R1810 trên CloudWatch

Trong **CloudWatch → Logs Insights**, chọn Sydney và khoảng **11:44:47–11:45:11 UTC ngày 18/12/2026**. Chọn cả hai nhóm log `/aws/lambda/omni-webhook-ingest` và `/aws/lambda/omni-message-normalizer`. Ghi phiên bản, runtime, kiến trúc, bộ nhớ, timeout và cấu hình lô SQS nếu xác minh được. Cả hai hàm ở R1810 có 256 MB. Riêng `REPORT` chưa cho biết commit backend.

Nhóm chụp ảnh 03–06 sau khi tắt Simulator. Vùng tài khoản AWS ở góc trên bên phải được che mờ.

```text
filter @type = "REPORT"
| parse @log /\/aws\/lambda\/(?<Lambda>[^:]+)$/
| stats count(*) as N, min(@duration) as Min_ms, max(@duration) as Max_ms,
    max(@maxMemoryUsed) / 1000000 as Peak_MB, sum(if(ispresent(@initDuration),1,0)) as Cold by Lambda
| sort Lambda desc
```

**Ảnh 03 · WebChat mô phỏng, tổng quan.** Mỗi hàm có 20 dòng `REPORT`. Ingest dùng tối đa 104 MB, Normalizer dùng tối đa 113 MB.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/03-r1810-cloudwatch.png" alt="R1810 · WebChat mô phỏng. CloudWatch có 40 REPORT, gồm một lần gọi Ingest và hai lần gọi Normalizer có Init Duration." >}}

Chạy truy vấn chi tiết rồi lọc bảng theo tên hàm để xem từng nhóm 20 dòng. Đọc `ms` là thời gian chạy, `Bill` là thời gian tính phí, `MB` là bộ nhớ cấp và `Used` là bộ nhớ tối đa đã dùng. Truy vấn hiển thị `Init = 0` cho dòng thiếu trường khởi tạo. CSV giữ ô đó trống.

```text
filter @type = "REPORT"
| parse @log /\/aws\/lambda\/(?<Lambda>[^:]+)$/
| fields @timestamp, @duration as ms, @billedDuration as Bill, @memorySize / 1000000 as MB, @maxMemoryUsed / 1000000 as Used, coalesce(@initDuration, 0) as Init
| sort Lambda desc, @timestamp asc
| display @timestamp, Lambda, ms, Bill, MB, Used, Init
```

**Ảnh 04 · WebChat mô phỏng, Ingest.** Đối chiếu dòng có `Init` 340,08 ms với mẫu cold trong bảng trên.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/04-r1810-ingest.png" alt="R1810 · WebChat mô phỏng. 20 lần gọi Ingest, Duration từ 8,61 đến 637,25 ms." >}}

**Ảnh 05 · WebChat mô phỏng, Normalizer.** Hai dòng có `Init` 448,43 ms và 395,13 ms.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/05-r1810-normalizer.png" alt="R1810 · WebChat mô phỏng. 20 lần gọi Normalizer, Duration từ 82,17 đến 794,95 ms." >}}

Để kiểm tra từng lô, ghép `REPORT` với `NORMALIZER_BATCH_END` theo `@requestId` trong Normalizer. Truy vấn dưới đây chỉ tính vào `Matched` các lần gọi có đúng một bản ghi thành công trong lô và không có lỗi. Điều kiện này áp dụng cho lượt đo này. Nếu kích thước lô khác, kiểm tra lại số bản ghi theo từng lô.

```text
filter @log like /omni-message-normalizer$/ and (@type = "REPORT" or @message like /NORMALIZER_BATCH_END/)
| stats count(@duration) as reports, count(batchSize) as batches, max(batchSize) as size, max(succeeded) as ok, max(failed) as fail by @requestId
| stats count(*) as Invocations, sum(reports) as Reports, sum(batches) as Batches, sum(size) as Records,
    sum(ok) as Succeeded, sum(fail) as Failed, sum(if(reports=1 and batches=1 and size=1 and ok=1 and fail=0,1,0)) as Matched
```

**Ảnh 06 · WebChat mô phỏng, kết quả xử lý.** Cả 20 lô đều khớp. Có 20 bản ghi thành công, 0 bản ghi lỗi. Kích thước lô quan sát được là một, giới hạn cấu hình chưa được xác minh.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/06-r1810-batches.png" alt="R1810 · WebChat mô phỏng. CloudWatch ghép đủ 20 REPORT với 20 NORMALIZER_BATCH_END, không có bản ghi lỗi." >}}

### Ghép mẫu trình duyệt với log AWS

Ghép `clientSentAtMs` với lịch sử để lấy `createdAt` do Ingest ghi. Dùng đồng hồ AWS để ghép log và đồng hồ máy khách để đo đến Portal. Ước tính thời điểm Normalizer bắt đầu xử lý bằng thời điểm `REPORT` trừ `Duration`. Hai hàm có thể chạy chồng lấp. Không có mã truy vết chung giữa chúng, nên kết quả ghép dựa trên thời gian.

- **R1810.** Xét từ mỗi `createdAt` đến trước `createdAt` kế tiếp. Khoảng cuối kết thúc ở cuối truy vấn. Mỗi khoảng có đúng một `REPORT` Ingest và một mốc bắt đầu xử lý Normalizer ước tính. Không dùng lại dòng nào.
- **R1809.** Từ 07:56:13.673 đến 07:56:43.610 UTC, mỗi hàm có 23 dòng `REPORT`. Loại ba dòng trước tin đầu của mỗi hàm. Mỗi `createdAt` khớp với một `REPORT` Ingest sau 8–56 ms và một lần xử lý Normalizer bắt đầu trong vòng 150 ms kể từ `REPORT` Ingest. Đối chiếu mã yêu cầu xác nhận 20 lô, mỗi lô thành công một bản ghi. Các ngưỡng này chỉ áp dụng cho R1809. Khi kiểm tra R1809, cả hai hàm dùng `$LATEST`, Node.js 22.x, arm64, 256 MB và timeout 5 giây.

Lưu CSV đã làm sạch tại `docs/report/evidence/` theo mã lượt đo. Mỗi lượt có ba tệp kết thúc bằng `sender.csv`, `receiver.csv` và `lambda.csv`. R1810 có thêm `matched.csv` để kiểm tra từng tin. Ghi nguồn và cấu hình vào bảng minh chứng nội bộ. Tách riêng kết quả CDK.

## 6. Video demo

**Liên kết video, thời lượng và mốc phát thực tế đang chờ bổ sung.** Lên kế hoạch quay 3–5 phút ở 1080p bằng bản AWS đã xác minh. Các mốc dưới đây là dự kiến. Quay riêng phần demo để thao tác trình diễn không làm thay đổi số đo. Sau khi dựng, cập nhật mốc theo video cuối và kiểm tra quyền xem liên kết trên cả hai bản ngôn ngữ.

| Mốc dự kiến | Nội dung cần cho thấy |
| --- | --- |
| 00:00–00:45 | Sơ đồ, CloudFront và Portal sau đăng nhập Cognito. Phân biệt Telegram thật với WebChat, Shopee và Zalo có nhãn **Mô phỏng**. |
| 00:45–02:15 | Đặt Portal cạnh các kênh thử. Nhận tin, lọc, phân công, đổi trạng thái và trả lời hai chiều. Chỉ minh họa Telegram khi đã xác nhận chat thử. |
| 02:15–02:35 | Đối chiếu [tin gửi trùng](../3-deduplication-retry-dlq/) với lịch sử và log tương ứng. |
| 02:35–02:49 | Chiếu ảnh 01–02 của R1810. Chỉ vào dòng POST ở B, rồi dòng NEW_MESSAGE ở A. Nêu p95 REST 641,8 ms và p95 đến Portal 1.505 ms. |
| 02:49–03:08 | Chiếu ảnh 03–05. Đếm 40 REPORT, tách 37 mẫu warm và 3 mẫu cold. Dùng cột Init để nhận diện một lần khởi động lạnh của Ingest và hai lần của Normalizer. |
| 03:08–03:15 | Chiếu ảnh 06. Xác nhận 20/20 lô thành công. Nhắc lại p95 đến Portal của lượt đối chiếu R1809 là 700 ms. |
| 03:15–04:15 | Dùng minh chứng retry, DLQ, cảnh báo và SNS từ ca đã duyệt. Chú thích khoảng chờ đã cắt theo thời gian thực tế. |
| 04:15–04:45 | Trình bày [kiểm tra truy cập](../2-auth-access-security/) khi thiếu xác thực REST hoặc vé WebSocket. Nêu các phần chưa xác minh. |

Chỉ dùng dữ liệu thử. Che mật khẩu, JWT, vé, chuỗi truy vấn URL, định danh và nội dung khách hàng ở cả ảnh, log và video. Giữ video ngoài Git. Chỉ kết luận về hiệu năng sau khi đối chiếu mẫu thô, sai lệch và cấu hình thật.
