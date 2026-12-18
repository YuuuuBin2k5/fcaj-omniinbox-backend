# Báo cáo OmniInbox — Proposal và Workshop

Thư mục này lưu [Proposal tiếng Việt](content/2-Proposal/_index.vi.md), [Proposal tiếng Anh](content/2-Proposal/_index.md) và nguồn Workshop của nhóm. Các mục Workshop **5, 5.1, 5.2, 5.3 và 5.3.1** đã có nội dung ở cả hai ngôn ngữ. Các mục tiếp theo là bản nháp. Trung Nam biên tập phần Workshop, Vi đối chiếu kiến trúc và cấu hình.

## Bắt đầu tại đây

1. Tìm mục mình phụ trách trong bảng dưới, mở bản **VI** và **EN** tương ứng.
2. Điền nội dung/thao tác thực tế vào khung; thêm bước nếu cần. Người chủ trì ghép nội dung từ người phối hợp trong cùng mục.
3. Lưu ảnh vào `static/images/5-Workshop/<mã-mục>/`, ví dụ `5-3-1/01-cognito-pool.png`. Giữ tên file không dấu, có thứ tự; ảnh dùng chung cho VI/EN nếu phù hợp.
4. Lưu số đo/export/log đã làm sạch vào `evidence/`; đặt tên bắt đầu bằng mã mục. Video dùng link chia sẻ phù hợp, không cần đưa file video lớn vào Git.
5. Gửi review cùng bản VI/EN và minh chứng. Chỉ đổi `draft: true` thành `false` sau khi nội dung đủ, đã review; kiểm tra cả trang cha khi ghép website.

## Cấu trúc

```text
report/
├── README.md                      # Mục lục, người phụ trách và quy ước chung
├── content/
│   ├── 2-Proposal/                 # Bản đề xuất tiếng Việt và tiếng Anh
│   └── 5-Workshop/
│       ├── _index.md              # Trang mở đầu phần 5 (EN)
│       ├── _index.vi.md
│       ├── 1-introduction/ # 5.1. Giới thiệu (1 trang gộp) — Vi
│       ├── 2-prerequisites/ # 5.2. Chuẩn bị (1 trang gộp) — Vi
│       ├── 3-manual-deployment/ # 5.3. Triển khai thủ công (5.3.1–5.3.7) — Vi
│       ├── 4-testing-demo/ # 5.4. Kiểm thử & Demo (5.4.1–5.4.4) — Trung Nam
│       ├── 5-cost-optimization/ # 5.5. Chi phí & tối ưu (1 trang gộp) — Vi
│       ├── 6-manual-cleanup/ # 5.6. Dọn dẹp (1 trang gộp) — Trung Nam
│       └── 7-cdk-recreation/ # 5.7. Tái tạo bằng CDK (5.7.1–5.7.3) — Vi
├── layouts/                        # Shortcode ảnh và cách Hugo hiển thị ảnh Markdown trong Workshop
├── static/
│   ├── images/                    # Sơ đồ Proposal và ảnh theo mục Workshop
│   ├── css/                       # Giao diện Workshop
│   └── js/                        # Nút sao chép trong hướng dẫn
└── evidence/                       # Nguồn số liệu/log/export đã làm sạch
```

Mỗi thư mục mục lớn và mục con đều có `_index.vi.md` + `_index.md` (mặc định tiếng Anh theo template Hugo). `title`/`weight`/`pre`/`chapter` khớp `hugo-theme-learn`; `params.owner`/`contributors` ghi phân công, không phải kết quả hoàn thành.

## Mục lục và phân công

Người ở cột **Chủ trì** chịu trách nhiệm hoàn thiện cả VI/EN của mục. Người phối hợp cung cấp cấu hình/ảnh và review phần mình. Trung Nam biên tập toàn chương.

| Mục | Nội dung | Chủ trì | Phối hợp | VI | EN |
| --- | --- | --- | --- | --- | --- |
| **5** | **Workshop (Tổng quan)** | Trung Nam | Vi, Hoài Nam, Duy, Nhật Anh | [VI](content/5-Workshop/_index.vi.md) | [EN](content/5-Workshop/_index.md) |
| **5.1** | **Giới thiệu** (Bài toán, Kiến trúc & Luồng dữ liệu) | Vi | Hoài Nam, Duy, Nhật Anh | [VI](content/5-Workshop/1-introduction/_index.vi.md) | [EN](content/5-Workshop/1-introduction/_index.md) |
| **5.2** | **Chuẩn bị** (Tài khoản, Budget, Công cụ & Quy ước) | Vi | Nhật Anh, Duy | [VI](content/5-Workshop/2-prerequisites/_index.vi.md) | [EN](content/5-Workshop/2-prerequisites/_index.md) |
| **5.3** | **Triển khai thủ công** | Vi | Trung Nam biên tập | [VI](content/5-Workshop/3-manual-deployment/_index.vi.md) | [EN](content/5-Workshop/3-manual-deployment/_index.md) |
| 5.3.1 | Cognito, SSM & IAM | Vi | — | [VI](content/5-Workshop/3-manual-deployment/1-cognito-ssm-iam/_index.vi.md) | [EN](content/5-Workshop/3-manual-deployment/1-cognito-ssm-iam/_index.md) |
| 5.3.2 | DynamoDB, SQS & DLQ | Hoài Nam | — | [VI](content/5-Workshop/3-manual-deployment/2-dynamodb-sqs-dlq/_index.vi.md) | [EN](content/5-Workshop/3-manual-deployment/2-dynamodb-sqs-dlq/_index.md) |
| 5.3.3 | Lambda & REST API | Hoài Nam | Vi | [VI](content/5-Workshop/3-manual-deployment/3-lambda-rest-api/_index.vi.md) | [EN](content/5-Workshop/3-manual-deployment/3-lambda-rest-api/_index.md) |
| 5.3.4 | Telegram & WebSocket | Duy | Hoài Nam, Nhật Anh | [VI](content/5-Workshop/3-manual-deployment/4-telegram-websocket/_index.vi.md) | [EN](content/5-Workshop/3-manual-deployment/4-telegram-websocket/_index.md) |
| 5.3.5 | Giao diện Frontend | Nhật Anh | Duy | [VI](content/5-Workshop/3-manual-deployment/5-frontend/_index.vi.md) | [EN](content/5-Workshop/3-manual-deployment/5-frontend/_index.md) |
| 5.3.6 | S3, CloudFront & WAF | Duy | Vi, Hoài Nam | [VI](content/5-Workshop/3-manual-deployment/6-s3-cloudfront-waf/_index.vi.md) | [EN](content/5-Workshop/3-manual-deployment/6-s3-cloudfront-waf/_index.md) |
| 5.3.7 | Giám sát & CloudTrail | Trung Nam | Vi | [VI](content/5-Workshop/3-manual-deployment/7-monitoring-cloudtrail/_index.vi.md) | [EN](content/5-Workshop/3-manual-deployment/7-monitoring-cloudtrail/_index.md) |
| **5.4** | **Kiểm thử & Demo** | Trung Nam | Trung Nam biên tập | [VI](content/5-Workshop/4-testing-demo/_index.vi.md) | [EN](content/5-Workshop/4-testing-demo/_index.md) |
| 5.4.1 | Luồng tin nhắn | Nhật Anh | Duy, Trung Nam | [VI](content/5-Workshop/4-testing-demo/1-message-flow/_index.vi.md) | [EN](content/5-Workshop/4-testing-demo/1-message-flow/_index.md) |
| 5.4.2 | Bảo mật & phân quyền | Vi | Trung Nam, Hoài Nam, Duy | [VI](content/5-Workshop/4-testing-demo/2-auth-access-security/_index.vi.md) | [EN](content/5-Workshop/4-testing-demo/2-auth-access-security/_index.md) |
| 5.4.3 | Retry & DLQ | Hoài Nam | Trung Nam | [VI](content/5-Workshop/4-testing-demo/3-deduplication-retry-dlq/_index.vi.md) | [EN](content/5-Workshop/4-testing-demo/3-deduplication-retry-dlq/_index.md) |
| 5.4.4 | Hiệu năng & Video | Trung Nam | Nhật Anh | [VI](content/5-Workshop/4-testing-demo/4-performance-demo-video/_index.vi.md) | [EN](content/5-Workshop/4-testing-demo/4-performance-demo-video/_index.md) |
| **5.5** | **Chi phí & tối ưu** (Calculator, Billing & Tối ưu) | Vi | Hoài Nam, Duy, Trung Nam | [VI](content/5-Workshop/5-cost-optimization/_index.vi.md) | [EN](content/5-Workshop/5-cost-optimization/_index.md) |
| **5.6** | **Dọn dẹp** (Thứ tự xóa & Kiểm tra tồn dư) | Trung Nam | Vi, Hoài Nam, Duy, Nhật Anh | [VI](content/5-Workshop/6-manual-cleanup/_index.vi.md) | [EN](content/5-Workshop/6-manual-cleanup/_index.md) |
| **5.7** | **Tái tạo bằng CDK** | Vi | Trung Nam biên tập | [VI](content/5-Workshop/7-cdk-recreation/_index.vi.md) | [EN](content/5-Workshop/7-cdk-recreation/_index.md) |
| 5.7.1 | Chuẩn bị & Stack | Vi | Hoài Nam, Duy, Nhật Anh | [VI](content/5-Workshop/7-cdk-recreation/1-setup-and-stacks/_index.vi.md) | [EN](content/5-Workshop/7-cdk-recreation/1-setup-and-stacks/_index.md) |
| 5.7.2 | Triển khai & đối chiếu | Vi | Trung Nam, Hoài Nam, Duy, Nhật Anh | [VI](content/5-Workshop/7-cdk-recreation/2-deploy-and-verify/_index.vi.md) | [EN](content/5-Workshop/7-cdk-recreation/2-deploy-and-verify/_index.md) |
| 5.7.3 | Dọn dẹp CDK | Vi | Trung Nam, Hoài Nam, Duy | [VI](content/5-Workshop/7-cdk-recreation/3-cleanup/_index.vi.md) | [EN](content/5-Workshop/7-cdk-recreation/3-cleanup/_index.md) |

Trang mở đầu phần 5: [VI](content/5-Workshop/_index.vi.md) · [EN](content/5-Workshop/_index.md).

## Quy ước viết và lưu bằng chứng

- Giữ mục lục 22 trang đã chốt; dự toán Calculator nằm ở **5.5**. Không dùng cây chương 1–9 trong ví dụ cũ của guide Trung Nam để thay mục lục này.
- Thứ tự mục lục không thay thứ tự triển khai: 5.3.4/5.3.5 có phần phụ thuộc CloudFront/WAF ở 5.3.6. Làm theo [GuideTeam](../GuideTeam.md), ghi tham chiếu giữa các mục khi cần.
- IAM ở 5.3.1 viết thao tác **Console → Create inline policy → JSON** theo guide Vi; ghi cách thay placeholder, dán policy và kiểm tra actions/resources. Ảnh thể hiện role, policy JSON hoặc phần tóm tắt quyền.
- Phân biệt thao tác dự kiến, đã thực hiện và đã kiểm thử. Không điền số liệu hoặc đánh dấu đạt khi chưa có bằng chứng. Lỗi chỉ ghi khi gặp thật.
- Phân biệt Telegram thật, kênh mô phỏng, mock local và AWS; AI chưa bật thì ghi optional. Giữ riêng minh chứng manual và CDK test.
- Che token, mật khẩu, origin/webhook secret, JWT, ticket và dữ liệu khách trước khi lưu ảnh/log. Không đưa secret vào tên file, Markdown hay Git.
- 5.6 là runbook cần review trước CDK, không bắt buộc xóa bản manual để viết xong báo cáo. Ghi rõ phần chưa thực thi.
- Hướng dẫn nội bộ trong HTML comment và TODO là để người viết sử dụng; xóa/hoàn thiện trước khi công bố. Dùng cùng thuật ngữ VI/EN theo guide Trung Nam.

Dùng shortcode `workshop-screenshot` cho ảnh mới ở cả hai bản VI/EN. Ghi đường dẫn từ thư mục `static/`, bắt đầu bằng `images/`. Giữ cùng tên tệp và dịch phần `alt` cho từng bản.

```markdown
{{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-pools.png" alt="Mục User pools trong thanh bên của Amazon Cognito" >}}
```

Nếu cần đổi phiên bản ảnh, đặt `params.screenshot_revision` trong phần đầu trang. Shortcode tự thêm `?v=` vào URL sau khi kiểm tra tệp. Với ảnh Markdown cũ trong mục 5, giữ `layouts/5-workshop/_markup/render-image.html` khi ghép website để Hugo thêm đường dẫn gốc của website cho các URL bắt đầu bằng `/images/`.

## Ghép vào website báo cáo

Trong website Hugo dùng `hugo-theme-learn` và giao diện `workshop`, chép các trang cần xuất bản từ `content/2-Proposal/` và `content/5-Workshop/` vào đúng đường dẫn tương ứng. Ghép các tệp trong `static/` và `layouts/` vào cùng vị trí để giữ sơ đồ, ảnh minh họa và nút sao chép. Giữ cả hai tệp ngôn ngữ của mỗi trang.

Chạy `hugo server` tại website để kiểm tra liên kết và ảnh như khi xuất bản. Dùng `hugo server -D` khi cần xem thêm bản nháp. README nội bộ và thư mục `evidence/` phục vụ việc biên tập của nhóm.

## Tài liệu đối chiếu

- [Kế hoạch chung](../GuideTeam.md)
- [Vi](../Vi.md) · [Hoài Nam](../HoaiNam.md) · [Duy](../Duy.md) · [Nhật Anh](../NhatAnh.md) · [Trung Nam](../TrungNam.md)
- [Kiến trúc](../architecture.md) · [Triển khai](../aws-deploy.md) · [API](../api-spec.md) · [Schema](../database-schema.md) · [Kiểm thử](../setup-and-test.md)
