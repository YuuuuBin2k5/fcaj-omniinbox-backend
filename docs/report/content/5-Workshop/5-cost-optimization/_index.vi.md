---
title: "Chi phí & tối ưu"
date: 2026-12-08
weight: 5
chapter: false
pre: " <b> 5.5. </b> "
draft: false
params:
  owner: "Vi"
  contributors: ["Hoài Nam","Duy","Trung Nam"]
  report_section: "5.5"
---

## 5.5.1. Dự toán chi phí vận hành

**Lý do chọn Region.** Do tài khoản AWS còn một số hạn chế ở giai đoạn đầu, nhóm chọn **Asia Pacific (Sydney)** (ap-southeast-2) để triển khai các dịch vụ theo vùng. Amazon CloudFront và Web ACL của AWS WAF gắn với CloudFront có phạm vi toàn cầu.

Trong giai đoạn tiếp theo, nhóm có thể cân nhắc chuyển backend sang **Asia Pacific (Singapore)** (ap-southeast-1). Singapore gần Việt Nam hơn Sydney nên có thể giảm thời gian chờ khi người dùng tải hội thoại và gửi tin nhắn.

Theo [mục 6 của Proposal](../../2-proposal/), chi phí dự kiến cho 2 nhân viên xử lý 6.000 tin nhắn mỗi tháng là **8,45 USD/tháng**. AWS WAF và CloudFront chiếm **7,18 USD** (85% tổng dự toán), nên nhóm ưu tiên tối ưu hai khoản này.

[AWS Pricing Calculator – Dự toán ban đầu tại Sydney](https://calculator.aws/#/estimate?id=2ec318ee48e87a4d9bcf951d3d545e9e7c58b79f)

## 5.5.2. Đề xuất tối ưu chi phí với CloudFront Free

Nhóm đề xuất chuyển **OmniInbox-Manual** từ **Pay-as-you-go** sang **CloudFront Free** trong giai đoạn tiếp theo. Tại thời điểm lập báo cáo, nhóm đã kiểm tra hạn mức và **chưa thực hiện chuyển gói**.

[Gói CloudFront Free](https://aws.amazon.com/cloudfront/pricing/) có giá **0 USD/tháng**. Gói này bao gồm phân phối nội dung, Web ACL gắn với distribution, các quy tắc WAF được hỗ trợ và phí kiểm tra yêu cầu. Khi áp dụng gói Free, OmniInbox vẫn dùng CloudFront và AWS WAF để bảo vệ website và API.

### Kiểm tra hạn mức gói Free

1. Mở [CloudFront](https://console.aws.amazon.com/cloudfront/v4/home) → **Distributions** → **OmniInbox-Manual** → **Switch to a plan**.
2. Chọn **Free**. Kiểm tra trạng thái **Within allowance** và đối chiếu các tính năng của gói với nhu cầu của hệ thống.

{{< workshop-screenshot plainfilename="true" src="images/5-Workshop/5-5/screenshot_1797655226.png" alt="OmniInbox-Manual hiển thị gói Free với giá 0 USD/tháng và trạng thái Within allowance." >}}

Ảnh xác nhận mức sử dụng nằm trong hạn mức tại thời điểm kiểm tra (**Within allowance**). Dừng tại màn hình xem trước. Trước khi quyết định chuyển gói, đối chiếu [tính năng được hỗ trợ](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html) với cấu hình đang dùng, nhất là hai quy tắc WAF, ghi log và các chính sách cho REST. Nhóm vẫn dùng Pay-as-you-go.

### Đánh đổi khi chọn gói Free

| Giới hạn của gói Free | Vì sao phù hợp với OmniInbox hiện tại | Khi nào không còn phù hợp |
|---|---|---|
| 1 triệu yêu cầu và 100 GB mỗi tháng | Dự kiến 22.000 yêu cầu và 1,12 GB mỗi tháng, tương ứng 2,2% và 1,12% hạn mức. | Lượng người dùng tăng mạnh hoặc việc gửi nhiều tệp đính kèm khiến lưu lượng thường xuyên vượt xa hạn mức. |
| Tối đa 5 quy tắc WAF được hỗ trợ, không có CAPTCHA | Web ACL hiện dùng 2 quy tắc để bảo vệ trước các mối đe dọa phổ biến và giới hạn yêu cầu theo IP. | Hệ thống cần CAPTCHA hoặc hơn 5 quy tắc WAF. |
| Không có nhật ký truy cập CloudFront và nhật ký từng yêu cầu WAF | Với phạm vi hiện tại, các chỉ số tổng hợp trên CloudWatch đủ để theo dõi lưu lượng và số yêu cầu bị chặn. | Đơn vị vận hành cần truy vết từng yêu cầu để điều tra sự cố hoặc phục vụ kiểm toán. |

Nhóm chấp nhận các giới hạn này vì lưu lượng dự kiến thấp và nhu cầu bảo vệ hiện tại nằm trong phạm vi gói Free. Theo [chính sách của AWS](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html), CloudFront không thu phí vượt hạn mức nhưng có thể điều chỉnh hiệu năng phân phối nếu lưu lượng tăng quá cao hoặc vượt xa hạn mức kéo dài.

## 5.5.3. So sánh chi phí dự kiến

Để so sánh riêng hai cách tính phí CloudFront và AWS WAF, nhóm giữ nguyên Region Sydney, mức lưu lượng và chi phí của 10 dịch vụ còn lại trong cả hai dự toán.

| Hạng mục (USD/tháng) | Pay-as-you-go (hiện tại) | CloudFront Free (đề xuất) |
|---|---:|---:|
| AWS WAF | 7,01 | Đã gồm trong gói |
| Amazon CloudFront | 0,17 | 0,00 |
| 10 dịch vụ còn lại | 1,27 | 1,27 |
| **Tổng cộng** | **8,45** | **1,27** |

Nếu chuyển sang gói Free, nhóm ước tính có thể tiết kiệm **7,18 USD/tháng (85%)**. Cả hai dự toán đều chưa tính thuế, tín dụng AWS và 0,18 GB/tháng truyền trực tiếp ngoài CloudFront.

[AWS Pricing Calculator – Dự toán với CloudFront Free](https://calculator.aws/#/estimate?id=b619df39bfe60958c523bab4a49ce7bba362bd23)
