# Phát hành frontend #14 · Sydney manual-demo

Nhật Anh, ngày 18/12/2026, giờ Việt Nam (UTC+7). Phạm vi gồm S3 và CloudFront của frontend. Giữ nguyên Lambda, WebSocket API, Cognito, WAF và cấu hình Simulator.

## Bản phát hành và khôi phục

| Gói | Commit | SHA-256 của ZIP | SHA-256 của index.html |
| --- | --- | --- | --- |
| Frontend #14 | [7c272ab](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/commit/7c272abbc822b615d032222dd658bf69f4382d75) | `ea63ee189b09699b270d43f0257ebb641dc29a4170f2d1b116e2bb391eff674b` | `3571f4936bc759fc838dfb5e0c90d2692d18fb657bb9458c920fcb02f708fc58` |
| Khôi phục #11 | [976d013](https://github.com/YuuuuBin2k5/fcaj-omniinbox-frontend/commit/976d013516cb870c92d2481560c52322f7bcf81a) | `bd057c91c61fb45808c8bb3380f799a59c91a8d4fddeea359521b3f0cb77747b` | `d80c8a90c3d86c909624996cc9cb28a77358bd41e6329f7e6a922658fb032760` |

- Đối chiếu S3 riêng tư tại Sydney, OAC và origin mặc định. Trước khi ghi, kiểm tra #11 trên S3 (13/13) và CloudFront (28/28 tại SGN50-P4). Đọc lại đủ 13 đối tượng và metadata từ bản sao lưu riêng. Không đưa bản sao lưu vào Git.
- 20:44, tải 7 asset mới, kiểm tra đủ 12 asset rồi thay HTML với điều kiện ETag chưa đổi. Invalidation `I76HD4KQVU73MSUDNQ5OMNGRE2` cho `/` và `/index.html` đã hoàn tất. S3 khớp 13/13 tệp #14 và còn đủ 12 asset của #11.
- Nếu cần khôi phục, kiểm tra lại asset của #11 và phối hợp người phụ trách hosting trước khi phục hồi HTML cùng metadata. Kiểm tra lại hai đường dẫn HTML và manifest #11 sau invalidation.

## Kiểm tra độc lập qua HTTPS

Mỗi điểm kiểm tra yêu cầu `/`, `/index.html` và 12 asset với `Accept-Encoding` lần lượt là `identity` và `gzip`. Kiểm tra HTTP 200, MIME, kích thước và SHA-256 sau giải nén. HTML dùng `no-cache,max-age=0,must-revalidate`. Asset có tên gắn hash dùng `public,max-age=31536000,immutable`.

| Nguồn quan sát | Thời điểm | Đạt | Sai chính sách cache |
| --- | --- | --- | --- |
| Máy kiểm thử qua SGN50-P4 | 20:44–20:45 | 28/28 | 0 |
| CloudShell Sydney qua SYD3-P3 | 20:46 | 28/28 | 0 |

## Kiểm tra trên trình duyệt

Một tab mở từ #11 và một phiên mới đều tải được màn hình đăng nhập #14. Lúc 20:46, đăng nhập bằng một tài khoản QA qua Cognito. Hai lượt GET danh sách trả 200, JSON, `no-store`. Yêu cầu cấp vé trả 200, trình duyệt tạo kết nối WebSocket. Đọc lại ba hội thoại có sẵn trên Portal qua CloudFront, chặn tại trình duyệt các thao tác ghi hội thoại.

| MF-03 | Mã tin riêng | Thứ tự trên Portal | Phản hồi | Xem trước | Chưa đọc |
| --- | --- | --- | --- | --- | --- |
| WebChat | 2 | Câu hỏi rồi phản hồi | SENT | Khớp | 0 |
| Shopee | 2 | Câu hỏi rồi phản hồi | SENT | Khớp | 0 |
| Zalo | 2 | Câu hỏi rồi phản hồi | SENT | Khớp | 0 |

Cả ba GET lịch sử trả 200 và `no-store`. Phiên này không phát sinh PATCH hoặc gửi tin. Kết quả xác nhận thứ tự hiển thị với lịch sử đã tải. Chưa kiểm tra lại sự kiện realtime, chuyển tài khoản E05 hoặc các bài E2E có ghi dữ liệu trên #14. Lượt R1809 và R1810 thuộc #11.
