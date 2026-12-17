---
title: "Luồng tin nhắn"
date: 2026-12-08
weight: 1
chapter: false
pre: " <b> 5.4.1 </b> "
draft: true
params:
  owner: "Nhật Anh"
  contributors: ["Duy","Trung Nam"]
  report_section: "5.4.1"
---

<!-- Chủ trì: Nhật Anh. Phối hợp: Duy, Trung Nam. Lưu ảnh thật tại static/images/5-Workshop/5-4-1/. Giữ draft cho tới khi điền kết quả AWS và rà soát cả hai ngôn ngữ. -->

Mục tiêu là theo một tin thử từ lúc gửi đến khi người nhận nhìn thấy, rồi kiểm tra lại sau khi tải trang. **HTTP 200 với `QUEUED` chỉ xác nhận Ingest đã đưa yêu cầu vào hàng đợi.** Để kết luận tin đã đến, cần đối chiếu sự kiện WebSocket, nội dung hiển thị và lịch sử đã lưu.

> **Mốc kiểm tra ngày 17/12/2026 tại Sydney (`ap-southeast-2`).** Nhóm đã đối chiếu SHA-256 của từng gói Lambda với Console. Tệp `index.mjs` của API Handler, Normalizer và Outbound khớp [bản tích hợp HN-19 `057b8cf`](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/commit/057b8cf257ef17a06083824b44bcbdb7913d01f8). Backend `main` tại `828c6f6` chưa có thay đổi này. Bản tích hợp đã qua 109/109 bài local và 5/5 ca kiểm tra ghi đồng thời riêng.
>
> Tại thời điểm bàn giao, CloudFront phục vụ PR #7 (`6a1d087`). Bản này có `expectedVersion` nhưng thiếu sửa lỗi bong bóng MF-10 của PR #8 và bảng đo mới của PR #11. Chỉ ghi kết quả AWS cho bản thực tế đã kiểm tra. Phần nghiệm thu `976d013` còn chờ minh chứng.

Trước khi chạy lại, nhờ người phụ trách đối chiếu SHA-256 của toàn bộ ZIP đang triển khai với gói phát hành tương ứng. Từ [thay đổi đóng gói `7080dcf`](https://github.com/YuuuuBin2k5/fcaj-omniinbox-backend/blob/7080dcf398ca0571d50b906138bef4da1a5eedbf/docs/hn19-outbound-integration.md), API Handler, Ingest và Outbound dùng chung mã Origin Guard. Chỉ so sánh `index.mjs` có thể bỏ sót thay đổi ở `origin-guard.mjs`. Ghi riêng phiên bản thực tế của từng hàm.

### Diễn tập trước khi dùng AWS

Cài Chromium theo [mục 5.3.5](../../3-manual-deployment/5-frontend/). Tại thư mục frontend, chạy lần lượt hai lệnh sau. Lệnh đầu mở hai bài MF-10 trên mock. Lệnh sau diễn tập bộ kiểm thử AWS trong môi trường local, gồm các bước kiểm tra an toàn và 17 bài Playwright. Cả hai đều dùng dữ liệu giả lập.

```bash
npm run test:e2e -- --grep MF-10 --headed
npm run test:e2e:aws:local
```

Nếu webhook Telegram trả 403, ghi MF-01 và MF-02 là bị chặn. Có thể thử các kênh mô phỏng độc lập khi đã đủ điều kiện.

## 1. Chuẩn bị hai phiên độc lập

1. Đối chiếu [bản frontend trên CloudFront](../../3-manual-deployment/5-frontend/), phiên bản Lambda thực tế và kết quả E01–E05 cùng nhóm triển khai. Xem [cấu hình CloudFront và WAF](../../3-manual-deployment/6-s3-cloudfront-waf/). Dùng hai hồ sơ trình duyệt độc lập trên cùng máy. Đăng nhập Cognito bằng hai tài khoản thử, gọi là A và B. Mở `#inbox` ở A, `#simulator` ở B. Chỉ dùng bot và cuộc trò chuyện Telegram thử đã xác nhận.
2. Khi bàn giao, Ingest có `ALLOW_SIMULATOR=false` và `REQUIRE_SIMULATOR_AUTH=true`. Với Simulator, xác nhận route Cognito `POST /prod/simulator/webhook/{channel}`, `VITE_SIMULATOR_WEBHOOK_AUTH=true` và `REQUIRE_SIMULATOR_AUTH=true`. Nhờ người phụ trách Ingest xác nhận `ALLOW_SIMULATOR=true` trong thời gian thử đã duyệt. Ghi lại giá trị ban đầu để khôi phục. Telegram có webhook riêng tại `POST /prod/webhook/telegram`.
3. Mở **Developer Tools → Network** trước khi kết nối. Ghi mã cục bộ cho từng kết nối theo `clientType` của `POST /prod/ws-ticket` và lần mở WebSocket tương ứng. Portal có thể vẫn chạy nền khi người dùng xem Simulator. Kiểm tra đúng kết nối ở thẻ **Messages** của WebSocket. Không lưu vé hoặc URL chứa vé.
4. Mỗi lần thử dùng một mã riêng, ví dụ `MF03-WEB-01`. Ghi giờ, kênh, phiên, mã hội thoại và mã tin đã thay thế bằng bí danh nhất quán. Nếu chỉ thấy tin sau khi GET lịch sử, ghi nhận đồng bộ bù và để phần thời gian thực chờ kiểm chứng.

| Sự kiện | Kết nối nhận sự kiện |
| --- | --- |
| `NEW_MESSAGE` | Chỉ `portal` nhận tin đến. |
| `CONVERSATION_UPDATED` | Chỉ `portal` nhận thay đổi trạng thái, phân công hoặc dấu chưa đọc. |
| `OUTBOUND_MESSAGE` | `portal` nhận cập nhật tin đi. `simulator` chỉ nhận phản hồi kênh mô phỏng, không nhận tin Telegram. |

### Chạy Playwright trên AWS trong đợt thử đã duyệt

Các bước MF bên dưới cũng có thể thực hiện thủ công. Nếu dùng [Playwright cho Sydney](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e-aws/README.md), kiểm tra đúng bản #11 theo mục 5.3.5 trước khi chạy. Bộ test mở hai phiên Cognito độc lập. Đăng nhập có thể làm thay đổi dấu đã đọc, còn gửi tin và PATCH sẽ ghi dữ liệu thật.

1. Đặt `OMNI_MANIFEST` trỏ tới `build-manifest.json` khớp với bản đã triển khai. Bộ test kiểm tra hash và kích thước những tệp trình duyệt tải. Vẫn phải kiểm tra riêng 14 URL, cache, OAC và phiên bản Lambda.
2. Nạp `OMNI_A_USER`, `OMNI_A_PASSWORD`, `OMNI_B_USER` và `OMNI_B_PASSWORD` vào môi trường tiến trình từ nơi lưu bí mật. Hai tài khoản thử phải khác nhau và đã hoàn tất đổi mật khẩu lần đầu. Không đưa giá trị vào câu lệnh, `VITE_*`, Git hoặc ảnh chụp.
3. Chỉ trong cửa sổ được duyệt, chọn một mã bằng `OMNI_AWS_CASE` và đặt `OMNI_AWS_CONFIRM` thành `SYDNEY_PROD_HN19`. Bắt đầu với `MF-03` sau khi xác nhận cờ Ingest. Lệnh sau chỉ chọn WebChat.

```bash
npm run test:e2e:aws -- --grep webchat
```

Giữ một worker, không bật trace, video, ảnh chụp tự động, debug, retry hoặc đổi reporter. Xem từng bài đã chạy và bị bỏ qua. Một lần chạy WebChat chưa bao phủ Shopee và Zalo. Nếu mất phản hồi, đối chiếu lịch sử và người nhận trước khi cân nhắc chạy lại.

### Dữ liệu cần chuẩn bị

Với WebChat chuẩn bị sẵn, dùng hội thoại thử riêng trong 50 hội thoại đầu. Chọn `customerId` theo mẫu `^qa[a-z0-9_-]{6,38}$`, tên hiển thị `QA <customerId>`. Không sửa trực tiếp DynamoDB để tạo ca. Xem [điều kiện từng bài](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e-aws/README.md) trước khi chọn dữ liệu.

| Ca tự động | Điều kiện bổ sung |
| --- | --- |
| MF-01, MF-02 | Đặt `OMNI_CHAT_ID` là ID cuộc trò chuyện thử riêng, gồm 5–16 chữ số và không bắt đầu bằng 0. Mỗi bài dùng `OMNI_MARKER` mới khớp `^qa-[a-z0-9-]{8,40}$`. Khi thấy `TELEGRAM_READY`, gửi mã một lần trong 90 giây. MF-02 cần ca chưa có chủ và `OMNI_SEND_TELEGRAM=ONCE`. |
| MF-06 | `OMNI_CUSTOMER` chỉ tới ca `OPEN` với một tin chưa đọc, preview `qa-in-0` và đúng một tin đi `FAILED` có nội dung `qa-reply-<customerId>`. Xác nhận quyền gửi lại, nguyên nhân lỗi đã được xử lý và `OMNI_RETRY_FAILED=ONCE`. |
| MF-08 legacy | `OMNI_LEGACY` chỉ tới ca chưa có chủ, thiếu thuộc tính `version`. |
| MF-09 | Đổi `OMNI_CUSTOMER` sang ca chưa có chủ với đúng 51 tin chưa đọc. |
| MF-11 | Chọn hai ca riêng qua `OMNI_SENDING` và `OMNI_UNKNOWN`. Mỗi ca có một tin đi `qa-reply-<customerId>` ở trạng thái tương ứng trong trang lịch sử mới nhất. |

## 2. Kiểm tra tin nhắn hai chiều

### MF-01. Telegram gửi vào Portal

Từ tài khoản Telegram thử, gửi một mã mới tới bot. Dùng hội thoại mới và chưa mở để tránh tự đánh dấu đã đọc. Đối chiếu webhook, SQS, Normalizer và bản ghi DynamoDB với người phụ trách. Tại A, tìm `NEW_MESSAGE` có `direction=INBOUND`. Hội thoại mới có trạng thái `OPEN`, tăng `unreadCount` và không có nhãn **Mô phỏng**. Mở hội thoại, tải lại và kiểm tra chỉ có một tin cùng `messageId`.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/01-telegram-inbound-e2e.png" alt="Tin Telegram thử xuất hiện một lần trên Portal và đúng kênh, đã che danh tính người gửi" >}}

### MF-02. Portal trả lời Telegram

Khi thử thủ công, tại A trả lời đúng hội thoại MF-01 bằng một câu tiếng Việt có dấu. Kiểm tra `POST /prod/messages/reply`, bản ghi `SENT` với `deliveredVia=telegram` và tin nhận được trên thiết bị Telegram. Với ca mới chưa có chủ, kiểm tra A nhận ca và trạng thái chuyển sang `IN_PROGRESS`. Đối chiếu sau khi tải lại. Socket Simulator của B không được nhận phản hồi Telegram.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/02-telegram-outbound-phone.png" alt="Mã thử trên Portal khớp với phản hồi nhận trên Telegram, đã che tên và ID" >}}

### MF-03. WebChat, Shopee và Zalo

Tại B, lần lượt chọn từng kênh, nhập mã khách thử và nội dung riêng, rồi bấm **Gửi tin mô phỏng**. Giữ nguyên hội thoại trên Simulator. Tại A, kiểm tra `NEW_MESSAGE` trước khi tải lại, nhãn **Mô phỏng** và đúng `conversationId`. Trả lời từ Portal. Tại B, kiểm tra `OUTBOUND_MESSAGE` trên socket `simulator` và một phản hồi trong đúng hội thoại. Đối chiếu `deliveredVia=simulator` và lịch sử sau khi tải lại. Ghi kết quả riêng cho cả ba kênh.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/03-simulator-channels-badge.png" alt="Tin mô phỏng và phản hồi cùng mã trên Portal và Simulator, có nhãn kênh tương ứng" >}}

### MF-04. Chống trùng theo khách hàng

Ghi lại `externalMessageId` rồi chọn **Gửi trùng ID (Test chống trùng)**. Hai yêu cầu có cùng kênh, `customerId` và mã tin ngoài phải tạo đúng một tin lưu và tăng unread một lần nếu chưa đọc. Đổi khách hàng, nhập lại mã đã ghi vì giao diện tự tạo mã mới, rồi gửi một lần. Khách thứ hai phải có tin riêng. Đối chiếu khóa `channel#customerId#externalMessageId` với [mục 5.4.3](../3-deduplication-retry-dlq/). Chỉ đếm bong bóng trên UI có thể bỏ sót lỗi ghi trùng.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/04-idempotency-dedup.png" alt="Hai lần gửi cùng ID tạo một tin cho khách thử thứ nhất và một tin riêng khi đổi khách" >}}

## 3. Xử lý sự cố

### MF-05. Hai nhân viên cùng nhận ca

Mở `#inbox` ở cả hai hồ sơ. Chọn cùng một hội thoại `unassigned`, ghi nhận version `v` và soạn nháp ở cả hai phiên. Cho cả hai bấm **Nhận ca** gần như đồng thời. Kiểm tra cả hai PATCH thực sự gửi `expectedVersion=v` và `expectedAssignedAgent=unassigned`. Nếu một phiên đã nhận cập nhật qua WebSocket trước khi bấm, thử lại với ca mới.

Để tách thao tác nhận ca khỏi thao tác tự đánh dấu đã đọc, dùng hội thoại đã đọc khi thử thủ công. [Bài Playwright](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e-aws/flows.spec.js#L57-L93) đặt cả hai tab ở trạng thái ẩn rồi cho hai PATCH nhận ca đi cùng lúc. Nếu tab của người nhận ca gửi thêm PATCH đánh dấu đã đọc, đối chiếu từng phản hồi theo thứ tự ghi. Thao tác này có thể tăng `version` thêm một lần.

Khi không có thay đổi khác, một yêu cầu trả 200 với version `v+1`, yêu cầu còn lại trả 409 kèm `{ error, conversation }`. Trước khi tải lại trang, kiểm tra phiên thua hiển thị đúng người phụ trách, giữ nháp và trích dẫn nếu có, khóa ô soạn tin và không tự gửi lại PATCH. Sau khi tải lại, đối chiếu người phụ trách và version đã lưu ở cả hai phiên.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/05-assignment-conflict-409.png" alt="Hai PATCH cùng phiên bản cho một kết quả thành công và một 409, giao diện giữ bản nháp ở phiên thua" >}}

### MF-06. Chỉ gửi lại khi đã xác nhận thất bại

Dùng tin thử ở trạng thái `FAILED` theo kịch bản đã duyệt. Nếu chưa có điều kiện tái hiện an toàn, ghi rõ lý do và để ca này chờ. Không thay token bot để tạo lỗi. Kiểm tra lần gửi lỗi không xóa unread hoặc thay nội dung xem trước. Sau khi nguyên nhân đã được xử lý, chọn **Thử lại tin này** một lần. Yêu cầu phải có `retryOfMessageId`. Khi gửi thành công, cùng `messageId` chuyển sang `SENT` và người nhận chỉ nhận một tin.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/06-retry-failed-message.png" alt="Cùng một mã tin trước và sau khi thử lại, từ FAILED sang SENT" >}}

### MF-07. Đồng bộ sau khi mất kết nối

Chỉ ngắt kết nối của A trong phiên thử và xác nhận socket đã đóng. Trong lúc A ngoại tuyến, cho B gửi một tin từ Simulator vào hội thoại A đang mở. Nối lại A. Kiểm tra yêu cầu cấp vé mới, kết nối mới và GET danh sách cùng lịch sử hội thoại. Tin bị lỡ xuất hiện đúng một lần. Gửi thêm một tin khi A đã **Trực tuyến** để xác minh socket mới nhận được sự kiện trực tiếp.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/07-ws-reconnect-resync.png" alt="Portal kết nối lại, tải bù tin bị lỡ và nhận thêm tin mới qua WebSocket" >}}

## 4. Kiểm tra riêng cho HN-19

### MF-08. Đổi trạng thái và đánh dấu đã đọc

Mở một hội thoại mới chưa có chủ và có tin chưa đọc. Lần lượt chọn **Đánh dấu đã đọc**, **Đánh dấu chưa đọc**, **Đánh dấu đã đọc**, **Nhận ca**, **Hoàn tất ca** rồi **Hoàn tác**. Nếu không có lần ghi khác, sau sáu PATCH thành công, trạng thái trở lại `OPEN`, `unreadCount=0` và version tăng 6. Kiểm tra từng PATCH đều dùng `expectedVersion` của dữ liệu lúc thao tác. Khi hoàn tất ca có thời điểm tin cuối hoặc cập nhật dấu đọc, đối chiếu thêm `expectedLastMessageAt`. Với bản ghi cũ thiếu thuộc tính version, API trả 0 và lần PATCH đầu thành công chuyển lên 1. Không tạo trường version bằng 0 trong DynamoDB để giả lập trường hợp này.

Cho tin mới đến giữa lúc đọc và cập nhật để thử PATCH cũ. Khi nhận 409, kiểm tra phiên đồng bộ hội thoại hiện tại và không phát lại PATCH cũ. Kiểm tra thêm hai trường hợp trên máy. Với version sai kiểu hoặc bằng `Number.MAX_SAFE_INTEGER`, giao diện báo lỗi trước khi gửi PATCH. Nếu API nhận PATCH thiếu `expectedVersion` hoặc có giá trị không hợp lệ, API trả 400. Không sửa dữ liệu thật để tạo các tình huống này.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/08-status-read-conflict.png" alt="PATCH cũ bị từ chối và phiên hiển thị trạng thái mới mà không làm mất dấu chưa đọc" >}}

### MF-09. Tin đến trễ, phân trang và sự kiện trùng

Chọn hội thoại thử chưa có chủ với đúng 51 tin chưa đọc, trong đó một tin nằm ngoài trang đầu gồm 50 tin. A nhận ca. Tại B, bấm **Xem tin cũ hơn**. Playwright đặt `visibilityState` của A thành `hidden` rồi tải trang cuối ở A. Khi đã tải đủ 51 tin, kiểm tra `unreadCount` vẫn là 51 và cả hai phiên đều chưa gửi PATCH đánh dấu đã đọc. Khi A hiển thị lại và vẫn mở đúng hội thoại, chỉ A gửi PATCH đưa `unreadCount` về 0. Tải lại để xác nhận kết quả. Khi nghiệm thu giao diện, thử thêm thao tác chuyển tab thật.

Nếu hai `NEW_MESSAGE` cùng version nhưng khác `messageId`, giữ cả hai tin. Một sự kiện cũ có thể bổ sung tin chưa thấy nhưng không được hạ version hội thoại. Ghi nhận riêng các thứ tự sự kiện chỉ tái hiện được trong test local. Không dùng việc sửa `sentAtMs` để tạo tin đến trễ vì Normalizer dùng thời điểm nhận của kênh mô phỏng để sắp xếp.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/09-paginated-unread.png" alt="Dấu chưa đọc trước khi tải đủ lịch sử và các mã tin riêng sau khi đồng bộ" >}}

### MF-10. Tin đến trong lúc gửi phản hồi

**Hiển thị trên Portal.** Kiểm tra hai tình huống trong [bộ test MF-10](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e/conflicts.spec.js#L75-L145). [Bài Playwright trên AWS](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/e2e-aws/flows.spec.js#L235-L270) giữ phản hồi POST ở trình duyệt để kiểm tra cả hai tình huống. Ghi rõ thứ tự nào do bài thử điều khiển.

1. **WebSocket đến trước phản hồi REST.** Gửi một tin. Đếm đúng một bong bóng khi đang gửi, khi nhận `OUTBOUND_MESSAGE` và khi POST hoàn tất. Portal đối chiếu `messageId` tạo từ `requestId` trong cùng hội thoại để thay bong bóng tạm. Trong lúc chờ, nút **Đang gửi…** bị khóa nhưng vẫn có thể gõ nháp tiếp. Khi POST hoàn tất, nháp mới phải còn nguyên và chỉ có một yêu cầu gửi.
2. **Tin mới đến trước phản hồi REST cũ.** Khi tin đi đã được lưu, cho tin đến qua `NEW_MESSAGE` trong lúc phản hồi POST còn chờ. Loại trừ PATCH tự đánh dấu đọc. Phản hồi cũ không được hạ version, làm lùi nội dung xem trước hoặc xóa unread mới. Tải lại và kiểm tra chỉ có một bản ghi tin đi.

**Thứ tự ghi trên AWS (GAP C).** Phối hợp với người phụ trách backend để xác nhận tin đến được lưu **sau khi Outbound đọc phiên bản hội thoại và trước khi Outbound ghi xong kết quả gửi**. Kiểm tra unread của tin đến vẫn còn và không có PATCH tự đánh dấu đọc. Nếu chỉ thấy thứ tự phản hồi ở trình duyệt, giữ phần này ở trạng thái chờ kiểm chứng. Mock ghi tin đi trong một thao tác nên không tái hiện được khoảng thời gian giữa hai lần truy cập DynamoDB.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/10-outbound-concurrency.png" alt="Thứ tự ghi đã ẩn dữ liệu nhạy cảm và số unread được giữ khi Outbound hoàn tất" >}}

### MF-11. Kết quả gửi chưa xác định

Với `SENDING` hoặc `UNKNOWN`, kiểm tra lịch sử thay vì gửi lại. Với `UNKNOWN`, chọn **Tải lại trạng thái**. Kiểm tra không phát sinh POST gửi tin thứ hai. Nếu người khác đã nhận ca và API trả `409 CONVERSATION_ASSIGNED_TO_OTHER` trước khi ghi tin, giữ nội dung nháp, đồng bộ người phụ trách và dừng gửi.

{{< workshop-screenshot src="images/5-Workshop/5-4-1/11-uncertain-delivery.png" alt="Tin chưa xác nhận chỉ có thao tác đồng bộ trạng thái, không có yêu cầu gửi lặp" >}}

## 5. Ghi kết quả và bàn giao

Mỗi dòng dành cho kết quả AWS thật của bản đã triển khai. Ghi thời gian kèm múi giờ, phiên bản FE/BE, mã thử và sai lệch quan sát được. Tách kết quả theo kênh và từng bài con. Ghi riêng các bài bị chặn hoặc bỏ qua cùng lý do. Chỉ đánh dấu đạt khi có bằng chứng phù hợp.

| Mã | Kết quả AWS | Thời điểm và mã thử | Minh chứng |
| --- | --- | --- | --- |
| MF-01 | Chờ kiểm chứng | — | — |
| MF-02 | Chờ kiểm chứng | — | — |
| MF-03 | Chờ kiểm chứng | — | — |
| MF-04 | Chờ kiểm chứng | — | — |
| MF-05 | Chờ kiểm chứng | — | — |
| MF-06 | Chờ kiểm chứng | — | — |
| MF-07 | Chờ kiểm chứng | — | — |
| MF-08 | Chờ kiểm chứng | — | — |
| MF-09 | Chờ kiểm chứng | — | — |
| MF-10 | Chờ kiểm chứng | — | — |
| MF-11 | Chờ kiểm chứng | — | — |

### Đo độ trễ và lưu CSV cho mục 5.4.4

Dùng [quy trình đo của PR #11](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/blob/976d013516cb870c92d2481560c52322f7bcf81a/PERFORMANCE.md) cho một lượt riêng, tách khỏi ca gây lỗi, gửi trùng hoặc giữ phản hồi. Giữ nguyên vai trò của MF-03 trên cùng máy. **A nhận ở Portal, B gửi từ Simulator**. Tài liệu đo đặt tên hai tab theo thứ tự ngược lại. Chọn tệp theo vai trò gửi và nhận.

1. Sau tin khởi động, vào Hộp thư ở cả A và B, mở **Công cụ QA và đo độ trễ** rồi chọn **Phiên mới**. Kiểm tra nhãn `http` cùng phiên bản triển khai. Hai nhãn `mock` và `local-e2e` cho biết dữ liệu được tạo trên máy.
2. Chuyển B sang Simulator trong cùng tab. Ví dụ, gửi tuần tự 20 tin WebChat khác mã, cùng kích thước và nhịp gửi. Chốt trước khoảng chờ sau tin cuối. Hết khoảng này, kiểm tra cột **Đang chờ**, chọn **Dừng đo** ở A, quay về Hộp thư ở B và dừng đo ở B. Không tải lại trang giữa chừng.
3. Chọn **Tải CSV** để lưu hai tệp riêng hoặc **Xuất CSV** để sao chép. Mỗi tab giữ tối đa 1.000 dòng. Tệp đã dùng bí danh trong từng phiên. Đối chiếu theo kênh và `clientSentAtMs` khi gửi tuần tự, lưu ý mốc mili giây có thể trùng.
4. Lấy REST webhook ở **B** và WS `NEW_MESSAGE` ở **A**. REST đo từ sau khi lấy token đến khi đọc xong JSON. WS đo từ `sentAtMs` của Simulator, được chuyển thành `clientSentAtMs`, đến callback Portal, một mẫu cho mỗi `messageId`. Không cộng thêm sự kiện từ socket Portal chạy nền ở B.

Trong từng tệp, với mỗi nhóm `kind` và `operation`, sắp `latencyMs` của dòng `ok` tăng dần. Lấy hạng `ceil(p × n / 100)` tính từ 1. Với 20 mẫu thành công, p50 ở vị trí 10 và p95 ở vị trí 19. Nếu không có mẫu thành công, để trống p50/p95. Ghi riêng số tin gửi, số webhook thành công, số tin nhận duy nhất, lỗi, timeout và yêu cầu đang chờ. Chênh lệch giữa số gửi và nhận chưa đủ để kết luận timeout. Tách thời gian render, Telegram và Lambda khi bàn giao [mục 5.4.4](../4-performance-demo-video/).

### Kết thúc lượt thử

- **Minh chứng.** Lưu số liệu đã làm sạch trong `docs/report/evidence/` với tiền tố `5-4-1-`. Che JWT, vé, URL query, secret, thông tin tài khoản và nội dung khách hàng trước khi lưu. Tách kết quả local, AWS manual và CDK.
- **Kết thúc.** Gỡ các biến thử khỏi tiến trình. Nhờ người phụ trách khôi phục cờ Simulator về trạng thái ban đầu và xác nhận lại. Nếu webhook Telegram báo 403, ghi thời điểm và đối chiếu CloudFront, WAF, API Gateway và Ingest với [mục 5.4.2](../2-auth-access-security/). Chưa kết luận nguyên nhân từ mã HTTP.
