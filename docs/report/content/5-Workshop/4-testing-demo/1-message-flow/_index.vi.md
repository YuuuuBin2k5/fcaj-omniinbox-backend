---
title: "Luồng tin nhắn"
date: 2026-12-19
weight: 1
chapter: false
pre: " <b> 5.4.1 </b> "
draft: false
params:
  screenshot_revision: "e4e9a52a60c4"
  owner: "Nhật Anh"
  contributors: ["Duy","Trung Nam"]
  report_section: "5.4.1"
---

<!-- Chủ trì: Nhật Anh. Phối hợp: Duy, Trung Nam. Giữ bản nháp trong lúc nhóm rà soát hai ngôn ngữ và minh chứng. -->

Mục tiêu là theo một tin thử từ lúc gửi đến khi người nhận nhìn thấy, rồi kiểm tra lại sau khi tải trang. **HTTP 200 với `QUEUED` chỉ xác nhận Ingest đã đưa yêu cầu vào hàng đợi.** Để kết luận tin đã đến, cần đối chiếu sự kiện WebSocket, nội dung hiển thị và lịch sử đã lưu.

> **Frontend #15 tại Sydney, ngày 19/12/2026.** Hai bài MF-11 cho WebChat `SENDING` và `UNKNOWN` đạt **2/2** trên CloudFront `ccd188e`. Cảnh báo `UNKNOWN` đã hiển thị đúng kênh WebChat. Lượt này chỉ kiểm tra lại hai trạng thái đó.

> **Frontend #14 tại Sydney.** Ngày 18/12/2026, R1812 đạt **17/17 bài Playwright** trên CloudFront `7c272ab`. Kết quả bao phủ 11 kịch bản MF-01 đến MF-11. Kiểm tra thứ tự ghi GAP C trên DynamoDB được thực hiện riêng ngày 19/12 và không tính vào 17 bài này.

> **Bản dùng cho 13 bài đã đạt tại Sydney, ngày 18/12/2026.** CloudFront phục vụ frontend PR #11 (`976d013`), khớp 14 URL trong manifest. Nhóm đối chiếu mã API Handler, Normalizer và Outbound với [HN-19 `057b8cf`](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/commit/057b8cf257ef17a06083824b44bcbdb7913d01f8) ngày 17/12. Hai bài chạy lại dùng bộ kiểm thử [PR #13](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/13) trên cùng bản ứng dụng. Phần phân trang của PR #12 chưa được triển khai trong lượt này.

Trước khi kiểm thử, so sánh SHA-256 của từng ZIP Lambda đã triển khai với ZIP bạn định dùng. Kiểm tra `index.mjs` và `origin-guard.mjs` trong cùng gói; chỉ so handler có thể bỏ sót Origin Guard khác phiên bản. Ghi riêng revision của từng hàm. Tham chiếu `7080dcf` và HN-19 bên dưới xác định gói lịch sử của nhóm, không phải phiên bản bắt buộc cho môi trường của bạn.

### Diễn tập trước khi dùng AWS

Các lệnh diễn tập này áp dụng cho checkout frontend kiểm thử được tài liệu hóa. Trước tiên chạy `npm run` tại thư mục frontend và xác nhận cả hai script có trong danh sách; checkout local hiện tại có thể không có chúng. Cài phiên bản Playwright và Chromium của checkout đó theo [mục 5.3.5](../../3-manual-deployment/5-frontend/). Lệnh đầu mở hai bài MF-10 trên mock. Lệnh sau diễn tập bộ kiểm thử AWS trong local, gồm kiểm tra an toàn và 17 bài Playwright. Cả hai đều dùng dữ liệu mô phỏng.

```bash
npm run test:e2e -- --grep MF-10 --headed
npm run test:e2e:aws:local
```

Nếu webhook Telegram trả 403, ghi MF-01 và MF-02 là bị chặn. Có thể thử các kênh mô phỏng độc lập khi đã đủ điều kiện.

## 1. Chuẩn bị hai phiên độc lập

1. Đối chiếu [bản frontend trên CloudFront](../../3-manual-deployment/5-frontend/), phiên bản Lambda và kết quả E01–E05 của bạn trong AWS Console. Xem [cấu hình CloudFront và WAF](../../3-manual-deployment/6-s3-cloudfront-waf/). Dùng hai hồ sơ trình duyệt độc lập trên cùng máy. Đăng nhập Cognito bằng hai tài khoản thử, gọi là A và B. Mở `#inbox` ở A, `#simulator` ở B. Chỉ dùng bot và cuộc trò chuyện Telegram thử của bạn đã xác nhận.
2. Với bài cần tạo tin qua Simulator, trước tiên xác nhận route Cognito `POST /prod/simulator/webhook/{channel}`, `VITE_SIMULATOR_WEBHOOK_AUTH=true` và `REQUIRE_SIMULATOR_AUTH=true`. Ghi lại giá trị ban đầu của `ALLOW_SIMULATOR`. Trong **Lambda → omni-webhook-ingest → Configuration → Environment variables**, bật `ALLOW_SIMULATOR=true` chỉ trong thời gian thử đã duyệt; sau đó khôi phục giá trị đã ghi và xác minh sau khi tải lại Console. Telegram có webhook riêng tại `POST /prod/webhook/telegram`.
3. Mở **Developer Tools → Network** trước khi kết nối. Ghi mã cục bộ cho từng kết nối theo `clientType` của `POST /prod/ws-ticket` và lần mở WebSocket tương ứng. Portal có thể vẫn chạy nền khi người dùng xem Simulator. Kiểm tra đúng kết nối ở thẻ **Messages** của WebSocket. Không lưu vé hoặc URL chứa vé.
4. Mỗi lần thử dùng một mã riêng, ví dụ `MF03-WEB-01`. Ghi giờ, kênh, phiên, mã hội thoại và mã tin đã thay thế bằng bí danh nhất quán. Nếu chỉ thấy tin sau khi GET lịch sử, ghi nhận đồng bộ bù và để phần thời gian thực chờ kiểm chứng.

| Sự kiện | Kết nối nhận sự kiện |
| --- | --- |
| `NEW_MESSAGE` | Chỉ `portal` nhận tin đến. |
| `CONVERSATION_UPDATED` | Chỉ `portal` nhận thay đổi trạng thái, phân công hoặc dấu chưa đọc. |
| `OUTBOUND_MESSAGE` | `portal` nhận cập nhật tin đi. `simulator` chỉ nhận phản hồi kênh mô phỏng, không nhận tin Telegram. |

### Chạy Playwright trên AWS trong đợt thử đã duyệt

Các bước MF bên dưới cũng có thể thực hiện thủ công. Nếu dùng [Playwright cho Sydney](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/005e715b912940b152e98f67d6fb0e9e7d4e47ce/e2e-aws/README.md), kiểm tra đúng bản đã phát hành theo mục 5.3.5 trước khi chạy. Bộ test mở hai phiên Cognito độc lập. Đăng nhập có thể làm thay đổi dấu đã đọc, còn gửi tin và PATCH sẽ ghi dữ liệu thật.

1. Đặt `OMNI_MANIFEST` trỏ tới `build-manifest.json` khớp với bản đã triển khai. Bộ test kiểm tra hash và kích thước những tệp trình duyệt tải. Vẫn phải kiểm tra riêng 14 URL, cache, OAC và phiên bản Lambda. Với lượt MF-11 ngày 19/12, dùng manifest #15 (`ccd188e`) và mã Playwright #16 (`005e715`).
2. Nạp `OMNI_A_USER`, `OMNI_A_PASSWORD`, `OMNI_B_USER` và `OMNI_B_PASSWORD` vào môi trường tiến trình từ nơi lưu bí mật. Hai tài khoản thử phải khác nhau và đã hoàn tất đổi mật khẩu lần đầu. Không đưa giá trị vào câu lệnh, `VITE_*`, Git hoặc ảnh chụp.
3. Chỉ trong cửa sổ được duyệt, chọn một mã bằng `OMNI_AWS_CASE` và đặt `OMNI_AWS_CONFIRM` thành `SYDNEY_PROD_HN19`. Nếu chạy toàn bộ kịch bản, bắt đầu với `MF-03` sau khi xác nhận cờ Ingest. Lệnh sau chỉ chọn WebChat. Khi chỉ kiểm tra hai trạng thái MF-11, bỏ qua lệnh này và dùng bộ lọc ở phần MF-11.

```bash
npm run test:e2e:aws -- --grep webchat
```

Giữ một worker, không bật trace, video, ảnh chụp tự động, debug, retry hoặc đổi reporter. Xem từng bài đã chạy và bị bỏ qua. Một lần chạy WebChat chưa bao phủ Shopee và Zalo. Nếu mất phản hồi, đối chiếu lịch sử và người nhận trước khi cân nhắc chạy lại.

### Dữ liệu cần chuẩn bị

Với các ca WebChat cần dữ liệu có sẵn, chọn hội thoại QA riêng trong 50 hội thoại đầu. Dùng `customerId` theo mẫu `^qa[a-z0-9_-]{6,38}$` và tên hiển thị `QA <customerId>`. Xem [điều kiện từng bài](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/005e715b912940b152e98f67d6fb0e9e7d4e47ce/e2e-aws/README.md). Không sửa hội thoại hiện có. Bộ tạo fixture và `Run-One.ps1` dùng trong lượt R1812 không nằm trong file Workshop; nếu không có toolkit đã rà soát và dữ liệu chuẩn bị sẵn, hãy xem các ca `FAILED`, `SENDING`, `UNKNOWN` và thiếu `version` bên dưới là minh chứng lịch sử, không phải hướng dẫn tự tái tạo bằng cách sửa bản ghi thật. Chỉ chạy ca có điều kiện dữ liệu bạn có thể tạo và xác minh an toàn.

**Minh chứng fixture R1812.** Một người được phân quyền đã dùng bộ QA R3 để tạo ba hội thoại WebChat mới bằng một giao dịch có điều kiện, mỗi ca gồm một tin đến và một tin đi. Nhóm đối chiếu cả 9 bản ghi với kế hoạch, kiểm tra 50 hội thoại mới nhất trên chỉ mục `gsi-all-by-time` và tìm đủ ba ca ở trang đầu Portal. Đây là ghi nhận cách nhóm chuẩn bị lượt thử có kiểm soát; toolkit và quy trình tạo fixture không được cung cấp ở đây, nên đây không phải bước lab tự thực hiện.

| Ca tự động | Điều kiện bổ sung |
| --- | --- |
| MF-01, MF-02 | Đặt `OMNI_CHAT_ID` là ID cuộc trò chuyện thử riêng, gồm 5–16 chữ số và không bắt đầu bằng 0. Mỗi bài dùng `OMNI_MARKER` mới khớp `^qa-[a-z0-9-]{8,40}$`. Khi thấy `TELEGRAM_READY`, gửi mã một lần trong 90 giây. MF-02 cần ca chưa có chủ và `OMNI_SEND_TELEGRAM=ONCE`. |
| MF-06 | Dùng `OMNI_CUSTOMER` cho ca `OPEN` chưa có người nhận, một tin chưa đọc, preview `qa-in-0` và đúng một tin đi `FAILED` có nội dung `qa-reply-<customerId>`. Chỉ đặt `OMNI_RETRY_FAILED=ONCE` khi chạy Playwright trực tiếp sau khi được duyệt. Với QA R3, để biến này chưa đặt. `Run-One.ps1` tự đặt biến sau khi xác nhận. |
| MF-08 legacy | `OMNI_LEGACY` chỉ tới ca chưa có chủ, thiếu thuộc tính `version`. |
| MF-09 | Đổi `OMNI_CUSTOMER` sang ca chưa có chủ với đúng 51 tin chưa đọc. |
| MF-11 | Chọn hai ca riêng qua `OMNI_SENDING` và `OMNI_UNKNOWN`. Mỗi ca có một tin đi `qa-reply-<customerId>` ở trạng thái tương ứng trong trang lịch sử mới nhất. |

## 2. Kiểm tra tin nhắn hai chiều

### MF-01. Telegram gửi vào Portal

Từ tài khoản Telegram thử của bạn, gửi một mã mới tới bot. Dùng hội thoại mới và chưa mở để tránh tự đánh dấu đã đọc. Trong CloudWatch, đối chiếu request ID của webhook với log Ingest, message trong SQS, lần gọi Normalizer và bản ghi DynamoDB. Tại A, tìm `NEW_MESSAGE` có `direction=INBOUND`. Hội thoại mới có trạng thái `OPEN`, tăng `unreadCount` và không có nhãn **Mô phỏng**. Mở hội thoại, tải lại và kiểm tra chỉ có một tin cùng `messageId`.

**Telegram thật trên Portal.** Trong lượt MF-TG-01 của Duy lúc 06:02 ngày 18/12/2026 (UTC+7), tin `TEST` xuất hiện một lần dưới nhãn **Telegram · Thật**. Ảnh đã che thông tin nhận diện. Nhóm kiểm tra sự kiện và lịch sử sau khi tải lại trong lượt MF-01 riêng lúc 09:27.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/01-telegram-inbound-e2e.png" alt="Tin TEST lúc 06:02 trong hội thoại Telegram thật trên Portal, lượt MF-TG-01 của Duy" >}}

**MF-01 trên #14.** Nhóm dùng lại chat thử riêng đã được trả về hàng chờ, chưa có chủ và không có tin chưa đọc. Lúc 21:28 ngày 18/12/2026 (UTC+7), hai Portal nhận cùng một `NEW_MESSAGE`, mỗi bên đúng một lần. Sau khi tải lại, cả hai cùng thấy một bản của tin mới, `OPEN`, phiên bản 8 và một tin chưa đọc. Xem mã đầu tiên trong cặp ảnh bên dưới. Việc tạo mới hội thoại cần một chat chưa từng liên hệ bot.

### MF-02. Portal trả lời Telegram

Khi thử thủ công, tại A trả lời đúng hội thoại MF-01 bằng một câu tiếng Việt có dấu. Kiểm tra `POST /prod/messages/reply`, bản ghi `SENT` với `deliveredVia=telegram` và tin nhận được trên thiết bị Telegram. Với ca mới chưa có chủ, kiểm tra A nhận ca và trạng thái chuyển sang `IN_PROGRESS`. Đối chiếu sau khi tải lại. Socket Simulator của B không được nhận phản hồi Telegram.

**Phía nhận trên Telegram Desktop.** Ngày 18/12/2026 (UTC+7), thiết bị nhận phản hồi chính lúc 09:28. Lúc 09:30, nhóm gửi thêm một phản hồi với mã mới để kiểm tra sự kiện `OUTBOUND_MESSAGE` ở Portal thứ hai. Hai dòng trong ảnh tương ứng với hai lần gửi riêng.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-telegram-desktop-replies.png" alt="Telegram Desktop nhận hai phản hồi QA có mã khác nhau lúc 09:28 và 09:30" >}}

**Đọc lại trên Portal.** Lúc 20:06 ngày 18/12/2026 (UTC+7), nhóm mở lại hội thoại trên CloudFront và đối chiếu hai mã phản hồi với ảnh Telegram Desktop phía trên. Cả hai mã đều khớp. Mỗi ảnh được chụp ở một thời điểm riêng.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-telegram-portal-history.png" alt="Lịch sử Telegram trên Portal với hai phản hồi khớp mã lúc 09:28 và 09:30" >}}

**MF-02 trên #14.** Lúc 21:29 (UTC+7), nhóm gửi mã thứ hai từ Telegram. A trả lời đúng một lần. API trả 200 với `SENT` và `deliveredVia=telegram`. So sánh hai mã tin đến và phản hồi có cùng mã thứ hai trên Telegram Desktop với lịch sử trên Portal. Ảnh Portal chụp lúc 21:31 sau khi đọc lại. Hai phản hồi cũ đã được làm mờ.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-telegram-desktop-14.png" alt="Telegram Desktop có hai mã QA mới và một phản hồi cho mã MF-02" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-telegram-portal-14.png" alt="Portal #14 hiển thị hai tin Telegram thật và một phản hồi đã gửi, ca đang xử lý" >}}

| Sự kiện | Portal A | Portal B | Phiên bản | Chưa đọc |
| --- | --- | --- | ---: | ---: |
| MF-01 · `NEW_MESSAGE` | 21:28:06.123 | 21:28:06.119 | 8 | 1 |
| MF-02 · `NEW_MESSAGE` | 21:29:25.736 | 21:29:25.750 | 9 | 2 |
| MF-02 · `OUTBOUND_MESSAGE` | 21:29:30.093 | 21:29:30.094 | 11 | 0 |

Giờ trong bảng lấy từ Chromium (UTC+7). Mỗi Portal nhận một frame cho mỗi mã tin. Phiên B còn có một socket chỉ nghe với `clientType=simulator`. Socket này không nhận sự kiện của ca Telegram trong thời gian theo dõi. Ingest giữ `ALLOW_SIMULATOR=false`. Sau khi tải lại cả hai Portal, mỗi bên hiển thị đúng ba tin mới. A phụ trách ca, trạng thái `IN_PROGRESS`.

### MF-03. WebChat, Shopee và Zalo

Tại B, lần lượt chọn từng kênh, nhập mã khách thử và nội dung riêng, rồi bấm **Gửi tin mô phỏng**. Giữ nguyên hội thoại trên Simulator. Tại A, kiểm tra `NEW_MESSAGE` trước khi tải lại, nhãn **Mô phỏng** và đúng `conversationId`. Trả lời từ Portal. Tại B, kiểm tra `OUTBOUND_MESSAGE` trên socket `simulator` và một phản hồi trong đúng hội thoại. Đối chiếu `deliveredVia=simulator` và lịch sử sau khi tải lại. Ghi kết quả riêng cho cả ba kênh.

**Nhận diện kênh mô phỏng.** Trong [lượt đo R1810](../4-performance-demo-video/), tab gửi hiện nhãn **Mô phỏng** ở hội thoại WebChat và dòng `POST /simulator/webhook/webchat` trên bảng đo. Ảnh này chỉ minh họa chiều gửi WebChat. Để xác nhận cả hai chiều, đối chiếu phản hồi trong Simulator với tin đi trên Portal cho từng kênh.

{{< workshop-screenshot src="images/5-Workshop/5-4-4/01-r1810-sender-rest.png" alt="Tab gửi R1810 với hội thoại WebChat mô phỏng và dòng POST webhook trong bảng đo" >}}

**Đọc lại trên cả ba kênh.** Từ 20:04 đến 20:05 (UTC+7), nhóm tải lại từng cuộc trò chuyện trên CloudFront. Hai ảnh đầu của mỗi kênh lần lượt cho thấy Portal và điện thoại trong Simulator trên #11. Đối chiếu mã trong câu hỏi và câu trả lời trên điện thoại. Ô soạn tin và mã gửi bên trái là giá trị cho lượt tiếp theo. Phiên đọc lại không gửi tin. Kết quả realtime ở bảng cuối mục được ghi trong lượt thử buổi sáng.

**Thứ tự hiển thị trên bản PR #11.** Cả ba hội thoại đều có một tin đến và một tin đi. Portal xếp phản hồi trước câu hỏi vì thời gian trong khóa tin đi lấy từ đồng hồ máy gửi. Simulator xếp đúng theo `createdAt`. Với WebChat, phản hồi được tạo sau câu hỏi 4.194 ms nhưng mốc trong khóa sớm hơn 713 ms. Khi kiểm tra, đối chiếu riêng thứ tự, số tin và trạng thái `SENT`. Xem [bản sửa frontend](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/pull/14).

**Kiểm tra lại trên #14 (`7c272ab`).** Lúc 20:46 ngày 18/12/2026 (UTC+7), đăng nhập Cognito và mở lại ba hội thoại QA trên Portal qua CloudFront. Với WebChat, Shopee và Zalo, giao diện đều đặt câu hỏi trước phản hồi theo `createdAt`. Mỗi lịch sử có hai mã tin riêng, một phản hồi `SENT`, nội dung xem trước khớp và không còn tin chưa đọc. REST trả `200` và `no-store`. Lượt đọc này không gửi tin hoặc PATCH hội thoại.

**Gửi mới trong R1812.** Mỗi kênh có ba ảnh. Hai ảnh đầu là Portal và Simulator trên #11. Ảnh thứ ba là hội thoại QA mới trên Portal #14 sau khi tải lại. Cả ba kênh đều hiển thị câu hỏi trước phản hồi. Playwright kiểm tra riêng sự kiện `NEW_MESSAGE` trên hai Portal và `OUTBOUND_MESSAGE` trên Portal gửi cùng Simulator nhận.

**WebChat**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-portal.png" alt="WebChat trên Portal PR #11 với phản hồi nằm trên câu hỏi" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-simulator.png" alt="Lịch sử WebChat trên Simulator với cùng câu hỏi và phản hồi SENT" >}}

**Portal #14 sau khi tải lại**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-webchat-14.png" alt="WebChat trên Portal #14 sau khi tải lại, câu hỏi nằm trước phản hồi" >}}

**Shopee**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-shopee-portal.png" alt="Shopee trên Portal PR #11 với phản hồi nằm trên câu hỏi" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-shopee-simulator.png" alt="Lịch sử Shopee trên Simulator với cùng câu hỏi và phản hồi SENT" >}}

**Portal #14 sau khi tải lại**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-shopee-14.png" alt="Shopee trên Portal #14 sau khi tải lại, câu hỏi nằm trước phản hồi" >}}

**Zalo**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-zalo-portal.png" alt="Zalo trên Portal PR #11 với phản hồi nằm trên câu hỏi" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-zalo-simulator.png" alt="Lịch sử Zalo trên Simulator với cùng câu hỏi và phản hồi SENT" >}}

**Portal #14 sau khi tải lại**

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-zalo-14.png" alt="Zalo trên Portal #14 sau khi tải lại, câu hỏi nằm trước phản hồi" >}}

### MF-04. Chống trùng theo khách hàng

Ghi lại `externalMessageId` rồi chọn **Gửi trùng ID (Test chống trùng)**. Hai yêu cầu có cùng kênh, `customerId` và mã tin ngoài phải tạo đúng một tin lưu và tăng unread một lần nếu chưa đọc. Đổi khách hàng, nhập lại mã đã ghi vì giao diện tự tạo mã mới, rồi gửi một lần. Khách thứ hai phải có tin riêng. Đối chiếu khóa `channel#customerId#externalMessageId` với [mục 5.4.3](../3-deduplication-retry-dlq/). Chỉ đếm bong bóng trên UI có thể bỏ sót lỗi ghi trùng.

**Đối chiếu sau thử.** Hai khách QA dùng chung mã ngoài. Lúc 20:06 (UTC+7), REST trả đúng một tin đến cho mỗi khách. Cả hai hội thoại đều có `version=1` và một tin chưa đọc. Hai ảnh cho thấy lịch sử đã lưu. Số lần gửi trùng được kiểm tra trong bài MF-04 lúc 11:52.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/04-dedup-customer-a.png" alt="Khách QA thứ nhất có một tin dù đã gửi trùng mã" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/04-dedup-customer-b.png" alt="Khách QA thứ hai có một tin riêng với cùng mã ngoài" >}}

## 3. Xử lý sự cố

### MF-05. Hai nhân viên cùng nhận ca

Mở `#inbox` ở cả hai hồ sơ. Chọn cùng một hội thoại `unassigned`, ghi nhận version `v` và soạn nháp ở cả hai phiên. Cho cả hai bấm **Nhận ca** gần như đồng thời. Kiểm tra cả hai PATCH thực sự gửi `expectedVersion=v` và `expectedAssignedAgent=unassigned`. Nếu một phiên đã nhận cập nhật qua WebSocket trước khi bấm, thử lại với ca mới.

Để tách thao tác nhận ca khỏi thao tác tự đánh dấu đã đọc, dùng hội thoại đã đọc khi thử thủ công. [Bài Playwright](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/e2e-aws/flows.spec.js#L57-L94) đặt cả hai tab ở trạng thái ẩn rồi cho hai PATCH nhận ca đi cùng lúc. Nếu tab của người nhận ca gửi thêm PATCH đánh dấu đã đọc, đối chiếu từng phản hồi theo thứ tự ghi. Thao tác này có thể tăng `version` thêm một lần.

Khi không có thay đổi khác, một yêu cầu trả 200 với version `v+1`, yêu cầu còn lại trả 409 kèm `{ error, conversation }`. Trước khi tải lại trang, kiểm tra phiên thua hiển thị đúng người phụ trách, giữ nháp và trích dẫn nếu có, khóa ô soạn tin và không tự gửi lại PATCH. Sau khi tải lại, đối chiếu người phụ trách và version đã lưu ở cả hai phiên.

**R1812 · #14.** Hai PATCH cùng dùng `expectedVersion=1`. Một phiên nhận 200, phiên kia nhận 409. Ảnh chụp phiên giữ lại bản nháp.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/05-assignment-conflict-409.png" alt="Phiên không nhận được ca vẫn giữ bản nháp trong ô trả lời đã khóa" >}}

### MF-06. Chỉ gửi lại khi đã xác nhận thất bại

1. Dùng ca thử đã xác nhận gửi thất bại. Lưu `messageId` gốc để đối chiếu, chụp trạng thái ban đầu và che thông tin nhận diện. Không đổi token bot để gây lỗi.
2. Xác nhận tin chưa được giao, nguyên nhân lỗi đã được xử lý và người phụ trách đã duyệt. Chọn một cách chạy, thủ công **hoặc** Playwright. Khi chạy thủ công, chỉ chọn **Thử lại tin này** một lần. Khi chạy Playwright, để bài thử tự nhấn nút. Nếu hết thời gian chờ hoặc chưa rõ kết quả, dừng và đối chiếu lịch sử.
3. Kiểm tra đúng một POST tới `/prod/messages/reply` với `retryOfMessageId` bằng mã tin gốc. Trên socket Portal, tìm `OUTBOUND_MESSAGE` có cùng mã và trạng thái `SENT`. Tải lại, mở hội thoại và kiểm tra chỉ một bản ghi có mã đó, một bong bóng tin đi và không còn nút thử lại.

**Trước khi gửi lại · R1812.** Hội thoại `OPEN`, chưa có người nhận, `version=1`, còn một tin chưa đọc và nội dung xem trước là `qa-in-0`. Lịch sử có đúng một tin đi `FAILED`.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/06-failed-before-retry.png" alt="WebChat chưa có người nhận, còn một tin chưa đọc và nút Thử lại tin này dưới phản hồi lỗi" >}}

**Sau khi gửi lại · R1812.** [Bài MF-06](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/7c272abbc822b615d032222dd658bf69f4382d75/e2e-aws/flows.spec.js#L96-L117) xác nhận đúng một POST và cùng `messageId` trên WebSocket và trong lịch sử sau khi tải lại. Một phiên Portal độc lập cũng nhận sự kiện `SENT`. A đã nhận ca, trạng thái chuyển sang `IN_PROGRESS`, `version=3` và `unreadCount=0`. Lịch sử trả về một tin đến và một tin đi. DynamoDB vẫn có đủ 9 bản ghi QA R3, không phát sinh tin mới.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/06-sent-after-retry.png" alt="Portal hiển thị Đã ghi mô phỏng dưới một phản hồi, ca đang xử lý và không còn tin chưa đọc" >}}

Hậu tố `-failed` trong tên ca giữ nguyên sau khi gửi lại. Dấu kiểm và dòng **Đã ghi mô phỏng** cho biết WebChat đã ghi nhận phản hồi. Ca này chỉ kiểm tra kênh mô phỏng trên AWS.

### MF-07. Đồng bộ sau khi mất kết nối

Chỉ ngắt kết nối của A trong phiên thử và xác nhận socket đã đóng. Trong lúc A ngoại tuyến, cho B gửi một tin từ Simulator vào hội thoại A đang mở. Nối lại A. Kiểm tra yêu cầu cấp vé mới, kết nối mới và GET danh sách cùng lịch sử hội thoại. Tin bị lỡ xuất hiện đúng một lần. Gửi thêm một tin khi A đã **Trực tuyến** để xác minh socket mới nhận được sự kiện trực tiếp.

**Lịch sử sau khi kết nối lại.** Ảnh chụp lúc 20:04 (UTC+7) có đúng ba tin, gồm tin đầu, tin có đuôi `-miss` và tin có đuôi `-live`. Để xác nhận thời điểm mất kết nối và cấp vé mới, cần đối chiếu riêng phiên kiểm thử.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/07-recovered-history.png" alt="Ba tin trong lịch sử MF-07 sau đồng bộ" >}}

**R1812 · #14.** Portal mất kết nối sau tin đầu tiên. Khi kết nối lại, Portal tải bù tin thứ hai qua REST và nhận tin thứ ba qua WebSocket.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/07-ws-reconnect-resync.png" alt="Portal cảnh báo mất kết nối khi mới hiển thị tin đầu tiên" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/07-live-after-resync.png" alt="Ba tin sau khi tải bù và nhận tin trực tiếp trên kết nối mới" >}}

## 4. Kiểm tra riêng cho HN-19

### MF-08. Đổi trạng thái và đánh dấu đã đọc

Mở một hội thoại mới chưa có chủ và có tin chưa đọc. Lần lượt chọn **Đánh dấu đã đọc**, **Đánh dấu chưa đọc**, **Đánh dấu đã đọc**, **Nhận ca**, **Hoàn tất ca** rồi **Hoàn tác**. Nếu không có lần ghi khác, sau sáu PATCH thành công, trạng thái trở lại `OPEN`, `unreadCount=0` và version tăng 6. Kiểm tra từng PATCH đều dùng `expectedVersion` của dữ liệu lúc thao tác. Khi hoàn tất ca có thời điểm tin cuối hoặc cập nhật dấu đọc, đối chiếu thêm `expectedLastMessageAt`. Với bản ghi cũ thiếu thuộc tính version, API trả 0 và lần PATCH đầu thành công chuyển lên 1. Không tạo trường version bằng 0 trong DynamoDB để giả lập trường hợp này.

Cho tin mới đến giữa lúc đọc và cập nhật để thử PATCH cũ. Khi nhận 409, kiểm tra phiên đồng bộ hội thoại hiện tại và không phát lại PATCH cũ. Kiểm tra thêm hai trường hợp trên máy. Với version sai kiểu hoặc bằng `Number.MAX_SAFE_INTEGER`, giao diện báo lỗi trước khi gửi PATCH. Nếu API nhận PATCH thiếu `expectedVersion` hoặc có giá trị không hợp lệ, API trả 400. Không sửa dữ liệu thật để tạo các tình huống này.

**Sau xung đột.** Lúc 20:04 (UTC+7), REST vẫn trả `version=2` và hai tin chưa đọc. Ảnh ghi nhận kết quả sau khi tải lại. Mã HTTP 409 và số lần PATCH được kiểm tra trong lượt 13:02.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/08-unread-history.png" alt="Hội thoại MF-08 còn hai tin chưa đọc" >}}

**R1812 · #14.** PATCH dùng phiên bản 1 khi hội thoại đã lên phiên bản 2. Portal nhận 409, giữ hai tin chưa đọc và không gửi lại PATCH.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/08-status-read-conflict.png" alt="Portal báo 409 và giữ hai tin chưa đọc" >}}

**MF-08 legacy trên #14, 21:55 (UTC+7).** Nhóm đối chiếu tin WebChat ngày 15/12 với biên bản QA trước khi nhận ca. DynamoDB thiếu thuộc tính `version`, còn API trả `version=0`. Mã khách cũ khác quy ước hiện tại nên bản chạy tạm chỉ chọn ca đã xác minh bằng dấu băm của mã hội thoại và mã tin.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/08-legacy-before-claim.png" alt="Portal trước khi nhận ca WebChat ngày 15/12, một tin đến và chưa có người phụ trách" >}}

A chọn **Nhận ca**. Portal gửi đúng một PATCH với `expectedVersion=0` và `expectedAssignedAgent=unassigned`. API trả 200 cùng `version=1`. B nhận `CONVERSATION_UPDATED` qua WebSocket. Playwright mô phỏng tab ẩn để tránh tự đánh dấu đã đọc. Sau khi tải lại, cả hai phiên thấy cùng người phụ trách, trạng thái `OPEN`, một tin chưa đọc và đúng một bong bóng. Lịch sử và tin xem trước giữ nguyên.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/08-legacy-after-reload.png" alt="Portal của người nhận ca sau khi tải lại, vẫn một tin ngày 15/12 và nút Hoàn tất" >}}

Ảnh thể hiện giao diện. Nhóm đối chiếu phiên bản qua REST và đọc nhất quán từ DynamoDB. Muốn thử lại bước ghi đầu tiên, chọn một ca QA khác còn thiếu `version`. Bỏ phân công sẽ tăng phiên bản.

### MF-09. Tin đến trễ, phân trang và sự kiện trùng

Chọn hội thoại thử chưa có chủ với đúng 51 tin chưa đọc, trong đó một tin nằm ngoài trang đầu gồm 50 tin. A nhận ca. Tại B, bấm **Xem tin cũ hơn**. Playwright đặt `visibilityState` của A thành `hidden` rồi tải trang cuối ở A. Khi đã tải đủ 51 tin, kiểm tra `unreadCount` vẫn là 51 và cả hai phiên đều chưa gửi PATCH đánh dấu đã đọc. Khi A hiển thị lại và vẫn mở đúng hội thoại, chỉ A gửi PATCH đưa `unreadCount` về 0. Tải lại để xác nhận kết quả. Khi nghiệm thu giao diện, thử thêm thao tác chuyển tab thật.

Nếu hai `NEW_MESSAGE` cùng version nhưng khác `messageId`, giữ cả hai tin. Một sự kiện cũ có thể bổ sung tin chưa thấy nhưng không được hạ version hội thoại. Ghi nhận riêng các thứ tự sự kiện chỉ tái hiện được trong test local. Không dùng việc sửa `sentAtMs` để tạo tin đến trễ vì Normalizer dùng thời điểm nhận của kênh mô phỏng để sắp xếp.

**R1812 · #14.** Ảnh chụp trước khi nhận ca. Playwright xác nhận hai trang có 50 + 1 mã tin riêng. B không gửi PATCH. A nhận ca ở phiên bản 52, giữ 51 tin chưa đọc khi tab ẩn và chỉ gửi PATCH đánh dấu đã đọc khi tab hiện lại. Sau khi tải lại, phiên A thấy phiên bản 53 và 0 tin chưa đọc. Playwright mô phỏng trạng thái ẩn của tab.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/09-paginated-unread.png" alt="Portal hiển thị 51 tin chưa đọc và nút Xem tin cũ hơn trên trang đầu" >}}

### MF-10. Tin đến trong lúc gửi phản hồi

**Hiển thị trên Portal.** Kiểm tra hai tình huống trong [bộ test MF-10](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/conflicts.spec.js#L75-L145). [Bài Playwright trên AWS](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/e2e-aws/flows.spec.js#L251-L287) giữ phản hồi POST ở trình duyệt để kiểm tra cả hai tình huống. Ghi rõ thứ tự nào do bài thử điều khiển.

1. **WebSocket đến trước phản hồi REST.** Gửi một tin. Đếm đúng một bong bóng khi đang gửi, khi nhận `OUTBOUND_MESSAGE` và khi POST hoàn tất. Portal đối chiếu `messageId` tạo từ `requestId` trong cùng hội thoại để thay bong bóng tạm. Trong lúc chờ, nút **Đang gửi…** bị khóa nhưng vẫn có thể gõ nháp tiếp. Khi POST hoàn tất, nháp mới phải còn nguyên và chỉ có một yêu cầu gửi.
2. **Tin mới đến trước phản hồi REST cũ.** Khi tin đi đã được lưu, cho tin đến qua `NEW_MESSAGE` trong lúc phản hồi POST còn chờ. Loại trừ PATCH tự đánh dấu đọc. Phản hồi cũ không được hạ version, làm lùi nội dung xem trước hoặc xóa unread mới. Tải lại và kiểm tra chỉ có một bản ghi tin đi.

**GAP C · kiểm tra DynamoDB riêng, ngày 19/12.** Một phép thử riêng tại Sydney, tắt phát WebSocket, ghi nhận tin đến được lưu sau khi Outbound đọc version 2 và khi phản hồi đang ở trạng thái `SENDING`. Normalizer đưa hội thoại lên version 3 với hai tin chưa đọc. DynamoDB từ chối giao dịch có điều kiện đầu tiên của Outbound; Outbound đọc lại hội thoại và thành công ở lần thử thứ hai. Bản ghi cuối giữ hai tin chưa đọc và một phản hồi `SENT`. Xem [minh chứng giao dịch theo dấu thời gian](../../../../evidence/5-4-gap-c-sydney-2026-12-19.csv). Phép thử backend cô lập này tách biệt với kiểm tra thứ tự hiển thị trên trình duyệt và không nằm trong 17 bài Playwright R1812. Mock vẫn không tái hiện được khoảng truy cập DynamoDB này.

**Đọc lại MF-10 · 18/12.** Lúc 20:06 (UTC+7), REST trả hai tin đến, một phản hồi, `version=4` và một tin chưa đọc. Công cụ chặn PATCH tự động ngay tại trình duyệt để giữ nguyên dữ liệu. Ảnh ghi cùng lỗi thứ tự trên PR #11 như MF-03. Lượt trình duyệt này không xác định thứ tự ghi phía dịch vụ; kết quả DynamoDB GAP C riêng được ghi nhận ngày 19/12 ở trên.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/10-outbound-history.png" alt="MF-10 trên PR #11 có một phản hồi và còn một tin chưa đọc" >}}

**R1812 · #14, thứ tự hiển thị trên trình duyệt.** Playwright giữ phản hồi HTTP tại trình duyệt để WebSocket đến trước. Portal chỉ hiện một bản tin đi, giữ nháp mới và một tin chưa đọc. Kết quả thứ tự ghi DynamoDB riêng được trình bày ở trên.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/10-ui-concurrent.png" alt="Một phản hồi đã gửi, một tin chưa đọc và bản nháp mới" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/10-outbound-concurrency.png" alt="Ảnh GAP C đang chờ bổ sung; xem minh chứng CSV theo dấu thời gian của kiểm tra DynamoDB riêng ở trên" >}}

### MF-11. Kết quả gửi chưa xác định

**Ca riêng trên #14 · Đổi người phụ trách.** Nếu API trả `409 CONVERSATION_ASSIGNED_TO_OTHER` trước khi ghi tin, giữ bản nháp, đồng bộ người phụ trách và dừng gửi. Trong R1812, Portal giữ nháp trong ô đã khóa và lịch sử sau khi tải lại không có tin đi.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/11-owner-conflict.png" alt="Ô phản hồi bị khóa và giữ nháp sau khi đổi người phụ trách" >}}

**Chỉ kiểm tra hai trạng thái WebChat.** Trong đợt thử đã duyệt, giữ `ALLOW_SIMULATOR=false` và `REQUIRE_SIMULATOR_AUTH=true`. Đặt `OMNI_AWS_CASE` thành `MF-11`, cung cấp `OMNI_SENDING` và `OMNI_UNKNOWN` cho hai ca QA riêng đã có trong 50 hội thoại đầu. Dùng bộ lọc sau để loại ca đổi người phụ trách.

```bash
npm run test:e2e:aws -- --grep "MF-11 (SENDING|UNKNOWN)"
```

[Cả hai bài](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/005e715b912940b152e98f67d6fb0e9e7d4e47ce/e2e-aws/flows.spec.js#L289-L330) phải chạy và đạt. Trước và sau khi đồng bộ, đối chiếu `channel=webchat`, trạng thái, cùng `messageId` của tin đi và đúng một bong bóng phản hồi. Portal không được hiện nút **Thử lại tin này**. Xác nhận có thêm GET lịch sử trả HTTP 200 và **0 POST** tới `/prod/messages/reply` trên Portal A.

**SENDING trên #15.** Tải lại Portal và mở lại hội thoại. Nhãn kênh vẫn là **WebChat · Mô phỏng** và tin đi vẫn hiện “Đang gửi tới kênh mô phỏng…”. Trạng thái này không có nút **Tải lại trạng thái**. Chờ kết quả, tránh gửi thêm.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/11-sending-ccd188e.png" alt="Portal #15 hiển thị một phản hồi WebChat đang gửi tới kênh mô phỏng, không có nút thử lại" >}}

**UNKNOWN trên #15.** Chọn **Tải lại trạng thái**. Cảnh báo vẫn ghi **WebChat (mô phỏng)**, đã sửa lỗi ghi nhầm Telegram trên #14. Tin gốc vẫn ở trạng thái `UNKNOWN`. Portal đã đồng bộ mà không gửi lại. Kết quả giao tin vẫn chưa xác định.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/11-unknown-ccd188e.png" alt="Portal #15 ghi đúng WebChat (mô phỏng) trong cảnh báo chưa xác nhận giao tin và hiển thị nút Tải lại trạng thái" >}}

> Hai ảnh #15 được chụp ở phiên Portal riêng lúc 08:40:47 và 08:40:50 (UTC+7) ngày 19/12. Trình duyệt mô phỏng tab ẩn để tránh tự đánh dấu đã đọc. Phiên chụp ghi nhận 0 PATCH và 0 POST phản hồi. Số POST trong bảng kết quả lấy từ lượt Playwright trước đó.

## 5. Ghi kết quả và bàn giao

Mỗi dòng dành cho kết quả AWS thật của bản đã triển khai. Ghi thời gian kèm múi giờ, phiên bản FE/BE, mã thử và sai lệch quan sát được. Tách kết quả theo kênh và từng bài con. Ghi riêng các bài bị chặn hoặc bỏ qua cùng lý do. Chỉ đánh dấu đạt khi có bằng chứng phù hợp.

### Telegram sau E03 {#telegram-waf}

Ngày 19/12/2026, sau [lượt E03 với hai rule](../../3-manual-deployment/5-frontend/#e03-query), nhóm kiểm tra hai chiều trên frontend #15 (`ccd188e`) bằng chat bot QA đang ở trạng thái `IN_PROGRESS`. Nhóm giữ nguyên người phụ trách. Hội thoại này đã có chủ nên lượt kiểm tra không bao phủ thao tác nhận ca mới của MF-02.

| Bước | Kết quả trên AWS Sydney |
| --- | --- |
| Telegram vào Portal | Minh nhận `NEW_MESSAGE` qua WebSocket trên đúng hội thoại Telegram. Mã tin khớp lịch sử. |
| Portal trả lời | Một POST phản hồi trả 200. Portal nhận `OUTBOUND_MESSAGE` với `SENT` và `deliveredVia=telegram`. Telegram Desktop hiển thị một phản hồi. |
| Tải lại | Mở lại đúng hội thoại. Hai tin giữ mã gốc, trạng thái `RECEIVED` và `SENT`. Mỗi tin có một bong bóng. |

Ghi riêng kết quả kiểm tra này. Mốc 17/17 vẫn thuộc R1812 trên #14.

### Kiểm tra lại MF-11 trên frontend #15

Ngày 19/12/2026, từ 08:37:44 đến 08:38:13 (UTC+7), Playwright `005e715` kiểm tra hai ca WebChat R3 trên bản `ccd188e` tại Sydney. Dùng một worker, không tự chạy lại. **2 PASS, 0 FAIL, 0 SKIPPED**. Ca đổi người phụ trách và MF-06 nằm ngoài phạm vi lượt này.

| Bài | Thời lượng cả bài | POST phản hồi từ Portal A | Kết quả sau đồng bộ |
| --- | ---: | ---: | --- |
| MF-11 · SENDING | 15 739 ms | 0 | GET 200, giữ cùng mã tin, một bong bóng đang gửi. |
| MF-11 · UNKNOWN | 11 017 ms | 0 | GET 200, giữ cùng mã tin, một bong bóng, cảnh báo đúng WebChat. |

Thời lượng gồm đăng nhập và thao tác trình duyệt. Giữ riêng số liệu đo độ trễ REST và WebSocket ở [mục 5.4.4](../4-performance-demo-video/).

### R1812 trên frontend #14

Ngày 18/12/2026 (UTC+7), **cả 11 bài trong lượt đầu đều đạt** trên CloudFront `7c272ab`. Lượt này gồm MF-03 trên ba kênh mô phỏng, MF-04, MF-05, MF-07, hai bài MF-08, MF-09, MF-10 và bài đổi chủ MF-11. Ba lỗi 409 đúng dự kiến xảy ra khi nhận ca, đánh dấu đã đọc và gửi phản hồi sau khi đổi chủ.

Simulator bật lúc 20:55:56, luôn yêu cầu xác thực và tắt lúc 21:00:04 sau khi nhận đủ 51 tin. Lúc 21:00:14, kiểm tra lại thấy `ALLOW_SIMULATOR=false` và `REQUIRE_SIMULATOR_AUTH=true`. MF-09 kết thúc lúc 21:00:30 khi Simulator đã tắt.

**Kết quả trên #14.** Sau khi xác nhận [E01–E05](../../3-manual-deployment/5-frontend/) lúc 21:16, nhóm hoàn tất hai bài Telegram lúc 21:29 và MF-08 legacy lúc 21:55, nâng tổng số lên 14/17. Ba bài WebChat dưới đây hoàn tất R1812 với **17 PASS, 0 FAIL, 0 SKIPPED, 0 BLOCKED**.

| Bài | Giờ ghi kết quả (UTC+7) | Thời lượng Playwright | POST phản hồi | Kết quả |
| --- | --- | --- | --- | --- |
| MF-11 · SENDING | 23:44:57 | 12 335 ms | 0 | Một tin đi sau khi tải lại. |
| MF-11 · UNKNOWN | 23:46:05 | 11 777 ms | 0 | Tải lại trạng thái, không gửi trùng. MF-11 đạt 3/3. |
| MF-06 · FAILED | 23:57:21 | 14 766 ms | 1 | Cùng mã tin chuyển sang SENT. MF-06 đạt 1/1. |

Ảnh của ba ca QA R3 trên #14 được chụp trong các phiên chỉ đọc riêng. Số POST lấy từ kiểm tra của Playwright. Thời lượng cả bài bao gồm đăng nhập và thao tác giao diện. Dùng lượt R1810 cho [độ trễ tại mục 5.4.4](../4-performance-demo-video/). Tại thời điểm các phiên #14 này, phép thử DynamoDB GAP C riêng chưa được thực hiện; phép thử được hoàn tất ngày 19/12 như mô tả ở trên.

### Kết quả trước đó trên frontend #11

**Ngày 18/12/2026, giờ Việt Nam (UTC+7).** Có minh chứng đạt cho 13/17 bài qua nhiều lượt. Lượt Simulator đầu đạt 8/10. Hai bài MF-08 và MF-10 gặp lỗi bộ chọn khi nhiều hội thoại cùng số tin chưa đọc. Sau khi giới hạn nhãn trong đúng hàng hội thoại, cả hai bài đạt với dữ liệu mới. Số liệu này chưa bao gồm kết quả kiểm tra thứ tự ghi GAP C trên AWS.

| Mã | Kết quả AWS | Giờ (UTC+7) | Quan sát và giới hạn |
| --- | --- | --- | --- |
| MF-01 | Đạt | 09:25–09:30 | Telegram → Portal, nhận `NEW_MESSAGE` và đọc lại lịch sử. |
| MF-02 | Đạt | 09:25–09:30 | Thiết bị nhận phản hồi. Xác nhận `OUTBOUND_MESSAGE` ở Portal thứ hai bằng một phản hồi bổ sung được duyệt. |
| MF-03 | Đạt 3/3 | 11:51–11:52 | WebChat, Shopee và Zalo mô phỏng đều nhận tin hai chiều trên đúng socket. Lịch sử mỗi ca có một tin đến và một tin đi. |
| MF-04 | Đạt | 11:52 | Gửi trùng chỉ lưu một tin. Hai khách khác nhau dùng cùng mã vẫn có lịch sử riêng. |
| MF-05 | Đạt | 11:53 | Hai lần nhận ca đồng thời trả 200 và 409. Bản nháp còn nguyên và hai phiên thống nhất chủ ca sau tải lại. |
| MF-06 | Chưa chạy trên #11 | — | Khi đó chưa có ca `FAILED` đủ điều kiện gửi lại. |
| MF-07 | Đạt | 11:53 | Sau khi kết nối lại, Portal tải bù tin bị lỡ và nhận tin tiếp theo đúng một lần. |
| MF-08 | Đạt 2/3 | 11:54, 13:02 | Sáu PATCH đưa phiên bản từ 1 lên 7. PATCH cũ trả 409 một lần, còn 2 tin chưa đọc. Chờ ca legacy thiếu `version`. |
| MF-09 | Đạt | 14:57 | R1809, 50 + 1 tin duy nhất. B không gửi PATCH. A giữ 51 chưa đọc khi tab ẩn, về 0 khi hiện lại. Hai phiên đọc lại cùng chủ ca và version 53. |
| MF-10 | Đạt UI | 13:02–13:03 | Một phản hồi, một bong bóng, giữ nháp mới và unread 1 sau tải lại. Tại thời điểm đó, GAP C đạt kiểm thử backend cục bộ; phép thử thứ tự ghi trên AWS riêng được thực hiện ngày 19/12. |
| MF-11 | Đạt 1/3 | 11:55 | Đổi chủ trả 409 và giữ nháp. Lịch sử không có tin đi. Hai ca `SENDING` và `UNKNOWN` được kiểm tra sau trên #14. |

**[Dữ liệu MF-09 trong R1809](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/d81e307613f318d23b7cbc33163fe68c4a949bc9/e2e-aws/flows.spec.js#L220-L249).** Sau khi nhận đủ 51 sự kiện, nhóm đặt lại hai bảng đo và chuyển sang hội thoại khác để đo hiệu năng. Với ca MF-09, nhận ca đưa `version` từ 51 lên 52. Khi tab A hiện lại, PATCH đánh dấu đã đọc gửi `expectedVersion=52` cùng mốc tin cuối. Sau khi tải lại, cả hai phiên đều thấy `version=53`, `unreadCount=0` và 51 mã tin khác nhau. Playwright mô phỏng trạng thái ẩn của tab. Thao tác chuyển tab thủ công vẫn cần kiểm tra riêng.

### Minh chứng Telegram của Duy

Xác minh luồng tin nhắn hai chiều từ đầu đến cuối trên môi trường AWS `manual-demo` (Sydney `ap-southeast-2`, CloudFront `dm57eupshw0mv.cloudfront.net`, FE PR #11 `976d013`): nhận tin Telegram thật qua webhook → SQS → Normalizer → DynamoDB & đẩy thời gian thực qua WebSocket lên Portal, nhân viên nhận ca/cập nhật hội thoại (`CONVERSATION_UPDATED`) và gửi phản hồi ngược lại cho khách trên Telegram (`OUTBOUND`, `deliveredVia: "telegram"`).

| Mã/kịch bản | Điều kiện và đầu vào | Kết quả mong đợi | Kết quả thực tế (18/12/2026) | Minh chứng |
| --- | --- | --- | --- | --- |
| **MF-TG-01 – Telegram thật chiều đến (Inbound)** | Nhắn tin `TEST` từ ứng dụng Telegram tới bot đã đăng ký webhook qua CloudFront | Tin lưu `OmniMessages` (`direction: INBOUND`, `status: RECEIVED`) và hiển thị tức thì trên Portal (`Telegram · Thật`) | **Đạt:** Portal hiển thị tin `TEST` (`06:02`, `Telegram · Thật`) và `OmniMessages` ghi nhận `INBOUND` / `RECEIVED` lúc `2026-12-17T23:02:51.000Z` | Ảnh Portal ở MF-01 (`01-telegram-inbound-e2e.png`), `5-4-1/03-telegram-two-way-dynamodb-messages.png` |
| **MF-TG-02 – Cập nhật hội thoại thời gian thực (`CONVERSATION_UPDATED`)** | Nhân viên đăng nhập Cognito, mở kết nối WebSocket (`wss://.../prod?ticket=...`) và thao tác nhận ca / cập nhật hội thoại trên Portal | WebSocket đẩy frame JSON `{"event":"CONVERSATION_UPDATED",...}` tới client đang mở | **Đạt:** DevTools Network → WS Messages nhận frame `CONVERSATION_UPDATED` chứa `assignedAgent`, `status`, `unreadCount` lúc `06:05:15.460` | `5-4-1/02-websocket-conversation-updated.png` |
| **MF-TG-03 – Telegram thật chiều đi (Outbound)** | Trả lời `Reply` từ Portal cho hội thoại Telegram thật | `omni-outbound-sender` gửi qua Telegram Bot API và ghi `OmniMessages` (`direction: OUTBOUND`, `status: SENT`, `deliveredVia: "telegram"`) | **Đạt:** `OmniMessages` ghi nhận `OUTBOUND` / `SENT` / `deliveredVia: "telegram"` / `content: "Reply"` lúc `2026-12-17T23:04:04.311Z` | `5-4-1/03-telegram-two-way-dynamodb-messages.png` |

Duy thực hiện ba bước trên trong một lượt riêng từ 06:02 đến 06:05 ngày 18/12/2026 (UTC+7). Các mốc kết thúc bằng `Z` trong bảng là giờ UTC. Ba bước này không cộng thêm vào 17 bài MF. Ảnh WebSocket ghi nhận `CONVERSATION_UPDATED`. Nhóm xác nhận `OUTBOUND_MESSAGE` trên Portal thứ hai trong lượt MF-02 sau 09:25.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-websocket-conversation-updated.png" alt="DevTools WebSocket Messages ghi nhận sự kiện CONVERSATION_UPDATED thời gian thực" >}}

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-telegram-two-way-dynamodb-messages.png" alt="Truy vấn DynamoDB OmniMessages xác nhận cả hai chiều INBOUND và OUTBOUND (deliveredVia: telegram, status: SENT)" >}}

Chưa ghi nhận lỗi chức năng trong đợt kiểm thử Telegram thật hai chiều và WebSocket ngày 18/12/2026.

### Đo độ trễ và lưu CSV cho mục 5.4.4

Dùng [quy trình đo của PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/PERFORMANCE.md) cho một lượt riêng, tách khỏi ca gây lỗi, gửi trùng hoặc giữ phản hồi. Giữ nguyên vai trò của MF-03 trên cùng máy. **A nhận ở Portal, B gửi từ Simulator**. Tài liệu đo đặt tên hai tab theo thứ tự ngược lại. Chọn tệp theo vai trò gửi và nhận.

1. Sau tin khởi động, vào Hộp thư ở cả A và B, mở **Công cụ QA và đo độ trễ** rồi chọn **Phiên mới**. Kiểm tra nhãn `http` cùng phiên bản triển khai. Hai nhãn `mock` và `local-e2e` cho biết dữ liệu được tạo trên máy.
2. Chuyển B sang Simulator trong cùng tab. Ví dụ, gửi tuần tự 20 tin WebChat khác mã, cùng kích thước và nhịp gửi. Chốt trước khoảng chờ sau tin cuối. Hết khoảng này, kiểm tra cột **Đang chờ**, chọn **Dừng đo** ở A, quay về Hộp thư ở B và dừng đo ở B. Không tải lại trang giữa chừng.
3. Chọn **Tải CSV** để lưu hai tệp riêng hoặc **Xuất CSV** để sao chép. Mỗi tab giữ tối đa 1.000 dòng. Tệp đã dùng bí danh trong từng phiên. Đối chiếu theo kênh và `clientSentAtMs` khi gửi tuần tự, lưu ý mốc mili giây có thể trùng.
4. Lấy REST webhook ở **B** và WS `NEW_MESSAGE` ở **A**. REST đo từ sau khi lấy token đến khi đọc xong JSON. WS đo từ `sentAtMs` của Simulator, được chuyển thành `clientSentAtMs`, đến callback Portal, một mẫu cho mỗi `messageId`. Không cộng thêm sự kiện từ socket Portal chạy nền ở B.

Trong từng tệp, với mỗi nhóm `kind` và `operation`, sắp `latencyMs` của dòng `ok` tăng dần. Lấy hạng `ceil(p × n / 100)` tính từ 1. Với 20 mẫu thành công, p50 ở vị trí 10 và p95 ở vị trí 19. Nếu không có mẫu thành công, để trống p50/p95. Ghi riêng số tin gửi, số webhook thành công, số tin nhận duy nhất, lỗi, timeout và yêu cầu đang chờ. Chênh lệch giữa số gửi và nhận chưa đủ để kết luận timeout. Tách thời gian render, Telegram và Lambda khi bàn giao [mục 5.4.4](../4-performance-demo-video/).

### Kết thúc lượt thử

- **Minh chứng.** Lưu số liệu đã làm sạch trong `docs/report/evidence/` với tiền tố `5-4-1-`. Che JWT, vé, URL query, secret, thông tin tài khoản và nội dung khách hàng trước khi lưu. Tách kết quả local, AWS manual và CDK.
- **Kết thúc.** Gỡ các biến thử khỏi tiến trình. Khôi phục `ALLOW_SIMULATOR` trong cấu hình Ingest về giá trị ban đầu và xác minh sau khi tải lại Console. Nếu webhook Telegram báo 403, ghi thời điểm và đối chiếu CloudFront, WAF, API Gateway và Ingest với [mục 5.4.2](../2-auth-access-security/). Chưa kết luận nguyên nhân từ mã HTTP.
