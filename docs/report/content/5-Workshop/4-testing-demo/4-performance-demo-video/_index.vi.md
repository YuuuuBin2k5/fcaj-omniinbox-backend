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

<!-- Trung Nam chủ trì, Nhật Anh phối hợp. Giữ draft để bổ sung video, ảnh trong static/images/5-Workshop/5-4-4/ và duyệt cả hai bản. -->

Khi gửi một tin WebChat, bạn cần trả lời ba câu hỏi. Mất bao lâu để Simulator nhận phản hồi từ API? Khi nào Portal nhận sự kiện? Mỗi hàm Lambda chạy trong bao lâu? Trong bài này, bạn thu hai tệp CSV trên cùng máy và đối chiếu với CloudWatch tại Sydney (`ap-southeast-2`).

> **Sydney, 18/12/2026.** Đã đo 20 tin WebChat trên [PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/11) tại `976d013`. Dữ liệu lấy từ hai tệp CSV cùng lượt R1809. Thời lượng bài Playwright không được dùng để tính độ trễ từng tin. Đã đối chiếu với CloudWatch. Video demo đang chờ bổ sung.

## 1. Chọn đúng phép đo

| Nguồn | Bắt đầu và kết thúc | Cách đọc |
| --- | --- | --- |
| REST trên Simulator | [API client](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/services/apiClient.js) dùng `performance.now()` sau khi lấy token, ngay trước khi gửi, đến khi đọc xong JSON hoặc gặp lỗi. | Mỗi lần gọi có một dòng. Lỗi lấy token xảy ra trước khi ghi mẫu. HTTP 200 với `QUEUED` chỉ xác nhận Ingest đã đưa yêu cầu vào hàng đợi. |
| Simulator → Portal | [Simulator](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/features/simulator/SimulatorView.jsx) đặt `sentAtMs` bằng `Date.now()`. [Normalizer](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/057b8cf257ef17a06083824b44bcbdb7913d01f8/functions/omni-message-normalizer/index.mjs) chuyển mốc này thành `clientSentAtMs`. [Portal](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/hooks/useInbox.js) ghi thời điểm nhận `NEW_MESSAGE` trước khi cập nhật state. | Khoảng này bao gồm xử lý trước khi WebSocket chuyển tin. Đo riêng thời điểm DOM hiển thị nếu cần đánh giá giao diện. Telegram và chiều trả lời `OUTBOUND_MESSAGE` nằm ngoài phép đo. |
| Lambda | Lấy `Duration` từ từng dòng `REPORT` trong CloudWatch Logs. | Một lần gọi hàm có thể xử lý một lô SQS. Ghi riêng thời gian khởi tạo và số lần gọi từng hàm. |

Thời gian gọi REST và thời gian từ Simulator đến Portal có thể chồng lấp. Không cộng hai số này hoặc lấy hiệu để suy ra thời gian chờ SQS.

### Kiểm tra công cụ trên máy

Sau khi cài các gói và Chromium theo [mục 5.3.5](../../3-manual-deployment/5-frontend/), chạy tại thư mục frontend.

```bash
node --test tests/performance.test.mjs tests/latencyAndEnvCheck.test.mjs
npm run test:e2e -- performance.spec.js --workers=1
```

[Hai bài Playwright](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/performance.spec.js) đối chiếu hai CSV sau 20 lần gửi, tính lại p50/p95 và kiểm tra HTTP 409 cùng lỗi sao chép. Dữ liệu `mock` và `local-e2e` chỉ dùng để kiểm tra công cụ trên máy.

## 2. Chuẩn bị lượt đo Sydney

1. Đối chiếu bản CloudFront với `build-manifest.json` theo mục 5.3.5. Ghi phiên bản frontend và Lambda thực tế. Bản khôi phục #7 thiếu bảng đo của #11. Nhãn `http` chỉ cho biết ứng dụng dùng HTTP.
2. Xác nhận E01–E05 và thử WebChat hai chiều theo [MF-03 ở mục 5.4.1](../1-message-flow/). Chỉ gửi dữ liệu thử trong thời gian đã duyệt. Kiểm tra `VITE_SIMULATOR_WEBHOOK_AUTH=true`, `REQUIRE_SIMULATOR_AUTH=true` và nhờ người phụ trách xác nhận `ALLOW_SIMULATOR=true` cho lượt thử. Ghi lại giá trị ban đầu.
3. Dùng hai hồ sơ trình duyệt độc lập trên cùng máy để hai phiên dùng chung đồng hồ. Giữ quy ước MF-03. **A nhận ở Portal, B gửi từ Simulator**. [Hướng dẫn frontend](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/PERFORMANCE.md) gọi hai tab theo thứ tự ngược lại. Đặt tên tệp theo vai trò.
4. Đặt mã lượt đo. Ghi giờ bắt đầu và kết thúc kèm múi giờ, môi trường, trình duyệt, mạng, số tab, số người gửi đồng thời, kênh, kích thước tin, nhịp gửi, số lần dự kiến và khoảng chờ sau tin cuối. Chọn lúc ít lưu lượng khác để nhận diện đúng các tin thử.

**Lượt R1809.** Sau khi nhận đủ 51 sự kiện của MF-09, nhóm đặt lại bộ đo trong cả hai tab và dùng hội thoại khác. Một phiên gửi tuần tự 20 tin WebChat, mỗi tin 8 byte ASCII. Sau mỗi phản hồi `QUEUED`, chờ tối thiểu 600 ms trước tin tiếp theo. Hai lần bắt đầu gửi liên tiếp cách nhau 900–1.354 ms, trung vị 932 ms. Khoảng quan sát sau phản hồi cuối là 10 giây.

Bộ [tổng hợp kết quả của PR #12](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/scripts/acceptance/README.md) chạy trên máy. Đặt tên tệp của B là `sender.csv`, của A là `receiver.csv`. Với bản mô phỏng `local-e2e`, nhóm đã ghép đủ 20 cặp. Bảng ở phần 5 chỉ ghi các mẫu `http` đã xác minh trên AWS.

## 3. Thu hai tệp CSV

1. Gửi một tin khởi động và kiểm tra A nhận được tin. Trong Hộp thư của cả hai phiên, mở **Công cụ QA và đo độ trễ**, chọn **Phiên mới** và xác nhận xóa số liệu cũ. Kiểm tra **Hiệu năng · http** và **Đang đo**.
2. Giữ A ở Hộp thư và kiểm tra **Trực tuyến**. Chuyển B sang Simulator trong cùng tab. Ví dụ, gửi tuần tự 20 tin WebChat đến cùng một hội thoại thử. Dùng `externalMessageId` khác nhau, cùng kích thước và nhịp gửi. Ghi số lần thực sự gửi. Tách riêng Shopee, Zalo, thử gửi trùng, gây lỗi và gửi lại.
3. Đợi hết khoảng quan sát đã chọn. Ghi số **Đang chờ** và chọn **Dừng đo** ở A. Quay về Hộp thư ở B bằng điều hướng trong ứng dụng rồi dừng đo ở B. Dừng đo giữ nguyên các dòng đang chờ và yêu cầu vẫn có thể hoàn tất sau đó.
4. Chọn **Tải CSV** ở từng tab, lưu riêng tệp người gửi và người nhận. **Xuất CSV** sao chép vào bộ nhớ tạm. Nếu trình duyệt từ chối, dùng **Tải CSV**. Kiểm tra tệp trước khi tải lại trang, đăng xuất hoặc mở phiên mới vì các thao tác này xóa dữ liệu đo trong tab.

[Bảng đo](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/features/inbox/PerformancePanel.jsx) vẫn ghi khi đóng bảng. Mỗi tab giữ tối đa 1.000 dòng chung cho REST và WS. Khi thấy **Đã đủ mẫu**, lưu CSV và bắt đầu lượt mới. Đánh dấu lượt bị giới hạn để tránh coi dữ liệu thiếu là kết quả đầy đủ.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/01-simulator-rest.png" alt="Bảng REST của phiên gửi B sau khi dừng đo, hiện nhóm webhook WebChat, số mẫu và trạng thái" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-4/02-portal-ws.png" alt="Bảng WS của Portal A trong cùng lượt đo, hiện số tin WebChat duy nhất và các phân vị" >}}

## 4. Đối chiếu từng mẫu và tính p50/p95

Mở hai tệp `omniinbox-<mode>-<sessionStartMs>.csv`. Khi nhập bảng tính, giữ `sessionStartMs`, `startedAtMs`, `finishedAtMs` và `clientSentAtMs` ở dạng mili giây Unix. Kiểm tra môi trường trong `mode`, kết quả trong `outcome` và mã HTTP trong `status` nếu có. Lọc từng tệp theo phiên, `kind` và `operation` như sau.

| Tệp | kind | operation | Đếm gì? |
| --- | --- | --- | --- |
| B gửi | `REST` | `POST /simulator/webhook/webchat` | Mọi lần gọi webhook. Nhãn CSV bỏ phần stage `/prod`. |
| A nhận | `WS` | `NEW_MESSAGE webchat` | Tin hợp lệ duy nhất theo `messageId` trong phiên. B có thể còn socket Portal chạy nền, bỏ qua các dòng WS của B. |

- **Ghép tin.** Đối chiếu kênh và `clientSentAtMs` trong lượt gửi tuần tự. Nếu nhiều tin trùng mili giây, ghi rõ chưa ghép được. `messageAlias` và `conversationAlias` chỉ có ý nghĩa trong một phiên của một tab. WS bỏ qua ID trống hoặc trùng, mốc thiếu hoặc không hợp lệ, mốc trước phiên và độ trễ âm.
- **Đếm kết quả.** Tách `ok`, `pending` và `timeout`. Timeout gồm HTTP 408, 504 và lỗi hết thời gian do client nhận diện. Cột **Lỗi** gộp `http_error`, `network_error`, `invalid_json` và `business_error`. HTTP 409 là lỗi HTTP. Kết quả `ok: false` hoặc tin đi `FAILED`, `SENDING`, `UNKNOWN` có thể là lỗi nghiệp vụ dù HTTP 200. Đối chiếu lịch sử trước khi cân nhắc gửi lại.
- **Tính phân vị.** Theo [mã tính của PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/src/services/latencyTracker.js), sắp `latencyMs` tăng dần cho `n` dòng `ok` của từng nhóm. Lấy vị trí `ceil(p × n / 100)`, tính từ 1. Với 20 mẫu thành công, p50 là mẫu thứ 10 và p95 là mẫu thứ 19. Nếu không có mẫu thành công, để trống cả hai. Dùng trực tiếp `latencyMs` cho REST vì đồng hồ đo khác với đồng hồ ghi thời điểm. Với WS, kiểm tra `latencyMs = finishedAtMs - clientSentAtMs`.
- **Kiểm tra lại.** Đối chiếu với `groupSuccess`, `groupP50Ms` và `groupP95Ms`. Ba giá trị lặp lại trên từng dòng của nhóm, chỉ đọc một lần. Khi gộp các lượt cùng điều kiện, tính lại từ mẫu thô. Với `PATCH /conversations/:id`, tách lượt nhận ca, đổi trạng thái và đánh dấu đã đọc vì chúng dùng chung nhãn.

Với mỗi nhóm REST, kiểm tra **Tổng = Thành công + Lỗi + Timeout + Đang chờ**. Đối chiếu số lần gửi, số webhook thành công và số tin duy nhất ở A. Nếu lệch, kiểm tra giới hạn phiên, thời điểm gửi, mất kết nối và lịch sử sau khi lưu CSV. WS chỉ ghi tin quan sát được. Dấu gạch ở cột lỗi WS và tin còn thiếu chưa đủ để kết luận tỷ lệ lỗi hay timeout.

## 5. Đối chiếu Lambda và ghi kết quả

Trong **CloudWatch → Logs Insights**, chọn Sydney, đúng khoảng thời gian và từng log group của Ingest, Normalizer hoặc hàm phục vụ API đang đo. Ghi tên hàm, phiên bản, runtime, kiến trúc, bộ nhớ, timeout và kích thước lô SQS nếu có. Dùng truy vấn sau để lấy từng lần gọi.

```text
filter @type = "REPORT"
| fields @timestamp, @duration, @initDuration, @maxMemoryUsed
| sort @timestamp asc
```

Kiểm tra đủ dòng trong khoảng đo và tách lưu lượng khác nếu có thể. Chỉ xếp một lần gọi vào nhóm **cold** khi `REPORT` có `Init Duration`. Trong báo cáo này, dùng nhãn **warm** cho dòng đầy đủ không có trường đó và ghi rõ quy ước này khi so sánh. Nếu thiếu thông tin, ghi chưa phân loại. Khoảng nghỉ giữa hai lần gửi không chứng minh cold start. Đối chiếu lỗi và timeout theo từng hàm, ghi số lần gọi chưa xác định kết quả. Tính p50/p95 của `@duration` theo từng nhóm thành công đã xác minh. Lưu `@initDuration` riêng.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/03-lambda-report.png" alt="Kết quả Logs Insights theo hàm và khoảng đo, hiện Duration và Init Duration khi có, đã che thông tin nhận diện" >}}

### Kết quả AWS tại Sydney, R1809

Chromium 151.0.7922.34, hai phiên độc lập trên cùng máy. Lượt gửi ngày 18/12/2026 từ 14:56:13.723 đến 14:56:33.418 (UTC+7). Ghép đúng 20/20 mẫu theo kênh và mốc gửi. Không thiếu tin, không có mẫu dư, lỗi, timeout hay yêu cầu đang chờ. Loại một GET và 20 sự kiện Portal nền của B khỏi hai phép đo. Chỉ dùng số liệu này cho tải tuần tự đã mô tả.

| Phép đo | Tổng / thành công | p50 (ms) | p95 (ms) | Sai lệch và dữ liệu nguồn |
| --- | --- | --- | --- | --- |
| REST webhook WebChat | 20/20 | 242,7 | 582,9 | B gửi, HTTP 200 QUEUED |
| WS WebChat → Portal | 20/20 | 291 | 700 | A nhận 20 NEW_MESSAGE duy nhất |
| Ingest warm | 20/20 | 13,51 | 55,99 | HTTP 200 QUEUED, ghép theo thời gian |
| Normalizer warm | 20/20 | 99,36 | 145,02 | 20 lô, mỗi lô thành công một bản ghi |
| Lambda cold | 0 mẫu | — | — | Không thấy Init Duration trong 40 dòng đã ghép |

**Đối chiếu CloudWatch.** Trong khoảng 07:56:13.673–07:56:43.610 UTC, mỗi hàm có 23 dòng `REPORT`. Ghép `clientSentAtMs` với lịch sử để lấy `createdAt` do Ingest ghi. Ba dòng đầu của mỗi hàm có trước tin đo đầu tiên. Ghép 20 dòng còn lại theo thời gian phía AWS. Đây là phép đối chiếu theo thời gian, chưa có mã truy vết xuyên suốt. Không lấy giờ AWS trừ giờ máy khách để tính độ trễ.

Trong R1809, mỗi mốc `createdAt` khớp với đúng một `REPORT` Ingest sau đó 8–56 ms. Nhóm tìm lần chạy Normalizer có thời điểm bắt đầu ước tính (giờ `REPORT` trừ `Duration`) trong 150 ms tiếp theo sau mỗi `REPORT` Ingest. Mỗi lần chỉ có một kết quả và không dùng lại dòng nào. Đối chiếu mã yêu cầu với `NORMALIZER_BATCH_END` xác nhận 20 lô đều xử lý thành công một bản ghi. Chưa xác minh giới hạn kích thước lô đã cấu hình. Các khoảng thời gian trên chỉ áp dụng cho lượt này.

Hai hàm `omni-webhook-ingest` và `omni-message-normalizer` dùng `$LATEST`, Node.js 22.x, arm64, 256 MB, timeout 5 giây khi kiểm tra. Mỗi hàm có 20 mẫu warm theo quy ước ở trên. Dùng hạng 10 và 19 cho p50 và p95 của `Duration`. Chi tiết nằm trong `5-4-4-manual-2026-12-18-R1809-lambda.csv`. Nhãn `$LATEST` không xác định duy nhất commit đã triển khai.

Lưu CSV và bản trích log đã làm sạch trong `docs/report/evidence/`, `5-4-4-manual-2026-12-18-R1809-sender.csv` và `5-4-4-manual-2026-12-18-R1809-receiver.csv`. Ghi nguồn, người thu thập và cấu hình vào bảng minh chứng. So sánh trước và sau tối ưu với cùng tải. Tách riêng môi trường CDK. Nhờ người phụ trách khôi phục và xác nhận cờ Simulator sau đợt thử.

## 6. Video demo

**Liên kết video, thời lượng và mốc phát thực tế đang chờ bổ sung.** Lên kế hoạch quay 3–5 phút ở 1080p bằng bản AWS đã xác minh. Các mốc dưới đây là dự kiến. Quay riêng phần demo để thao tác trình diễn không làm thay đổi số đo. Sau khi dựng, cập nhật mốc theo video cuối và kiểm tra quyền xem liên kết trên cả hai bản ngôn ngữ.

| Mốc dự kiến | Nội dung cần cho thấy |
| --- | --- |
| 00:00–00:45 | Sơ đồ, CloudFront và Portal sau đăng nhập Cognito. Phân biệt Telegram thật với WebChat, Shopee và Zalo có nhãn **Mô phỏng**. |
| 00:45–02:15 | Đặt Portal cạnh các kênh thử. Nhận tin, lọc, phân công, đổi trạng thái và trả lời hai chiều. Chỉ minh họa Telegram khi đã xác nhận chat thử. |
| 02:15–03:00 | Minh họa [chống trùng](../3-deduplication-retry-dlq/) bằng một tin trong lịch sử và log tương ứng. Hiện ngắn hai bảng đo của lượt riêng. |
| 03:00–04:00 | Dùng minh chứng retry, DLQ, cảnh báo và SNS từ ca đã duyệt. Chú thích khoảng chờ đã cắt theo thời gian thực tế. |
| 04:00–04:30 | Trình bày [kiểm tra truy cập](../2-auth-access-security/) khi thiếu xác thực REST hoặc vé WebSocket. Nêu các phần chưa xác minh. |

Chỉ dùng dữ liệu thử. Che mật khẩu, JWT, vé, chuỗi truy vấn URL, định danh và nội dung khách hàng ở cả ảnh, log và video. Giữ video ngoài Git. Chỉ kết luận về hiệu năng sau khi đối chiếu mẫu thô, sai lệch và cấu hình thật.
