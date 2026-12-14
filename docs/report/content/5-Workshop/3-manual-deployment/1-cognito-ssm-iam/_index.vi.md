---
title: "Cognito, SSM & IAM"
date: 2026-12-08
weight: 1
chapter: false
pre: " <b> 5.3.1 </b> "
draft: false
params:
  owner: "Vi"
  contributors: []
  report_section: "5.3.1"
  screenshot_revision: 2
---

Trong phần này, bạn sẽ tạo hai tài khoản để nhân viên đăng nhập vào OmniInbox, lưu các secret của ứng dụng trong Parameter Store và cấp quyền cho các hàm Lambda. Môi trường thực hành sử dụng vùng cố định **Asia Pacific (Sydney)** (ap-southeast-2).

## 1. Tạo tài khoản nhân viên trong Amazon Cognito

<!-- Ảnh thực hành: chụp đúng màn hình của từng bước và khoanh chi tiết nêu trong alt. Lưu tệp PNG theo đường dẫn src dưới static/. Hai bản ngôn ngữ dùng chung ảnh. Khi bổ sung ảnh minh họa, hãy che Account ID trong ARN và giữ mật khẩu, giá trị tham số cùng bot token ở ngoài khung hình. -->

### Mở Amazon Cognito

Mở [AWS Management Console](https://console.aws.amazon.com/) và đăng nhập bằng tài khoản thực hành ở mục 5.2. Các tên nút dưới đây tương ứng với giao diện Console tiếng Anh.

1. Nhập `Cognito` vào ô tìm kiếm trên cùng. Trong nhóm kết quả **Services**, chọn **Cognito** để mở dịch vụ.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-open-service.png" alt="Kết quả Cognito được khoanh đỏ trong nhóm Services của AWS Console" >}}

2. Trong thanh điều hướng bên trái của Cognito, chọn **User pools**. Nếu thanh đang thu gọn, bấm biểu tượng menu ở góc trên bên trái để mở.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-pools.png" alt="Mục User pools được khoanh đỏ trong thanh bên trái của Amazon Cognito" >}}

3. Trên trang **User pools**, chọn **Create user pool** ở bên phải danh sách.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-create-user-pool.png" alt="Nút Create user pool được khoanh đỏ bên phải danh sách User pools" >}}

### Tạo user pool cho ứng dụng web

1. Trên trang **Set up resources for your application**, cuộn qua phần **How it works** đến khung **Define your application**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-define-application.png" alt="Khung Define your application nằm ngay dưới phần How it works" >}}

2. Trong **Application type**, chọn **Single-page application (SPA)** cho giao diện web của OmniInbox.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-application-type.png" alt="Tùy chọn Single-page application (SPA) đã được chọn" >}}

3. Trong ô **Name your application**, thay tên có sẵn bằng `omniinbox-web-client`. Đây là tên app client của giao diện web.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-app-name.png" alt="Ô Name your application hiển thị omniinbox-web-client" >}}

4. Cuộn xuống phần **Configure options**. Trong **Options for sign-in identifiers**, chỉ tích **Email** để nhân viên đăng nhập bằng địa chỉ email.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-sign-in-email.png" alt="Ô Email được tích trong nhóm Options for sign-in identifiers" >}}

5. Trong **Self-registration**, bỏ dấu tích ở **Enable self-registration**. Quản trị viên sẽ tạo tài khoản nhân viên ở bước sau.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-self-registration.png" alt="Ô Enable self-registration đã bỏ chọn" >}}

6. Ở cuối biểu mẫu, hoàn tất các lựa chọn sau.

   - **Required attributes for sign-up**: Giữ nguyên.
   - **Return URL**: Để trống.
   - Chọn **Create user directory** ở góc dưới bên phải để tạo user pool và app client.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-create-user-directory.png" alt="Nút Create user directory nằm dưới trường Return URL" >}}

7. Khi thấy thông báo màu xanh xác nhận đã tạo omniinbox-web-client và user pool, cuộn đến cuối trang hướng dẫn. Chọn **Go to overview**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-go-to-overview.png" alt="Thông báo tạo thành công ở đầu trang và nút Go to overview ở góc dưới bên phải" >}}

8. Trên trang **Overview**, chọn **Rename** ở góc trên bên phải để đổi tên mặc định của user pool.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-rename-button.png" alt="Nút Rename bên phải tiêu đề Overview của user pool" >}}

9. Trong cửa sổ **Edit**, nhập `omniinbox-agent-pool` vào ô **User pool name**, rồi chọn **Save changes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-pool-name.png" alt="Ô User pool name chứa omniinbox-agent-pool và nút Save changes ở dưới" >}}

10. Khi thấy thông báo đổi tên thành công, tìm **User pool ID** trong khung **User pool information**. Bấm biểu tượng sao chép bên trái ID và lưu lại để cấu hình API Gateway ở mục 5.3.3 và frontend ở mục 5.3.5.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-copy-pool-id.png" alt="Biểu tượng sao chép bên cạnh User pool ID của omniinbox-agent-pool" >}}

### Kiểm tra cấu hình đăng nhập và gói Lite

1. Trên trang **Overview** của omniinbox-agent-pool, tìm nhóm **Authentication** trong thanh bên trái và chọn **Sign-up**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-signup-menu.png" alt="Mục Sign-up trong nhóm Authentication của user pool" >}}

2. Cuộn xuống khung **Self-service sign-up**. Nếu dòng **Self-registration** hiển thị **Disabled** như trong ảnh, bạn đã tắt tự đăng ký. Chuyển đến bước 5 để kiểm tra gói của pool.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-signup-settings.png" alt="Trạng thái Disabled tại dòng Self-registration" >}}

3. Nếu trạng thái là **Enabled**, chọn **Edit** ở góc phải của khung **Self-service sign-up**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-edit-self-service-signup.png" alt="Nút Edit bên phải tiêu đề Self-service sign-up" >}}

4. Trên trang **Edit self-service sign-up**, tắt tự đăng ký.

   - **Enable self-registration**: Bỏ dấu tích.
   - Chọn **Save changes**.
   - Khi quay lại trang **Sign-up**, kiểm tra trạng thái đã chuyển thành **Disabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-save-self-registration.png" alt="Ô Enable self-registration đã bỏ chọn và nút Save changes" >}}

5. Cuộn **thanh điều hướng bên trái** xuống nhóm **Settings**. Chọn **Feature plan**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-feature-plan-menu.png" alt="Mục Feature plan trong nhóm Settings ở thanh bên trái" >}}

6. Trong bảng **Plan details**, tìm dải màu xanh **Current plan**. Trong ảnh, dải này nằm trên cột **Essentials**. Nếu nó đã nằm trên cột **Lite**, chuyển đến bước 12 để kiểm tra MFA.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-essentials-current-plan.png" alt="Dải Current plan ở đầu cột Essentials" >}}

7. Để chuyển từ Essentials sang Lite, chọn **Other plans** trong cột **Plan details**, ngay dưới liên kết **AWS pricing calculator**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-other-plans.png" alt="Liên kết Other plans bên trái bảng so sánh gói" >}}

8. Trong khung nhỏ vừa mở bên cạnh **Other plans**, chọn **Compare with Lite**. Bảng so sánh sẽ hiển thị thêm cột **Lite**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-compare-lite.png" alt="Liên kết Compare with Lite trong khung Other plans" >}}

9. Trong cột **Lite**, chọn **Switch to Lite**. Cognito sẽ mở trang để bạn xem điều kiện trước khi xác nhận.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-switch-to-lite.png" alt="Liên kết Switch to Lite trong cột Lite, bên trái cột Essentials" >}}

10. Nếu **Confirm** đang mờ và Cognito yêu cầu chuyển sang **Classic UI** như trong ảnh, thực hiện các thao tác sau. Nếu **Confirm** đã sáng, chuyển đến bước 11.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-lite-requires-classic-ui.png" alt="Liên kết Classic UI và nút làm mới trong khung điều kiện, với nút Confirm đang mờ" >}}

    1. Chọn **Classic UI** trong khung yêu cầu và giữ tab **Switch to Lite** đang mở.
    2. Trong **Branding → Domain** của pool, mở cấu hình domain hiện tại. Tại **Branding version**, chọn **Hosted UI (classic)** và lưu thay đổi.
    3. Quay lại tab **Switch to Lite**. Bấm nút làm mới **↻** ở góc phải của khung yêu cầu để Cognito kiểm tra lại.

11. Trên trang **Switch to Lite**, kiểm tra thông tin trước khi xác nhận.

    - **User Pool**: Kiểm tra tên omniinbox-agent-pool.
    - Đọc cảnh báo màu vàng. Khi chuyển sang Lite, bạn sẽ mất quyền truy cập lịch sử khôi phục và khả năng khôi phục pool về thời điểm trước đó.
    - Nếu chấp nhận điều này cho pool thực hành, chọn **Confirm** ở góc dưới bên phải.
    - Mở **Settings → Feature plan** và kiểm tra dải **Current plan** nằm trên cột **Lite**.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-confirm-lite.png" alt="Nút Confirm đã khả dụng dưới cảnh báo về khôi phục theo thời điểm" >}}

12. Trong thanh bên trái của pool, trở lại nhóm **Authentication** và chọn **Sign-in** để kiểm tra cấu hình đăng nhập.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-signin-menu.png" alt="Mục Sign-in trong nhóm Authentication" >}}

13. Trên trang **Sign-in**, cuộn xuống khung **Multi-factor authentication**. Đọc dòng **MFA enforcement**. Pool minh họa hiển thị **No MFA**. Cấu hình **Optional** cũng phù hợp với tài khoản demo của bài lab. Giữ chính sách mật khẩu mặc định.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-mfa.png" alt="Dòng MFA enforcement hiển thị No MFA trong khung Multi-factor authentication" >}}

### Kiểm tra app client

1. Trên trang **Sign-in** của omniinbox-agent-pool, tìm nhóm **Applications** ở thanh bên trái, rồi chọn **App clients**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-app-clients-menu.png" alt="Mục App clients trong nhóm Applications trên thanh bên trái" >}}

2. Trong bảng **App clients**, nhấp vào tên omniinbox-web-client ở cột **App client name**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-open-app-client.png" alt="Liên kết omniinbox-web-client trong bảng App clients" >}}

3. Trong khung **App client information**, kiểm tra hai trường sau.

   - **Client secret**: Kiểm tra trường hiển thị dấu gạch ngang. Dấu này cho biết app client không có client secret.
   - **Client ID**: Ở dòng ngay phía trên, bấm biểu tượng sao chép bên trái giá trị và lưu ID của bạn để dùng ở mục 5.3.5.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-client-id-and-secret.png" alt="Client secret hiển thị dấu gạch ngang và Client ID có biểu tượng sao chép bên cạnh" >}}

4. Chọn **Edit** ở góc trên bên phải khung **App client information**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-edit-auth-flows.png" alt="Nút Edit ở góc trên bên phải khung App client information" >}}

5. Trên trang **Edit app client information**, tìm **Authentication flows**. Kiểm tra hai ô khoanh đỏ trong ảnh và tích chọn ô nào còn trống.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-auth-flows-before-edit.png" alt="Hai khung đỏ đánh dấu tùy chọn đăng nhập bằng SRP và tùy chọn làm mới phiên." >}}

   - **Sign in with secure remote password (SRP)** (ALLOW_USER_SRP_AUTH) cho phép nhân viên đăng nhập vào OmniInbox bằng email và mật khẩu.
   - **Get new user tokens from existing authenticated sessions** (ALLOW_REFRESH_TOKEN_AUTH) cho phép OmniInbox lấy token mới để nhân viên tiếp tục làm việc mà không phải đăng nhập lại.

6. Nếu bạn vừa tích thêm ô ở bước 5, cuộn xuống cuối trang và chọn **Save changes** ở góc dưới bên phải. Nếu cả hai ô đã được chọn sẵn, chuyển sang phần tạo tài khoản nhân viên bên dưới.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-save-client.png" alt="Nút Save changes ở góc dưới bên phải trang chỉnh sửa app client" >}}

### Tạo hai tài khoản demo trong Amazon Cognito

#### Tạo tài khoản cho Minh và Lan

1. Trong thanh bên trái của omniinbox-agent-pool, tìm **User management** rồi chọn **Users**. Nếu nhóm này đang thu gọn, bấm mũi tên bên trái tên nhóm để thấy mục **Users**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-users-menu.png" alt="Trang Overview của omniinbox-agent-pool với mục Users được khoanh đỏ dưới User management" >}}

2. Trên trang **Users**, chọn **Create user** ở góc trên bên phải bảng để mở biểu mẫu tạo tài khoản cho Minh.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-users-create-button.png" alt="Nút Create user ở góc trên bên phải bảng Users khi chưa có tài khoản" >}}

3. Trong khung **User information**, tại **Invitation message**, chọn **Don't send an invitation**. Hai địa chỉ .local trong phần này dùng để đăng nhập vào OmniInbox và không có hộp thư để nhận lời mời.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-no-invitation.png" alt="Tùy chọn Don't send an invitation được chọn trong mục Invitation message" >}}

4. Trong ô **Email address**, nhập `agent.minh@omniinbox.local`.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-email-minh.png" alt="Ô Email address sau khi nhập agent.minh@omniinbox.local" >}}

5. Ngay bên dưới địa chỉ của Minh, kiểm tra hai mục sau.

   - **Mark email address as verified**: Tích chọn.
   - **Phone number**: Để trống.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-email-verified.png" alt="Dấu chọn màu xanh ở ô Mark email address as verified bên dưới email của Minh" >}}

6. Cuộn xuống **Temporary password** để đặt mật khẩu tạm cho Minh.

   - Chọn **Set a password**.
   - **Password**: Nhập mật khẩu tạm của Minh rồi lưu riêng để dùng ở lần đăng nhập đầu tiên.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-set-temp-password.png" alt="Trong phần Temporary password, tùy chọn Set a password đã được chọn và ô Password đã được điền." >}}

7. Chọn **Create user** ở góc dưới bên phải biểu mẫu để tạo tài khoản cho Minh.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-submit.png" alt="Nút Create user được khoanh đỏ ở cuối biểu mẫu của Minh" >}}

8. Quay lại **Users**, chọn **Create user** và lặp lại các bước 3–7 cho Lan.

   - **Email address**: Nhập `agent.lan@omniinbox.local`.
   - **Password**: Đặt mật khẩu tạm riêng cho Lan.

   Khi đã tạo xong, tìm hai dòng của Minh và Lan trong cột **Email address**. Kiểm tra các giá trị sau ở cả hai dòng.

   - **Email verified**: **Yes**.
   - **Confirmation status**: **Force change password**.
   - **Status**: **Enabled**.

   Hai tài khoản đã sẵn sàng để đổi mật khẩu ở lần đăng nhập đầu tiên.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-users-force-change-password.png" alt="Hai dòng của Minh và Lan trong bảng Users đều hiển thị Yes, Force change password và Enabled" >}}

#### Đổi mật khẩu lần đầu và kiểm tra hai tài khoản

Bạn sẽ đổi mật khẩu tạm của từng tài khoản trên trang đăng nhập Cognito, rồi quay lại AWS Console để kiểm tra kết quả. Các ảnh dưới đây minh họa lần đăng nhập của Lan.

1. Ở thanh bên trái của user pool, trong nhóm **Applications**, chọn **App clients**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-users-to-app-clients.png" alt="Trang Overview của omniinbox-agent-pool với mục App clients được khoanh đỏ dưới Applications" >}}

2. Trong bảng **App clients**, nhấp vào tên omniinbox-web-client ở cột **App client name**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-open-app-client.png" alt="Liên kết omniinbox-web-client trong bảng App clients" >}}

3. Trên trang **App client: omniinbox-web-client**, nhìn góc trên bên phải. Bấm **View login page** ngay bên phải nút **Delete**. Một tab mới sẽ mở ra. Giữ tab AWS Console đang mở.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-view-login-page.png" alt="Nút View login page được khoanh đỏ ở bên phải nút Delete trên trang omniinbox-web-client" >}}

   - **Nếu thấy ô Email**, tiếp tục bước 4 để đổi mật khẩu cho Lan và Minh.
   - **Nếu tab báo lỗi trước khi hiện ô Email**, bỏ qua các bước 4–8 và chuyển thẳng sang [phần 2 – Lưu các secret trong Parameter Store](#2-lưu-các-secret-trong-parameter-store). Bạn có thể đổi mật khẩu sau, khi giao diện OmniInbox đã kết nối với Cognito ở mục 5.3.5.

     Khi đó, trên trang **Xác thực qua Amazon Cognito** của OmniInbox, đăng nhập bằng mật khẩu tạm của từng tài khoản còn ở trạng thái **Force change password**. Nhập mật khẩu mới và chọn **Đổi mật khẩu**. Trong **Cognito → Users**, kiểm tra cả Minh và Lan đều có **Confirmation status** là **Confirmed** và **Status** là **Enabled**.

4. Trên trang **Sign in with your email and password**, sao chép địa chỉ trang từ thanh địa chỉ của trình duyệt để dùng cho tài khoản thứ hai. Sau đó đăng nhập bằng tài khoản của Lan.

   - **Email**: Nhập `agent.lan@omniinbox.local`.
   - **Password**: Nhập mật khẩu tạm của Lan.
   - Chọn **Sign in**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-sign-in-lan.png" alt="Biểu mẫu đăng nhập với email của Lan, mật khẩu tạm được che và nút Sign in" >}}

5. Trên trang **Change Password**, đổi mật khẩu cho Lan.

   - **New Password**: Nhập mật khẩu mới của Lan.
   - **Enter New Password Again**: Nhập lại cùng mật khẩu.
   - Khi các yêu cầu bên dưới đều có dấu tích màu xanh, chọn **Send**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-change-password.png" alt="Biểu mẫu Change Password với hai ô mật khẩu được che, các dấu tích xanh và nút Send" >}}

6. Kiểm tra trang tiếp theo có dòng **Successfully signed in**. Trong phần này, bạn đã để trống **Return URL** khi tạo app client, nên Cognito hiển thị trang thành công mặc định như trong ảnh.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-sign-in-success.png" alt="Trang chuyển hướng mặc định của Cognito hiển thị Successfully signed in" >}}

   Làm tương tự cho `agent.minh@omniinbox.local` bằng cách mở lại trang đăng nhập, dùng mật khẩu tạm của Minh và làm theo bước 4–6. Nếu trình duyệt tự đăng nhập lại bằng Lan, mở cửa sổ ẩn danh (**Ctrl+Shift+N** trên Chrome hoặc Edge) rồi dán địa chỉ đã sao chép ở bước 4. Nếu Minh đã đổi mật khẩu trước đó, chuyển sang bước 7.

7. Quay lại tab **AWS Console**. Ở thanh bên trái, trong nhóm **User management**, chọn **Users**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-return-to-users.png" alt="Mục Users được khoanh đỏ trong nhóm User management trên trang app client" >}}

8. Trong bảng **Users**, tìm hai dòng của Minh và Lan ở cột **Email address**. Đối chiếu các cột sau ở cả hai dòng.

   - **Confirmation status**: **Confirmed**.
   - **Status**: **Enabled**.

   Nếu danh sách vẫn hiển thị trạng thái cũ, bấm nút làm mới (mũi tên vòng tròn) phía trên bảng.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/03-cognito-users-confirmed.png" alt="Hai dòng của Minh và Lan đều hiển thị Confirmed trong cột Confirmation status và Enabled trong cột Status" >}}

## 2. Lưu các secret trong Parameter Store

OmniInbox dùng webhook secret để xác minh yêu cầu từ Telegram, origin secret để xác minh yêu cầu từ CloudFront và bot token để gửi tin trả lời qua Telegram. Bạn sẽ tạo một tham số cho mỗi secret.

### Tạo hai secret trên máy cá nhân

Giữ tab **AWS Console** mở trong trình duyệt. Bạn sẽ dùng OpenSSL để tạo hai chuỗi ngẫu nhiên trên máy: một chuỗi làm **webhook secret**, chuỗi còn lại làm **origin secret**. Sau đó, bạn sẽ lưu chúng vào **Parameter Store** ở phần tiếp theo. Nếu dùng macOS hoặc Linux, mở **Terminal** có cài OpenSSL rồi thực hiện từ bước 2.

1. Trên Windows, nhấn **Windows + S** để mở ô tìm kiếm và gõ `Git Bash`. Trong nhóm **Best match**, chọn ứng dụng **Git Bash** được khoanh đỏ trong ảnh. Đợi cửa sổ dòng lệnh mở ra và hiển thị dấu nhắc $.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/windows-search-git-bash.png" alt="Ứng dụng Git Bash được khoanh đỏ trong nhóm Best match của Windows Search" >}}

2. Tại dấu nhắc $, nhập lệnh sau. Chỉ nhập phần lệnh, không nhập ký tự $. Ảnh minh họa trạng thái trước khi nhấn **Enter**.

   ```bash
   openssl rand -hex 24
   ```

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-generate-secret-command.png" alt="Lệnh openssl rand -hex 24 đã được nhập tại dấu nhắc Git Bash, trước khi nhấn Enter" >}}

3. Nhấn **Enter**. Lệnh tạo một chuỗi ngẫu nhiên gồm **48 ký tự hex** ở dòng ngay bên dưới, tại vị trí được khoanh đỏ trong ảnh. Dùng chuỗi vừa tạo trên máy bạn làm **webhook secret** để lưu vào /omniinbox/prod/webhook_secret ở phần sau.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-generated-secret-example.svg" alt="Ví dụ rút gọn về chuỗi hex ở dòng được khoanh đỏ bên dưới lệnh openssl rand -hex 24" >}}

   Chuỗi trong ảnh chỉ dùng để minh họa. Khi cấu hình webhook secret trong Parameter Store, hãy dùng **chuỗi do bạn tạo trên máy của mình**.

4. Khi dấu nhắc $ xuất hiện trở lại, nhấn **mũi tên lên** để gọi lại lệnh `openssl rand -hex 24`, rồi nhấn **Enter** lần nữa. Dùng chuỗi thứ hai làm **origin secret** để lưu vào /omniinbox/prod/origin_verify_secret. Giữ cửa sổ Git Bash mở để sao chép hai chuỗi ở các bước tiếp theo: chuỗi thứ nhất cho webhook, chuỗi thứ hai cho origin.

### Mở biểu mẫu tạo tham số

1. Quay lại tab **AWS Console** trong trình duyệt. Nhập `Systems Manager` vào ô tìm kiếm trên cùng. Trong nhóm **Services**, chọn kết quả **Systems Manager** được khoanh đỏ trong ảnh.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-service.png" alt="Kết quả Systems Manager được khoanh đỏ trong nhóm Services của AWS Console" >}}

2. Trên trang **AWS Systems Manager**, cuộn thanh điều hướng bên trái xuống nhóm **Application Tools**, rồi chọn **Parameter Store**. Nếu thanh điều hướng đang ẩn, bấm biểu tượng menu ở góc trên bên trái để mở; nếu nhóm **Application Tools** đang thu gọn, bấm mũi tên bên trái tên nhóm.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-parameter-store.png" alt="Nhóm Application Tools và mục Parameter Store được khoanh đỏ trong thanh điều hướng bên trái của Systems Manager" >}}

3. Trên trang **Parameter Store**, tại tab **My parameters**, chọn **Create parameter** ở góc trên bên phải bảng danh sách. Biểu mẫu **Create parameter** sẽ mở ra để bạn nhập thông tin ở phần tiếp theo.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-create-button.png" alt="Nút Create parameter được khoanh đỏ ở góc trên bên phải bảng My parameters" >}}

### Tạo tham số webhook secret

1. Trên trang **Create parameter**, điền thông tin trong khung **Parameter details**.

   - **Name**: Nhập `/omniinbox/prod/webhook_secret`, gồm cả dấu gạch chéo đầu tiên.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-webhook-name.png" alt="Ô Name được khoanh đỏ với giá trị /omniinbox/prod/webhook_secret trong khung Parameter details" >}}

   - **Description – Optional**: Trong ô ngay bên dưới, nhập `Shared secret used by OmniInbox to validate Telegram webhook requests.`

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-webhook-edit-description.png" alt="Ô Description được khoanh đỏ với mô tả xác minh yêu cầu webhook Telegram trên màn hình Edit parameter của /omniinbox/prod/webhook_secret" >}}

   *Ảnh minh họa trường Description trên màn hình **Edit parameter** của tham số đã tạo.*

2. Cuộn xuống **Tier** và chọn **Standard** ở bên trái. Nếu tùy chọn này đã có dấu chọn màu xanh như trong ảnh, giữ nguyên.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-standard-tier.png" alt="Tiêu đề Tier và tùy chọn Standard đã được chọn, cùng được khoanh đỏ" >}}

3. Chọn kiểu tham số ngay bên dưới **Tier**.

   - **Type**: Chọn **SecureString** để giá trị được mã hóa khi lưu.
   - **Data type**: Giữ **text**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-secure-string.png" alt="SecureString được chọn trong phần Type và Data type bên dưới hiển thị text" >}}

4. Cuộn xuống **KMS key source** và kiểm tra cấu hình khóa.

   - **KMS key source**: Giữ **My current account**.
   - **KMS Key ID**: Giữ khóa mặc định alias/aws/ssm như trong khung đỏ.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-kms-key.png" alt="My current account được chọn và ô KMS Key ID hiển thị alias/aws/ssm trong khung đỏ" >}}

5. Điền giá trị cho webhook secret.

   - **Value**: Dán chuỗi **thứ nhất** đã tạo bằng openssl rand -hex 24 ở phần trước. Đây là webhook secret gồm 48 ký tự hex.
   - **Allowed pattern – Optional**: Để trống.

   Giá trị trong ảnh đã được che bằng dấu chấm. Khi chụp ảnh của bạn, che toàn bộ secret trước khi lưu vào dự án.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-value-field.png" alt="Ô Value được khoanh đỏ với secret đã được che bằng dấu chấm; Allowed pattern bên dưới để trống" >}}

6. Cuộn đến cuối biểu mẫu và chọn **Create parameter** ở góc dưới bên phải để lưu. Khi quay lại **My parameters**, kiểm tra dòng /omniinbox/prod/webhook_secret.

   - **Tier**: **Standard**.
   - **Type**: **SecureString**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-webhook-create.png" alt="Nút Create parameter được khoanh đỏ ở góc dưới bên phải biểu mẫu, giá trị secret phía trên đã được che" >}}

### Tạo hai tham số còn lại và kiểm tra

Tạo hai tham số còn lại theo các thao tác trong [phần tạo webhook secret](#tạo-tham-số-webhook-secret). Dùng cùng cấu hình sau cho cả hai tham số.

- **Tier**: **Standard**.
- **Type**: **SecureString**.
- **Data type**: **text**.
- **KMS key source**: **My current account**.
- **KMS Key ID**: alias/aws/ssm.

1. Trong **My parameters**, chọn **Create parameter**.

   - **Name**: Nhập `/omniinbox/prod/origin_verify_secret`.
   - **Description – Optional**: Nhập `Shared secret used by OmniInbox to validate requests forwarded by CloudFront.`
   - **Value**: Dán chuỗi **thứ hai** đã tạo bằng openssl rand -hex 24.
   - Chọn **Create parameter** để lưu.

2. Trong **My parameters**, chọn **Create parameter**.

   - **Name**: Nhập `/omniinbox/prod/telegram_bot_token`.
   - **Description – Optional**: Nhập `Telegram bot token used by OmniInbox to send replies to customers.`
   - **Value**: Dán token của bot đã tạo qua **BotFather**.
   - Chọn **Create parameter** để lưu.

3. Quay lại **My parameters**. Tìm ba dòng được khoanh đỏ trong ảnh (/omniinbox/prod/origin_verify_secret, /omniinbox/prod/telegram_bot_token và /omniinbox/prod/webhook_secret). Đối chiếu các cột sau ở cả ba dòng.

   - **Tier**: **Standard**.
   - **Type**: **SecureString**.
   - **Data type**: **text**.

   Nếu chưa thấy đủ ba dòng, bấm nút làm mới phía trên bảng.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-parameters-list.png" alt="Ba dòng origin_verify_secret, telegram_bot_token và webhook_secret được khoanh đỏ trong My parameters, đều có Tier Standard, Type SecureString và Data type text" >}}

## 3. Cấp quyền cho Lambda và API Gateway

### Tạo role cho Lambda tiếp nhận webhook

Hàm omni-webhook-ingest sẽ dùng omni-ingest-role để đọc hai tham số xác minh, gửi tin vào SQS và ghi log. Trong phần này, bạn tạo role cho Lambda và gắn policy ghi log AWSLambdaBasicExecutionRole. Quyền đọc Parameter Store và gửi tin vào SQS sẽ được bổ sung ở phần tiếp theo.

1. Nhập <code data-copy>IAM</code> vào ô tìm kiếm trên cùng của AWS Console. Trong nhóm **Services**, chọn kết quả **IAM** được khoanh đỏ.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-open-service.png" alt="Kết quả IAM được khoanh đỏ trong nhóm Services của ô tìm kiếm AWS Console" >}}

2. Trong thanh bên trái của IAM, chọn **Roles**. Trên trang danh sách role, chọn **Create role** ở góc trên bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-roles-create-button.png" alt="Mục Roles ở thanh bên trái và nút Create role ở góc trên bên phải cùng được khoanh đỏ" >}}

3. Trên trang **Select trusted entity**, chọn dịch vụ được phép sử dụng role.

   - **Trusted entity type**: Chọn **AWS service**.
   - **Service or use case**: Trong khung **Use case** bên dưới, chọn **Lambda** từ danh sách.
   - **Use case**: Giữ dấu chọn ở tùy chọn **Lambda**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-lambda-trusted-entity.png" alt="AWS service được chọn trong Trusted entity type và Lambda được chọn trong Service or use case" >}}

4. Cuộn xuống cuối trang, kiểm tra tùy chọn **Lambda** vẫn có dấu chọn màu xanh, rồi chọn **Next** ở góc dưới bên phải để mở **Add permissions**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-next-permissions.png" alt="Use case Lambda được chọn và nút Next ở góc dưới bên phải được khoanh đỏ" >}}

5. Trên trang **Add permissions**, chọn policy ghi log cho Lambda.

   - Giữ **Use existing policy**.
   - **Permissions policies**: Nhập `AWSLambdaBasicExecutionRole` vào ô tìm kiếm.
   - **Tích ô vuông ở đầu dòng policy này**. Kiểm tra ô có dấu tích màu xanh và dòng policy được tô nền như trong ảnh.
   - Chọn **Next** ở góc dưới bên phải để đến **Name, review, and create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-logging-policy-search.png" alt="Kết quả AWSLambdaBasicExecutionRole đã được tích chọn, với ô tìm kiếm, ô chọn policy và nút Next được khoanh đỏ" >}}

6. Trong khung **Role details**, điền thông tin của role.

   - **Role name**: Nhập `omni-ingest-role`.
   - **Description**: Giữ mô tả mặc định như trong ảnh.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-ingest-name.png" alt="Ô Role name được khoanh đỏ với giá trị omni-ingest-role trên trang Name, review, and create" >}}

7. Cuộn xuống để kiểm tra cấu hình trước khi tạo role.

   - **Trust policy**: Kiểm tra có dịch vụ lambda.amazonaws.com.
   - **Step 2: Add permissions**: Trong bảng **Permissions policy summary**, tìm AWSLambdaBasicExecutionRole. Đối chiếu cột **Type** là **AWS managed** và **Attached as** là **Permissions policy** như trong ảnh.
   - Khi tên role, dịch vụ tin cậy và policy ghi log đều đúng, chọn **Create role** ở góc dưới bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-review-create-role.png" alt="Permissions policy summary hiển thị AWSLambdaBasicExecutionRole đã được thêm, với tên policy và nút Create role được khoanh đỏ" >}}

### Gắn policy cho role vừa tạo

Thêm inline policy omni-ingest-permissions để role có quyền gửi tin vào hàng đợi omni-inbound-queue và đọc hai tham số webhook_secret, origin_verify_secret trong Parameter Store.

1. Trong danh sách **Roles**, nhập `omni-ingest-role` vào ô tìm kiếm, rồi chọn tên role trong kết quả để mở trang chi tiết.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-open-ingest.png" alt="Ô tìm kiếm và liên kết omni-ingest-role trong danh sách Roles được khoanh đỏ" >}}

2. Chọn tab **Permissions**. Bảng **Permissions policies (1)** hiển thị policy ghi log AWSLambdaBasicExecutionRole với **Type** là **AWS managed**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-permissions-tab.png" alt="Tab Permissions và policy AWSLambdaBasicExecutionRole đã gắn vào omni-ingest-role" >}}

3. Mở menu **Add permissions** ở góc phải phía trên bảng policy.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-add-permissions.png" alt="Nút Add permissions trong tab Permissions" >}}

4. Trong menu vừa mở, chọn **Create inline policy**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-create-inline.png" alt="Dòng Create inline policy trong menu đã mở" >}}

5. Tại bước **Specify permissions**, chọn **JSON** trong **Policy editor** để nhập nội dung policy.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-select-json.png" alt="Tab JSON trong trình soạn policy" >}}

6. Mở menu tài khoản ở góc phải trên cùng của Console. Sao chép **Account ID** gồm 12 chữ số, rồi đóng menu để trở về trình soạn thảo.

7. Sao chép toàn bộ JSON dưới đây từ dấu { đầu tiên đến dấu } cuối cùng, dán đè nội dung mẫu trong Console và thay &lt;ACCOUNT_ID&gt; ở cả ba vị trí bằng ID vừa sao chép.

   <a id="omni-ingest-permissions"></a>

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "SendToInboundQueueOnly",
         "Effect": "Allow",
         "Action": ["sqs:SendMessage"],
         "Resource": "arn:aws:sqs:ap-southeast-2:<ACCOUNT_ID>:omni-inbound-queue"
       },
       {
         "Sid": "ReadWebhookAndOriginSecrets",
         "Effect": "Allow",
         "Action": ["ssm:GetParameter"],
         "Resource": [
           "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/webhook_secret",
           "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
         ]
       }
     ]
   }
   ```

8. Cuộn xuống cuối trang. Khi trình soạn thảo hiển thị **Errors: 0**, chọn **Next** ở góc dưới bên phải để đến bước **Review and create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-inline-next.png" alt="Phần cuối JSON đã nhập, trạng thái Errors: 0 và nút Next được khoanh đỏ" >}}

9. Trong **Policy details**, nhập `omni-ingest-permissions` vào **Policy name**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-inline-name.png" alt="Ô Policy name chứa tên omni-ingest-permissions" >}}

10. Cuộn xuống **Permissions defined in this policy**. Đối chiếu cột **Access level** cho từng dịch vụ.

    - **SQS**: **Limited: Write**.
    - **Systems Manager**: **Limited: Read**.
    - Chọn **Create policy** ở góc dưới bên phải.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-inline-save.png" alt="Bảng quyền SQS Limited: Write, Systems Manager Limited: Read và nút Create policy được khoanh đỏ" >}}

11. Console quay về trang role và hiển thị thông báo **Policy omni-ingest-permissions created.** Trong tab **Permissions**, đối chiếu loại của hai policy trong bảng **Permissions policies (2)**.

    - AWSLambdaBasicExecutionRole: **AWS managed**.
    - omni-ingest-permissions: **Customer inline**.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-ingest-permissions-summary.png" alt="Thông báo tạo policy thành công và hai policy AWSLambdaBasicExecutionRole, omni-ingest-permissions trong tab Permissions" >}}

12. Chọn tab **Trust relationships**. Trong **Trusted entities**, kiểm tra trường **Service** bên trong **Principal** có giá trị lambda.amazonaws.com, xác nhận dịch vụ Lambda được phép sử dụng role này.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-trust-tab.png" alt="Tab Trust relationships và trường Service có giá trị lambda.amazonaws.com được khoanh đỏ" >}}

### Tạo role cho bốn hàm Lambda còn lại

Tạo từng role theo các bước đã làm với omni-ingest-role. Dùng **Role name** và **Policy name** trên cùng một hàng. Chọn liên kết JSON trong bảng để đến mẫu JSON tương ứng.

| Hàm Lambda | Role name | Policy name (mẫu JSON) |
| --- | --- | --- |
| omni-message-normalizer | `omni-normalizer-role` | `omni-normalizer-permissions` · [JSON](#omni-normalizer-permissions) |
| omni-api-handler | `omni-api-role` | `omni-api-permissions` · [JSON](#omni-api-permissions) |
| omni-ws-handler | `omni-ws-role` | `omni-ws-permissions` · [JSON](#omni-ws-permissions) |
| omni-outbound-sender | `omni-outbound-role` | `omni-outbound-permissions` · [JSON](#omni-outbound-permissions) |

1. Trong **IAM → Roles → Create role**, cấu hình role cho Lambda.

   - **Trusted entity type**: Chọn **AWS service**.
   - **Use case**: Chọn **Lambda**.
   - **Add permissions**: Chọn **Use existing policy** rồi tìm và chọn `AWSLambdaBasicExecutionRole` để hàm ghi log.

2. Chọn **Next** để nhập thông tin role.

   - **Role name**: Nhập tên theo bảng.
   - **Description**: Giữ mô tả mặc định.
   - Chọn **Create role**.

3. Mở role vừa tạo, chọn **Permissions → Add permissions → Create inline policy → JSON**.

   - Dán mẫu ở đúng hàng trong bảng. Các mẫu dùng Region ap-southeast-2.
   - Thay mọi &lt;ACCOUNT_ID&gt; bằng Account ID gồm 12 chữ số của bạn.

4. Chọn **Next** để đặt tên policy.

   - **Policy name**: Nhập tên policy cùng hàng trong bảng.
   - Chọn **Create policy**.

#### omni-normalizer-permissions {#omni-normalizer-permissions}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ConsumeInboundQueue",
      "Effect": "Allow",
      "Action": ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"],
      "Resource": "arn:aws:sqs:ap-southeast-2:<ACCOUNT_ID>:omni-inbound-queue"
    },
    {
      "Sid": "ReadWriteCoreTables",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem"],
      "Resource": [
        "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniIdempotency",
        "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniMessages",
        "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniConversations"
      ]
    },
    {
      "Sid": "BroadcastConnectionsOnly",
      "Effect": "Allow",
      "Action": ["dynamodb:Scan", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniWSConnections"
    }
  ]
}
```

#### omni-api-permissions {#omni-api-permissions}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ConversationsReadUpdateQuery",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:UpdateItem", "dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniConversations"
    },
    {
      "Sid": "QueryConversationIndex",
      "Effect": "Allow",
      "Action": ["dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniConversations/index/gsi-all-by-time"
    },
    {
      "Sid": "ReadOriginSecret",
      "Effect": "Allow",
      "Action": ["ssm:GetParameter"],
      "Resource": "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
    },
    {
      "Sid": "ReadMessageHistory",
      "Effect": "Allow",
      "Action": ["dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniMessages"
    },
    {
      "Sid": "IssueWebSocketTicket",
      "Effect": "Allow",
      "Action": ["dynamodb:PutItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniIdempotency"
    },
    {
      "Sid": "BroadcastConnectionsOnly",
      "Effect": "Allow",
      "Action": ["dynamodb:Scan", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniWSConnections"
    }
  ]
}
```

#### omni-ws-permissions {#omni-ws-permissions}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ManageConnectionRecords",
      "Effect": "Allow",
      "Action": ["dynamodb:PutItem", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniWSConnections"
    },
    {
      "Sid": "ConsumeWebSocketTicket",
      "Effect": "Allow",
      "Action": ["dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniIdempotency"
    }
  ]
}
```

#### omni-outbound-permissions {#omni-outbound-permissions}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadTelegramAndOriginSecrets",
      "Effect": "Allow",
      "Action": ["ssm:GetParameter"],
      "Resource": [
        "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/telegram_bot_token",
        "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
      ]
    },
    {
      "Sid": "ConversationsReadUpdate",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:UpdateItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniConversations"
    },
    {
      "Sid": "MessagesReadWrite",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniMessages"
    },
    {
      "Sid": "BroadcastConnectionsOnly",
      "Effect": "Allow",
      "Action": ["dynamodb:Scan", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniWSConnections"
    }
  ]
}
```

#### Kiểm tra đủ năm role Lambda

Trong **IAM → Roles**, tìm <code data-copy>omni-</code>. Đối chiếu bốn role trong bảng và omni-ingest-role. Cả năm dòng đều phải hiển thị **AWS Service: lambda** trong cột **Trusted entities**.

{{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-verify-lambda-roles.png" alt="Danh sách IAM Roles lọc theo omni- có 5 kết quả, cả năm role đều tin cậy Lambda" >}}

Mở tab **Permissions** của từng role để kiểm tra policy ghi log và inline policy tương ứng.

#### Bổ sung quyền gửi WebSocket sau mục 5.3.4 {#lambda-websocket-push-permission}

Sau khi tạo WebSocket API và stage prod ở mục 5.3.4, vào **IAM → Roles**. Lần lượt tìm `omni-normalizer-role`, `omni-api-role` và `omni-outbound-role`. Với inline policy của từng role, chọn **Edit → JSON** rồi sửa trực tiếp trong trình soạn thảo.

1. Tìm **BroadcastConnectionsOnly**, khối cuối trong mảng **Statement** của các mẫu policy ở trên. Thêm dấu phẩy ngay sau dấu `}` đóng khối này để thành `},`.
2. Nhấn **Enter** sau dấu phẩy rồi dán toàn bộ khối JSON dưới đây, ngay trước dấu `]` đóng mảng **Statement**.

```json
{
  "Sid": "PushToWebSocketClients",
  "Effect": "Allow",
  "Action": ["execute-api:ManageConnections"],
  "Resource": "arn:aws:execute-api:ap-southeast-2:<ACCOUNT_ID>:<WS_API_ID>/prod/POST/@connections/*"
}
```

Thay hai giá trị trong mẫu JSON.

- &lt;ACCOUNT_ID&gt;: Thay bằng Account ID của bạn.
- &lt;WS_API_ID&gt;: Thay bằng ID của WebSocket API vừa tạo.

Khi trình soạn thảo hiển thị **Errors: 0**, chọn **Next** và lưu thay đổi.

### Tạo role để API Gateway ghi log

1. Trong **IAM → Roles**, chọn **Create role** ở góc trên bên phải.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-create-role.png" alt="Mục Roles trong IAM và nút Create role" >}}

2. Tại **Select trusted entity**, cấu hình role cho API Gateway.

   - **Trusted entity type**: Chọn **AWS service**.
   - **Service or use case**: Chọn **API Gateway**.
   - **Use case**: Chọn **API Gateway** ở phần bên dưới.
   - Chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-use-case.png" alt="AWS service và use case API Gateway được chọn để gửi log đến CloudWatch Logs" >}}

3. Tại **Add permissions**, kiểm tra policy IAM đã liệt kê.

   - **Policy name**: AmazonAPIGatewayPushToCloudWatchLogs.
   - **Type**: **AWS managed**.
   - Chọn **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-logs-policy.png" alt="Policy AmazonAPIGatewayPushToCloudWatchLogs trong bảng Permissions policies" >}}

4. Trong **Role details**, điền thông tin của role.

   - **Role name**: Nhập `omni-apigw-cloudwatch-role`.
   - **Description**: Giữ mô tả mặc định Allows API Gateway to push logs to CloudWatch Logs.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-name.png" alt="Tên omni-apigw-cloudwatch-role và mô tả quyền ghi log trên màn hình Name, review, and create" >}}

5. Cuộn xuống **Permissions policy summary**. Kiểm tra AmazonAPIGatewayPushToCloudWatchLogs có giá trị **Permissions policy** trong cột **Attached as**, rồi chọn **Create role**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-save.png" alt="Bảng tóm tắt policy và nút Create role ở cuối trang" >}}

6. Trong **Roles**, tìm `omni-apigw-cloudwatch-role` rồi mở role này. Tại **Summary**, bấm biểu tượng sao chép bên cạnh **ARN** và lưu ARN để cấu hình ghi log ở mục 5.3.7.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/09-iam-apigw-logging-role.png" alt="Vị trí ARN và biểu tượng sao chép trên trang chi tiết role API Gateway" >}}

7. Mở tab **Trust relationships**. Trong **Trusted entities**, kiểm tra trường Principal.Service có giá trị apigateway.amazonaws.com.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-trust.png" alt="Trust policy hiển thị apigateway.amazonaws.com trong trường Service" >}}

8. Quay lại **Roles** và tìm <code data-copy>omni-</code>. Đối chiếu cột **Trusted entities** cho sáu role.

   - omni-apigw-cloudwatch-role: **AWS Service: apigateway**.
   - Năm role Lambda: **AWS Service: lambda**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/10-iam-roles-list-verify.png" alt="Danh sách lọc theo omni- hiển thị một role cho API Gateway và năm role cho Lambda" >}}
