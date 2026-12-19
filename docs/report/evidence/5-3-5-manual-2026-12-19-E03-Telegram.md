# E03 và Telegram · 19/12/2026 · Sydney

Nhật Anh · manual-demo · CloudFront #15 `ccd188e` · AWS WAF Global · CloudWatch `us-east-1` · Backend Sydney.

[HTTP 200/403](../static/images/5-Workshop/5-3-5/06-e03-query-http.png) · [CloudWatch](../static/images/5-Workshop/5-3-5/07-e03-query-cloudwatch.png) · [Thông tin bản phát hành](5-3-5-manual-2026-12-19-frontend-ccd188e.json) · [E01–E05 trên #14](5-3-5-manual-2026-12-18-edge-7c272ab.md)

## VI · Đối chiếu sau tích hợp

Mục 5.3.6 và ảnh E03 ban đầu ghi lại thời điểm kiểm tra thiếu User-Agent. Trên frontend #14, Web ACL đếm yêu cầu thiếu User-Agent rồi dùng một rule riêng để chặn, trừ POST đúng đường dẫn webhook Telegram. Hai cách cấu hình này có cùng kết quả HTTP với bài thử cũ nhưng khác metric.

Ngày 19/12, nhóm kiểm tra E03 bằng hai GET /index.html trên CloudFront. Cả hai đều có cùng User-Agent. Query ASCII dài 12 byte nhận HTTP 200, còn 2.049 byte nhận HTTP 403. Tại CloudWatch, xem AWS/WAFV2 ở us-east-1, BlockedRequests, Sum, 60 giây. Bốn cột ALL, Common Rule Set, rule SizeRestrictions_QUERYSTRING và nhãn SizeRestrictions_QueryString cùng phản ánh một lượt chặn.

| Giờ Việt Nam (UTC+7) | Web ACL | Điểm CloudFront | Minh chứng |
| --- | --- | --- | --- |
| 09:26 | 3 rule | SYD3-P3 | Hai ảnh đính kèm, 02:26 UTC |
| 09:30 | 2 rule | SGN50-P4 | Ghi nhận tại phiên kiểm tra, 02:30 UTC. HTTP 200/403, một lượt chặn cùng rule và nhãn. Không có ảnh riêng cho lượt này. |

Sau khi bỏ rule riêng, NoUserAgent_HEADER vẫn ở Count. Web ACL còn giới hạn 1.000 yêu cầu mỗi IP trong 300 giây và AWSManagedRulesCommonRuleSet. Hệ thống không còn chặn riêng yêu cầu thiếu User-Agent. Free đã cho phép chọn trong Console, nhóm giữ Pay-as-you-go. Chưa đo tiết kiệm hoặc nghiệm thu trên gói Free.

Trên frontend #15 sau thay đổi, một tin Telegram đến Portal qua NEW_MESSAGE. Một phản hồi duy nhất nhận HTTP 200, OUTBOUND_MESSAGE có trạng thái SENT và được nhận trên Telegram Desktop. Khi tải lại và mở đúng hội thoại, hai tin giữ mã gốc và mỗi tin có một bong bóng. Đây là kiểm tra trên hội thoại QA đang xử lý, không phải lượt chạy lại toàn bộ 17 bài Playwright.

### Đối chiếu cho 5.4, video và 5.6

- Khi dựng video, ghi đúng mốc 09:26 trên hai ảnh. Nếu minh họa cấu hình hai rule, dùng bảng đối chiếu 09:30 và ghi rõ đây là kết quả ghi nhận trong phiên. Không gắn ảnh ba rule cho mốc sau thay đổi.
- Khi kiểm kê, đối chiếu lại cấu hình tại thời điểm dọn. Ngày 19/12, sau thay đổi còn 702 WCU. Bản sao ba rule lưu riêng với Nhật Anh, ngoài Git. Bản khôi phục web #14 chỉ phục hồi frontend.
- [Nghiệm thu MF-11 trên #15](5-4-1-manual-2026-12-19-MF11-ccd188e.json) và [kết quả R1812 trên #14](5-4-1-manual-2026-12-18-R1812-final.csv) thuộc hai đợt riêng.

## EN · Integration follow-up

The original E03 screenshots document the missing User-Agent check. On #14 a separate rule blocked labelled requests except POST to the exact Telegram webhook path. The original and intermediate configurations used different blocking metrics.

On 19 December the team sent two GET requests to /index.html with the same User-Agent. A 12-byte ASCII query returned 200 and a 2,049-byte query returned 403. In CloudWatch, use AWS/WAFV2 in us-east-1, BlockedRequests, Sum over 60 seconds. The ACL, managed group, SizeRestrictions_QUERYSTRING rule and SizeRestrictions_QueryString label each describe the same blocked request.

The two images show SYD3-P3 at 02:26 UTC with three rules. A separate check at SGN50-P4 at 02:30 UTC with two rules returned the same HTTP results and one block under the same rule and label. The second run was recorded in the session without screenshots.

NoUserAgent_HEADER remains on Count. Removing the custom rule removed the separate missing-header block. The IP limit of 1,000 requests per 300 seconds and AWSManagedRulesCommonRuleSet remain active. The Free option became selectable. The distribution stayed on Pay-as-you-go. Savings and runtime behaviour on Free remain unverified.

On #15 the Portal received NEW_MESSAGE and sent one reply with HTTP 200. OUTBOUND_MESSAGE reported SENT. Telegram Desktop received the reply. Both messages kept their original IDs and appeared once after reopening the conversation following a reload. This was a targeted check on an existing in-progress QA conversation. The 17/17 result belongs to #14.

[Quy tắc AWS / AWS rule reference](https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-baseline.html) · [CloudWatch](https://docs.aws.amazon.com/waf/latest/developerguide/waf-metrics.html)
