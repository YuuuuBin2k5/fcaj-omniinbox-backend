# Báo cáo chung — Phần 5: Workshop OmniInbox

Đây là nơi cả nhóm cùng viết **riêng phần 5**, theo mục lục 5.1–5.7 đã chốt. Mỗi người viết VI + EN và chụp ảnh khi làm; Trung Nam biên tập, Vi đối chiếu kiến trúc/cấu hình. Các file hiện là khung nháp, chưa có kết quả triển khai hay số đo thực tế.

## Bắt đầu tại đây

1. Tìm mục mình phụ trách trong bảng dưới, mở bản **VI** và **EN** tương ứng.
2. Điền nội dung/thao tác thực tế vào khung; thêm bước nếu cần. Người chủ trì ghép nội dung từ người phối hợp trong cùng mục.
3. Lưu ảnh vào `static/images/5-workshop/<mã-mục>/`, ví dụ `5-3-1/01-cognito-pool.png`. Giữ tên file không dấu, có thứ tự; ảnh dùng chung cho VI/EN nếu phù hợp.
4. Lưu số đo/export/log đã làm sạch vào `evidence/`; đặt tên bắt đầu bằng mã mục. Video dùng link chia sẻ phù hợp, không cần đưa file video lớn vào Git.
5. Gửi review cùng bản VI/EN và minh chứng. Chỉ đổi `draft: true` thành `false` sau khi nội dung đủ, đã review; kiểm tra cả trang cha khi ghép website.

## Cấu trúc

```text
report/
├── README.md                      # Mục lục, người phụ trách và quy ước chung
├── content/
│   └── 5-workshop/
│       ├── _index.vi.md           # Trang mở đầu phần 5
│       ├── _index.en.md
│       ├── 1-introduction/ # 5.1. Giới thiệu — Vi
│       ├── 2-prerequisites/ # 5.2. Chuẩn bị — Vi
│       ├── 3-manual-deployment/ # 5.3. Triển khai thủ công — Vi
│       ├── 4-testing-demo/ # 5.4. Kiểm thử và demo — Trung Nam
│       ├── 5-cost-optimization/ # 5.5. Chi phí và tối ưu — Vi
│       ├── 6-manual-cleanup/ # 5.6. Dọn dẹp tài nguyên triển khai thủ công — Trung Nam
│       └── 7-cdk-recreation/ # 5.7. Tái tạo hệ thống bằng AWS CDK — Vi
├── static/images/5-workshop/       # Ảnh theo mã mục: 5-1-1, 5-1-2, ...
└── evidence/                       # Nguồn số liệu/log/export đã làm sạch
```

Mỗi thư mục mục lớn và mục con đều có `_index.vi.md` + `_index.en.md`. `title`/`weight` dùng cho thứ tự website; `params.owner`/`contributors` ghi phân công, không phải kết quả hoàn thành.

## Mục lục và phân công

Người ở cột **Chủ trì** chịu trách nhiệm hoàn thiện cả VI/EN của mục. Người phối hợp cung cấp cấu hình/ảnh và review phần mình. Trung Nam biên tập toàn chương.

| Mục | Nội dung | Chủ trì | Phối hợp | VI | EN |
| --- | --- | --- | --- | --- | --- |
| **5.1** | **Giới thiệu** | Vi | Trung Nam biên tập | [VI](content/5-workshop/1-introduction/_index.vi.md) | [EN](content/5-workshop/1-introduction/_index.en.md) |
| 5.1.1 | Bài toán và mục tiêu | Vi | Nhật Anh | [VI](content/5-workshop/1-introduction/1-problem-and-goals/_index.vi.md) | [EN](content/5-workshop/1-introduction/1-problem-and-goals/_index.en.md) |
| 5.1.2 | Kiến trúc hệ thống | Vi | Hoài Nam, Duy | [VI](content/5-workshop/1-introduction/2-system-architecture/_index.vi.md) | [EN](content/5-workshop/1-introduction/2-system-architecture/_index.en.md) |
| 5.1.3 | Luồng xử lý dữ liệu | Hoài Nam | Duy, Nhật Anh | [VI](content/5-workshop/1-introduction/3-data-flow/_index.vi.md) | [EN](content/5-workshop/1-introduction/3-data-flow/_index.en.md) |
| **5.2** | **Chuẩn bị** | Vi | Trung Nam biên tập | [VI](content/5-workshop/2-prerequisites/_index.vi.md) | [EN](content/5-workshop/2-prerequisites/_index.en.md) |
| 5.2.1 | Tài khoản, project và quyền truy cập | Vi | — | [VI](content/5-workshop/2-prerequisites/1-account-project-access/_index.vi.md) | [EN](content/5-workshop/2-prerequisites/1-account-project-access/_index.en.md) |
| 5.2.2 | Công cụ, Region và quy ước tài nguyên | Vi | Nhật Anh, Duy | [VI](content/5-workshop/2-prerequisites/2-tools-region-naming/_index.vi.md) | [EN](content/5-workshop/2-prerequisites/2-tools-region-naming/_index.en.md) |
| **5.3** | **Triển khai thủ công** | Vi | Trung Nam biên tập | [VI](content/5-workshop/3-manual-deployment/_index.vi.md) | [EN](content/5-workshop/3-manual-deployment/_index.en.md) |
| 5.3.1 | Thiết lập Cognito, SSM và IAM | Vi | — | [VI](content/5-workshop/3-manual-deployment/1-cognito-ssm-iam/_index.vi.md) | [EN](content/5-workshop/3-manual-deployment/1-cognito-ssm-iam/_index.en.md) |
| 5.3.2 | Tạo DynamoDB, SQS và DLQ | Hoài Nam | — | [VI](content/5-workshop/3-manual-deployment/2-dynamodb-sqs-dlq/_index.vi.md) | [EN](content/5-workshop/3-manual-deployment/2-dynamodb-sqs-dlq/_index.en.md) |
| 5.3.3 | Triển khai Lambda và REST API | Hoài Nam | Vi | [VI](content/5-workshop/3-manual-deployment/3-lambda-rest-api/_index.vi.md) | [EN](content/5-workshop/3-manual-deployment/3-lambda-rest-api/_index.en.md) |
| 5.3.4 | Tích hợp Telegram và WebSocket | Duy | Hoài Nam, Nhật Anh | [VI](content/5-workshop/3-manual-deployment/4-telegram-websocket/_index.vi.md) | [EN](content/5-workshop/3-manual-deployment/4-telegram-websocket/_index.en.md) |
| 5.3.5 | Xây dựng và kết nối giao diện | Nhật Anh | Duy | [VI](content/5-workshop/3-manual-deployment/5-frontend/_index.vi.md) | [EN](content/5-workshop/3-manual-deployment/5-frontend/_index.en.md) |
| 5.3.6 | Triển khai S3, CloudFront và WAF | Duy | Vi, Hoài Nam | [VI](content/5-workshop/3-manual-deployment/6-s3-cloudfront-waf/_index.vi.md) | [EN](content/5-workshop/3-manual-deployment/6-s3-cloudfront-waf/_index.en.md) |
| 5.3.7 | Thiết lập giám sát và CloudTrail | Trung Nam | Vi | [VI](content/5-workshop/3-manual-deployment/7-monitoring-cloudtrail/_index.vi.md) | [EN](content/5-workshop/3-manual-deployment/7-monitoring-cloudtrail/_index.en.md) |
| **5.4** | **Kiểm thử và demo** | Trung Nam | Trung Nam biên tập | [VI](content/5-workshop/4-testing-demo/_index.vi.md) | [EN](content/5-workshop/4-testing-demo/_index.en.md) |
| 5.4.1 | Kiểm thử luồng nhận và trả lời tin nhắn | Nhật Anh | Duy, Trung Nam | [VI](content/5-workshop/4-testing-demo/1-message-flow/_index.vi.md) | [EN](content/5-workshop/4-testing-demo/1-message-flow/_index.en.md) |
| 5.4.2 | Kiểm thử đăng nhập, phân quyền và bảo mật | Vi | Trung Nam, Hoài Nam, Duy | [VI](content/5-workshop/4-testing-demo/2-auth-access-security/_index.vi.md) | [EN](content/5-workshop/4-testing-demo/2-auth-access-security/_index.en.md) |
| 5.4.3 | Kiểm thử xử lý trùng, retry và DLQ | Hoài Nam | Trung Nam | [VI](content/5-workshop/4-testing-demo/3-deduplication-retry-dlq/_index.vi.md) | [EN](content/5-workshop/4-testing-demo/3-deduplication-retry-dlq/_index.en.md) |
| 5.4.4 | Kết quả đo hiệu năng và video demo | Trung Nam | Nhật Anh | [VI](content/5-workshop/4-testing-demo/4-performance-demo-video/_index.vi.md) | [EN](content/5-workshop/4-testing-demo/4-performance-demo-video/_index.en.md) |
| **5.5** | **Chi phí và tối ưu** | Vi | Trung Nam biên tập | [VI](content/5-workshop/5-cost-optimization/_index.vi.md) | [EN](content/5-workshop/5-cost-optimization/_index.en.md) |
| 5.5.1 | Dự toán bằng AWS Pricing Calculator | Vi | — | [VI](content/5-workshop/5-cost-optimization/1-pricing-calculator/_index.vi.md) | [EN](content/5-workshop/5-cost-optimization/1-pricing-calculator/_index.en.md) |
| 5.5.2 | Chi phí thực tế | Vi | Trung Nam | [VI](content/5-workshop/5-cost-optimization/2-actual-cost/_index.vi.md) | [EN](content/5-workshop/5-cost-optimization/2-actual-cost/_index.en.md) |
| 5.5.3 | Thử nghiệm tối ưu và kết quả | Vi | Hoài Nam, Duy, Trung Nam | [VI](content/5-workshop/5-cost-optimization/3-optimization-experiments/_index.vi.md) | [EN](content/5-workshop/5-cost-optimization/3-optimization-experiments/_index.en.md) |
| **5.6** | **Dọn dẹp tài nguyên triển khai thủ công** | Trung Nam | Trung Nam biên tập | [VI](content/5-workshop/6-manual-cleanup/_index.vi.md) | [EN](content/5-workshop/6-manual-cleanup/_index.en.md) |
| 5.6.1 | Thứ tự dọn dẹp | Trung Nam | Vi, Hoài Nam, Duy, Nhật Anh | [VI](content/5-workshop/6-manual-cleanup/1-cleanup-order/_index.vi.md) | [EN](content/5-workshop/6-manual-cleanup/1-cleanup-order/_index.en.md) |
| 5.6.2 | Kiểm tra tài nguyên còn lại | Vi | Trung Nam | [VI](content/5-workshop/6-manual-cleanup/2-remaining-resources/_index.vi.md) | [EN](content/5-workshop/6-manual-cleanup/2-remaining-resources/_index.en.md) |
| **5.7** | **Tái tạo hệ thống bằng AWS CDK** | Vi | Trung Nam biên tập | [VI](content/5-workshop/7-cdk-recreation/_index.vi.md) | [EN](content/5-workshop/7-cdk-recreation/_index.en.md) |
| 5.7.1 | Chuẩn bị môi trường CDK riêng | Vi | Duy, Nhật Anh | [VI](content/5-workshop/7-cdk-recreation/1-separate-environment/_index.vi.md) | [EN](content/5-workshop/7-cdk-recreation/1-separate-environment/_index.en.md) |
| 5.7.2 | Tổ chức mã và các stack | Vi | Hoài Nam, Duy, Trung Nam | [VI](content/5-workshop/7-cdk-recreation/2-code-and-stacks/_index.vi.md) | [EN](content/5-workshop/7-cdk-recreation/2-code-and-stacks/_index.en.md) |
| 5.7.3 | Triển khai hệ thống | Vi | Hoài Nam, Duy, Trung Nam, Nhật Anh | [VI](content/5-workshop/7-cdk-recreation/3-deploy/_index.vi.md) | [EN](content/5-workshop/7-cdk-recreation/3-deploy/_index.en.md) |
| 5.7.4 | Kiểm thử và đối chiếu với bản thủ công | Trung Nam | Nhật Anh, Hoài Nam, Duy, Vi | [VI](content/5-workshop/7-cdk-recreation/4-verify-and-compare/_index.vi.md) | [EN](content/5-workshop/7-cdk-recreation/4-verify-and-compare/_index.en.md) |
| 5.7.5 | Dọn dẹp môi trường CDK | Vi | Trung Nam, Hoài Nam, Duy | [VI](content/5-workshop/7-cdk-recreation/5-cleanup/_index.vi.md) | [EN](content/5-workshop/7-cdk-recreation/5-cleanup/_index.en.md) |

Trang mở đầu phần 5: [VI](content/5-workshop/_index.vi.md) · [EN](content/5-workshop/_index.en.md).

## Quy ước viết và lưu bằng chứng

- Giữ mục lục đã chốt; dự toán Calculator nằm ở **5.5.1**. Không dùng cây chương 1–9 trong ví dụ cũ của guide Trung Nam để thay mục lục này.
- Thứ tự mục lục không thay thứ tự triển khai: 5.3.4/5.3.5 có phần phụ thuộc CloudFront/WAF ở 5.3.6. Làm theo [GuideTeam](../GuideTeam.md), ghi tham chiếu giữa các mục khi cần.
- IAM ở 5.3.1 viết thao tác **Console → Create inline policy → JSON** theo guide Vi; ghi cách thay placeholder, dán policy và kiểm tra actions/resources. Ảnh thể hiện role, policy JSON hoặc phần tóm tắt quyền.
- Phân biệt thao tác dự kiến, đã thực hiện và đã kiểm thử. Không điền số liệu hoặc đánh dấu đạt khi chưa có bằng chứng. Lỗi chỉ ghi khi gặp thật.
- Phân biệt Telegram thật, kênh mô phỏng, mock local và AWS; AI chưa bật thì ghi optional. Giữ riêng minh chứng manual và CDK test.
- Che token, mật khẩu, origin/webhook secret, JWT, ticket và dữ liệu khách trước khi lưu ảnh/log. Không đưa secret vào tên file, Markdown hay Git.
- 5.6 là runbook cần review trước CDK, không bắt buộc xóa bản manual để viết xong báo cáo. Ghi rõ phần chưa thực thi.
- Hướng dẫn nội bộ trong HTML comment và TODO là để người viết sử dụng; xóa/hoàn thiện trước khi công bố. Dùng cùng thuật ngữ VI/EN theo guide Trung Nam.

Ví dụ chèn ảnh **sau khi đã lưu file thật** (đường dẫn web):

```markdown
![Cấu hình Cognito User Pool](/images/5-workshop/5-3-1/01-cognito-pool.png)
```

## Ghép vào website báo cáo

Đây là **nguồn nội dung**, chưa phải một website Hugo độc lập. Trung Nam ghép `content/5-workshop/` vào thư mục content tương ứng của website hiện có, và `static/images/5-workshop/` vào static images. Giữ cặp file ngôn ngữ theo cấu hình website, kiểm tra menu/weight và đường dẫn ảnh với `baseURL` thực tế trước khi publish. Nếu website nằm dưới một đường dẫn con, chỉnh đường dẫn ảnh cho phù hợp. Không copy README nội bộ hoặc evidence thô lên web; chỉ công bố minh chứng đã chọn và làm sạch.

## Tài liệu đối chiếu

- [Kế hoạch chung](../GuideTeam.md)
- [Vi](../Vi.md) · [Hoài Nam](../HoaiNam.md) · [Duy](../Duy.md) · [Nhật Anh](../NhatAnh.md) · [Trung Nam](../TrungNam.md)
- [Kiến trúc](../architecture.md) · [Triển khai](../aws-deploy.md) · [API](../api-spec.md) · [Schema](../database-schema.md) · [Kiểm thử](../setup-and-test.md)
