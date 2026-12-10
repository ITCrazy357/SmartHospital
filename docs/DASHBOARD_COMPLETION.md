# Hoàn thiện dashboard và khu vực phòng khám — 11/12/2026

Phạm vi: **Khu vực của tôi**, **Phòng khám · Tiếp đón · Hồ sơ · Thu ngân**, **Quyền sử dụng AI và dữ liệu**, theo quyền của từng tài khoản. Không cần migration mới.

## Cách sử dụng

| Khu vực | Người sử dụng | Luồng đã nối |
|---|---|---|
| Khu vực của tôi | Bệnh nhân | Lịch hẹn và giao dịch có chuyển trang/thử lại; tiếp tục thanh toán; đổi lịch và cập nhật danh sách chung; tab hồ sơ gồm kết quả khám tại quầy không có lịch trực tuyến |
| Khu vực của tôi | Bác sĩ | Lịch ca/ngày/tuần theo giờ Việt Nam; mở hồ sơ từ lịch hẹn; lọc hồ sơ theo bệnh nhân; làm mới dữ liệu liên quan sau khi lưu; lỗi tải riêng từng mục; phục hồi câu hỏi AI khi gửi thất bại |
| Khu vực của tôi | Admin | Sửa tài khoản thường/lễ tân/thu ngân/admin; tìm tài khoản; danh sách lịch hẹn có tìm kiếm, ngày khám, trạng thái và phân trang; hủy lịch có lý do; báo cáo và cấu hình có kiểm tra lỗi/thử lại |
| Phòng khám | Tiếp đón/admin | Tạo/tìm bệnh nhân, quản lý người đại diện đã xác minh; đăng ký tại quầy/qua điện thoại; tiếp nhận lịch trực tuyến; check-in và theo dõi công việc tồn |
| Phòng khám | Bác sĩ/admin | Bắt đầu khám; chỉ số, nháp, xác nhận, lý do chỉnh sửa, phiên bản và in kết quả; tải lại rõ ràng khi xung đột hoặc sau khi lưu |
| Phòng khám | Thu ngân/admin | Kiểm tra số tiền nguyên và số dư còn lại; thu, đề nghị hoàn, quản trị khác duyệt, xác nhận đã chi thực tế; chuyển khoản đã thu sang ca cùng bệnh nhân; khóa thao tác trong lúc lưu/tải số dư |
| Phòng khám | Bệnh nhân/người đại diện | Xem ca, kết quả đã xác nhận, chứng từ và danh sách chờ được phép xem; người đại diện liên hệ tiếp đón để đặt đúng bệnh nhân |
| Quyền sử dụng AI và dữ liệu | Mọi tài khoản đã đăng nhập | Trang riêng `?view=dashboard-ai`; xem chính sách, tự đồng ý hoặc thu hồi; lỗi tải và nút thử lại |
| Quyền sử dụng AI và dữ liệu | Admin | Phê duyệt và bật/tắt AI toàn phòng khám bằng xác nhận riêng; không dùng đồng ý cá nhân làm xác nhận thay cho cơ sở |
| Tài khoản của tôi | Mọi tài khoản đã đăng nhập | Lưu thông tin, ảnh và mật khẩu bằng thao tác riêng. Sai mật khẩu hiện tại giữ phiên; đổi thành công đăng xuất các phiên qua cơ chế token version hiện có |

### Luồng mẫu

1. Tiếp đón mở **Phòng khám → Bệnh nhân**, tìm hoặc tạo mã bệnh nhân. Liên kết tài khoản/người đại diện sau xác minh; bác sĩ và thu ngân không được cấp thao tác đại diện của tiếp đón.
2. Về **Ca khám / hàng đợi → Đăng ký tại quầy / qua điện thoại**, chọn đúng bệnh nhân, bác sĩ, phí đã thông báo và giờ trống nếu đăng ký điện thoại. Tạo ca thành công mở ngay chi tiết; thao tác này chưa thu tiền.
3. Check-in khi bệnh nhân đến. Bác sĩ mở ca, bắt đầu khám, nhập hồ sơ cùng lý do lưu. Nháp và kết quả xác nhận có phiên bản riêng; giao diện không ghi đè bằng dữ liệu cũ sau khi máy khác đã sửa.
4. Thu ngân mở đúng ca, kiểm tra số dư và chứng từ, ghi nhận tiền đã nhận thực tế. Hoàn tiền cần đề nghị, phê duyệt và xác nhận chi riêng; ứng dụng không tự chuyển tiền ngân hàng.
5. Nếu có tái khám, đăng ký chờ rồi đề nghị giờ. Chính chủ có thể tiếp tục đặt đúng khung giờ được đề nghị; khung giờ hết hạn không được tự thay thế bằng một lịch đã giữ khác. Người đại diện không được chuyển sang luồng đặt lịch chỉ hỗ trợ tài khoản chính chủ.
6. Mở **Quyền sử dụng AI và dữ liệu** để xem phạm vi và quyết định đồng ý. Công tắc quản trị không cấp đồng ý thay cho người khác và không tự gọi OpenAI. Nếu môi trường triển khai chưa cho phép AI, trang quản trị giải thích điều kiện còn thiếu.

## Những lỗi đã khắc phục

- Lỗi tải không còn bị biến thành danh sách rỗng hoặc giá trị mặc định có thể đem lưu.
- Kết quả truy vấn cũ không ghi đè bộ lọc, bệnh nhân, bác sĩ, khung giờ hay hội thoại mới được chọn.
- API JSON và tải tệp dùng chung xử lý phiên/lỗi kiểm tra dữ liệu. Phản hồi 401 từ phiên cũ không xóa phiên mới.
- Lưu thông tin/ảnh trễ không khôi phục tài khoản đã đăng xuất hoặc ghi đè tài khoản khác.
- Lịch hẹn/hồ sơ/thống kê được làm mới sau thao tác; đã lưu thành công được phân biệt với lỗi tải lại sau đó.
- Khi đang lưu hồ sơ hoặc giao dịch, chi tiết ca chặn đóng và thao tác cạnh tranh; khi tải lại ca lỗi, dữ liệu cũ không tiếp tục cho ghi.
- Báo cáo sửa chuyển đổi ngày Việt Nam cho cột `timestamp` và `timestamptz`; tổng và biểu đồ cùng ngày được kiểm tra bằng PostgreSQL thật. Lịch ca dùng giờ phòng khám, không bị coi nhầm là UTC khi lọc danh sách admin.
- Menu di động có điều hướng thực sự; khu vực đang mở có trạng thái được chọn.

## Bằng chứng kiểm tra

| Kiểm tra | Kết quả cục bộ |
|---|---|
| Frontend unit/script | 41/41 |
| Backend unit | 155/155, 15 suites |
| Script migration/startup | 11/11 |
| PostgreSQL + Redis integration | 90/90, 12 suites; schema/container tạm trên localhost |
| Build | Backend NestJS và frontend TypeScript/Vite deployment build đạt |
| Browser hiện có | 128 assertions, 5 vai trò × 1280px/320px; không lỗi JavaScript |
| Browser bổ sung | 70 assertions, 15 kịch bản; AI theo 5 vai trò và 2 viewport, tài khoản, thử lại, đổi lịch, hồ sơ tại quầy, hủy lịch admin, người đại diện, đăng ký và vận hành |

Browser chạy hai hàm fixture tại [clinic-browser-smoke.cjs](../sh.client/scripts/clinic-browser-smoke.cjs) và [dashboard-browser-smoke.cjs](../sh.client/scripts/dashboard-browser-smoke.cjs) bằng Playwright MCP. Chạy Vite trên `127.0.0.1:5431` với `VITE_API_URL=http://127.0.0.1:39999`; lấy biểu thức hàm sau dòng `module.exports =` để truyền vào `browser_run_code_unsafe`. Toàn bộ yêu cầu ngoài origin Vite được chặn và trả dữ liệu giả.

Các kết quả trên không xác nhận provider thật, khả năng chịu tải hay nghiệm thu tại phòng khám. Phiên kiểm tra không đọc bệnh án production, không gửi email, không chuyển tiền và không gọi AI trả phí. CI/CD kiểm tra bản triển khai theo [CD.md](CD.md); tình trạng workflow cần đối chiếu đúng SHA sau khi push.
